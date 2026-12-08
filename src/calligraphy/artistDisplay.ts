import type { Work } from './schema';

export function artistDisplay(work: Pick<Work, 'artist' | 'artistAttribution'>) {
  const prefix = work.artistAttribution === 'traditional' ? '传' : work.artistAttribution === 'attributed' ? '归于' : work.artistAttribution === 'disputed' ? '归属存疑：' : '';
  return prefix + work.artist;
}
