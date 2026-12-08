export interface ImageFocus { x: number; y: number }
interface ImageBounds { left: number; top: number; width: number; height: number }
interface ScreenPoint { x: number; y: number }

const unit = (value: number) => Math.max(0, Math.min(1, value));

export function validFocus(focus?: ImageFocus | null): ImageFocus | null {
  return focus && Number.isFinite(focus.x) && Number.isFinite(focus.y)
    ? { x: unit(focus.x), y: unit(focus.y) }
    : null;
}

/** Source-relative coordinates survive a change from the sheet to a different size frame. */
export function focusAtPoint(bounds: ImageBounds, point: ScreenPoint): ImageFocus | null {
  if (bounds.width <= 0 || bounds.height <= 0) return null;
  return validFocus({ x: (point.x - bounds.left) / bounds.width, y: (point.y - bounds.top) / bounds.height });
}

/** A fully visible image axis has no scroll position: focus its centre, not empty frame space. */
export function focusInViewport(bounds:ImageBounds,viewport:ImageBounds):ImageFocus|null {
  const focus=focusAtPoint(bounds,{x:viewport.left+viewport.width/2,y:viewport.top+viewport.height/2});
  if(!focus)return null;
  return {
    x:bounds.width<=viewport.width ? .5 : focus.x,
    y:bounds.height<=viewport.height ? .5 : focus.y,
  };
}

/** The part of the source currently visible inside the reader, in source-relative coordinates. */
export function visibleImageRegion(bounds:ImageBounds,viewport:ImageBounds) {
  if (bounds.width <= 0 || bounds.height <= 0) return null;
  const left = unit((viewport.left - bounds.left) / bounds.width);
  const top = unit((viewport.top - bounds.top) / bounds.height);
  const right = unit((viewport.left + viewport.width - bounds.left) / bounds.width);
  const bottom = unit((viewport.top + viewport.height - bounds.top) / bounds.height);
  return right > left && bottom > top
    ? { left, top, width: right - left, height: bottom - top }
    : null;
}

/** Physical screen deltas work for both LTR and the browser's negative RTL scrollLeft. */
export function shiftToFocus(bounds: ImageBounds, focus: ImageFocus, point: ScreenPoint): ScreenPoint {
  return { x: bounds.left + focus.x * bounds.width - point.x, y: bounds.top + focus.y * bounds.height - point.y };
}
