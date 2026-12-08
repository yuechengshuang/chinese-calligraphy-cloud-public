import { readFileSync } from 'node:fs';
import { catalogSchema } from './schema';

export { artistDisplay } from './artistDisplay';

export const rawWorks: { id: string }[] = JSON.parse(readFileSync(new URL('./works.json', import.meta.url), 'utf8'));
export const works = catalogSchema.parse(rawWorks);
export const workById = new Map(works.map(work => [work.id, work]));
