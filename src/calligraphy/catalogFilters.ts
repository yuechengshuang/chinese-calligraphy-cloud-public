import { dynasties, styles } from './schema';

export interface CatalogFilters {
  query: string;
  dynasty: string;
  style: string;
  imagesOnly: boolean;
  page: number;
}

export function readCatalogFilters(search: string, artist = ''): CatalogFilters {
  const params = new URLSearchParams(search);
  const dynasty = params.get('dynasty');
  const style = params.get('style');
  const page = Number(params.get('page'));
  return {
    query: params.get('q') ?? artist,
    dynasty: dynasties.find(value => value === dynasty) ?? '',
    style: styles.find(value => value === style) ?? '',
    imagesOnly: params.get('images') === '1',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function catalogListUrl(url: URL, filters: CatalogFilters) {
  const params = new URLSearchParams(url.search);
  params.set('view', 'catalog');
  // Artist deep links seed the search box. Once edited, the box owns that value.
  params.delete('a');
  for (const [key, value] of Object.entries({
    q: filters.query, dynasty: filters.dynasty, style: filters.style,
    images: filters.imagesOnly ? '1' : '', page: filters.page > 1 ? String(filters.page) : '',
  })) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return url.pathname + '?' + params;
}
