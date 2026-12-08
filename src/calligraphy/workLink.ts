export interface WorkPosition {
  witnessId: string | null;
  imageId: string | null;
}

export function workHash(id: string, position?: WorkPosition) {
  let hash = '#p=work:' + encodeURIComponent(id);
  if (position?.witnessId) hash += '&v=' + encodeURIComponent(position.witnessId);
  if (position?.imageId) hash += '&i=' + encodeURIComponent(position.imageId);
  return hash;
}

export function parseWorkHash(hash: string): { id: string; position?: WorkPosition } | null {
  const [target, ...fields] = hash.replace(/^#/, '').split('&');
  if (!target.startsWith('p=')) return null;
  try {
    const value = decodeURIComponent(target.slice(2));
    if (!value.startsWith('work:') || value.length === 5) return null;
    const params = new URLSearchParams(fields.join('&'));
    const witnessId = params.get('v') || null;
    const imageId = params.get('i') || null;
    const id = value.slice(5);
    return witnessId || imageId ? { id, position: { witnessId, imageId } } : { id };
  } catch {
    return null;
  }
}

export function readingUrl(base: string, id: string, position: WorkPosition) {
  const url = new URL(base);
  url.search = '?view=catalog';
  url.hash = workHash(id, position);
  return url.href;
}

/** Keep the selected galaxy appearance when navigating between the two views. */
export function viewPath(search: string, target: 'galaxy' | 'catalog', hash = '',
  filters?: { query: string; style: string | null; imagesOnly: boolean }) {
  const source = new URLSearchParams(search);
  const params = new URLSearchParams();
  if (target === 'catalog') params.set('view', 'catalog');
  if (source.get('scene') === 'galaxy') params.set('scene', 'galaxy');
  const look = source.get('look');
  if (look === 'refined' || look === 'classic') params.set('look', look);
  if (target === 'catalog' && filters) {
    if (filters.query) params.set('q', filters.query);
    if (filters.style) params.set('style', filters.style);
    if (filters.imagesOnly) params.set('images', '1');
  }
  return './' + (params.size ? '?' + params : '') + hash;
}

export function pulledWorkId(index: string) { return index.startsWith('work:') ? index.slice(5) : null; }
