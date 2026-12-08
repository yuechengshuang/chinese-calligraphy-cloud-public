import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../state/store';

type View = { position: THREE.Vector3; quaternion: THREE.Quaternion; freeMove: boolean };

/** Content navigation extension. Original fly/orbit equations still own all normal movement. */
export function useCameraReturn() {
  const {camera,gl}=useThree();
  const previous=useRef<View|null>(null),returning=useRef<View|null>(null);
  useEffect(()=>{
    const capture=():View=>({position:camera.position.clone(),quaternion:camera.quaternion.clone(),freeMove:useStore.getState().freeMove});
    const overview=capture();
    const unsub=useStore.subscribe((state,prev)=>{
      if(state.selectedPoet&&!prev.selectedPoet){previous.current=capture();returning.current=null;}
      if(!state.selectedPoet&&prev.selectedPoet&&previous.current){returning.current=previous.current;previous.current=null;}
    });
    const reset=()=>{useStore.getState().clearPoet();useStore.getState().setFlyTarget(null);returning.current=overview;previous.current=null;};
    const cancel=()=>{returning.current=null;};
    const key=(e:KeyboardEvent)=>{if(/^(Key[WASDQE]|Space|ShiftLeft|ShiftRight)$/.test(e.code))cancel();};
    window.addEventListener('calligraphy:overview',reset);
    window.addEventListener('keydown',key);
    gl.domElement.addEventListener('pointerdown',cancel);gl.domElement.addEventListener('wheel',cancel);
    const events=['shiyun:gesture-orbit','shiyun:gesture-zoom','shiyun:gesture-look','shiyun:gesture-fly'];
    for(const event of events)window.addEventListener(event,cancel);
    return()=>{unsub();window.removeEventListener('calligraphy:overview',reset);window.removeEventListener('keydown',key);gl.domElement.removeEventListener('pointerdown',cancel);gl.domElement.removeEventListener('wheel',cancel);for(const event of events)window.removeEventListener(event,cancel);};
  },[camera,gl]);
  return (dt:number)=>{
    const view=returning.current;if(!view)return false;
    const blend=1-Math.pow(.0015,dt);
    camera.position.lerp(view.position,blend);camera.quaternion.slerp(view.quaternion,blend);
    if(camera.position.distanceTo(view.position)<.1&&camera.quaternion.angleTo(view.quaternion)<.0001){
      camera.position.copy(view.position);camera.quaternion.copy(view.quaternion);returning.current=null;
      useStore.setState({freeMove:view.freeMove,flyTarget:null,lockPoetId:null,lockPoemIdx:null});
    }
    return true;
  };
}
