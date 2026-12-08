import type { VisualPopulation } from "../calligraphy/visualProxy";
import { useContent, worksForArtist } from "../calligraphy/catalog";
import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DYNASTY_BY_KEY, DYNASTIES, DYNASTY_COUNT, hashStr } from "../data/dynasties";
import { getPoets, type PoetRow } from "../data/load";
import { useStore } from "../state/store";
import { galaxySpin, poemClock } from "./galaxyParams";
import { poetPosition, poemOffset, poemOmega } from "./positions";
import { encodePoemPickColor } from "./gpuPick";
import { pickTargets } from "./picking";

// Poems as big, irregular, self-rotating 3D clusters around their poet (positions.ts). Two layers:
//   • ALL field (store.showAllPoems = 行星 toggle): EVERY poet's poems, dim, persistent (高性能机器).
//   • HIGHLIGHT: selecting a poet ALWAYS spawns a bright highlight of THAT poet's whole
//     cluster — regardless of the 行星 toggle (item 1) — flashing in (闪光渐入), holding, then fading
//     out (渐弱). In 行星-ON mode it overlays the dim field so you see which poet you picked.
// Each cloud SELF-ROTATES around its poet (aOmega + poemClock, mirrored in the GPU picker so clicks
// still land). The whole group also rides the shared galaxy spin. *(sizes/brightness tune on a real GPU.)*

const FADE_IN = 0.4; // s — flash in
const FADE_OUT = 1.5; // s — fade when replaced/deselected
const HOLD_FLARE = 0.6; // sustained brightness/size boost held for the WHOLE selection (item 7)

// uAlpha = fade in/out; uFlare = birth flash (size + brightness); the cloud self-rotates by uTime*aOmega.
function planetMaterial(bright: number, sizeScale: number, maxPx: number, twinkle: boolean) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 1 }, uFlare: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute vec3 aCenter; attribute float aOmega; ${twinkle ? "attribute float aSeed;" : ""}
      uniform float uTime; uniform float uAlpha; uniform float uFlare;
      varying vec3 vColor; varying float vTw; varying float vAlpha;
      void main() {
        // self-rotate the rest offset around the poet's Y axis (matches positions.poemPosition + the picker)
        vec3 off0 = position - aCenter;
        float ang = uTime * aOmega;
        float c = cos(ang), s = sin(ang);
        vec3 wp = aCenter + vec3(off0.x * c - off0.z * s, off0.y, off0.x * s + off0.z * c);
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        float flareSize = 1.0 + uFlare * 1.8;
        gl_PointSize = clamp(${sizeScale.toFixed(1)} / -mv.z, 1.0, ${maxPx.toFixed(1)}) * flareSize;
        vTw = ${twinkle ? "0.65 + 0.35 * sin(uTime * 1.7 + aSeed * 6.2831853)" : "1.0"};
        vColor = aColor * ${bright.toFixed(2)} * (1.0 + uFlare * 1.4);
        vAlpha = uAlpha;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vTw; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        if (a < 0.02) discard;
        gl_FragColor = vec4(vColor * vTw, a * vTw * vAlpha);
      }`,
  });
}

type PoemRef = { poet: PoetRow; poemIdx: number } | null;

function buildGeometry(poets: PoetRow[], total: number, withSeed: boolean, accept?: (p: PoetRow, index: number) => boolean) {
  const pos = new Float32Array(total * 3); // REST position (poet centre + rest offset); shader rotates it
  const col = new Float32Array(total * 3);
  const ctr = new Float32Array(total * 3); // poet centre (rotation pivot)
  const om = new Float32Array(total); // per-poet self-rotation rate
  const pick = new Float32Array(total * 3);
  const seed = withSeed ? new Float32Array(total) : null;
  const poetIdxOf = new Int32Array(total);
  const poemIdxOf = new Int32Array(total);
  const tmp = new THREE.Color();
  let k = 0;
  for (let pi = 0; pi < poets.length; pi++) {
    const p = poets[pi];
    const P = Math.max(0, p.poemCount);
    if (!P) continue;
    const dyn = DYNASTY_BY_KEY[p.dynasty] ?? DYNASTIES[DYNASTY_COUNT - 1];
    const [cx, cy, cz] = poetPosition(p);
    const omega = poemOmega(p);
    tmp.set(dyn.color);
    const r = tmp.r, g = tmp.g, b = tmp.b;
    for (let j = 0; j < P && k < total; j++) {
      if (accept && !accept(p, j)) continue;
      const [dx, dy, dz] = poemOffset(p, j);
      pos[k * 3] = cx + dx;
      pos[k * 3 + 1] = cy + dy;
      pos[k * 3 + 2] = cz + dz;
      col[k * 3] = r; col[k * 3 + 1] = g; col[k * 3 + 2] = b;
      ctr[k * 3] = cx; ctr[k * 3 + 1] = cy; ctr[k * 3 + 2] = cz;
      om[k] = omega;
      const [pr, pg, pb] = encodePoemPickColor(k);
      pick[k * 3] = pr; pick[k * 3 + 1] = pg; pick[k * 3 + 2] = pb;
      poetIdxOf[k] = pi; poemIdxOf[k] = j;
      if (seed) seed[k] = (hashStr(p.id + ":" + j) & 0xffff) / 0xffff;
      k++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("aCenter", new THREE.BufferAttribute(ctr, 3));
  geo.setAttribute("aOmega", new THREE.BufferAttribute(om, 1));
  geo.setAttribute("aPickColor", new THREE.BufferAttribute(pick, 3));
  if (seed) geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  geo.setDrawRange(0, k);
  const resolve = (localId: number): PoemRef =>
    localId >= 0 && localId < k ? { poet: poets[poetIdxOf[localId]], poemIdx: poemIdxOf[localId] } : null;
  return { geo, resolve };
}

interface Layer {
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  resolve: (id: number) => PoemRef;
  sizeScale: number;
  maxPx: number;
  baseColor: Float32Array;
  born: number | null; // null when created at full strength for a still frame
  fadeOut: { start: number; alpha: number; flare: number } | null;
}

function makeLayer(
  poets: PoetRow[],
  total: number,
  o: { bright: number; sizeScale: number; maxPx: number; twinkle: boolean },
  accept?: (p: PoetRow, index: number) => boolean,
): Layer | null {
  if (!total) return null;
  const { geo, resolve } = buildGeometry(poets, total, o.twinkle, accept);
  const mat = planetMaterial(o.bright, o.sizeScale, o.maxPx, o.twinkle);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, geo, mat, resolve, baseColor: (geo.getAttribute('aColor').array as Float32Array).slice(), sizeScale: o.sizeScale, maxPx: o.maxPx, born: poemClock.t, fadeOut: null };
}

function disposeLayer(layer: Layer) {
  layer.points.removeFromParent();
  layer.geo.dispose();
  layer.mat.dispose();
}

export function PoemOrbits({ population }: { population?: VisualPopulation } = {}) {
  const style = useContent(s => s.style);
  const searchWorkIds = useContent(s => s.searchWorkIds);
  const hidden = useStore(s => s.hidden);
  const accept = population ? undefined : (p: PoetRow, index: number) => {
    const work = worksForArtist(p.id)[index];
    return !!work && !hidden.has(p.dynasty) && (!style || work.primaryStyle === style || work.secondaryStyles.some(value => value === style));
  };
  const showAll = useStore((s) => s.showAllPoems);
  const selectedPoet = useStore((s) => population ? null : s.selectedPoet);
  const groupRef = useRef<THREE.Group>(null);
  const allRef = useRef<Layer | null>(null); // persistent dim field (行星 toggle)
  const hi = useRef<Layer[]>([]); // highlight clusters (timed)
  const activeHi = useRef<Layer | null>(null); // newest live highlight (for clicking in OFF mode)
  const showAllRef = useRef(showAll);
  showAllRef.current = showAll;

  const mk = (L: Layer) => ({ geometry: L.geo, sizeScale: L.sizeScale, maxPx: L.maxPx, resolve: L.resolve });
  // Register the extra pick layer only when the overview and selected cluster coexist.
  const refreshPick = () => {
    if (population) return;
    const overview = showAllRef.current ? allRef.current : null;
    const focus = activeHi.current;
    const primary = overview ?? focus;
    pickTargets.poemLayer = primary ? mk(primary) : null;
    pickTargets.highlightedPoemLayer = overview && focus && focus.geo.drawRange.count > 0
      ? { ...mk(focus), visible: () => focus.mat.uniforms.uAlpha.value > 0 }
      : null;
  };

  // ALL field: build/teardown on the 行星 toggle (no fade — a deliberate overview).
  useEffect(() => {
    const grp = groupRef.current;
    if (!grp || !showAll) { refreshPick(); return; }
    const poets = population?.rows ?? getPoets();
    let total = 0;
    for (const p of poets) total += Math.max(0, p.poemCount);
    const L = makeLayer(poets, total, { bright: 1.25, sizeScale: 360, maxPx: 11, twinkle: false }, accept);
    if (L) { L.points.name = population ? "proxy-work-stars" : "work-stars"; L.points.userData = {kind: population ? "proxy" : "real", pickable: !population}; allRef.current = L; grp.add(L.points); }
    refreshPick();
    return () => {
      if (allRef.current) { grp.remove(allRef.current.points); allRef.current.geo.dispose(); allRef.current.mat.dispose(); allRef.current = null; }
    };
  }, [showAll, population, style, hidden]);

  // The selected cluster stays highlighted until it is replaced or cleared.
  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    const immediate = useStore.getState().cinema || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (immediate) {
      // Show the settled selection without waiting for an animation frame.
      hi.current.forEach(disposeLayer);
      hi.current = [];
    } else if (activeHi.current) {
      const layer = activeHi.current;
      layer.fadeOut = {
        start: poemClock.t,
        alpha: layer.mat.uniforms.uAlpha.value,
        flare: layer.mat.uniforms.uFlare.value,
      };
    }
    activeHi.current = null;
    if (selectedPoet) {
      // brighter + LARGER while selected (item 7): bigger rendered planets = bigger GPU pick target → the
      // poems are easier to click, and the cluster pops. The highlight now HOLDS for the whole selection
      // (see useFrame) instead of fading after ~10 s, so "仅选中时" the cluster stays lit + clickable + nameable.
      const L = makeLayer([selectedPoet], Math.max(0, selectedPoet.poemCount), {
        bright: 3.4, sizeScale: 860, maxPx: 44, twinkle: true,
      }, accept);
      if (L) {
        L.points.name = "selected-work-stars";
        if (immediate) L.born = null;
        L.mat.uniforms.uAlpha.value = immediate ? 1 : 0;
        L.mat.uniforms.uFlare.value = immediate ? HOLD_FLARE : 1;
        hi.current.push(L);
        grp.add(L.points);
        activeHi.current = L;
      }
    }
    refreshPick();
  }, [selectedPoet, style, hidden]);

  useEffect(() => {
    if (population) return;
    const matches=searchWorkIds===null?null:new Set(searchWorkIds);
    const layers=allRef.current?[allRef.current,...hi.current]:hi.current;
    for (const layer of layers) {
      const color=layer.geo.getAttribute('aColor') as THREE.BufferAttribute;
      for(let i=0;i<layer.geo.drawRange.count;i++) {
        const ref=layer.resolve(i),work=ref?worksForArtist(ref.poet.id)[ref.poemIdx]:null;
        const factor=matches===null?1:work&&matches.has(work.id)?1.6:.18;
        color.setXYZ(i,layer.baseColor[i*3]*factor,layer.baseColor[i*3+1]*factor,layer.baseColor[i*3+2]*factor);
      }
      color.needsUpdate=true;
    }
  },[population,searchWorkIds,showAll,selectedPoet,style,hidden]);

  useEffect(() => () => {
    hi.current.forEach(disposeLayer);
    activeHi.current = null;
    hi.current = [];
    if (!population) {
      pickTargets.poemLayer = null;
      pickTargets.highlightedPoemLayer = null;
    }
  }, []);

  useFrame((_, dt) => {
    // 奇迹时刻: freeze the poem clock → planet self-rotation + the highlight flash/fade lifecycle hold.
    if (!population && !useStore.getState().cinema) poemClock.t += Math.min(dt, 0.05); // advance self-rotation + lifecycle clock
    const t = poemClock.t;
    const grp = groupRef.current;
    if (grp) grp.rotation.y = galaxySpin.angle;
    if (allRef.current) allRef.current.mat.uniforms.uTime.value = t;

    const keep: Layer[] = [];
    for (const L of hi.current) {
      L.mat.uniforms.uTime.value = t;
      let alpha: number, flare: number;
      if (L.fadeOut) {
        const remaining = 1 - (t - L.fadeOut.start) / FADE_OUT;
        if (remaining <= 0) {
          disposeLayer(L);
          continue;
        }
        alpha = L.fadeOut.alpha * remaining;
        flare = L.fadeOut.flare * remaining;
      } else {
        const age = L.born === null ? FADE_IN : t - L.born;
        if (age < FADE_IN) { alpha = age / FADE_IN; flare = 1 - (1 - HOLD_FLARE) * (age / FADE_IN); }
        else { alpha = 1; flare = HOLD_FLARE; }
      }
      L.mat.uniforms.uAlpha.value = alpha;
      L.mat.uniforms.uFlare.value = flare;
      keep.push(L);
    }
    hi.current = keep;
  });

  return <group ref={groupRef} />;
}
