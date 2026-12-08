import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { assetUrl } from '../lib/assetUrl';
import type { ImageSource } from './schema';
import './image-overview.css';

const GROUP_SIZE = 12;
const units = {
  page: { title: '册页总览', measure: '页', suffix: '' },
  image: { title: '图像总览', measure: '幅', suffix: '图像' },
  screen: { title: '屏条总览', measure: '幅', suffix: '屏条' },
} as const;

function groupRange(group: number, count: number) {
  const start = group * GROUP_SIZE + 1;
  const end = Math.min(start + GROUP_SIZE - 1, count);
  return start === end ? String(end) : `${start}–${end}`;
}

function Thumbnail({ image }: { image: ImageSource }) {
  const [failed, setFailed] = useState(false);
  if (failed || !image.thumbnail) {
    return <span className="image-overview-thumb missing" role="img" aria-label={image.alt + '，缩略图暂不可用'}>
      缩略图暂不可用<br />仍可选择查看
    </span>;
  }
  return <img className="image-overview-thumb" src={assetUrl(image.thumbnail)} alt={image.alt}
    referrerPolicy={image.type === 'remote' ? 'no-referrer' : undefined}
    loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

export function ImageOverview({ images, page, framed, unit, onSelect }: {
  images: readonly ImageSource[];
  page: number;
  framed: boolean;
  unit: keyof typeof units;
  onSelect: (index: number) => void;
}) {
  const [group, setGroup] = useState(() => Math.floor(page / GROUP_SIZE));
  const container = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  const nextFocus = useRef<'current' | 'first' | 'heading' | 'keep'>('current');
  const { title, measure, suffix } = units[unit];
  const first = group * GROUP_SIZE;
  const last = Math.min(first + GROUP_SIZE, images.length);
  const groupCount = Math.ceil(images.length / GROUP_SIZE);
  const currentGroup = Math.floor(page / GROUP_SIZE);

  useLayoutEffect(() => {
    const root = container.current, bar = header.current;
    if (!root || !bar) return;
    const measure = () => root.style.setProperty('--overview-header-height', `${bar.offsetHeight + 4}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (container.current) container.current.scrollTop = 0;
    const target = nextFocus.current;
    if (target === 'heading') {
      heading.current?.focus({ preventScroll: true });
    } else if (target === 'current' || target === 'first') {
      const card = target === 'current' ? current.current : grid.current?.querySelector('button');
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ block: 'nearest' });
    }
  }, [group]);

  function goToGroup(next: number, focus: typeof nextFocus.current) {
    if (!Number.isInteger(next) || next < 0 || next >= groupCount || next === group) return;
    nextFocus.current = focus;
    setGroup(next);
  }

  function navigateCards(event: KeyboardEvent<HTMLButtonElement>, offset: number) {
    if (event.altKey || event.ctrlKey || event.metaKey || !grid.current) return;
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      event.stopPropagation();
      goToGroup(group + (event.key === 'PageDown' ? 1 : -1), 'first');
      return;
    }
    const cards = grid.current.querySelectorAll('button');
    let next = offset;
    switch (event.key) {
      case 'ArrowLeft': next += unit === 'screen' ? 1 : -1; break;
      case 'ArrowRight': next += unit === 'screen' ? -1 : 1; break;
      case 'ArrowUp':
      case 'ArrowDown': {
        const columns = getComputedStyle(grid.current).gridTemplateColumns.trim().split(/\s+/).length;
        next += event.key === 'ArrowDown' ? columns : -columns;
        break;
      }
      case 'Home': next = 0; break;
      case 'End': next = cards.length - 1; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    const card = cards[next];
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <div ref={container} className="image-overview" data-framed={framed} role="region" aria-label={title}>
      <div ref={header} className="image-overview-header">
        <div className="image-overview-location">
          <div ref={heading} className="image-overview-count" tabIndex={-1} aria-live="polite">
            {groupCount > 1 ? `${groupRange(group, images.length)} / ${images.length} ${measure}` : `${images.length} ${measure}`}
          </div>
          {group !== currentGroup && (
            <button type="button" className="seg-btn image-overview-return"
              onClick={() => goToGroup(currentGroup, 'current')}>回到当前{measure}</button>
          )}
        </div>
        {groupCount > 1 && <nav aria-label={title + '分组'} className="image-overview-controls">
          <button type="button" className="seg-btn" disabled={group === 0} onClick={() => goToGroup(group - 1, 'heading')}>上一组</button>
          <select aria-label="选择图页范围" value={group} onChange={event => goToGroup(Number(event.target.value), 'keep')}>
            {Array.from({ length: groupCount }, (_, index) => (
              <option key={index} value={index}>第 {groupRange(index, images.length)} {measure}</option>
            ))}
          </select>
          <button type="button" className="seg-btn" disabled={group >= groupCount - 1}
            onClick={() => goToGroup(group + 1, 'heading')}>下一组</button>
        </nav>}
      </div>
      <div ref={grid} className="image-overview-grid" dir={unit === 'screen' ? 'rtl' : 'ltr'}>
        {images.slice(first, last).map((image, offset) => {
          const index = first + offset;
          const label = `第 ${index + 1} ${measure}`;
          const selected = index === page;
          return <button type="button" key={image.id} ref={selected ? current : undefined}
            className="seg-btn image-overview-card" dir="ltr" aria-current={selected ? 'true' : undefined}
            aria-label={`查看${label}${suffix}`} title={image.alt} onClick={() => onSelect(index)} onKeyDown={event => navigateCards(event, offset)}>
            <Thumbnail image={image} />
            <span>{label}</span>
          </button>;
        })}
      </div>
    </div>
  );
}
