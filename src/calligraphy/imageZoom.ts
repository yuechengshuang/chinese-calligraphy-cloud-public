export const MIN_IMAGE_ZOOM=.5;
export const MAX_IMAGE_ZOOM=64;
export function clampImageZoom(value:number) {
  return Number.isFinite(value)?Math.max(MIN_IMAGE_ZOOM,Math.min(MAX_IMAGE_ZOOM,value)):1;
}

/** Match one source pixel to one CSS pixel; this is independent of screen DPR. */
export function nativeImageZoom(source:{width:number;height:number},viewport:{width:number;height:number},handscroll:boolean) {
  const natural=handscroll?source.height:source.width;
  const available=handscroll?viewport.height:viewport.width;
  if(!Number.isFinite(natural)||!Number.isFinite(available)||natural<=0||available<=0)return null;
  const value=natural/Math.min(natural,available);
  return value<=MAX_IMAGE_ZOOM?value:null;
}
