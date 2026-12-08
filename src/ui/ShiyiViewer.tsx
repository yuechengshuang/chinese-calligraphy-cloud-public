import { useStore } from "../state/store";
import { pulledWorkId, workById } from "../calligraphy/catalog";
import { openWork } from "../calligraphy/navigation";

// Original keepsake panel, backed by stable Work IDs.
function fmt(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function ShiyiViewer() {
  const open = useStore((s) => s.shiyiOpen);
  const close = useStore((s) => s.setShiyiOpen);
  const entries = useStore((s) => s.shiyi);
  const list = entries.filter(e => workById.has(pulledWorkId(e.index) ?? ""));
  const drop = useStore((s) => s.dropShiyi);
  if (!open) return null;
  const restore = (index: string) => {
    const id = pulledWorkId(index);
    if (id && openWork(id)) {
      close(false);
      if (useStore.getState().settingsOpen) useStore.getState().toggleSettings();
    }
  };

  return (
    <div className="fbv-overlay" onClick={() => close(false)}>
      <div className="fbv-card" onClick={(e) => e.stopPropagation()}>
        <div className="fbv-head">
          <span>拾遗 · 我发现的作品</span>
          <button className="set-close" onClick={() => close(false)} title="关闭" aria-label="关闭拾遗">×</button>
        </div>
        {list.length === 0 ? (
          <div className="fbv-empty">打开一件作品，点击「收进拾遗」，便可在这里再次找到它。</div>
        ) : (
          <>
            <div className="shiyi-list">
              {list.map((e) => (
                <div key={e.index} className="shiyi-item">
                  <button
                    className="shiyi-open"
                    onClick={() => restore(e.index)}
                    title="回到作品在书法星图中的位置"
                  >
                    <span className="shiyi-preview" lang="zh">{e.preview || "无题"}</span>
                    <span className="shiyi-time">{fmt(e.ts)}</span>
                  </button>
                  <button
                    className="shiyi-del"
                    onClick={() => drop(e.index)}
                    title="从拾遗里移除"
                    aria-label="删除"
                  >
                    删除
                  </button>
                </div>
              ))}
            </div>
            <div className="shiyi-foot">仅存于此浏览器 · 共 {list.length} 件</div>
          </>
        )}
      </div>
    </div>
  );
}
