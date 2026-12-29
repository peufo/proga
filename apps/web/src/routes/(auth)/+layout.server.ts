import { redirect } from '@sveltejs/kit';
import { REDIRECT_PARAM, safeRedirectTo } from '#lib/server/web/redirect-to.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(302, safeRedirectTo(url.searchParams.get(REDIRECT_PARAM)) ?? '/');
};
