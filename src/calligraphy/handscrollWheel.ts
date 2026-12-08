/** Vertical mouse wheels read right-to-left; horizontal trackpads retain native direction. */
export function handscrollWheelDelta(deltaX:number,deltaY:number,deltaMode:number,viewportWidth:number) {
  const delta=Math.abs(deltaX)>Math.abs(deltaY)?deltaX:-deltaY;
  const unit=deltaMode===1?16:deltaMode===2?viewportWidth:1;
  return Number.isFinite(delta)&&Number.isFinite(unit)?delta*unit:0;
}
