import { redirect } from '@sveltejs/kit';
import { form, getRequestEvent } from '$app/server';
import { auth } from '#lib/server/auth.js';

/** Déconnexion, depuis les réglages. */
export const logout = form(async () => {
	await auth.api.signOut({ headers: getRequestEvent().request.headers });
	redirect(303, '/login');
});
