import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { galaxySpin } from './galaxyParams';
import { hashStr } from '../data/dynasties';

export interface DecorativeCurve {
  pts: Float32Array;
  base: Float32Array;
  fromDyn: string;
  toDyn: string;
  w: number;
  from: string;
  to: string;
}

function threadGeometry(curves: readonly DecorativeCurve[]) {
  // A reversed pair follows the same Bézier in the opposite direction. Draw one
  // ribbon, retaining both directions of travel on that ribbon.
  const paths = new Map<string, { curve: DecorativeCurve; bidirectional: boolean }>();
  for (const curve of curves) {
    const { from, to } = curve;
    const key = from < to ? from + '/' + to : to + '/' + from;
    const path = paths.get(key);
    if (path) {
      if (path.curve.from !== from) path.bidirectional = true;
      if (curve.w > path.curve.w) path.curve = curve;
    } else {
      paths.set(key, { curve, bidirectional: false });
    }
  }
  let vertexCount = 0;
  let indexCount = 0;
  for (const { curve: { pts } } of paths.values()) {
    vertexCount += pts.length / 3 * 2;
    indexCount += (pts.length / 3 - 1) * 6;
  }
  const position = new Float32Array(vertexCount * 3);
  const previous = new Float32Array(position.length);
  const next = new Float32Array(position.length);
  const color = new Float32Array(vertexCount * 4);
  const strip = new Float32Array(vertexCount * 4);
  const indices = new Uint32Array(indexCount);
  let vertex = 0;
  let index = 0;
  for (const { curve, bidirectional } of paths.values()) {
    const phase = hashStr(curve.from + '/' + curve.to) / 4294967296;
    const reversePhase = bidirectional ? hashStr(curve.to + '/' + curve.from) / 4294967296 : -1;
    const prominence = THREE.MathUtils.smoothstep(curve.w, 6, 25);
    const points = curve.pts.length / 3;
    for (let i = 0; i < points; i++) {
      const at = i * 3;
      const before = Math.max(0, i - 1) * 3;
      const after = Math.min(points - 1, i + 1) * 3;
      if (i + 1 < points) {
        indices.set([vertex, vertex + 1, vertex + 2, vertex + 2, vertex + 1, vertex + 3], index);
        index += 6;
      }
      for (const side of [-1, 1]) {
        const offset = vertex * 3;
        position.set(curve.pts.subarray(at, at + 3), offset);
        previous.set(curve.pts.subarray(before, before + 3), offset);
        next.set(curve.pts.subarray(after, after + 3), offset);
        color.set(curve.base.subarray(at, at + 3), vertex * 4);
        color[vertex * 4 + 3] = prominence;
        strip.set([side, i / (points - 1), phase, reversePhase], vertex * 4);
        vertex++;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aPrevious', new THREE.BufferAttribute(previous, 3));
  geometry.setAttribute('aNext', new THREE.BufferAttribute(next, 3));
  geometry.setAttribute('aTint', new THREE.BufferAttribute(color, 4));
  geometry.setAttribute('aStrip', new THREE.BufferAttribute(strip, 4));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

export function RefinedThreads({ curves, minWeight }: { curves: readonly DecorativeCurve[]; minWeight: number }) {
  const hidden = useStore(s => s.hidden);
  const geometry = useMemo(() => threadGeometry(curves.filter(curve => curve.w >= minWeight
    && !hidden.has(curve.fromDyn) && !hidden.has(curve.toDyn))), [curves, hidden, minWeight]);
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uResolution: { value: new THREE.Vector2(1280, 800) },
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aPrevious;
      attribute vec3 aNext;
      attribute vec4 aTint;
      attribute vec4 aStrip;
      uniform vec2 uResolution;
      varying vec3 vTint;
      varying vec4 vStrip;
      varying float vDepth;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vec4 clip = projectionMatrix * view;
        vec4 direction = projectionMatrix * modelViewMatrix * vec4(aNext - aPrevious, 0.0);
        // Differentiate the perspective divide without dividing by the neighbours' depths.
        vec2 tangent = (direction.xy * clip.w - clip.xy * direction.w) * uResolution;
        vec2 normal = vec2(-tangent.y, tangent.x) / max(length(tangent), 0.01);
        float taper = pow(max(sin(aStrip.y * 3.14159265), 0.0), 0.48);
        float halfWidth = mix(0.45, 1.55, taper);
        gl_Position = clip;
        gl_Position.xy += normal * aStrip.x * halfWidth * 2.0 * clip.w / uResolution;
        // Looking along the disk stacks many distant ribbons in a narrow band.
        vec3 sight = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
        float elevation = abs(sight.y) / max(length(sight), 1.0);
        float overlap = (1.0 - smoothstep(0.08, 0.42, elevation)) * smoothstep(450.0, 2400.0, -view.z);
        vTint = aTint.rgb * mix(1.0, mix(0.22, 0.90, aTint.a), overlap);
        vStrip = aStrip;
        vDepth = -view.z;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vTint;
      varying vec4 vStrip;
      varying float vDepth;
      void main() {
        float edgeDistance = abs(vStrip.x);
        // Filter the transverse profile over a screen pixel as the ribbon tapers.
        float footprint = min(fwidth(vStrip.x), 2.0);
        float variance = 1.0 + (7.0 / 6.0) * footprint * footprint;
        float core = exp(-edgeDistance * edgeDistance * 7.0 / variance) * inversesqrt(variance);
        float halo = 1.0 - smoothstep(0.0, 1.0, edgeDistance);
        float edge = mix(halo, core, 0.62) * (1.0 - smoothstep(0.72, 1.0, edgeDistance));
        float phase = fract(uTime * 0.085 + vStrip.z);
        float pulseDistance = abs(fract(vStrip.y - phase + 0.5) - 0.5);
        if (vStrip.w >= 0.0) {
          float reversePhase = fract(uTime * 0.085 + vStrip.w);
          float reverseDistance = abs(fract(1.0 - vStrip.y - reversePhase + 0.5) - 0.5);
          pulseDistance = min(pulseDistance, reverseDistance);
        }
        float pulse = exp(-pow(pulseDistance * 25.0, 2.0));
        float nearFade = smoothstep(45.0, 290.0, vDepth);
        float fromEnd = min(vStrip.y, 1.0 - vStrip.y);
        float endFade = smoothstep(0.0, 0.11, fromEnd);
        float depthGain = mix(1.0, 0.55, smoothstep(1400.0, 7200.0, vDepth));
        float alpha = edge * (0.066 + 0.19 * pulse) * nearFade * endFade * depthGain;
        if (alpha < 0.003) discard;
        float luminance = dot(vTint, vec3(0.2126, 0.7152, 0.0722));
        vec3 color = mix(vTint, luminance * vec3(0.85, 0.92, 1.0), 0.68);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  }), []);
  const mesh = useMemo(() => {
    const object = new THREE.Mesh(geometry, material);
    object.name = 'refined-decorative-threads';
    object.userData = { kind: 'decorative', pickable: false };
    object.raycast = () => {};
    object.frustumCulled = false;
    object.rotation.y = galaxySpin.angle;
    return object;
  }, [geometry, material]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ size }, dt) => {
    const { uniforms } = material;
    uniforms.uResolution.value.set(size.width, size.height);
    if (!useStore.getState().cinema) uniforms.uTime.value += dt;
    mesh.rotation.y = galaxySpin.angle;
  });

  return geometry.index?.count ? <primitive object={mesh} /> : null;
}
