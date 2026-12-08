import { artistAliases as POET_ALIASES } from "../calligraphy/directory";
import { searchPoets, resolveCanonicalPoet, aliasNoticeNames, type PoetRow } from "./load";

export { POET_ALIASES };

// 查无此「诗人」的体面解释 — famous names people WILL search that genuinely aren't poet rows:
// prose masters, philosophers, and 蒙学 texts. Shown only when the normal search returns nothing,
// so a borderline entry that IS in the corpus can never be masked by this copy.
export const NOT_POETS: Record<string, string> = {
  庄子: "庄子存世为《庄子》散文(逍遥游/齐物论…),非诗——诗云只收诗。他的文章和一切可能的文字一样,躺在虚空的某个编号上:去「探诗」把全文贴入,可算出它的唯一住址。",
  庄周: "庄周存世为《庄子》散文,非诗——诗云只收诗。可在「探诗」里为《逍遥游》算出它在虚空中的编号。",
  老子: "老子存世为《道德经》,韵散相间但非诗——诗云只收诗。可在「探诗」里为任意章节算出虚空编号。",
  孔子: "孔子述而不作,《论语》是语录散文;《诗经》为他所编订而非所作(诗经本身在星图里,搜「诗经」)。",
  孟子: "孟子存世为《孟子》散文,非诗——诗云只收诗。",
  墨子: "墨子存世为《墨子》散文,非诗——诗云只收诗。",
  司马迁: "司马迁存世为《史记》,千古之文,非诗——诗云只收诗。",
  诸葛亮: "诸葛亮存世为《出师表》《诫子书》等文;《梁甫吟》学界多认作无名古辞。诗云只收诗,故星图无他——可在「探诗」里为《诫子书》算出它的虚空编号。",
  三字经: "《三字经》是蒙学韵文,非诗(作者王应麟在星图里——以他的诗;搜「王应麟」)。",
  千字文: "《千字文》是蒙学韵文,非诗(作者周兴嗣)。诗云只收诗。",
  百家姓: "《百家姓》是蒙学读物,非诗。诗云只收诗。",
  论语: "《论语》是语录散文,非诗。诗云只收诗。",
  道德经: "《道德经》韵散相间,传统不归入诗。可在「探诗」里为任意章节算出虚空编号。",
  出师表: "《出师表》是诸葛亮的奏表散文,非诗——可在「探诗」里贴入全文,算出它在虚空中的编号。",
  兰亭集序: "《兰亭集序》是王羲之的散文,非诗——但他的《兰亭诗》在星图里:搜「王羲之」。",
  桃花源记: "《桃花源记》是陶潜的散文(其后所附《桃花源诗》是诗)——搜「陶潜」即见他的星团。",
};

const GENERIC_MISS =
  "诗云未收录这个名字——可能 ta 以本名/别名行世(如「陶渊明」实为「陶潜」),或其传世之作是文章而非诗(诗云只收诗)。";

export interface PoetSearchSmart {
  results: PoetRow[];
  /** explanatory line under the input: alias redirect, prose-master explanation, or generic miss */
  note: string | null;
}

// canonical 别名层 (G2, data-driven — NOT a hardcoded name table like POET_ALIASES/GIFT_ALIAS above):
// a corpus-merged identity (e.g. 唐温如 → 唐珙) ships as a poemCount:0 PoetRow carrying `mergedInto`
// (build-data.mjs, from corpus poets.jsonl). Substring search still MATCHES the alias's own name (it's
// a real row with a real `name`), so without this redirect a search for 唐温如 would surface a dead
// 0-poem entry. Mirrors the POET_ALIASES note mechanism ("「X」即「Y」") but keyed off the DATA, so a
// future merge needs zero code changes here.
function redirectMerged(rows: PoetRow[], limit: number): PoetSearchSmart | null {
  const alias = rows.find((p) => p.mergedInto);
  if (!alias) return null;
  const { canonical, aliasName } = resolveCanonicalPoet(alias);
  if (!aliasName) return null; // dead mergedInto target (data desync) — degrade to normal results below
  const exact = searchPoets(canonical.name, limit).filter((p) => p.name === canonical.name && !p.mergedInto);
  const rest = rows.filter((p) => !p.mergedInto && !exact.some((e) => e.id === p.id));
  // same-name merge (唐珙|ming → 唐珙|yuan): aliasNoticeNames dynasty-suffixes both sides so the note
  // isn't self-referential (「唐珙(明)」即「唐珙(元)」); different names pass through untouched.
  const [aName, cName] = aliasNoticeNames(alias, canonical);
  return { results: [...exact, ...rest].slice(0, limit), note: `「${aName}」即「${cName}」` };
}

/** Poet search with the alias layer + graceful-miss copy. Drop-in for searchPoets in the UI. */
export function searchPoetsSmart(q: string, limit = 24): PoetSearchSmart {
  const s = q.trim();
  if (!s) return { results: [], note: null };
  const direct = searchPoets(s, limit);
  // a REAL, non-merged poet row with exactly this name always wins over the alias tables (defensive:
  // today no alias key collides with a row — poetAliases.test.ts asserts it — but future corpus updates
  // could add e.g. a contemporary poet writing under 「小山」). Still DROP any merged-alias rows mixed
  // into the substring match (e.g. querying 唐珙 also substring-matches the 唐珙|ming alias row) so a
  // 0-poem redirect entry never appears clickable in the results list.
  if (direct.some((p) => p.name === s && !p.mergedInto)) {
    return { results: direct.filter((p) => !p.mergedInto), note: null };
  }
  // data-driven merge redirect takes priority over the hardcoded POET_ALIASES table (a corpus-merged
  // identity is authoritative provenance, not a mere 字/号 nicety).
  const merged = redirectMerged(direct, limit);
  if (merged) return merged;
  const canonical = POET_ALIASES[s];
  if (canonical) {
    // exact alias: surface the canonical poet(s) first, then any other substring matches
    const exact = searchPoets(canonical, limit).filter((p) => p.name === canonical);
    const rest = direct.filter((p) => !exact.some((e) => e.id === p.id));
    return { results: [...exact, ...rest].slice(0, limit), note: `「${s}」即「${canonical}」` };
  }
  // NOT_POETS explanation shows whenever there's no EXACT row for the query — even if substring
  // matches exist (搜「庄子」 hits the contemporary poet 庄子轩; the philosopher still deserves his line).
  if (NOT_POETS[s]) return { results: direct, note: NOT_POETS[s] };
  if (direct.length) return { results: direct, note: null };
  return { results: direct, note: GENERIC_MISS };
}
