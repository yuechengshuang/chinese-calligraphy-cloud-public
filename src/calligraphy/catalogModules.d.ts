declare module 'virtual:calligraphy-directory' {
  type Work = import('./schema').Work;

  export type CatalogEntry = Pick<Work, 'id' | 'title' | 'artist' | 'artistAttribution' | 'dynasty'
    | 'dateDisplay' | 'primaryStyle' | 'secondaryStyles' | 'alternateTitles' | 'styleTags'> & {
    cover: string | null;
    hasImages: boolean;
    hasSourcePlates?: true;
    shard: number;
  };

  export const entries: CatalogEntry[];
  export const artistsById: Readonly<Partial<Record<string, string>>>;
  export function loadWork(shard: number, id: string): Promise<unknown>;
}
