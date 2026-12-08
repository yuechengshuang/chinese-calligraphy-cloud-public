import artistWorks from './artistWorks.json';
import type { PullForm, PulledPoem } from '../engine/engineApi';
import { create } from 'zustand';
import type { CatalogEntry } from 'virtual:calligraphy-directory';
import { artistDisplay } from './artistDisplay';
import { entries, workById } from './directory';

export { artistDisplay, workById };

const worksByArtist = new Map(
  Object.entries(artistWorks).map(([id, ids]) => [
    id, ids.flatMap(workId => {
      const entry = workById.get(workId);
      return entry ? [entry] : [];
    }),
  ]),
);
const noWorks: readonly CatalogEntry[] = [];
export const worksForArtist = (id: string): readonly CatalogEntry[] => worksByArtist.get(id) ?? noWorks;

export const STYLE_LABEL: Record<PullForm,string> = {wujue:'篆书',qijue:'隶书',wulu:'楷书',qilu:'行书',ziyou:'草书'};
export const useContent = create<{
  style: string|null;
  setStyle:(style:string|null)=>void;
  // null means no query; [] means an active search with no matching Works.
  searchWorkIds: string[]|null;
  setSearchWorkIds:(ids:string[]|null)=>void;
}>(set=>({style:null,setStyle:style=>set({style}),searchWorkIds:null,setSearchWorkIds:searchWorkIds=>set({searchWorkIds})}));
export { pulledWorkId } from './workLink';
export function workAtPoint(form: PullForm, pos: [number,number,number]): PulledPoem {
  const candidates=entries.filter(w=>w.primaryStyle===STYLE_LABEL[form]);
  const available=candidates.length?candidates:entries;
  let hash=2166136261;
  for(const c of pos.map(v=>Math.round(v)).join(','))hash=Math.imul(hash^c.charCodeAt(0),16777619);
  const work=available[(hash>>>0)%available.length];
  return {form,lines:[work.title,artistDisplay(work)],babelIndex:`work:${work.id}`,babelDigits:work.id.length,lushiIndex:null,valid:true,pos};
}
