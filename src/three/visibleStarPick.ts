import type { Camera } from "three";
import type { GpuPicker } from "./gpuPick";
import { spinXZ } from "./galaxyParams";
import { pickTargets, type PickResult } from "./picking";
import { poemPosition, poetPosition } from "./positions";

function cameraSpaceZ(target: PickResult, camera: Camera) {
  const [x, y, z] = target.kind === "poem"
    ? poemPosition(target.poet, target.poemIdx)
    : poetPosition(target.poet);
  const [wx, wz] = spinXZ(x, z);
  const m = camera.matrixWorldInverse.elements;
  return m[2] * wx + m[6] * y + m[10] * wz + m[14];
}

export function snapVisibleStars(picker: GpuPicker, camera: Camera, x: number, y: number,
  includePoems?: boolean, radiusCss?: number) {
  const field = pickTargets.poemLayer;
  const overview = picker.snap(x, y, camera, includePoems, radiusCss);
  const highlight = pickTargets.highlightedPoemLayer;
  if (!includePoems || !field || !highlight?.visible()) return overview;

  // The same work has two apparent sizes. Reuse the synchronous ID pass with the
  // selected geometry and its own ID decoder, then restore the overview binding.
  let selected;
  try {
    pickTargets.poemLayer = highlight;
    selected = picker.snap(x, y, camera, true, radiusCss);
  } finally {
    pickTargets.poemLayer = field;
  }
  if (!selected || selected.target.kind !== "poem") return overview;
  if (!overview) return selected;
  const overviewDistance = (overview.x - x) ** 2 + (overview.y - y) ** 2;
  const selectedDistance = (selected.x - x) ** 2 + (selected.y - y) ** 2;
  if (selectedDistance !== overviewDistance) return selectedDistance < overviewDistance ? selected : overview;
  // The nearest pixel wins in each pass. Break a tie using the same camera-space
  // depth ordering as the GPU, including the current galaxy and orbital rotation.
  return cameraSpaceZ(selected.target, camera) > cameraSpaceZ(overview.target, camera) ? selected : overview;
}
