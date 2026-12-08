import { POET_ALIASES } from '../data/poetAliases';
import { searchTerms as termsWithAliases } from './searchTerms';

export { matchesSearch, prioritizeTitles } from './searchTerms';

export function searchTerms(query: string) {
  return termsWithAliases(query, POET_ALIASES);
}
