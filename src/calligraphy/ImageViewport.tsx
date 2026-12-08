import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { handscrollWheelDelta } from './handscrollWheel';
import { assetUrl } from '../lib/assetUrl';
import { focusAtPoint, focusInViewport, shiftToFocus, visibleImageRegion, type ImageFocus } from './imageFocus';
import { clampImageZoom, nativeImageZoom } from './imageZoom';
import type { ImageSource } from './schema';

const WHOLE_PRESS_SLOP = 8;
const PAN_STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80],
};

/** Image gestures stay inside the original content slot, separate from galaxy controls. */
export function ImageViewport({ image, nextImageUrl, handscroll, framed, whole, zoom, onZoom, onDetailAt, onError, getFocus, saveFocus, resetKey, onNativeZoom, canTurnPages=false, readingDirection=handscroll?'rtl':'ltr' }: {
  image: ImageSource; nextImageUrl?: string; handscroll: boolean; framed: boolean; whole: boolean; zoom: number;
  onZoom: (zoom: number) => void; onDetailAt: (focus: ImageFocus) => void; onError: () => void;
  getFocus: () => ImageFocus | null; saveFocus: (focus: ImageFocus) => void; resetKey: number;
  readingDirection?: 'rtl'|'ltr';
  canTurnPages?: boolean;
  onNativeZoom?: (imageId:string,zoom:number|null)=>void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const positionMap = useRef<HTMLSpanElement>(null);
  const positionWindow = useRef<HTMLSpanElement>(null);
  const mapVisible = useRef(false);
  const callbacks = useRef({ getFocus, saveFocus, onZoom, onNativeZoom });
  callbacks.current = { getFocus, saveFocus, onZoom, onNativeZoom };
  const focus = useRef<ImageFocus | null>(null);
  const initialized = useRef(false);
  const restoringDetail = useRef(false);
  const previousReset = useRef(resetKey);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();
  const wholePress = useRef<{ id: number; x: number; y: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number; focus: ImageFocus | null } | null>(null);
  const anchor = useRef<{ focus: ImageFocus; offset: { x: number; y: number } } | null>(null);
  const [size, setSize] = useState({ width: 0, height: 280 });
  const [loaded, setLoaded] = useState(false);
  const [showPosition, setShowPosition] = useState(false);
  const source = image.url ? assetUrl(image.url) : undefined;

  useEffect(() => {
    if (!loaded || !nextImageUrl) return;
    const next = new URL(assetUrl(nextImageUrl), document.baseURI);
    if (next.origin !== location.origin) return;

    // Wait until the selected page has loaded, and let quick successive flips cancel speculation.
    const timer = window.setTimeout(() => {
      const { connection } = navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      };
      if (document.hidden || connection?.saveData ||
        connection?.effectiveType === '2g' || connection?.effectiveType === 'slow-2g') return;
      const preload = new Image();
      preload.fetchPriority = 'low';
      preload.src = next.href;
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loaded, nextImageUrl]);

  useEffect(()=>{
    if (whole) return;
    const width=image.width??imageRef.current?.naturalWidth??0,height=image.height??imageRef.current?.naturalHeight??0;
    callbacks.current.onNativeZoom?.(image.id,nativeImageZoom({width,height},size,handscroll));
  },[image.id,image.width,image.height,size.width,size.height,handscroll,loaded,whole]);

  function center(el: HTMLDivElement) {
    const box = el.getBoundingClientRect();
    return { x: box.left + el.clientLeft + el.clientWidth / 2, y: box.top + el.clientTop + el.clientHeight / 2 };
  }
  function remember() {
    if (whole || restoringDetail.current) return;
    const el = ref.current, img = imageRef.current;
    if (!el || !img || (!img.naturalWidth && (!image.width || !image.height))) return;
    const box = el.getBoundingClientRect();
    const viewport = { left: box.left + el.clientLeft, top: box.top + el.clientTop, width: el.clientWidth, height: el.clientHeight };
    const bounds = img.getBoundingClientRect();
    focus.current = focusInViewport(bounds, viewport);
    const track = positionMap.current, marker = positionWindow.current;
    if (!track || !marker) return;

    const visible = visibleImageRegion(bounds, viewport);
    const show = !!visible && (bounds.width > viewport.width + 1 || bounds.height > viewport.height + 1);
    if (mapVisible.current !== show) {
      mapVisible.current = show;
      setShowPosition(show);
    }
    if (!show || !visible) return;
    const aspect = bounds.width / bounds.height;
    track.style.width = `${Math.min(176, 40 * aspect)}px`;
    track.style.aspectRatio = String(aspect);
    marker.style.left = `${100 * visible.left}%`;
    marker.style.top = `${100 * visible.top}%`;
    marker.style.width = `${100 * visible.width}%`;
    marker.style.height = `${100 * visible.height}%`;
  }
  function flush() {
    clearTimeout(saveTimer.current);
    if (focus.current) callbacks.current.saveFocus(focus.current);
  }
  function restore(target: ImageFocus, offset?: { x: number; y: number }) {
    const el = ref.current, img = imageRef.current;
    if (!el || !img) return;
    const box = el.getBoundingClientRect();
    const point = offset ? { x: box.left + el.clientLeft + offset.x, y: box.top + el.clientTop + offset.y } : center(el);
    const shift = shiftToFocus(img.getBoundingClientRect(), target, point);
    el.scrollLeft += shift.x; el.scrollTop += shift.y;
  }

  // Flush before the next frame mounts; passive cleanup would run after its first restoration.
  useLayoutEffect(() => () => flush(), []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || size.width === 0 || (!loaded && (!image.width || !image.height))) return;
    if (!initialized.current) {
      focus.current = callbacks.current.getFocus();
      initialized.current = true;
    }
    if (previousReset.current !== resetKey) {
      focus.current = callbacks.current.getFocus();
      anchor.current = null; previousReset.current = resetKey;
    }
    if (whole) {
      if (!restoringDetail.current) flush();
      restoringDetail.current = true;
      wholePress.current = null;
      anchor.current = null;
      pinch.current = null;
      pointers.current.clear();
      el.scrollLeft = 0;
      el.scrollTop = 0;
      return;
    }
    // The detail frame may resize when its controls reappear. Restore once it is measured.
    if (restoringDetail.current && (size.width !== el.clientWidth || size.height !== el.clientHeight)) return;
    restoringDetail.current = false;
    if (anchor.current) restore(anchor.current.focus, anchor.current.offset);
    else if (focus.current) restore(focus.current);
    else { el.scrollLeft = 0; el.scrollTop = 0; }
    anchor.current = null;
    remember();
    flush();
  }, [whole, zoom, size.width, size.height, loaded, resetKey, readingDirection]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize(previous => previous.width === el.clientWidth && previous.height === el.clientHeight
      ? previous : { width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    const wheel = (e: WheelEvent) => {
      e.stopPropagation();
      if (handscroll && !whole) {
        e.preventDefault();
        el.scrollLeft += handscrollWheelDelta(e.deltaX,e.deltaY,e.deltaMode,el.clientWidth);
        remember();
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { observer.disconnect(); el.removeEventListener('wheel', wheel); clearTimeout(saveTimer.current); };
  }, [handscroll, whole]);

  function panWithKey(event: KeyboardEvent) {
    const step = PAN_STEPS[event.key], el = ref.current;
    if (!step || !el) return;
    event.preventDefault();
    event.stopPropagation();
    el.scrollBy(...step);
    remember();
    flush();
  }

  function release(id: number) {
    pointers.current.delete(id); pinch.current = null; anchor.current = null;
    if (!pointers.current.size && ref.current) ref.current.style.cursor = whole ? '' : 'grab';
    remember(); flush();
  }

  const wholeHeight = image.width && image.height && size.width > 0
    ? `clamp(96px, ${24 + Math.min(size.width, image.width) * image.height / image.width}px, min(48dvh, 460px))`
    : 'min(48dvh, 460px)';
  return <>
  <div className="work-image-frame" style={{ position: 'relative', height: framed ? '100%' : whole ? wholeHeight : undefined,
    minHeight: whole && !framed ? 96 : 120, flex: framed ? 1 : undefined, minWidth: 0, flexShrink: 0 }}>
    <div ref={ref} data-image-viewport data-whole={whole || undefined} className="work-image-viewport" tabIndex={0} role="region" aria-busy={!loaded}
      aria-label={`${image.alt}，${whole ? "整幅显示，点按图像放大局部，按 Enter 放大中央" : "可拖动或使用方向键浏览"}${canTurnPages ? "，Page Up 和 Page Down 翻页" : ""}`} dir={readingDirection}
      style={{ overflow: whole ? 'hidden' : 'auto', height: '100%', touchAction: whole ? 'pan-y' : 'none', cursor: whole ? undefined : 'grab', overflowAnchor: 'none' }}
    onScroll={event => {
      const viewport = event.currentTarget;
      // An orientation change can clamp the old scroll position before the new image size is measured.
      if (whole || restoringDetail.current ||
        viewport.clientWidth !== size.width || viewport.clientHeight !== size.height) return;
      remember(); clearTimeout(saveTimer.current); saveTimer.current = setTimeout(flush, 150);
    }}
    onKeyDown={e => {
      if (whole) {
        if (loaded && e.key === 'Enter' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          e.stopPropagation();
          onDetailAt({ x: .5, y: .5 });
        }
        return;
      }
      panWithKey(e);
    }}
    onPointerDown={e => {
      if (whole) {
        wholePress.current = loaded && e.isPrimary && e.button === 0 && e.target === imageRef.current
          ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
        return;
      }
      e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.style.cursor = 'grabbing';
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom,
          focus: imageRef.current ? focusAtPoint(imageRef.current.getBoundingClientRect(), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) : null };
      }
    }}
    onPointerMove={e => {
      if (whole) {
        const press = wholePress.current;
        if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > WHOLE_PRESS_SLOP) {
          wholePress.current = null;
        }
        return;
      }
      const previous = pointers.current.get(e.pointerId); if (!previous) return;
      e.stopPropagation();
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2 && pinch.current) {
        const [a, b] = [...pointers.current.values()];
        if (pinch.current.focus) {
          const box = e.currentTarget.getBoundingClientRect();
          anchor.current = { focus: pinch.current.focus, offset: { x: (a.x + b.x) / 2 - box.left - e.currentTarget.clientLeft, y: (a.y + b.y) / 2 - box.top - e.currentTarget.clientTop } };
          restore(anchor.current.focus, anchor.current.offset);
          remember();
        }
        callbacks.current.onZoom(clampImageZoom(pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.current.distance)));
      } else if (pointers.current.size === 1) {
        e.currentTarget.scrollLeft -= e.clientX - previous.x;
        e.currentTarget.scrollTop -= e.clientY - previous.y;
        remember();
      }
    }}
    onPointerUp={e => {
      if (!whole) { release(e.pointerId); return; }
      const press = wholePress.current, img = imageRef.current;
      wholePress.current = null;
      if (!press || press.id !== e.pointerId || !img || e.target !== img
        || Math.hypot(e.clientX - press.x, e.clientY - press.y) > WHOLE_PRESS_SLOP) return;
      const target = focusAtPoint(img.getBoundingClientRect(), { x: e.clientX, y: e.clientY });
      if (!target) return;
      e.stopPropagation();
      e.currentTarget.focus({ preventScroll: true });
      onDetailAt(target);
    }}
    onPointerCancel={e => { if (whole) wholePress.current = null; else release(e.pointerId); }}
    onLostPointerCapture={e => { if (!whole) release(e.pointerId); }}>
    <img ref={imageRef} src={source} alt={image.alt} draggable={false}
      referrerPolicy={image.type === 'remote' ? 'no-referrer' : undefined}
      width={image.width ?? undefined} height={image.height ?? undefined} decoding="async"
      onLoad={() => setLoaded(true)} onError={onError}
      style={whole ? undefined : handscroll
        ? { display: 'block', height: `${Math.round(Math.min(size.height,image.height??Infinity)*zoom)}px`, maxWidth: 'none', width: 'auto' }
        : { display: 'block', width: size.width&&image.width?`${Math.min(size.width,image.width)*zoom}px`:`${100*zoom}%`, maxWidth: 'none', height: 'auto', marginInline: 'auto' }} />
    </div>
    {!loaded && <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}><span className="poet-alias-note">作品图像载入中…</span></div>}
  </div>
  {!framed && loaded && source && (
    <button type="button" className="image-position-map" hidden={whole || !showPosition}
      aria-label="图像位置，点击预览或用方向键移动，按 Enter 回到中央"
      onKeyDown={panWithKey}
      onClick={e => {
        const track = positionMap.current;
        if (!track) return;
        const target = e.detail === 0 || !track.contains(e.target as Node) ? { x: .5, y: .5 }
          : focusAtPoint(track.getBoundingClientRect(), { x: e.clientX, y: e.clientY });
        if (!target) return;
        restore(target);
        remember();
        flush();
      }}>
      <span>图像位置</span>
      <span className="image-position-track" ref={positionMap} aria-hidden="true"
        style={{ backgroundImage: `url(${JSON.stringify(source)})` }}>
        <span className="image-position-window" ref={positionWindow} />
      </span>
    </button>
  )}
  </>;
}
