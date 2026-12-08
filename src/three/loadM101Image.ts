import { assetUrl } from '../lib/assetUrl';

let pending: Promise<HTMLImageElement | null> | undefined;

/** Share the decoded mosaic between startup and subsequent appearance changes. */
export function loadM101Image(): Promise<HTMLImageElement | null> {
  if (pending) return pending;

  const image = new Image();
  image.fetchPriority = 'high';
  image.src = assetUrl('/sky/m101.webp');
  pending = image.decode().then(() => image, () => {
    pending = undefined;
    return null;
  });
  return pending;
}
