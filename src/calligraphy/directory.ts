import { entries } from 'virtual:calligraphy-directory';
import { calligraphyAliases } from '../data/calligraphyAliases';

export { entries };
export const workById = new Map(entries.map(entry => [entry.id, entry]));
export const artistAliases = calligraphyAliases(entries.map(entry => entry.artist));
