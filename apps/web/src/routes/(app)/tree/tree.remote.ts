import { invalid } from '@sveltejs/kit';
import { form, getRequestEvent } from '$app/server';
import { NotFoundError } from '#lib/server/domain/index.js';
import { ownerOf } from '#lib/server/web/guards.js';
import { stepSchema } from '#lib/server/web/schemas/progress.js';
import { progress } from '#lib/server/web/services.js';

/** Lance `change` ; une étape retirée de l'arbre entre-temps devient une erreur du formulaire. */
async function changeStep(change: Promise<void>) {
	try {
		await change;
	} catch (error) {
		if (error instanceof NotFoundError) {
			invalid('Cette étape n’existe plus. Recharge la page.');
		}
		throw error;
	}
}

export const addGoal = form(stepSchema, ({ id }) =>
	changeStep(progress.addGoal(ownerOf(getRequestEvent()), id))
);

export const removeGoal = form(stepSchema, ({ id }) =>
	changeStep(progress.removeGoal(ownerOf(getRequestEvent()), id))
);

export const declareStep = form(stepSchema, ({ id }) =>
	changeStep(progress.declareStep(ownerOf(getRequestEvent()), id))
);

export const retractStep = form(stepSchema, ({ id }) =>
	changeStep(progress.retractStep(ownerOf(getRequestEvent()), id))
);
