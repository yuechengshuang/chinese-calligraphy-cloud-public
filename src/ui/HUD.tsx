import "./galaxy-header.css";
import { viewPath } from "../calligraphy/workLink";
import { setRefinedGalaxy } from "../calligraphy/galaxyAppearance";
import { useLayoutEffect, useRef, useState } from "react";
import { useStore } from "../state/store";
import { getManifest } from "../data/load";
import type { PullForm } from "../engine/engineApi";
import { useContent } from "../calligraphy/catalog";

const FORMS: { id: PullForm; label: string; title?: string }[] = [
  { id: "wujue", label: "篆书" },
  { id: "qijue", label: "隶书" },
  { id: "wulu", label: "楷书" },
  { id: "qilu", label: "行书" },
  { id: "ziyou", label: "草书", title: "草书作品" },
];

export function HUD() {
  const [toolsOpen, setToolsOpen] = useState(false);
  const refined = useStore(s => s.refinedGalaxy);
  const contentStyle = useContent(s=>s.style);
  const setForm = useStore((s) => s.setForm);
  const toggleCommon = useStore((s) => s.toggleCommon);
  const settingsOpen = useStore((s) => s.settingsOpen);
  const toggleSettings = useStore((s) => s.toggleSettings);
  const setDevToolOpen = useStore((s) => s.setDevToolOpen);
  const quality = useStore((s) => s.quality);
  const setQuality = useStore((s) => s.setQuality);
  const toggleUI = useStore((s) => s.toggleUI);
  const speed = useStore((s) => s.speed);
  const loaded = useStore((s) => s.loaded);
  const m = getManifest();

  // Publish the LIVE wrapped HUD height (rows + notch safe-area) into --hud-h so the mobile search panel
  // can sit just below it (styles.css) instead of guessing a fixed top — robust to wrap count / notch /
  // font size / orientation. Search follows this height on desktop as well when quality controls wrap.
  const topRef = useRef<HTMLDivElement>(null);

  // hidden owner gesture: 5 taps on the 诗云 logo within 10 s → open the 开发者工具 (see ui/DevTool)
  const taps = useRef<number[]>([]);
  const onLogoTap = () => {
    const now = Date.now();
    taps.current = taps.current.filter((t) => now - t < 10000);
    taps.current.push(now);
    if (taps.current.length >= 5) {
      taps.current = [];
      setDevToolOpen(true);
    }
  };

  useLayoutEffect(() => {
    const el = topRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const set = () => document.documentElement.style.setProperty("--hud-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <>
      <div className="hud-top galaxy-header" ref={topRef}>
        <div className="title" onClick={onLogoTap}>
          <span className="galaxy-brand-orbit" aria-hidden="true" />
          <span className="galaxy-brand-name">中国书法云<span className="title-en">Calligraphy Cloud</span></span>
        </div>
        <nav className="galaxy-navigation" aria-label="星图导航">
          <a className="filter galaxy-catalog-link" href={viewPath(location.search, 'catalog', '', { query: '', style: contentStyle, imagesOnly: false })}>目录</a>
          <button type="button" className="filter galaxy-tool-toggle" aria-expanded={toolsOpen}
            aria-controls="galaxy-view-tools" onClick={() => setToolsOpen(!toolsOpen)}>视图</button>
          <button type="button" className="filter" onClick={() => window.dispatchEvent(new Event('calligraphy:overview'))}>回到全景</button>
          <button type="button" className={settingsOpen ? 'filter on' : 'filter'} aria-expanded={settingsOpen}
            onClick={() => { setToolsOpen(false); toggleSettings(); }}>更多</button>
        </nav>
        <div id="galaxy-view-tools" className={toolsOpen ? 'galaxy-tools is-open' : 'galaxy-tools'}>
          <div className="seg" role="group" aria-label="书体">
            {FORMS.map(f => (
              <button key={f.id} type="button" className={contentStyle === f.label ? 'seg-btn on' : 'seg-btn'}
                aria-pressed={contentStyle === f.label} title={f.title}
                onClick={() => { setForm(f.id); useContent.getState().setStyle(contentStyle === f.label ? null : f.label); }}>
                {f.label}
              </button>
            ))}
            <button type="button" className={!contentStyle ? 'seg-btn on' : 'seg-btn'} aria-pressed={!contentStyle}
              onClick={() => { toggleCommon(); useContent.getState().setStyle(null); }}>全部书体</button>
          </div>
          <div className="seg galaxy-quality" role="group" aria-label="画质">
            {(['high', 'low'] as const).map(q => (
              <button key={q} type="button" className={quality === q ? 'seg-btn on' : 'seg-btn'} aria-pressed={quality === q}
                onClick={() => setQuality(q)}>{q === 'high' ? '精细' : '流畅'}</button>
            ))}
          </div>
          <button type="button" className={refined ? 'filter on' : 'filter'} aria-pressed={refined}
            onClick={() => setRefinedGalaxy(!refined)}>星云精绘</button>
        </div>
        {loaded && m && (
          <div className="stat">{m.poetCount} 个作者分组 · {m.poemCount.toLocaleString()} 件真实作品</div>
        )}
        <button type="button" className="ui-hide-btn" onClick={toggleUI} title="隐藏全部界面以便截图 · 快捷键 H 恢复">
          隐藏界面 · H
        </button>
      </div>

      <div className="hud-bottom">
        <span className="hint" title="背景光丝与预留星位仅作视觉展示，不代表历史关系或未录入的作品">
          WASD 飞行 · 拖拽转向 · Q/E 滚转 · 滚轮调速 · F 全屏 · <b>搜索作品</b>观帖 · 背景星云与光丝仅作空间展示
        </span>
        <span className="speed">速度 ×{speed.toFixed(2)} · {(140 * speed).toFixed(0)} 单位/秒</span>
      </div>
    </>
  );
}
