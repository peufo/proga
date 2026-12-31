import { EQUIPMENT } from '#lib/server/catalog/schema.js';
import { NEW_SESSION, type AskedSession } from '#lib/server/domain/index.js';
import { ownerOf } from '#lib/server/web/guards.js';
import { chosenGoalSchema } from '#lib/server/web/schemas/results.js';
import { sessions } from '#lib/server/web/services.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	// `?new` : une nouvelle session, demandée depuis l'accueil.
	const isNew = event.url.searchParams.has(NEW_SESSION);
	// `?goal=` : celle de l'objectif choisi.
	const goalId = chosenGoalSchema.parse(event.url.searchParams.get('goal') ?? undefined);
	const plan = await sessions.plan(ownerOf(event), new Date(), {
		sessionId: isNew ? NEW_SESSION : undefined,
		goalId
	});
	// Ce qu'une relecture redemandera. Inconnu ou atteint, l'objectif a laissé la place au suggéré.
	const asked: AskedSession = {
		sessionId: isNew ? plan.sessionId : undefined,
		goalId: plan.goal?.id === goalId ? goalId : undefined
	};
	return { plan, asked, allEquipment: EQUIPMENT };
};
