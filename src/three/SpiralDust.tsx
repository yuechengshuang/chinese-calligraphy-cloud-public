import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GALAXY, galaxySpin } from './galaxyParams';

// Centre and aspect of the source mosaic in texture coordinates.
const WIDTH = GALAXY.RADIUS * 1.95;
const HEIGHT = WIDTH * 12392 / 15852;
const CENTRE = [.486, .485] as const;

// Sample a small copy once when the mosaic loads. Store cumulative weights in
// image row order; the geometry converts those rows to bottom-origin texture UVs.
function dustDistribution(image: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = Math.max(1, Math.round(canvas.width * image.height / image.width));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  let pixels: Uint8ClampedArray;
  try {
    pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  } catch {
    // The texture can still render when the browser restricts pixel readback.
    return null;
  }
  const weights = new Float64Array(canvas.width * canvas.height);
  let total = 0;
  for (let i = 0; i < weights.length; i++) {
    const offset = i * 4;
    const brightness = (pixels[offset] * 0.2126 + pixels[offset + 1] * 0.7152 + pixels[offset + 2] * 0.0722) / 255;
    // Keep diffuse dust between arms and limit the concentration in the nucleus.
    total += 0.065 + Math.min(brightness * brightness, 0.32);
    weights[i] = total;
  }
  return { weights, total, width: canvas.width, height: canvas.height };
}

function makeDust(high: boolean, distribution: ReturnType<typeof dustDistribution>) {
  const count = high ? 16000 : 6500;
  const position = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const sizes = new Float32Array(count);
  let seed = 54837;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    let u = random(), v = random();
    if (distribution) {
      const { weights, total, width, height } = distribution;
      const target = random() * total;
      let lo = 0, hi = weights.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (weights[mid] > target) hi = mid;
        else lo = mid + 1;
      }
      u = (lo % width + u) / width;
      v = 1 - (Math.floor(lo / width) + v) / height;
    }
    const x = (u - CENTRE[0]) * WIDTH, z = (CENTRE[1] - v) * HEIGHT;
    const r = Math.hypot(x, z) / GALAXY.RADIUS;
    const bulge = Math.exp(-14 * r * r);
    const height = (random() + random() + random() - 1.5) * (170 + 470 * bulge);
    position.set([x, height, z], i * 3);
    uv.set([u, v], i * 2);
    sizes[i] = 2.0 + 8.0 * Math.pow(random(), 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('aDiameter', new THREE.BufferAttribute(sizes, 1));
  return geometry;
}

// Fade all four boundaries before the edge of the camera mosaic enters view.
const edgeMask = `
  float boundary(vec2 uv) {
    vec2 d = min(uv, 1.0 - uv);
    return smoothstep(0.0, 0.14, min(d.x, d.y));
  }
`;

export function SpiralDust({ map, high }: { map: THREE.Texture; high: boolean }) {
  const group = useRef<THREE.Group>(null);
  const distribution = useMemo(() => dustDistribution(map.image), [map]);
  const geometry = useMemo(() => makeDust(high, distribution), [high, distribution]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const uniforms = useMemo(() => ({
    mosaic: { value: map }, screenHeight: { value: 800 }, pixelRatio: { value: 1 },
  }), [map]);
  useFrame(({ size, viewport }) => {
    uniforms.screenHeight.value = size.height;
    uniforms.pixelRatio.value = viewport.dpr;
    if (group.current) group.current.rotation.y = galaxySpin.decorAngle;
  });
  return <group ref={group} name="m101-galaxy" userData={{kind:'decorative',pickable:false}}>
    <mesh rotation-x={-Math.PI / 2} position={[(.5-CENTRE[0])*WIDTH,0,(CENTRE[1]-.5)*HEIGHT]} raycast={() => {}}>
      <planeGeometry args={[WIDTH, HEIGHT]} />
      <shaderMaterial uniforms={uniforms} transparent depthWrite={false} side={THREE.DoubleSide} forceSinglePass
        blending={THREE.AdditiveBlending}
        vertexShader={`
          varying vec2 vUv;
          varying vec3 vWorld;
          void main() {
            vUv = uv;
            vec4 world = modelMatrix * vec4(position, 1.0);
            vWorld = world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }`}
        fragmentShader={`
          uniform sampler2D mosaic;
          varying vec2 vUv;
          varying vec3 vWorld;
          ${edgeMask}
          void main() {
            vec3 sight = cameraPosition - vWorld;
            float distanceToDisk = max(length(sight), 1.0);
            float plate = smoothstep(0.035, 0.38, abs(sight.y) / distanceToDisk)
                        * smoothstep(480.0, 2000.0, distanceToDisk);
            vec3 light = texture2D(mosaic, vUv).rgb;
            gl_FragColor = vec4(light, boundary(vUv) * plate * 0.91);
            #include <colorspace_fragment>
          }`}/>
    </mesh>
    <mesh position={[(.5-CENTRE[0])*WIDTH,0,(CENTRE[1]-.5)*HEIGHT]} raycast={() => {}}>
      <boxGeometry args={[WIDTH, 1600, HEIGHT]} />
      <shaderMaterial uniforms={uniforms} side={THREE.BackSide} transparent depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={`
          varying vec3 vLocal;
          varying vec3 vEye;
          void main() {
            vLocal = position;
            vEye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`}
        fragmentShader={`
          uniform sampler2D mosaic;
          varying vec3 vLocal;
          varying vec3 vEye;
          ${edgeMask}
          const vec3 extent = vec3(${WIDTH / 2}, 800.0, ${HEIGHT / 2});
          const int steps = ${high ? 32 : 18};
          void main() {
            vec3 dir = normalize(vLocal - vEye);
            vec3 safeDir = mix(vec3(-1.0), vec3(1.0), step(vec3(0.0), dir)) * max(abs(dir), vec3(0.00001));
            vec3 a = (-extent - vEye) / safeDir, b = (extent - vEye) / safeDir;
            vec3 entry = min(a,b);
            float start = max(0.0, max(max(entry.x, entry.y), entry.z));
            float end = length(vLocal - vEye);
            float planeDist = -vEye.y / safeDir.y;
            vec2 plateUv = 0.5 + (vEye.xz + dir.xz * planeDist) * vec2(1.0, -1.0) / (2.0 * extent.xz);
            float plate = smoothstep(0.035, 0.38, abs(dir.y)) * smoothstep(480.0, 2000.0, planeDist)
                        * boundary(plateUv);
            if (plate >= 0.999 || end <= start) discard;
            // Each sample spans a stretch of the mosaic. Average that footprint
            // with its mip levels so point sources do not repeat along the ray.
            vec2 texelsPerUnit = vec2(textureSize(mosaic, 0)) / (2.0 * extent.xz);
            float texelsPerRayUnit = length(dir.xz * texelsPerUnit);
            float inside = (1.0-smoothstep(2600.0,4200.0,length(vEye.xz)))
                         * (1.0-smoothstep(250.0,1200.0,abs(vEye.y)));
            vec3 light = vec3(0.0);
            float transmission = 1.0;
            // Inside the disk, spend more samples on nearby structures. Integrate
            // the actual width of each interval for both opacity and texture LOD.
            float previous = start;
            // Integrate towards the far face. Foreground dust absorbs light from behind it.
            for (int i = 0; i < steps; ++i) {
              float t = float(i + 1) / float(steps);
              float nextDistance = mix(start, end, mix(t, t * t, 0.70 * inside));
              float stepLength = nextDistance - previous;
              float distanceAlongRay = 0.5 * (previous + nextDistance);
              previous = nextDistance;
              vec3 p = vEye + dir * distanceAlongRay;
              float lod = log2(max(1.0, stepLength * texelsPerRayUnit * 0.55));
              vec2 uv = vec2(0.5) + vec2(p.x,-p.z) / (2.0 * extent.xz);
              vec2 radial = (uv - vec2(${CENTRE[0]}, ${CENTRE[1]})) * vec2(1.0, ${HEIGHT / WIDTH});
              float rr = dot(radial,radial);
              float bulge = exp(-100.0 * rr);
              float height = 60.0 + 175.0 * bulge;
              float density = exp(-abs(p.y)/height - 8.0*rr) * boundary(uv);
              density *= 1.0 - smoothstep(420.0, 790.0, abs(p.y));
              vec2 drift = p.y / extent.x * vec2(0.19, -0.11);
              vec3 sampleLight = textureLod(mosaic, uv + drift, lod).rgb;
              float emissivity = dot(sampleLight, vec3(0.2126,0.7152,0.0722));
              // Unresolved dust next to the eye would veil every direction equally.
              density *= mix(1.0, smoothstep(60.0, 580.0, distanceAlongRay), inside);
              float emission = 0.12 + 1.9 * sqrt(emissivity);
              // Darker regions of the mosaic absorb light in a thinner layer
              // than the luminous disk. Fade this approximation into the near view.
              float midplane = exp(-3.0 * abs(p.y) / height);
              float absorption = inside * midplane * (1.0 - smoothstep(0.03, 0.23, emissivity));
              float extinction = emission + absorption;
              float opacity = 1.0 - exp(-stepLength * density * extinction / height);
              // Retain the brighter knots and dark lanes of the sampled spiral arms.
              float contrast = mix(0.74, 1.16, smoothstep(0.015, 0.20, emissivity));
              light += transmission * opacity * (emission / extinction) * sampleLight * contrast;
              transmission *= 1.0-opacity;
            }
            gl_FragColor = vec4(light * mix(0.70, 0.20, inside), 1.0-plate);
            #include <colorspace_fragment>
          }`}/>
    </mesh>
    <points geometry={geometry} raycast={() => {}}>
      <shaderMaterial uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending}
        vertexShader={`
          uniform sampler2D mosaic;
          uniform float screenHeight;
          uniform float pixelRatio;
          attribute float aDiameter;
          varying vec3 vLight;
          varying float vDensity;
          varying float vRadius;
          varying float vSpriteSize;
          ${edgeMask}
          void main() {
            vec4 world = modelMatrix * vec4(position, 1.0);
            vec4 view = viewMatrix * world;
            vec3 sight = cameraPosition - world.xyz;
            float distanceToDust = max(length(sight), 1.0);
            float face = smoothstep(0.035, 0.38, abs(sight.y) / distanceToDust)
                       * smoothstep(480.0, 2000.0, distanceToDust);
            vLight = texture2D(mosaic, uv).rgb;
            vDensity = boundary(uv) * mix(0.48, 0.11, face) * smoothstep(30.0, 260.0, -view.z);
            gl_Position = projectionMatrix * view;
            float diameterCss = aDiameter * screenHeight * projectionMatrix[1][1] / (2.0 * max(1.0, -view.z));
            vRadius = 0.4 * clamp(diameterCss, 1.4, 7.0) * pixelRatio;
            // Include pixels whose edge overlaps the dust even if their centre falls outside it.
            vSpriteSize = ceil(2.0 * vRadius + 1.0);
            gl_PointSize = vSpriteSize;
          }`}
        fragmentShader={`
          varying vec3 vLight;
          varying float vDensity;
          varying float vRadius;
          varying float vSpriteSize;
          // Antiderivative of the compact bell (1 - x²)². Integrate each axis
          // across the pixel so the same flux is shared between adjacent pixels.
          vec2 integratedBell(vec2 x) {
            x = clamp(x, -1.0, 1.0);
            vec2 xx = x * x;
            return x * (1.0 + xx * (xx * 0.2 - 2.0 / 3.0));
          }
          void main() {
            vec2 offset = (gl_PointCoord - 0.5) * vSpriteSize;
            vec2 coverage = vRadius * (integratedBell((offset + 0.5) / vRadius)
                                    - integratedBell((offset - 0.5) / vRadius));
            float opacity = vDensity * coverage.x * coverage.y;
            gl_FragColor = vec4(vLight, opacity);
            #include <colorspace_fragment>
          }`}/>
    </points>
  </group>;
}
