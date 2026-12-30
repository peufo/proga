import { redirect } from '@sveltejs/kit';
import { getRequestEvent, query } from '$app/server';
import { readHome } from '#lib/server/web/services.js';

/** L'accueil, relu à chaque ouverture et à chaque retour sur la page. */
export const refreshedHome = query(() => {
	// Pas de `ownerOf` : une `query` n'a pas le droit de lire l'adresse de la page.
	const { user } = getRequestEvent().locals;
	if (!user) redirect(303, '/login');
	return readHome(user.id);
});
