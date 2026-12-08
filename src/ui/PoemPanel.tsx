import { useStore } from '../state/store';
import { useSheet } from './useSheet';
import { pulledWorkId, workById } from '../calligraphy/catalog';
import WorkDetails from '../calligraphy/WorkDetails';
export function PoemPanel() {
  const selected=useStore(s=>s.selected),close=useStore(s=>s.clearSelection),cinema=useStore(s=>s.toggleCinema);
  const sheet=useSheet(selected?.babelIndex??null);
  const id=selected?pulledWorkId(selected.babelIndex):null,work=id?workById.get(id):undefined;
  if(!work)return null;
  if(sheet.collapsed)return <div className="sheet-peek" onClick={sheet.expand}><span className="peek-label">{work.title}</span><span className="peek-sub">{work.artist} · {work.primaryStyle}</span><span className="peek-cue">▲ 展开</span><button className="peek-x" onClick={e=>{e.stopPropagation();close();}} aria-label="关闭">×</button></div>;
  return <div className="poem-panel">{sheet.mobile&&<button className="peek-collapse" onClick={sheet.collapse}>▾ 收起到底部</button>}<button className="panel-close" onClick={close} aria-label="关闭">×</button><WorkDetails id={work.id}/><div className="poem-foot"><button className="cinema-btn" onClick={cinema}>观帖 · 留影</button></div></div>;
}
