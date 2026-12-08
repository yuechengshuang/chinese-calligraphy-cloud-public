export function AlbumNavigation({page,count,onChange,onStep=onChange,unit='page'}:{page:number;count:number;onChange:(page:number)=>void;onStep?:(page:number)=>void;unit?:'page'|'image'}) {
  if(count<2)return null;
  const name=unit==='image'?'图像':'册页',measure=unit==='image'?'幅':'页';
  return <nav aria-label={`${name}浏览`} className="seg" style={{flexShrink:0,flexWrap:'wrap',gap:4}}>
    {count<=6?Array.from({length:count},(_,index)=><button key={index} className={`seg-btn${page===index?' on':''}`} aria-current={page===index?'page':undefined} onClick={()=>onChange(index)}>第 {index+1} {measure}</button>):<>
      <button className="seg-btn" disabled={page===0} onClick={()=>onStep(page-1)}>上一{measure}</button>
      <label style={{display:'flex',alignItems:'center',gap:6}}>第 <select aria-label={`选择${name}`} value={page} onChange={event=>onChange(Number(event.target.value))} style={{font:'inherit',color:'inherit',background:'var(--ink)',border:'1px solid currentColor',borderRadius:4,padding:'6px 8px',minHeight:36}}>{Array.from({length:count},(_,index)=><option key={index} value={index}>{index+1}</option>)}</select> / {count} {measure}</label>
      <button className="seg-btn" disabled={page===count-1} onClick={()=>onStep(page+1)}>下一{measure}</button>
    </>}
  </nav>;
}
