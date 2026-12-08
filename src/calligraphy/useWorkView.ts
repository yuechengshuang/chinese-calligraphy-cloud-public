import {useMemo} from 'react';
import {readReadingPosition, rememberReadingPosition} from './readingPosition';
import {create} from 'zustand';
import {useShallow} from 'zustand/react/shallow';
import {validFocus, type ImageFocus} from './imageFocus';
import {clampImageZoom} from './imageZoom';
import type {Work} from './schema';
import type {WorkPosition} from './workLink';

export interface ReadingView extends WorkPosition {
  zoom: number;
  whole?: boolean;
  focus?: ImageFocus|null;
  resetKey?: number;
}

// The content sheet and cinema render separate components for the same Work.
// Share stable content IDs so changing frames preserves the chosen page/version.
export const useWorkViewStore=create<{
  views: Record<string,ReadingView>;
  setView: (id:string,view:ReadingView)=>void;
}>(set=>({views:{},setView:(id,view)=>set(state=>({views:{...state.views,[id]:view}}))}));

export function openLinkedReadingPosition(id: string, position?: WorkPosition) {
  if (!position) return;
  const state = useWorkViewStore.getState();
  state.setView(id, { ...position, zoom: 1, resetKey: (state.views[id]?.resetKey ?? 0) + 1 });
}

export function resolveReadingView(work:Work,saved?:ReadingView) {
  const version=Math.max(0,work.witnesses.findIndex(w=>w.id===saved?.witnessId));
  const witness=work.witnesses[version];
  const images=witness?witness.imageSources:work.imageSources;
  const sameWitness=(witness?.id??null)===(saved?.witnessId??null);
  const found=sameWitness?images.findIndex(image=>image.id===saved?.imageId):-1;
  const zoom=found>=0&&sameWitness?clampImageZoom(saved?.zoom??1):1;
  const page=found>=0?found:Math.max(0,images.findIndex(image=>image.id===witness?.preferredImageId));
  const whole=found>=0&&saved?.whole===true;
  return {version,witness,images,page,image:images[page],zoom,whole};
}

export function useWorkView(work:Work) {
  // Pan updates do not re-render the content sheet (or the universe) on every scroll event.
  const saved=useWorkViewStore(useShallow(state=>{
    const view=state.views[work.id];
    return view?{witnessId:view.witnessId,imageId:view.imageId,zoom:view.zoom,whole:view.whole,resetKey:view.resetKey??0}:undefined;
  }));
  const setView=useWorkViewStore(state=>state.setView);
  const bookmark = useMemo(() => {
    const position = readReadingPosition(work.id);
    return position ? { ...position, zoom: 1 } : undefined;
  }, [work.id]);
  const view=resolveReadingView(work,saved ?? bookmark);
  const witnessId=view.witness?.id??null,imageId=view.image?.id??null;
  const current=()=>{
    const stored=useWorkViewStore.getState().views[work.id];
    return stored?.witnessId===witnessId&&stored.imageId===imageId?stored:undefined;
  };
  return {
    ...view,
    resetKey:saved?.resetKey??0,
    getFocus:()=>validFocus(current()?.focus),
    saveFocus(focus:ImageFocus) {
      const stored=useWorkViewStore.getState().views[work.id];
      if ((stored?.resetKey ?? 0) !== (saved?.resetKey ?? 0)) return;
      const different = stored && (stored.witnessId !== witnessId || stored.imageId !== imageId);
      // A stale link may be normalized by the frame that resolved it. A departing image must
      // never overwrite a newer selection made while that frame was still mounted.
      if (different && (stored.witnessId !== saved?.witnessId || stored.imageId !== saved?.imageId)) return;
      const next=validFocus(focus);
      if(!next||(!different&&stored?.focus?.x===next.x&&stored.focus.y===next.y))return;
      setView(work.id,{...stored,witnessId,imageId,
        zoom:different ? view.zoom : stored?.zoom ?? view.zoom,whole:different ? view.whole : stored?.whole,focus:next});
    },
    setVersion(index:number) {
      if(!Number.isInteger(index))return;
      const witness=work.witnesses[index];
      if(!witness||witness.id===witnessId)return;
      const images=witness?witness.imageSources:work.imageSources;
      const first=images.find(image=>image.id===witness?.preferredImageId)??images[0];
      const position = { witnessId: witness.id, imageId: first?.id ?? null };
      rememberReadingPosition(work.id, position);
      setView(work.id,{...position,zoom:1});
    },
    setPage(index:number) {
      if(!Number.isInteger(index))return;
      const next=view.images[index];
      if(!next||next.id===imageId)return;
      const position = { witnessId, imageId: next.id };
      rememberReadingPosition(work.id, position);
      setView(work.id,{...position,zoom:1,whole:view.whole});
    },
    toggleWhole() {
      if (!imageId) return;
      const stored=current();
      setView(work.id,{...stored,witnessId,imageId,zoom:stored?.zoom??view.zoom,whole:!stored?.whole});
    },
    openDetailAt(focus:ImageFocus) {
      const stored=current(), target=validFocus(focus);
      if (!imageId || !stored?.whole || !target) return;
      setView(work.id,{...stored,whole:false,zoom:Math.max(2,clampImageZoom(stored.zoom)),
        focus:target,resetKey:(stored.resetKey??0)+1});
    },
    setZoom(zoom:number) {
      setView(work.id,{...current(),witnessId,imageId,zoom:clampImageZoom(zoom)});
    },
    resetView() {
      setView(work.id,{witnessId,imageId,zoom:1,focus:null,resetKey:(current()?.resetKey??0)+1});
    },
  };
}
