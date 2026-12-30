import { catalog } from '#lib/server/catalog/index.js';
import { exerciseGroups } from '#lib/server/web/exercises.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ groups: exerciseGroups(catalog) });
