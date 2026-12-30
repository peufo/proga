import { ownerOf } from '#lib/server/web/guards.js';
import { readHome } from '#lib/server/web/services.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => ({ home: await readHome(ownerOf(event)) });
