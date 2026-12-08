import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { viewMetadata } from './viewMetadata';
import { artistDisplay } from './artistDisplay';
import { ImageViewport } from './ImageViewport';
import { AlbumNavigation } from './AlbumNavigation';
import { ImageOverview } from './ImageOverview';
import { SourcePdfViewer } from './SourcePdfViewer';
import { CopyButton } from '../ui/CopyButton';
import { readingUrl } from './workLink';
import { useWorkView } from './useWorkView';
import { MIN_IMAGE_ZOOM, MAX_IMAGE_ZOOM } from './imageZoom';
import type { ImageSource, Work } from './schema';

const FORM_LABEL:Record<Work['form'],string>={handscroll:'手卷',hanging_scroll:'立轴',album:'册页',stele:'碑刻',rubbing:'拓本',couplet:'对联',screen:'屏条',misc:'其他'};

// Content-only viewer. The upstream scene, sheet and cinema frame own their layout.
export function WorkContent({work,framed=false,showTitle=true}: {work:Work; framed?:boolean; showTitle?:boolean}) {
  const {version,setVersion,page,setPage,zoom,setZoom,whole,toggleWhole,openDetailAt,witness,images,image,getFocus,saveFocus,resetKey,resetView}=useWorkView(work);
  const [error,setError]=useState(false);
  const contentRef=useRef<HTMLDivElement>(null);
  const sourceHeadingId = useId();
  const readAhead = useRef<{ page: ImageSource; nextUrl: string } | null>(null);
  const restoreImageFocus = useRef(false);
  const [overview,setOverview]=useState(false);
  useLayoutEffect(() => {
    if (!restoreImageFocus.current || overview) return;
    const target = contentRef.current?.querySelector<HTMLElement>(
      error ? '[data-image-unavailable] .retry-btn' : '[data-image-viewport], [data-image-unavailable]',
    );
    if (!target) return;
    target.focus({ preventScroll: true });
    restoreImageFocus.current = false;
  }, [error, image?.id, overview, witness?.id]);
  const overviewButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>setOverview(false),[work.id,witness?.id]);
  const [native,setNative]=useState<{id:string;zoom:number|null}|null>(null);
  const onNativeZoom=useCallback((id:string,zoom:number|null)=>setNative(previous=>previous?.id===id&&previous.zoom===zoom?previous:{id,zoom}),[]);
  const nativeZoom=native?.id===image?.id?native?.zoom:null;
  useEffect(()=>setError(false),[work.id,witness?.id,image?.id]);
  const kept=useStore(s=>s.shiyi.some(entry=>entry.index===`work:${work.id}`));
  const form=witness?.form??work.form;
  const views=witness?.imageSequence==='views';
  const scroll=form==='handscroll'&&!views;
  const overviewUnit = form === 'screen' ? 'screen' : views ? 'image' : 'page';
  const overviewLabel = overviewUnit === 'screen' ? '屏条总览' : overviewUnit === 'page' ? '册页总览' : '图像总览';
  const showOverview = overview && images.length > 1;

  function changePage(next: number, sequential = false) {
    const destination = images[next];
    const direction = next - page;
    const neighbor = sequential && Math.abs(direction) === 1 ? images[next + direction] : undefined;
    readAhead.current = destination?.url && neighbor?.url && destination.url !== neighbor.url
      ? { page: destination, nextUrl: neighbor.url } : null;
    setPage(next);
    setError(false);
    setOverview(false);
  }

  const metadata=viewMetadata(work,witness,image);
  const attribution = witness?.artist
    ? artistDisplay({ artist: witness.artist, artistAttribution: witness.artistAttribution })
    : artistDisplay(work);
  const date = witness?.artist ? witness.dateDisplay : work.dateDisplay;
  const onlineImage = image?.type === 'remote';
  const sources = witness?.sources ?? work.sources;
  const imageReferences = error && !onlineImage ? [] : sources.filter(source => source.imageLinkLabel);
  const pdfSource = sources.find(source => source.pdf);
  const hasSourcePlates = imageReferences.length > 0 || Boolean(pdfSource);
  const canShowWhole = !showOverview && Boolean(image?.url) && !error;
  const copyLink = (witness || image) && (
    <CopyButton key={JSON.stringify([witness?.id ?? null, image?.id ?? null])}
      className="seg-btn image-overview-toggle"
      label={image ? '复制当前图页链接' : '复制当前版本链接'}
      successLabel={image ? '图页链接已复制' : '版本链接已复制'}
      title="复制指向当前版本和图像的观帖链接"
      text={() => readingUrl(location.href, work.id, { witnessId: witness?.id ?? null, imageId: image?.id ?? null })} />
  );
  const notes=[...new Set([...(witness?.notes?[witness.notes]:[]),...work.notes])];
  return <div ref={contentRef} data-work-id={work.id} onKeyDown={e=>{
    // Keep native button/select keyboard behavior, but do not pass flight keys to the galaxy.
    // Keyup still bubbles so an already-held flight key can always be released.
    if(/^(Key[WASDQE]|Space|ShiftLeft|ShiftRight)$/.test(e.code))e.stopPropagation();
    if (images.length > 1 && !e.altKey && !e.ctrlKey && !e.metaKey
      && (e.key === 'PageUp' || e.key === 'PageDown') && (e.target as Element).closest('[data-image-viewport], [data-image-unavailable], .image-position-map')) {
      e.preventDefault();
      e.stopPropagation();
      const next = page + (e.key === 'PageDown' ? 1 : -1);
      if (next >= 0 && next < images.length) {
        restoreImageFocus.current = true;
        changePage(next, true);
      }
    }
  }} onPointerDown={e=>{if((e.target as Element).closest("button,a,input,select,summary"))e.stopPropagation();}} style={{width:'100%',height:framed?'100%':undefined,display:'flex',flexShrink:0,flexDirection:'column',gap:10,overflow:'hidden',fontSize:13,lineHeight:1.7}}>
    <div style={{flexShrink:0,paddingTop:framed?12:0,whiteSpace:'normal',overflowWrap:'anywhere'}}>{showTitle&&<><strong>{work.title}</strong> · </>}{attribution} · {date} · {[work.primaryStyle,...work.secondaryStyles].join(' / ')}{work.styleTags.includes('书体待核')?'（暂归类）':''}</div>
    {work.witnesses.length > 1 && (
      <div className="work-versions" role="group" aria-label="传世版本">
        {work.witnesses.map((edition, index) => (
          <button type="button" key={edition.id} className={`seg-btn image-overview-toggle${version === index ? ' on' : ''}`}
            aria-pressed={version === index} onClick={() => {
              readAhead.current = null;
              setVersion(index);
              setError(false);
            }}>{edition.name}</button>
        ))}
      </div>
    )}
    {(images.length > 1 || canShowWhole || (framed && copyLink)) && (
      <div className="work-reading-actions">
        {images.length > 1 && (
          <button type="button" ref={overviewButton} className="seg-btn image-overview-toggle" aria-expanded={showOverview}
            onClick={() => setOverview(value => !value)}>{showOverview ? '返回逐幅观帖' : overviewLabel}</button>
        )}
        {canShowWhole && (
          <button type="button" className="seg-btn image-overview-toggle"
            onClick={toggleWhole}>{whole ? '返回细读' : '看整幅'}</button>
        )}
        {framed && copyLink}
      </div>
    )}
    {showOverview ? (
      <ImageOverview key={`${work.id}:${witness?.id ?? ''}`} images={images} page={page} framed={framed} unit={overviewUnit}
        onSelect={next => {
          changePage(next);
          overviewButton.current?.focus();
        }} />
    ) : image?.url&&!error ? <>
      {whole ? <p className="work-whole-hint">点按图像放大局部</p> : (
        <div className="seg work-image-toolbar" role="group" aria-label="图像缩放">
          <button className="seg-btn" aria-label="缩小作品" disabled={zoom<=MIN_IMAGE_ZOOM} onClick={()=>setZoom(zoom/1.25)}>−</button>
          <span className="work-image-scale">{Math.round(zoom*100)}%</span>
          <button className="seg-btn" aria-label="放大作品" disabled={zoom>=MAX_IMAGE_ZOOM} onClick={()=>setZoom(zoom*1.25)}>+</button>
          <button className="seg-btn" disabled={!nativeZoom} onClick={()=>nativeZoom&&setZoom(nativeZoom)}>原图比例</button>
          <button className="seg-btn" onClick={resetView}>复位</button>
        </div>
      )}
      <ImageViewport key={`${work.id}:${witness?.id??''}:${image.id}`} image={image} nextImageUrl={readAhead.current?.page === image ? readAhead.current.nextUrl : undefined} canTurnPages={images.length > 1} handscroll={scroll} readingDirection={form==='handscroll'?'rtl':'ltr'} framed={framed} whole={whole} zoom={zoom} onZoom={setZoom} onDetailAt={openDetailAt} onNativeZoom={onNativeZoom} onError={()=>{
        restoreImageFocus.current = !!contentRef.current?.querySelector('[data-image-viewport]')?.contains(document.activeElement);
        setError(true);
      }} getFocus={getFocus} saveFocus={saveFocus} resetKey={resetKey} />
      <div style={{fontSize:11,opacity:.75}}>
        {witness?.name} · {image.width} × {image.height}
        {onlineImage && ' · 馆方在线图像'} · <a href={image.rights.sourceURL??undefined} target="_blank" rel="noreferrer" style={{color:"inherit"}}>{image.rights.source} / {image.rights.license}</a>
      </div>
    </> : (
      <div className={hasSourcePlates ? 'work-image-reference' : 'poet-alias-note'}
        data-image-unavailable tabIndex={-1} role={hasSourcePlates ? 'region' : undefined}
        aria-labelledby={hasSourcePlates ? sourceHeadingId : undefined}>
        {hasSourcePlates && <h2 id={sourceHeadingId}>来源图版</h2>}
        {error ? (
          <div className="work-image-reference-error">
            <span role="alert">{onlineImage ? '馆方图像暂时无法载入。' : '图像载入失败。'}</span>
            <button className="retry-btn" onClick={() => { restoreImageFocus.current = true; setError(false); }}>重试</button>
          </div>
        ) : !hasSourcePlates && `${witness ? '当前版本' : '作品'}图像待核验。`}
        {hasSourcePlates && (
          <div className="work-reading-actions">
            {imageReferences.map(source => (
              <a key={source.url} className="seg-btn image-overview-toggle" href={source.url} target="_blank" rel="noreferrer">
                {source.imageLinkLabel} <span aria-hidden="true">↗</span>
              </a>
            ))}
            {pdfSource?.pdf && <SourcePdfViewer key={pdfSource.pdf.url} pdf={pdfSource.pdf} title={pdfSource.title} />}
          </div>
        )}
      </div>
    )}
    {!showOverview && <AlbumNavigation page={page} count={images.length} unit={views?'image':'page'} onChange={changePage} onStep={next => changePage(next, true)} />}
    {!framed&&<>
      <div className="work-reading-actions work-reading-utilities" role="group" aria-label="作品操作">
        <button type="button" className={kept ? 'cinema-btn shiyi on' : 'cinema-btn shiyi'} aria-pressed={kept} onClick={()=>{
          const state=useStore.getState();
          if(kept)state.dropShiyi(`work:${work.id}`);
          else state.keepShiyi({index:`work:${work.id}`,preview:work.title});
        }}>{kept ? '已收进拾遗 · 移除' : '收进拾遗'}</button>
        {copyLink}
      </div>
      <p className="work-description">{work.description}</p>
      <div className="work-information">
        <details><summary>作者归属与传世版本</summary><p>{artistDisplay(work)}；{work.workIdentity.note}</p>{witness&&<p>版本年代：{witness.dateDisplay}</p>}<p>形制：{FORM_LABEL[form]}{work.verification==='draft'?'（待核）':''}</p>{notes.map(note=><p key={note}>{note}</p>)}<p>收藏机构：{metadata.institution??'待核实'}</p>{(metadata.accessionNumber)&&<p>馆藏编号：{metadata.accessionNumber}{work.verification==='partial'?'（据来源，待复核）':''}</p>}</details>
        <details><summary>历史与创作背景</summary><p>{work.story??'创作背景待来源核实。'}</p></details>
        <details><summary>释文</summary><p style={{whiteSpace:'pre-wrap'}}>{work.transcription??'释文待校勘。'}</p></details>
        <details><summary>资料来源与图片权利</summary>{metadata.sources.map(s=><p key={s.url}><a href={s.url} target="_blank" rel="noreferrer" style={{color:'inherit',textDecoration:'underline',overflowWrap:'anywhere'}}>{s.title}</a></p>)}<p>{metadata.rights.rightsStatement}</p><p>{metadata.rights.attribution}</p></details>
      </div>
    </>}
  </div>;
}
