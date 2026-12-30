import { invalid } from '@sveltejs/kit';
import { form, getRequestEvent } from '$app/server';
import { ConflictError, NotFoundError } from '#lib/server/domain/index.js';
import { exerciseResultSchema, removedResultSchema } from '#lib/server/web/schemas/results.js';
import { results } from '#lib/server/web/services.js';
import { historyOf } from './history.server.js';

/** Pas de `ownerOf` : sa redirection vers la connexion ferait perdre la saisie sans le dire. */
function signedInOwner(advice: string): string {
	const { user } = getRequestEvent().locals;
	if (!user) invalid(`Ta connexion a expiré : rien n’est enregistré. ${advice}`);
	return user.id;
}

/** Note un résultat, ou corrige celui qui porte déjà cet `id`. Rend les résultats à jour. */
export const saveResult = form(exerciseResultSchema, async ({ session, ...input }) => {
	const owner = signedInOwner(
		'Note tes séries ailleurs avant de recharger la page : elles seront effacées.'
	);
	try {
		await results.save(owner, { ...input, session: session && { ...session, light: false } });
	} catch (error) {
		if (error instanceof ConflictError) invalid('Ce résultat a été supprimé entre-temps.');
		if (error instanceof NotFoundError) invalid('Cet exercice n’est plus dans la banque.');
		throw error;
	}
	return historyOf(owner, input.exerciseId);
});

/** Supprime un résultat, et rend ceux qui restent. */
export const removeResult = form(removedResultSchema, async ({ id, exerciseId }) => {
	const owner = signedInOwner('Recharge la page pour te reconnecter.');
	await results.remove(owner, id);
	return historyOf(owner, exerciseId);
});
