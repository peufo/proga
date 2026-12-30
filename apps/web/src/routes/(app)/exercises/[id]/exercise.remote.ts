import { invalid } from '@sveltejs/kit';
import { form, getRequestEvent } from '$app/server';
import { ConflictError, NotFoundError } from '#lib/server/domain/index.js';
import { exerciseResultSchema, removedResultSchema } from '#lib/server/web/schemas/results.js';
import { results } from '#lib/server/web/services.js';

/** Pas de `ownerOf` : sa redirection vers la connexion ferait perdre la saisie sans le dire. */
function signedInOwner(): string {
	const { user } = getRequestEvent().locals;
	if (!user) {
		invalid('Ta connexion a expiré : rien n’est enregistré. Recharge la page pour te reconnecter.');
	}
	return user.id;
}

/** Note un résultat, ou corrige celui qui porte déjà cet `id`. */
export const saveResult = form(exerciseResultSchema, async ({ session, ...input }) => {
	const owner = signedInOwner();
	try {
		await results.save(owner, { ...input, session: session && { ...session, light: false } });
	} catch (error) {
		if (error instanceof ConflictError) invalid('Ce résultat a été supprimé entre-temps.');
		if (error instanceof NotFoundError) invalid('Cet exercice n’est plus dans la banque.');
		throw error;
	}
});

export const removeResult = form(removedResultSchema, ({ id }) =>
	results.remove(signedInOwner(), id)
);
