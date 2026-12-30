import { ownerOf } from '#lib/server/web/guards.js';
import { settings } from '#lib/server/web/services.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => ({
	avatar: await settings.avatarOf(ownerOf(event))
});
