import { setRefinedGalaxy } from "../calligraphy/galaxyAppearance";
import { useEffect, useRef, useState } from "react";
import { parseWorkHash, viewPath } from "../calligraphy/workLink";
import { createPortal } from "react-dom";
import { useStore } from "../state/store";
import { COARSE } from "../three/detectQuality";
import { hasCloudInbox, submitFeedback } from "../state/feedback";
import { ShiyiViewer } from "./ShiyiViewer";
import { replayOnboarding } from "./Onboarding";
import { pulledWorkId, workById } from "../calligraphy/catalog";

// in-page feedback box (collapsed → a single button; expanded → a textarea). Stored locally + (if
// VITE_FEEDBACK_ENDPOINT is set) POSTed to the server inbox, which the owner reads via the token GET.
// See state/feedback.ts. (The 5-tap-on-logo gesture now opens the developer tool, not a feedback viewer.)
function FeedbackBox() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  if (!open) {
    return (
      <button className="set-feedback-open" onClick={() => setOpen(true)}>反馈 · 提个建议或报个 bug</button>
    );
  }
  return (
    <div className="set-feedback">
      <textarea
        className="set-feedback-input"
        placeholder="有什么想法、发现的问题或建议？写在这里…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={2000}
        spellCheck={false}
      />
      <div className="set-feedback-privacy">
        {hasCloudInbox
          ? "反馈正文会发送到本站配置的反馈服务，仅保存正文与接收时间；请勿填写手机号、证件、住址等个人信息。"
          : "当前反馈仅保存在此浏览器；请勿填写手机号、证件、住址等个人信息。"}
      </div>
      <div className="set-feedback-act">
        <button className="set-feedback-cancel" onClick={() => { setOpen(false); setText(""); setSent(false); }}>收起</button>
        <button
          className="set-feedback-send"
          disabled={!text.trim()}
          onClick={() => {
            if (submitFeedback(text)) {
              setText("");
              setSent(true);
              setTimeout(() => setSent(false), 2200);
            }
          }}
        >
          {sent ? "已保存 ✓" : hasCloudInbox ? "保存并尝试发送" : "保存到此浏览器"}
        </button>
      </div>
      {sent && <div className="set-feedback-ok">反馈已保存在此浏览器；未配置服务时不会发送给项目维护者。</div>}
    </div>
  );
}

// 开源致谢 — 诗云站在这些开源项目的肩上。点「开源致谢」弹出,逐一致谢渲染/工具链/语料,附链接与许可。
const CREDITS: { group: string; items: { name: string; url: string; note: string; lic: string }[] }[] = [
  {
    group: "渲染 · 前端",
    items: [
      { name: "three.js", url: "https://threejs.org", note: "WebGL 星空渲染", lic: "MIT" },
      { name: "@react-three/fiber", url: "https://github.com/pmndrs/react-three-fiber", note: "React × three.js 渲染器", lic: "MIT" },
      { name: "@react-three/drei", url: "https://github.com/pmndrs/drei", note: "R3F 辅助组件", lic: "MIT" },
      { name: "@react-three/postprocessing", url: "https://github.com/pmndrs/react-postprocessing", note: "UnrealBloom 辉光后期", lic: "MIT" },
      { name: "React", url: "https://react.dev", note: "界面框架", lic: "MIT" },
      { name: "Zustand", url: "https://github.com/pmndrs/zustand", note: "状态管理", lic: "MIT" },
    ],
  },
  {
    group: "构建 · 工具链",
    items: [
      { name: "Vite", url: "https://vitejs.dev", note: "构建 / 开发服务器", lic: "MIT" },
      { name: "TypeScript", url: "https://www.typescriptlang.org", note: "类型系统", lic: "Apache-2.0" },
      { name: "Vitest", url: "https://vitest.dev", note: "引擎往返测试", lic: "MIT" },
      { name: "opencc-js", url: "https://github.com/nk2028/opencc-js", note: "繁简转换 · 平水韵构建", lic: "MIT" },
      { name: "pinyin-pro", url: "https://github.com/zh-lx/pinyin-pro", note: "拼音 / 声调 · 格律构建", lic: "MIT" },
    ],
  },
  {
    group: "书法内容 · 数据",
    items: [
      { name: "Wikimedia Commons", url: "https://commons.wikimedia.org", note: "已逐文件记录许可的书法图像；未核验图像保持占位", lic: "各文件许可" },
      { name: "Cohenjikan/shiyun", url: "https://github.com/Cohenjikan/shiyun", note: "本项目直接使用的原渲染、交互与界面母版", lic: "PolyForm Noncommercial 1.0.0" },
    ],
  },
];

function Credits() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="set-link" onClick={() => setOpen(true)}>开源致谢</button>
      {open && createPortal((
        <div className="credits-overlay" onClick={() => setOpen(false)}>
          <div className="credits-card" onClick={(e) => e.stopPropagation()}>
            <div className="credits-head">
              <span>开源致谢 · 站在巨人的肩上</span>
              <button className="set-close" onClick={() => setOpen(false)} aria-label="关闭">×</button>
            </div>
            <p className="credits-intro">中国书法云直接派生自 Cohenjikan/shiyun；原渲染与交互归上游作者。</p>
            {CREDITS.map((g) => (
              <div key={g.group} className="credits-group">
                <div className="credits-gtitle">{g.group}</div>
                <ul className="credits-list">
                  {g.items.map((it) => (
                    <li key={it.name}>
                      <a href={it.url} target="_blank" rel="noopener noreferrer">{it.name}</a>
                      <span className="credits-note">{it.note}</span>
                      <span className="credits-lic">{it.lic}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="credits-foot">
              Required Notice: Copyright © 2026 Cohenjikan — 诗云 / Poetry Cloud · https://github.com/Cohenjikan/shiyun · 上游软件许可：https://polyformproject.org/licenses/noncommercial/1.0.0
            </p>
            <section className="credits-legal" aria-label="资料与隐私说明">
              <div className="credits-legal-title">资料与使用说明</div>
              <details open><summary>作品与图像</summary><p>作品概念与传世版本分别记录。作者归属、年代及版本可能存在争议，具体资料与图片许可见作品详情。未核实的图像保留占位。</p></details>
              <details><summary>星图中的 M101</summary><p>星盘纹理来自 ESA 与 NASA 的 M101 合成观测影像。处理：Davide De Martin（ESA/Hubble）；地面影像：CFHT / J.-C. Cuillandre / Coelum 和 NOAO / AURA / NSF。本网站缩小影像、淡化边缘，并按影像采样生成示意性的立体星尘。书法星位是导航坐标。</p>
                <p><a href="https://esahubble.org/images/heic0602a/">原图及完整署名</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p></details>
              <details><summary>本地记录与反馈</summary><p>探索记录保存在当前浏览器，清理站点数据会删除记录。当前页面会说明反馈是否仅保存在本机。探索纪念不代表作品所有权或著作权。</p></details>
              <details><summary>软件来源</summary><p>中国书法云派生自 Cohenjikan/shiyun，保留原版空间渲染与交互。原作者不是本派生网站的运营者。软件遵循 PolyForm Noncommercial 1.0.0，图片依各自许可使用。</p></details>
              <div className="credits-legal-contact"><a href="https://chinese--calligraphy-animation.pages.dev/" target="_blank" rel="noopener noreferrer">本项目问题反馈与资料更正</a></div>
            </section>
          </div>
        </div>
      ), document.body)}
    </>
  );
}

// 诗云设置 menu — collects the 指引 / 行星 / 赠诗 / 引力 controls (moved out of the HUD top bar). Opened by
// the HUD 更多 button. 赠诗漫游 stays a separate panel (it only shows when 赠诗 is on). 恢复默认 = the
// app defaults (指引 一次性·优化·10s; 行星 关; 赠诗 关; 引力 开).
const GUIDE_MODES = [
  ["off", "不显示"],
  ["flash", "一次性"],
  ["hold", "常驻"],
] as const;

const GUIDE_STYLES = [
  ["plane", "平面坐标"],
  ["line", "直线(旧版)"],
] as const;

export function SettingsMenu() {
  const open = useStore((s) => s.settingsOpen);
  const toggleSettings = useStore((s) => s.toggleSettings);
  const guideMode = useStore((s) => s.guideMode);
  const setGuideMode = useStore((s) => s.setGuideMode);
  const guideCoverage = useStore((s) => s.guideCoverage);
  const setGuideCoverage = useStore((s) => s.setGuideCoverage);
  const guideSeconds = useStore((s) => s.guideSeconds);
  const setGuideSeconds = useStore((s) => s.setGuideSeconds);
  const guideBrightness = useStore((s) => s.guideBrightness);
  const setGuideBrightness = useStore((s) => s.setGuideBrightness);
  const guideStyle = useStore((s) => s.guideStyle);
  const setGuideStyle = useStore((s) => s.setGuideStyle);
  const resetGuide = useStore((s) => s.resetGuide);
  const refinedGalaxy = useStore(s => s.refinedGalaxy);
  const showAllPoems = useStore((s) => s.showAllPoems);
  const toggleAllPoems = useStore((s) => s.toggleAllPoems);
  const showGifts = useStore((s) => s.showGifts);
  const toggleGifts = useStore((s) => s.toggleGifts);
  const gravity = useStore((s) => s.gravity);
  const toggleGravity = useStore((s) => s.toggleGravity);
  const freeMove = useStore((s) => s.freeMove);
  const setFreeMove = useStore((s) => s.setFreeMove);
  const gestureEnabled = useStore((s) => s.gestureEnabled);
  const setGestureEnabled = useStore((s) => s.setGestureEnabled);
  const gestureFps = useStore((s) => s.gestureFps);
  const setGestureFps = useStore((s) => s.setGestureFps);
  const gestureBackend = useStore((s) => s.gestureBackend);
  const setGestureBackend = useStore((s) => s.setGestureBackend);
  const allowRandomPoem = useStore((s) => s.allowRandomPoem);
  const toggleRandomPoem = useStore((s) => s.toggleRandomPoem);
  const meteorsOn = useStore((s) => s.meteorsOn);
  const toggleMeteors = useStore((s) => s.toggleMeteors);
  const shiyiCount = useStore((s) => s.shiyi.filter(e => workById.has(pulledWorkId(e.index) ?? "")).length);
  const openShiyi = useStore((s) => s.setShiyiOpen);
  const myClaimsCount = useStore((s) => s.myClaims.length);
  const openMyClaims = useStore((s) => s.setMyClaimsOpen);

  // DRAGGABLE (item 2): default below the top bar + left of the right-side panels (诗人/诗 panels), so it
  // never traps behind them — drag the header to move it anywhere and watch the effect live.
  // clamp the initial position into the viewport (a 360px default sits off-screen on a phone). On mobile
  // the responsive CSS overrides this into a bottom sheet via !important, so the inline x/y only matter on
  // desktop / tablet widths — but keep it on-screen there too.
  const [pos, setPos] = useState(() => ({
    x: Math.max(4, Math.min(360, (typeof window !== "undefined" ? window.innerWidth : 1200) - 312)),
    y: 56,
  }));
  const dragRef = useRef<{ ox: number; oy: number } | null>(null);
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      setPos({ x: Math.max(4, e.clientX - dragRef.current.ox), y: Math.max(4, e.clientY - dragRef.current.oy) });
    };
    const onUp = () => (dragRef.current = null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  if (!open) return null;

  const guideDefault = guideMode === "flash" && guideCoverage === "optimized" && guideSeconds === 10 && guideBrightness === 0.7 && guideStyle === "plane";
  const freeMoveDefault = !COARSE; // 触屏默认锁定整体,电脑默认自由移动
  const allDefault = guideDefault && refinedGalaxy && !showAllPoems && !showGifts && gravity && !allowRandomPoem && freeMove === freeMoveDefault && meteorsOn && !gestureEnabled && gestureFps === "balanced" && gestureBackend === "cpu";
  const resetAll = () => {
    resetGuide();
    setRefinedGalaxy(true);
    if (showAllPoems) toggleAllPoems();
    if (showGifts) toggleGifts();
    if (!gravity) toggleGravity();
    if (allowRandomPoem) toggleRandomPoem();
    if (freeMove !== freeMoveDefault) setFreeMove(freeMoveDefault);
    if (gestureEnabled) setGestureEnabled(false);
    if (gestureFps !== "balanced") setGestureFps("balanced");
    if (gestureBackend !== "cpu") setGestureBackend("cpu");
    if (!meteorsOn) toggleMeteors();
  };

  return (
    <div className="settings" style={{ left: pos.x, top: pos.y, right: "auto" }}>
      <div
        className="set-head drag"
        onPointerDown={(e) => {
          if (COARSE) return; // dragging is a no-op on the CSS-pinned mobile sheet → don't arm it
          dragRef.current = { ox: e.clientX - pos.x, oy: e.clientY - pos.y };
        }}
      >
        <span>更多 ⠿</span>
        <button className="set-close" onClick={toggleSettings} title="关闭">×</button>
      </div>

      <div className="set-group">
        <div className="set-label">行星指引线</div>
        <div className="set-row">
          <span className="set-sub">显示</span>
          <div className="seg">
            {GUIDE_MODES.map(([m, l]) => (
              <button key={m} className={guideMode === m ? "seg-btn on" : "seg-btn"} onClick={() => setGuideMode(m)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="set-row">
          <span className="set-sub">样式</span>
          <div className="seg">
            {GUIDE_STYLES.map(([s, l]) => (
              <button
                key={s}
                className={guideStyle === s ? "seg-btn on" : "seg-btn"}
                onClick={() => setGuideStyle(s)}
                disabled={guideMode === "off"}
                title={s === "plane" ? "平面坐标式:两段折线(平面段+垂直段)+ 赤道参考环,更易读" : "直线·旧版:从书法家直射每件作品的光束"}
              >{l}</button>
            ))}
          </div>
        </div>
        <div className="set-row">
          <span className="set-sub">覆盖</span>
          <div className="seg">
            <button className={guideCoverage === "all" ? "seg-btn on" : "seg-btn"} onClick={() => setGuideCoverage("all")} title="每件作品都连线">全部</button>
            <button className={guideCoverage === "optimized" ? "seg-btn on" : "seg-btn"} onClick={() => setGuideCoverage("optimized")} title="数量很大时跨全段采样,更流畅">优化</button>
          </div>
        </div>
        <div className="set-row">
          <span className="set-sub">时长</span>
          <input
            type="range"
            min={2}
            max={60}
            step={1}
            value={guideSeconds}
            disabled={guideMode !== "flash"}
            onChange={(e) => setGuideSeconds(Number(e.target.value))}
            className="set-slider"
          />
          <span className="set-val">{guideMode === "flash" ? `${guideSeconds}s` : guideMode === "hold" ? "常驻" : "—"}</span>
        </div>
        <div className="set-row">
          <span className="set-sub">亮度</span>
          <input
            type="range"
            min={0.2}
            max={2}
            step={0.05}
            value={guideBrightness}
            disabled={guideMode === "off"}
            onChange={(e) => setGuideBrightness(Number(e.target.value))}
            className="set-slider"
          />
          <span className="set-val">{guideBrightness.toFixed(2)}×</span>
        </div>
        <button className="set-reset" onClick={resetGuide} disabled={guideDefault}>指引恢复默认</button>
      </div>

      <div className="set-group">
        <div className="set-label">显示层</div>
        <label className="set-toggle">
          <input type="checkbox" checked={refinedGalaxy} onChange={(e) => setRefinedGalaxy(e.target.checked)} />
          星云精绘 · M101 深空影像与立体星尘
        </label>
        <label className="set-toggle" >
          <input
            type="checkbox"
            checked={showAllPoems}
            onChange={toggleAllPoems}
          />
          星云细节 · 显示全部内容星与背景粒子（高性能设备）
        </label>
        <label className="set-toggle">
          <input type="checkbox" checked={showGifts} onChange={toggleGifts} />
          装饰光丝 · 不代表书法家的历史关系
        </label>
        <label className="set-toggle">
          <input type="checkbox" checked={gravity} onChange={toggleGravity} />
          引力 · 摄像机随星系自转,恒星好点选
        </label>
        <label className="set-toggle">
          <input type="checkbox" checked={meteorsOn} onChange={toggleMeteors} />
          流星 · 认领化作流星划过银河（今日认领更耀眼,仅作纪念、不可反查）
        </label>
      </div>

      <div className="set-group">
        <div className="set-label">漫游 · 交互</div>
        <label className="set-toggle">
          <input type="checkbox" checked={freeMove} onChange={() => setFreeMove(!freeMove)} />
          自由移动 · {COARSE ? "双指飞行漫游" : "WASD 飞行漫游"}（关闭则锁定宇宙整体:{COARSE ? "双指缩放 / 单指转角度" : "拖动转角度 / 滚轮缩放"},点书法家或作品换锁定目标）
        </label>
        <label className="set-toggle gesture-setting">
          <input type="checkbox" checked={gestureEnabled} onChange={() => setGestureEnabled(!gestureEnabled)} />
          <span>
            手势控制 · 展会演示（手动开启摄像头）
            <small>{freeMove
              ? "WASD:捏合轻点选中准心 · 捏住拖动环顾 · 捏住前后推拉飞行 · ✌️ 随机书法家 · 👍 随机作品"
              : "中心锁定:张手移动光标 · 捏合轻点选中 · 捏住拖动旋转 · 捏住前后推拉缩放 · ✌️ 随机书法家 · 👍 随机作品"}</small>
          </span>
        </label>
        <div className="set-row gesture-fps-setting">
          <span className="set-sub">识别负载</span>
          <div className="seg">
            {(["eco", "balanced", "smooth"] as const).map((mode) => (
              <button
                key={mode}
                className={gestureFps === mode ? "seg-btn on" : "seg-btn"}
                onClick={() => setGestureFps(mode)}
              >{mode === "eco" ? "低占用" : mode === "balanced" ? "均衡" : "高响应"}</button>
            ))}
          </div>
          <span className="set-val">≤ {gestureFps === "eco" ? "15" : gestureFps === "balanced" ? "24" : "30"} FPS</span>
        </div>
        <div className="set-row gesture-fps-setting">
          <span className="set-sub">识别后端</span>
          <div className="seg">
            {(["cpu", "gpu"] as const).map((backend) => (
              <button
                key={backend}
                className={gestureBackend === backend ? "seg-btn on" : "seg-btn"}
                onClick={() => setGestureBackend(backend)}
              >{backend === "cpu" ? "CPU · 稳定" : "GPU · 实验"}</button>
            ))}
          </div>
          <span className="set-val">{gestureBackend === "cpu" ? "默认" : "自动回退"}</span>
        </div>
        <div className="gesture-fps-note">
          {gestureFps === "eco"
            ? "摄像头 15 FPS、识别最多 15 FPS;适合弱设备,光标靠 60 Hz 补帧保持平滑。"
            : gestureFps === "balanced"
              ? "摄像头 24 FPS、识别尽量跟满;默认档。实际识别帧率受单帧推理耗时限制,显示在手势状态框。"
              : "摄像头 30 FPS、识别尽量跟满;单帧推理快的机器上更跟手。"}
          {gestureBackend === "gpu" ? " GPU 后端在部分显卡驱动上检测分数偏低,若状态框长期「未检测到手」请切回 CPU。" : ""}
        </div>
        <label className="set-toggle">
          <input type="checkbox" checked={allowRandomPoem} onChange={toggleRandomPoem} />
          发现随机作品 · 点虚空发现目录中的书法作品（不会生成虚构作品）
        </label>
        <button className="set-feedback-open" onClick={() => { toggleSettings(); replayOnboarding(); }}>
          重看新手引导
        </button>
      </div>

      <button className="set-reset wide" onClick={resetAll} disabled={allDefault}>全部恢复默认</button>

      {/* 拾遗 — 从虚空捞起的诗的私人收藏 (仅本机) */}
      <div className="set-group">
        <div className="set-label">拾遗</div>
        <button className="set-feedback-open" onClick={() => openShiyi(true)}>
          {shiyiCount > 0 ? `拾遗 — 我发现的作品 · ${shiyiCount} 件` : "拾遗 — 我发现的作品"}
        </button>
      </div>

      {/* 我的认领 — 我的探索纪念 (仅本机的纪念册;全站编号在服务器永久) */}
      <div className="set-group">
        <div className="set-label">我的认领</div>
        <button className="set-feedback-open" onClick={() => openMyClaims(true)}>
          {myClaimsCount > 0 ? `我的认领 — 我的探索纪念 · ${myClaimsCount} 件` : "我的认领 — 我的探索纪念"}
        </button>
      </div>

      {/* 关于 + 页内反馈 (at the very bottom of 更多) */}
      <div className="set-group">
        <div className="set-label">关于 · 反馈</div>
        <div className="set-links">
          <a className="set-link" href={viewPath(location.search, "catalog", parseWorkHash(location.hash) || location.hash.startsWith("#a=") ? location.hash : "")}>作品目录 ↗</a>
          <a className="set-link" href="https://cohenjikan.com" target="_blank" rel="noopener noreferrer">原版作者 ↗</a>
          <a className="set-link" href="https://chinese--calligraphy-animation.pages.dev/" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
          <Credits />
        </div>
        <FeedbackBox />
      </div>

      {/* the 拾遗 revisit overlay — rendered while the 更多 menu stays open behind it (mirrors Credits) */}
      <ShiyiViewer />
    </div>
  );
}
