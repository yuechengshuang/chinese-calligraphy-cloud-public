import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SpiralDust } from './SpiralDust';
import { advanceSpin } from './galaxyParams';
import { useStore } from '../state/store';

function makeSky(high: boolean) {
  const count = high ? 5100 : 2300;
  const pos = new Float32Array(count * 3), star = new Float32Array(count * 2);
  let seed = 492341;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2, y = random() * 2 - 1;
    const distance = 5200 + random() * 6400, radius = distance * Math.sqrt(1 - y * y);
    pos.set([Math.cos(angle) * radius, y * distance, Math.sin(angle) * radius], i * 3);
    star.set([Math.pow(random(), 6), random()], i * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('aStar', new THREE.BufferAttribute(star, 2));
  return geometry;
}

export function RefinedNebula({ image }: { image: HTMLImageElement }) {
  const anisotropy = useThree(state => state.gl.capabilities.getMaxAnisotropy());
  const map = useMemo(() => {
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, anisotropy);
    texture.needsUpdate = true;
    return texture;
  }, [image, anisotropy]);
  useEffect(() => () => map.dispose(), [map]);
  const high = useStore(s => s.quality === 'high');
  const sky = useMemo(() => makeSky(high), [high]);
  useEffect(() => () => sky.dispose(), [sky]);
  const uniforms = useMemo(() => ({ dpr: { value: 1 } }), []);
  useFrame(({ viewport }, dt) => {
    uniforms.dpr.value = viewport.dpr;
    if (!useStore.getState().cinema) advanceSpin(dt);
  });
  return <>
    <SpiralDust map={map} high={high} />
    <points geometry={sky} frustumCulled={false} renderOrder={-1} raycast={() => {}} name="deep-sky-stars" userData={{kind:'decorative',pickable:false}}>
      <shaderMaterial uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending}
        vertexShader={`
          attribute vec2 aStar;
          uniform float dpr;
          varying vec2 vStar;
          varying float vDiameter;
          void main() {
            // Distant stars follow the viewing direction. Their generated radii
            // set apparent size; camera translation is reserved for local objects.
            vec3 direction = mat3(modelViewMatrix) * position;
            gl_Position = projectionMatrix * vec4(direction, 1.0);
            gl_Position.z = gl_Position.w;
            float angularSize = clamp(6800.0 / length(position), 0.65, 2.4);
            vDiameter = max(2.0, (1.8 + 4.8 * aStar.x) * angularSize * dpr);
            gl_PointSize = vDiameter;
            vStar = aStar;
          }`}
        fragmentShader={`
          varying vec2 vStar;
          varying float vDiameter;
          void main() {
            vec2 p = 2.0 * gl_PointCoord - 1.0;
            float r2 = dot(p,p);
            // Convolve the core with a one-pixel footprint, preserving its total light.
            float variance = 1.0 + (26.0 / 3.0) / (vDiameter * vDiameter);
            float core = exp(-13.0 * r2 / variance) / variance;
            float skirt = 0.12 * vStar.x * exp(-4.5*r2);
            vec3 tint = mix(vec3(0.67,0.78,1.0), vec3(1.0,0.84,0.67), vStar.y);
            // Only resolved bright stars have a visible diffraction cross.
            vec2 axes = abs(mat2(0.966, -0.259, 0.259, 0.966) * p);
            float spike = 0.11 * smoothstep(0.78, 1.0, vStar.x) * smoothstep(4.0, 9.0, vDiameter)
                        * exp(-22.0 * min(axes.x, axes.y)) * (1.0 - smoothstep(0.15, 1.0, length(p)));
            vec3 color = mix(tint, vec3(1.0), 0.42 * core * vStar.x);
            gl_FragColor = vec4(color, (core + skirt + spike) * (0.23 + 0.70*vStar.x));
          }`}/>
    </points>
  </>;
}
