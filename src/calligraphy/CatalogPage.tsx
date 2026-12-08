import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { artistsById, type CatalogEntry } from 'virtual:calligraphy-directory';
import { useStore } from '../state/store';
import { useSyncShiyi } from '../state/useSyncShiyi';
import { assetUrl } from '../lib/assetUrl';
import { artistDisplay } from './artistDisplay';
import { artistAliases, entries, workById } from './directory';
import { dynasties, styles } from './schema';
import { matchesSearch, prioritizeTitles, searchTerms } from './searchTerms';
import { catalogListUrl, readCatalogFilters, type CatalogFilters } from './catalogFilters';
import { parseWorkHash, pulledWorkId, viewPath, workHash } from './workLink';
import { openLinkedReadingPosition } from './useWorkView';
import { readReadingPosition } from './readingPosition';
import coverIndex from './catalogPreviews.json';
import './catalog-page.css';

const WorkDetails = lazy(() => import('./WorkDetails'));
const PAGE_SIZE = 24;

function readLocation() {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const artist = hash.get('a') ?? new URLSearchParams(window.location.search).get('a');
  return {
    work: parseWorkHash(window.location.hash),
    artist: artist ? (artistsById[artist] ?? '') : '',
  };
}

type CoverPreview = { thumbnail: string; smallWidth: number; width: number; height: number };
const coverPreviews: Readonly<Partial<Record<string, CoverPreview>>> = coverIndex;

function Cover({ entry }: { entry: CatalogEntry }) {
  const [failed, setFailed] = useState<'preview' | 'cover' | null>(null);
  const cover = entry.cover && assetUrl(entry.cover);
  const candidate = coverPreviews[entry.id];
  const preview = !failed && candidate && candidate.thumbnail === entry.cover ? candidate : undefined;
  const large = preview ? assetUrl(`/catalog-previews/${entry.id}.webp`) : undefined;
  return (
    <div className="catalog-cover" aria-hidden="true">
      {cover && failed !== 'cover'
        ? <img src={cover} alt="" loading="lazy" decoding="async"
            srcSet={preview ? `${cover} ${preview.smallWidth}w, ${large} ${preview.width}w` : undefined}
            sizes={preview ? 'auto, (max-width: 640px) 50vw, 320px' : undefined}
            style={preview ? { width: `${Math.min(100, 100 * (preview.width / preview.height) / (16 / 10))}%` } : undefined}
            onError={event => setFailed(large && event.currentTarget.currentSrc === new URL(large, document.baseURI).href
              ? 'preview' : 'cover')} />
        : <span>{failed ? '预览暂不可用' : entry.primaryStyle}</span>}
    </div>
  );
}

type CatalogReason = 'webgl' | 'renderer' | 'context';

export default function CatalogPage({ reason }: { reason?: CatalogReason }) {
  const [route, setRoute] = useState<ReturnType<typeof parseWorkHash> | undefined>();
  const workId = route?.id ?? null;
  const [filters, setFilters] = useState(() => readCatalogFilters(location.search, readLocation().artist));
  const { query, dynasty, style, imagesOnly } = filters;
  const scrollArea = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const lastWork = useRef<string | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      const { work } = readLocation();
      if (work && workById.has(work.id)) openLinkedReadingPosition(work.id, work.position);
      setRoute(work);
    };
    const restore = () => {
      setFilters(readCatalogFilters(location.search, readLocation().artist));
    };
    update();
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', update);
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', update);
    };
  }, []);

  useLayoutEffect(() => {
    if (workId !== null) {
      scrollArea.current?.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
    } else if (lastWork.current !== null) {
      const previous = document.getElementById('catalog-work-' + lastWork.current);
      (previous ?? heading.current)?.focus();
      previous?.scrollIntoView({ block: 'nearest' });
    }
    lastWork.current = workId;
  }, [workId]);

  const savedOnly = new URLSearchParams(location.search).get('shelf') === 'saved';
  const shiyi = useStore(state => state.shiyi);
  const savedWorks = useMemo(() => shiyi.flatMap(entry => {
    const work = workById.get(pulledWorkId(entry.index) ?? '');
    return work ? [work] : [];
  }), [shiyi]);

  const emptyShelf = savedOnly && savedWorks.length === 0;
  useSyncShiyi();

  const matches = useMemo(() => {
    const terms = searchTerms(query, artistAliases);
    const filtered = (savedOnly ? savedWorks : entries).filter(entry =>
      (!dynasty || entry.dynasty === dynasty)
      && (!style || entry.primaryStyle === style || entry.secondaryStyles.some(value => value === style))
      && (!imagesOnly || entry.hasImages)
      && (!terms.length || matchesSearch([entry.title, entry.artist, ...entry.alternateTitles, entry.dynasty,
        entry.dateDisplay, entry.primaryStyle, ...entry.secondaryStyles, ...entry.styleTags], terms)),
    );
    return prioritizeTitles(filtered, terms, entry => entry.title);
  }, [query, dynasty, style, imagesOnly, savedOnly, savedWorks]);

  const pageCount = Math.ceil(matches.length / PAGE_SIZE);
  const page = Math.max(0, Math.min(filters.page, pageCount) - 1);
  const work = workId === null ? undefined : workById.get(workId);
  const catalogUrl = viewPath(location.search, 'catalog');

  const savedUrl = catalogUrl + '&shelf=saved';
  const sectionTitle = savedOnly ? '我的拾遗' : '书法作品目录';
  useEffect(() => {
    document.title = (workId ? work?.title ?? '未找到作品' : sectionTitle) + ' · 中国书法云';
  }, [workId, work?.title, sectionTitle]);

  function updateFilters(changes: Partial<CatalogFilters>) {
    const next = { ...filters, page: 1, ...changes };
    setFilters(next);
    history.replaceState(history.state, '', catalogListUrl(new URL(location.href), next));
  }

  const artistListUrl = readLocation().artist ? catalogListUrl(new URL(location.href), filters) : '';

  function changePage(next: number) {
    updateFilters({ page: next + 1 });
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView({ block: 'start' });
  }

  const filterControls = (
    <div className="catalog-filters" role="search" aria-label="筛选书法作品">
      <label className="catalog-query">搜索作品
        <input type="search" value={query} placeholder="作品名、书法家或别名" onChange={event => updateFilters({ query: event.target.value })} />
      </label>
      <label>朝代
        <select aria-label="朝代" value={dynasty} onChange={event => updateFilters({ dynasty: event.target.value })}>
          <option value="">全部朝代</option>
          {dynasties.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label>书体
        <select aria-label="书体" value={style} onChange={event => updateFilters({ style: event.target.value })}>
          <option value="">全部书体</option>
          {styles.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label className="catalog-checkbox"><input type="checkbox" checked={imagesOnly} onChange={event => updateFilters({ imagesOnly: event.target.checked })} /> 仅看有图</label>
    </div>
  );

  return (
    <div className="catalog-page" ref={scrollArea}>
      <header className="catalog-header">
        <a className="catalog-brand" href={catalogUrl}>中国书法云</a>
        <nav className="catalog-navigation" aria-label="站点导航">
          <a href={catalogUrl} aria-current={!savedOnly ? 'page' : undefined}>作品目录</a>
          <a href={savedUrl} aria-current={savedOnly ? 'page' : undefined}>我的拾遗</a>
          <a className="catalog-nav-link" href="https://chinese--calligraphy-animation.pages.dev/?scene=galaxy" target="_blank" rel="noopener noreferrer">打开线上完整星图 <span aria-hidden="true">↗</span></a>
        </nav>
      </header>

      <main className="catalog-main">
        {reason && <p className="catalog-notice" role="status">{reason === 'webgl' ? '当前浏览器无法开启星图，可以在这里查找作品和观帖。' : reason === 'context' ? '星图画面中断，已切换到作品目录。你可以继续观帖，也可以重试星图。' : '星图载入失败，可以在这里继续查找作品和观帖。'}</p>}
        {route === undefined ? null : workId !== null ? (
          <article className="catalog-detail">
            <a className="catalog-nav-link" href="#">← 返回{savedOnly ? '我的拾遗' : '作品目录'}</a>
            <h1 ref={heading} tabIndex={-1}>{work?.title ?? '未找到作品'}</h1>
            {work
              ? <Suspense fallback={<p role="status">正在载入作品资料…</p>}>
                  <WorkDetails id={work.id} showTitle={false} />
                </Suspense>
              : <p>此链接对应的作品目前不在目录中。</p>}
          </article>
        ) : (
          <>
            <h1 ref={heading} tabIndex={-1}>{sectionTitle}</h1>
            {savedOnly && <p className="catalog-shelf-note">保存在此浏览器 · 最近收藏在前</p>}
            {!emptyShelf && (savedOnly ? (
              <details className="catalog-shelf-filters" open={Boolean(query || dynasty || style || imagesOnly)}>
                <summary>筛选收藏</summary>
                {filterControls}
              </details>
            ) : filterControls)}

            {!emptyShelf && <div className="catalog-result-tools">
              <h2 className="catalog-results" ref={resultsHeading} tabIndex={-1} aria-live="polite">{matches.length} 件作品{pageCount > 1 && ` · 第 ${page + 1} / ${pageCount} 页`}</h2>
              {pageCount > 1 && (
                <select className="catalog-page-select" aria-label="跳至目录页" value={page} onChange={event => updateFilters({ page: Number(event.target.value) + 1 })}>
                  {Array.from({ length: pageCount }, (_, index) => <option key={index} value={index}>
                    第 {index + 1} 页 · {index * PAGE_SIZE + 1}–{Math.min((index + 1) * PAGE_SIZE, matches.length)} 件
                  </option>)}
                </select>
              )}
            </div>}
            {matches.length === 0 ? (
              <div className="catalog-empty">
                {emptyShelf ? <>
                  <p>拾遗里还没有作品。观帖时点「收进拾遗」，就能在这里重读。</p>
                  <a className="catalog-nav-link" href={catalogUrl}>浏览作品目录 →</a>
                </> : <>
                  <p>没有符合当前条件的作品。</p>
                  <button type="button" onClick={() => { updateFilters({ query: '', dynasty: '', style: '', imagesOnly: false }); heading.current?.focus(); }}>清除筛选</button>
                </>}
              </div>
            ) : (
              <ul className="catalog-grid">
                {matches.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(work => (
                  <li key={work.id}>
                    <a id={'catalog-work-' + work.id} href={artistListUrl + workHash(work.id)} className="catalog-card">
                      <Cover entry={work} />
                      <div className="catalog-card-copy">
                        <h3>{work.title}</h3>
                        <p>{artistDisplay(work)} · {work.dateDisplay} · {work.primaryStyle}</p>
                        {work.hasSourcePlates
                          ? <p className="catalog-card-source">可查来源图版 <span aria-hidden="true">→</span></p>
                          : !work.hasImages && <p>图像待核验</p>}
                        {savedOnly && readReadingPosition(work.id) && <p>继续观帖 →</p>}
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {pageCount > 1 && (
              <nav className="catalog-pagination" aria-label="作品目录分页">
                <button type="button" disabled={page === 0} onClick={() => changePage(page - 1)}>上一页</button>
                <button type="button" disabled={page >= pageCount - 1} onClick={() => changePage(page + 1)}>下一页</button>
              </nav>
            )}
          </>
        )}
      </main>

      <footer className="catalog-footer">
        Required Notice: Copyright © 2026 Cohenjikan — 诗云 / Poetry Cloud · <a href="https://github.com/Cohenjikan/shiyun">原项目</a> · <a href="https://polyformproject.org/licenses/noncommercial/1.0.0">软件许可</a>
      </footer>
    </div>
  );
}
