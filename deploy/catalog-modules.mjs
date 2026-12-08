import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const directoryId = 'virtual:calligraphy-directory';
const detailsPrefix = 'virtual:calligraphy-details/';
const shardCount = 128;

function shardFor(id) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return (hash >>> 0) % shardCount;
}

function summarize(work) {
  const hasLocalThumbnail = image => image.type !== 'remote' && image.thumbnail;
  const cover = work.witnesses
    .map(witness => witness.imageSources.find(image => image.id === witness.preferredImageId && hasLocalThumbnail(image))
      ?? witness.imageSources.find(hasLocalThumbnail))
    .find(Boolean) ?? work.imageSources.find(hasLocalThumbnail);
  const hasImages = work.imageSources.length > 0 || work.witnesses.some(witness => witness.imageSources.length > 0);
  const hasSourcePlates = sources => sources.some(source => source.imageLinkLabel || source.pdf);
  const hasPlatesOnly = !hasImages && (work.witnesses.length
    ? work.witnesses.some(witness => hasSourcePlates(witness.sources))
    : hasSourcePlates(work.sources));

  return {
    id: work.id,
    title: work.title,
    artist: work.artist,
    artistAttribution: work.artistAttribution,
    dynasty: work.dynasty,
    dateDisplay: work.dateDisplay,
    primaryStyle: work.primaryStyle,
    secondaryStyles: work.secondaryStyles,
    alternateTitles: work.alternateTitles,
    styleTags: work.styleTags,
    cover: cover?.thumbnail ?? null,
    hasImages,
    ...(hasPlatesOnly ? { hasSourcePlates: true } : {}),
    shard: shardFor(work.id),
  };
}

// Derive both views from works.json so the catalogue and detail data always share the same build.
export function calligraphyCatalogModules(validateWorks) {
  const worksPath = resolve('src/calligraphy/works.json');
  const artistsPath = resolve('src/calligraphy/artistWorks.json');
  let data;
  const loadData = () => data ??= Promise.all([
    readFile(worksPath, 'utf8').then(JSON.parse).then(validateWorks),
    readFile(artistsPath, 'utf8').then(JSON.parse),
  ]).then(([works, artists]) => {
    const shards = Array.from({ length: shardCount }, () => new Map());
    for (const work of works) shards[shardFor(work.id)].set(work.id, work);
    return { works, artists, shards };
  });
  const detailIds = Array.from({ length: shardCount }, (_, index) => detailsPrefix + index);
  const moduleIds = [directoryId, ...detailIds];
  const serialized = value => 'JSON.parse(' + JSON.stringify(JSON.stringify(value)) + ')';

  return {
    name: 'calligraphy-catalog-modules',
    buildStart() {
      data = undefined;
      this.addWatchFile(worksPath);
      this.addWatchFile(artistsPath);
    },
    resolveId(id) {
      if (moduleIds.includes(id)) return '\0' + id;
    },
    async load(id) {
      const name = id.slice(1);
      if (id[0] !== '\0' || !moduleIds.includes(name)) return;
      const { works, artists, shards } = await loadData();

      if (name === directoryId) {
        const artistByWork = new Map(works.map(work => [work.id, work.artist]));
        const artistsById = Object.fromEntries(Object.entries(artists)
          .flatMap(([artistId, workIds]) => artistByWork.has(workIds[0]) ? [[artistId, artistByWork.get(workIds[0])]] : []));
        // Send column names once. Preserve optional source-plate flags and nullable covers.
        const summaries = works.map(summarize);
        const fields = Object.keys(summaries[0] ?? {}).filter(field => field !== 'hasSourcePlates');
        const rows = summaries.map(entry => {
          const row = fields.map(field => entry[field]);
          if (entry.hasSourcePlates) row.push(true);
          return row;
        });
        const columns = fields.join(', ');
        const loaders = detailIds.map(shardId => '() => import(' + JSON.stringify(shardId) + ')');
        return [
          'export const entries = ' + serialized(rows) + `.map(([ ${[...fields, 'hasSourcePlates'].join(', ')} ]) =>
            ({ ${columns}${columns ? ',' : ''} ...(hasSourcePlates ? { hasSourcePlates: true } : {}) }));`,
          'export const artistsById = ' + serialized(artistsById) + ';',
          'const loaders = [' + loaders.join(',') + '];',
          'export async function loadWork(shard, id) { const { default: works } = await loaders[shard](); return works[id]; }',
        ].join('\n');
      }

      const shard = detailIds.indexOf(name);
      return 'export default ' + serialized(Object.fromEntries(shards[shard])) + ';';
    },
    hotUpdate({ file, server }) {
      const changedPath = resolve(file);
      if (changedPath !== worksPath && changedPath !== artistsPath) return;
      data = undefined;
      for (const name of moduleIds) {
        const module = this.environment.moduleGraph.getModuleById('\0' + name);
        if (module) this.environment.moduleGraph.invalidateModule(module);
      }
      if (this.environment.name === 'client') server.ws.send({ type: 'full-reload' });
    },
  };
}