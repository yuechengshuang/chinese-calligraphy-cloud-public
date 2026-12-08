import { CopyButton } from "./CopyButton";
import { syncHash } from "../state/permalink";

// Copy a shareable permalink to the current poem / poet (#p=… / #a=…).
export function ShareButton() {
  return (
    <CopyButton
      text={() => {
        syncHash();
        return location.href;
      }}
      label="分享"
      successLabel="链接已复制 ✓"
      className="copy-btn share"
      title="复制可分享的链接（直接定位到这首诗 / 这位诗人）"
    />
  );
}
