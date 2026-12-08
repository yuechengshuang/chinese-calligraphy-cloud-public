// Match copied titles and multi-part queries without changing catalogue spelling or attribution.
const normalize=(text:string)=>text.normalize('NFKC').toLocaleLowerCase().replace(/[《》〈〉「」『』]/g,'').trim();
export function searchTerms(query:string, aliases: Readonly<Record<string,string>>):string[] {
  return normalize(query).split(/\s+/u).filter(Boolean).map(term=>normalize(Object.hasOwn(aliases, term) ? aliases[term] : term));
}

/** Each query term may match a different field (for example author + title). */
export function matchesSearch(fields:readonly string[],terms:readonly string[]):boolean {
  const normalized=fields.map(normalize);
  return terms.every(term=>normalized.some(field=>field.includes(term)));
}

/** Keep ties in catalogue order, including different works with the same title. */
export function prioritizeTitles<T>(items: T[], terms: readonly string[], titleOf: (item: T) => string): T[] {
  if (!terms.length) return items;
  const exact: T[] = [];
  const prefix: T[] = [];
  const other: T[] = [];
  for (const item of items) {
    const title = normalize(titleOf(item));
    if (terms.includes(title)) exact.push(item);
    else if (terms.some(term => title.startsWith(term))) prefix.push(item);
    else other.push(item);
  }
  return [...exact, ...prefix, ...other];
}
