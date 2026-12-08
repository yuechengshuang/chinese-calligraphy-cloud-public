import {z} from 'zod';
import type {PoetRow} from '../data/load';
import type {GiftEdge} from '../data/contract';
const layout=z.object({id:z.string(),name:z.string(),dynasty:z.string(),poemCount:z.number().int().nonnegative(),clusterSize:z.number().nonnegative(),mergedInto:z.string().optional()});
export const visualSnapshotSchema=z.object({version:z.literal(1),source:z.object({commit:z.literal('771591fe53f1761976fc84c0f0f0beaedc402ff7'),license:z.literal('CC BY-NC 4.0')}),nodes:z.array(z.object({kind:z.literal('proxy'),pickable:z.literal(false),layout,landmark:z.boolean()})),edges:z.array(z.object({kind:z.literal('decorative'),from:z.string(),to:z.string(),weight:z.number().positive()}))});
export type VisualSnapshot=z.infer<typeof visualSnapshotSchema>;
export interface VisualPopulation {kind:'proxy'; rows:PoetRow[]; landmarks:ReadonlySet<string>; edges:GiftEdge[];}

/** Stable nested samples for evidence runs. Retain original per-cluster population and seed inputs. */
export function adaptVisualSnapshot(snapshot:VisualSnapshot,fraction=1):VisualPopulation {
  if (![0.25, 0.5, 1].includes(fraction)) throw new Error('Unsupported visual sample');
  const nodes=snapshot.nodes.filter((_,i)=>fraction>=1||i%Math.round(1/fraction)===0);
  const ids=new Set(nodes.map(n=>n.layout.id));
  return {kind:'proxy',rows:nodes.map(n=>n.layout),landmarks:new Set(nodes.filter(n=>n.landmark).map(n=>n.layout.id)),edges:snapshot.edges.filter(e=>ids.has(e.from)&&ids.has(e.to)).map(e=>[e.from,e.to,e.weight] as GiftEdge)};
}

let pending:Promise<VisualSnapshot>|undefined;
export function loadVisualSnapshot(){
  return pending??=(fetch('/data/visual/shiyun-layout.json').then(r=>{if(!r.ok)throw Error('星云背景暂时无法载入');return r.json();}).then(raw=>visualSnapshotSchema.parse(raw)).catch(e=>{pending=undefined;throw e;}));
}
