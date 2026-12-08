import type { WorkPosition } from './workLink';

const prefix = 'calligraphy:reading:v1:';

function validId(value: unknown) {
  return value === null || (typeof value === 'string' && value.length > 0);
}

export function readReadingPosition(workId: string): WorkPosition | undefined {
  try {
    const raw = localStorage.getItem(prefix + workId);
    if (!raw) return;
    const { witnessId, imageId } = JSON.parse(raw);
    if (validId(witnessId) && validId(imageId) && (witnessId || imageId)) {
      return { witnessId, imageId };
    }
  } catch { /* Storage may be blocked or contain an older, unreadable entry. */ }
}

export function rememberReadingPosition(workId: string, position: WorkPosition) {
  try {
    localStorage.setItem(prefix + workId, JSON.stringify(position));
  } catch { /* Navigation still works within the current session. */ }
}
