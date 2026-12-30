import { redirect } from '@sveltejs/kit';
import { command, getRequestEvent, query } from '$app/server';
import { ConflictError, NotFoundError, type SessionPlan } from '#lib/server/domain/index.js';
import { results, sessions } from '#lib/server/web/services.js';
import { askedSessionSchema, sessionResultSchema } from '#lib/server/web/schemas/results.js';

export type SaveOutcome =
	| { status: 'saved'; plan: SessionPlan }
	/** Connexion expirée : à renvoyer une fois reconnecté. */
	| { status: 'signed-out' }
	/** Exercice retiré, ou résultat supprimé : renvoyer ne changera rien. */
	| { status: 'refused' };

/**
 * Enregistre les séries d'un exercice et rend ce qui reste à faire. Une `command` plutôt qu'un
 * `form` : l'envoi part tout seul après la dernière série, sans champ ni bouton d'envoi.
 */
export const saveResult = command(
	sessionResultSchema,
	async ({ session, ...input }): Promise<SaveOutcome> => {
		// Pas de `ownerOf` : une `command` ne peut pas rediriger vers la connexion.
		const { user } = getRequestEvent().locals;
		if (!user) return { status: 'signed-out' };
		try {
			await results.save(user.id, { ...input, session: session ?? undefined });
		} catch (error) {
			if (error instanceof NotFoundError || error instanceof ConflictError) {
				return { status: 'refused' };
			}
			throw error;
		}
		return {
			status: 'saved',
			plan: await sessions.plan(user.id, new Date(), { sessionId: input.sessionId })
		};
	}
);

/** La session en cours ou la prochaine, relue au retour sur la page ; ou celle demandée. */
export const readPlan = query(askedSessionSchema, (asked): Promise<SessionPlan> => {
	// Pas de `ownerOf` : une `query` n'a pas le droit de lire l'adresse de la page.
	const { user } = getRequestEvent().locals;
	if (!user) redirect(303, '/login?redirectTo=/session');
	return sessions.plan(user.id, new Date(), asked);
});
