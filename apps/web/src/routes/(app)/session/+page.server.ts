import { ownerOf } from '#lib/server/web/guards.js';
import { sessions } from '#lib/server/web/services.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => ({
	plan: await sessions.plan(ownerOf(event))
});
