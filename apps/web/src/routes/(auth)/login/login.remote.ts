import { invalid, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { form, getRequestEvent } from '$app/server';
import { auth } from '#lib/server/auth.js';
import { authErrorMessage } from '#lib/server/auth-errors.js';
import { REDIRECT_PARAM, safeRedirectTo } from '#lib/server/web/redirect-to.js';
import { loginSchema } from '#lib/server/web/schemas/accounts.js';

/** Connexion, puis retour à la page demandée (`event.url` est l'URL de la page). */
export const login = form(loginSchema, async (credentials) => {
	const { request, url } = getRequestEvent();
	try {
		await auth.api.signInEmail({ body: credentials, headers: request.headers });
	} catch (error) {
		invalid(
			error instanceof APIError
				? authErrorMessage(error, 'Connexion impossible.')
				: 'Erreur inattendue. Réessaie.'
		);
	}
	redirect(303, safeRedirectTo(url.searchParams.get(REDIRECT_PARAM)) ?? '/');
});
