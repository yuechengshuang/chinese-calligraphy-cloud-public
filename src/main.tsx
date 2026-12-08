import React, { lazy, Suspense, useCallback, useState, type ReactNode } from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";
import { photographicAppearance } from "./calligraphy/galaxyPreview";
import { loadM101Image } from "./three/loadM101Image";

const App = lazy(() => import("./App"));
const CatalogPage = lazy(() => import("./calligraphy/CatalogPage"));

declare global {
  interface Window {
    __SHIYUN_UNSUPPORTED__?: boolean;
  }
}

function supportsGalaxy() {
  try {
    // The current Three.js renderer requires WebGL 2. Release the probe before Canvas mounts.
    const context = document.createElement("canvas").getContext("webgl2");
    if (!context) return false;
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class ViewBoundary extends React.Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function GalaxyView() {
  const [contextLost, setContextLost] = useState(false);
  const onContextLost = useCallback(() => setContextLost(true), []);
  if (contextLost) return <CatalogPage reason="context" />;
  return <ViewBoundary fallback={<CatalogPage reason="renderer" />}><App onContextLost={onContextLost} /></ViewBoundary>;
}

function LoadingView({ failed = false }: { failed?: boolean }) {
  return (
    <div className="loading-screen" role={failed ? "alert" : "status"}>
      <div className="ls-title">中国书法云</div>
      {failed
        ? <><div className="ls-sub">页面资源载入失败，请重新载入。</div><button className="retry-btn big" onClick={() => location.reload()}>重新载入</button></>
        : <div className="ls-sub">正在载入…</div>}
    </div>
  );
}

if (!window.__SHIYUN_UNSUPPORTED__) {
  const requestedCatalog = new URLSearchParams(location.search).get("view") === "catalog";
  const useGalaxy = !requestedCatalog && supportsGalaxy();
  if (useGalaxy && photographicAppearance(location.search, import.meta.env.DEV)) void loadM101Image();
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <ViewBoundary fallback={<LoadingView failed />}>
        <Suspense fallback={<LoadingView />}>
          {useGalaxy
            ? <GalaxyView />
            : <CatalogPage reason={requestedCatalog ? undefined : "webgl"} />}
        </Suspense>
      </ViewBoundary>
    </React.StrictMode>,
  );
}
