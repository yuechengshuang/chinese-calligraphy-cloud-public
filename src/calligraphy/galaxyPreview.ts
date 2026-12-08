interface DisplayControls {
  showAllPoems:boolean;
  showGifts:boolean;
  toggleAllPoems:()=>void;
  toggleGifts:()=>void;
}

/** An explicit viewing entry only opens upstream display switches; rendering stays unchanged. */
export function applyGalaxyPreview(search:string,controls:DisplayControls) {
  if(new URLSearchParams(search).get('scene')!=='galaxy')return false;
  // Use the original actions, including its device gate; never override DPR, quality or shaders.
  if(!controls.showAllPoems)controls.toggleAllPoems();
  if(!controls.showGifts)controls.toggleGifts();
  return true;
}

export function photographicAppearance(search: string, development: boolean) {
  const params = new URLSearchParams(search);
  const look = params.get('look');
  return look === 'refined' || (look !== 'classic' && !(development && params.has('visual')));
}
