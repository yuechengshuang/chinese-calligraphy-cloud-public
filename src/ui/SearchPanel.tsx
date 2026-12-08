import { viewPath } from "../calligraphy/workLink";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore } from '../state/store';
import { getPoets, type PoetRow } from '../data/load';
import { DYNASTIES, DYNASTY_BY_KEY } from '../data/dynasties';
import { fetchPoetPoems } from '../data/poetPoemsLoader';
import { poemPosition } from '../three/positions';
import { COARSE } from '../three/detectQuality';
import { worksForArtist, useContent } from '../calligraphy/catalog';
import { matchesSearch, prioritizeTitles, searchTerms } from '../calligraphy/search';
import './search-results.css';

const TABS = [['poet', '书法家'], ['line', '寻帖'], ['compose', '作品'], ['dynasty', '朝代']] as const;
const PAGE_SIZE = 30;
type Tab = typeof TABS[number][0];

function SearchResults<T>({ items, page, onPage, title, unit, empty, className, row }: {
  items: readonly T[];
  page: number;
  onPage: (page: number) => void;
  title: string;
  unit: string;
  empty: string;
  className: string;
  row: (item: T) => ReactNode;
}) {
  const region = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const start = page * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, items.length);
  const pageCount = Math.ceil(items.length / PAGE_SIZE);
  const hasPages = pageCount > 1;

  useLayoutEffect(() => {
    if (region.current) region.current.scrollTop = 0;
    if (focusHeading.current) {
      heading.current?.focus({ preventScroll: true });
      focusHeading.current = false;
    }
  }, [page, items]);

  function goToPage(next: number) {
    focusHeading.current = true;
    onPage(next);
  }

  return (
    <div className={hasPages ? className + ' search-page-list' : className} ref={region} role="region" aria-label={title}>
      <div className={hasPages ? 'search-page-header' : undefined}>
        <h2 className="lr-head search-page-title" ref={heading} tabIndex={-1} aria-live="polite">
          {items.length} {unit}{hasPages && ` · 第 ${page + 1} / ${pageCount} 页`}
        </h2>
        {hasPages && (
          <nav className="search-page-buttons" aria-label={title + '分页'}>
            <button type="button" className="seg-btn" disabled={page === 0} onClick={() => goToPage(page - 1)}>上一页</button>
            <button type="button" className="seg-btn" disabled={page >= pageCount - 1} onClick={() => goToPage(page + 1)}>下一页</button>
          </nav>
        )}
      </div>
      {items.slice(start, end).map(row)}
      {!items.length && <div className="search-note miss">{empty}</div>}
    </div>
  );
}

export function SearchPanel() {
  const [tab, setTab] = useState<Tab>('poet');
  const [q, setQ] = useState('');
  const [collapsed, setCollapsed] = useState(COARSE);
  const [imagesOnly, setImagesOnly] = useState(false);
  const [page, setPage] = useState(0);
  const controlsId = useId();
  const composing = useRef(false);
  const style = useContent(s => s.style);
  const hidden = useStore(s => s.hidden);
  const state = useStore.getState;
  const poets = getPoets();
  const terms = useMemo(() => searchTerms(q), [q]);

  const works = useMemo(() => poets.flatMap(poet =>
    worksForArtist(poet.id).map((work, poemIdx) => ({ poet, work, poemIdx }))
  ), [poets]);
  const matches = useMemo(() => prioritizeTitles(works.filter(({ poet, work }) =>
    !hidden.has(poet.dynasty)
    && (!style || work.primaryStyle === style || work.secondaryStyles.some(value => value === style))
    && (!imagesOnly || work.hasImages)
    && (!terms.length || matchesSearch([work.title, work.artist, ...work.alternateTitles, ...work.styleTags], terms))
  ), terms, hit => hit.work.title), [works, hidden, style, terms, imagesOnly]);
  const authorCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { poet } of matches) counts.set(poet.id, (counts.get(poet.id) ?? 0) + 1);
    return counts;
  }, [matches]);
  const authors = useMemo(() => poets.filter(p =>
    authorCounts.has(p.id) && (!terms.length || matchesSearch([p.name], terms))
  ), [poets, authorCounts, terms]);
  const items = tab === 'poet' ? authors : matches;
  const [previousItems, setPreviousItems] = useState(items);
  if (items !== previousItems) {
    setPreviousItems(items);
    setPage(0);
  }

  useEffect(() => {
    const content = useContent.getState();
    if (tab === 'dynasty' || (!terms.length && !imagesOnly)) {
      content.setSearchWorkIds(null);
      return;
    }
    if (tab === 'poet') {
      const authorIds = new Set(authors.map(p => p.id));
      content.setSearchWorkIds(matches.filter(h => authorIds.has(h.poet.id)).map(h => h.work.id));
    } else {
      content.setSearchWorkIds(matches.map(h => h.work.id));
    }
  }, [terms, tab, matches, authors, imagesOnly]);
  useEffect(() => () => useContent.getState().setSearchWorkIds(null), []);

  function goPoet(poet: PoetRow) {
    state().selectPoet(poet);
    state().lockPoet(poet.id);
    void fetchPoetPoems(poet.id);
  }

  function goWork({ poet, work, poemIdx }: typeof matches[number]) {
    state().selectPoet(poet, { poemIdx, title: work.title, firstLine: work.title });
    state().lockPoem(poet.id, poemIdx);
    state().pulseAt(poemPosition(poet, poemIdx), true);
    void fetchPoetPoems(poet.id);
  }

  function switchTab(next: Tab) {
    setTab(next);
    setQ('');
    setPage(0);
    setCollapsed(false);
  }

  return (
    <div className={collapsed ? 'search collapsed' : 'search'} style={{ top: 'calc(var(--hud-h, 56px) + 8px)' }}>
      <div className="search-tabs">
        {TABS.map(([id, label]) => (
          <button type="button" key={id} className={tab === id ? 'stab on' : 'stab'} aria-pressed={tab === id} onClick={() => switchTab(id)}>{label}</button>
        ))}
        <button type="button" className="stab collapse" onClick={() => setCollapsed(v => !v)}
          aria-expanded={!collapsed} aria-controls={controlsId} aria-label={collapsed ? '展开搜索' : '收起搜索'}
          title={collapsed ? '展开' : '收起'}>{collapsed ? '▾' : '▴'}</button>
      </div>
      <div id={controlsId} hidden={collapsed}>
        {!collapsed && tab !== 'dynasty' && (
          <>
            <input aria-label={tab === 'poet' ? '搜索书法家' : '搜索作品'}
              value={q} placeholder={tab === 'poet' ? '搜索书法家…（回车定位本页首条）' : '作品名 / 作者 / 别名（回车定位本页首条）'}
              onChange={e => setQ(e.target.value)}
              onCompositionStart={() => { composing.current = true; }}
              onCompositionEnd={() => { composing.current = false; }}
              onKeyDown={e => {
                if (composing.current || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229 || !terms.length || e.key !== 'Enter') return;
                const first = page * PAGE_SIZE;
                if (tab === 'poet') {
                  if (authors[first]) goPoet(authors[first]);
                } else if (matches[first]) goWork(matches[first]);
              }}
              spellCheck={false}
            />
            <div className="search-note">
              <button type="button" className={imagesOnly ? 'seg-btn on' : 'seg-btn'} aria-pressed={imagesOnly}
                onClick={() => setImagesOnly(v => !v)}>有图可观</button>{' '}
              <a href={viewPath(globalThis.location?.search ?? '', 'catalog', '', { query: q, style, imagesOnly })} style={{ color: 'inherit', textUnderlineOffset: 3 }}>作品目录 ↗</a>
            </div>
          </>
        )}
        {!collapsed && style && (
          <div className="search-note">{style}<button type="button" className="seg-btn" onClick={() => useContent.getState().setStyle(null)}>全部书体</button></div>
        )}
        {!collapsed && tab === 'poet' && (terms.length > 0 || imagesOnly) && (
          <SearchResults items={authors} page={page} onPage={setPage} title="书法家结果" unit="位书法家"
            className="search-results" empty="当前目录没有匹配的书法家。"
            row={p => (
              <button type="button" key={p.id} className="search-row" onClick={() => goPoet(p)}>
                <span className="sr-name">{p.name}</span><span className="sr-meta">{DYNASTY_BY_KEY[p.dynasty]?.label} · {authorCounts.get(p.id)} 件</span>
              </button>
            )}
          />
        )}
        {!collapsed && (tab === 'compose' || (tab === 'line' && (terms.length > 0 || imagesOnly))) && (
          <SearchResults items={matches} page={page} onPage={setPage} title="书法作品结果" unit="件作品"
            className="line-results" empty="当前搜索与筛选条件下没有匹配作品。"
            row={h => (
              <button type="button" key={h.work.id} className="search-row" onClick={() => goWork(h)}>
                <span className="sr-name">{h.poet.name}<span className="sr-title">《{h.work.title}》</span></span>
                <span className="sr-meta">{h.work.primaryStyle} · {h.work.hasImages ? '图像已接入' : '图像待核验'}</span>
              </button>
            )}
          />
        )}
        {!collapsed && tab === 'dynasty' && (
          <div className="line-results">
            <div className="lr-section">
              <div className="legend-presets">
                <button type="button" onClick={() => state().showAllDynasties()}>全部</button>
                <button type="button" onClick={() => state().showOnly(['tang', 'wudai', 'song'])}>唐宋</button>
              </div>
              <div className="legend-list">
                {DYNASTIES.map(d => (
                  <button type="button" className={hidden.has(d.key) ? 'legend-row off' : 'legend-row'}
                    aria-pressed={!hidden.has(d.key)} key={d.key} onClick={() => state().toggleDynasty(d.key)}>
                    <span className="dot" style={{ background: d.color }} /><span className="legend-label">{d.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
