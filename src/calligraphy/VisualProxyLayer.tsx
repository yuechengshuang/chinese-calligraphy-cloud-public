import {useEffect,useState} from 'react';
import {useStore} from '../state/store';
import {PoetStars} from '../three/PoetStars';
import {PoemOrbits} from '../three/PoemOrbits';
import {GiftLines} from '../three/GiftLines';
import {adaptVisualSnapshot,loadVisualSnapshot,type VisualPopulation} from './visualProxy';

// Comparison controls are development-only. Real catalogue and search never consume this snapshot.
const mode=import.meta.env.DEV?new URLSearchParams(location.search).get('visual'):null;
export function VisualProxyLayer(){
  const photographic = useStore(s => s.refinedGalaxy);
  const needsPopulation = useStore(s => !s.refinedGalaxy || s.showGifts);
  const [population,setPopulation]=useState<VisualPopulation|null>(null);
  const [error,setError]=useState(false);
  useEffect(()=>{
    if(mode==='real' || !needsPopulation || population)return;
    let alive=true;
    loadVisualSnapshot().then(snapshot=>{if(alive)setPopulation(adaptVisualSnapshot(snapshot,mode==='quarter'?.25:mode==='half'?.5:1));}).catch(()=>{if(alive)setError(true);});
    return()=>{alive=false;};
  },[needsPopulation,population]);
  useEffect(()=>{if(error)window.dispatchEvent(new CustomEvent('calligraphy:background-error'));},[error]);
  if(!population)return null;
  return <group name="visual-proxies" userData={{kind:'proxy',pickable:false}}>
    {!photographic && <PoetStars population={population}/>}
    {!photographic && <PoemOrbits population={population}/>}
    <GiftLines population={population}/>
  </group>;
}
