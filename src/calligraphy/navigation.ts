import { getPoets } from '../data/load';
import { fetchPoetPoems } from '../data/poetPoemsLoader';
import { useStore } from '../state/store';
import { worksForArtist } from './catalog';

/** Restore a Work at its original author/orbit node without creating a duplicate star. */
export function openWork(workId: string): boolean {
  for (const poet of getPoets()) {
    const list = worksForArtist(poet.id);
    const poemIdx = list.findIndex(work => work.id === workId);
    if (poemIdx < 0) continue;
    const work = list[poemIdx];
    const state = useStore.getState();
    state.selectPoet(poet, { poemIdx, title: work.title, firstLine: work.title });
    state.lockPoem(poet.id, poemIdx);
    void fetchPoetPoems(poet.id);
    return true;
  }
  return false;
}
