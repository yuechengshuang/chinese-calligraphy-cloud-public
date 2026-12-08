import type { CSSProperties } from "react";
import { useStore } from "../state/store";

// 诗名指引 (item 7): while a poet is selected, hovering one of its planets shows that poem's title in a
// small tooltip near the cursor (set by FlyControls' hover poem-pick). Pure overlay, no pointer events.
export function PoemHoverLabel() {
  const hp = useStore((s) => s.hoverPoem);
  if (!hp) return null;
  const position: CSSProperties & { "--label-left": string } = {
    "--label-left": `${hp.x + 14}px`,
    ...(hp.y > window.innerHeight / 2
      ? { bottom: `clamp(8px, calc(100% - ${hp.y}px + 12px), 50%)` }
      : { top: `min(${hp.y + 16}px, 50%)` }),
  };
  return (
    <div className="poem-hover calligraphy-hover" style={position}>
      <div className="calligraphy-hover-title">《{hp.title}》</div>
      {hp.meta && <div className="sr-meta">{hp.meta}</div>}
    </div>
  );
}
