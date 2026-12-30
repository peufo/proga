import { NEW_SESSION } from '#lib/server/domain/index.js';
import { ownerOf } from '#lib/server/web/guards.js';
import { sessions } from '#lib/server/web/services.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	// `?new` : une nouvelle session, demandée depuis l'accueil.
	const isNew = event.url.searchParams.has(NEW_SESSION);
	const plan = await sessions.plan(ownerOf(event), new Date(), isNew ? NEW_SESSION : undefined);
	return { plan, isNew };
};
