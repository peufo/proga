import { json } from '@sveltejs/kit';
import { BUILD_COMMIT } from '$app/env/private';
import { isDatabaseUp } from '#lib/server/db/health.js';
import { db } from '#lib/server/db/index.js';
import type { RequestHandler } from './$types';

// Santé de l'app, sans connexion : lue par Docker (`compose.prod.yml`) et par la mise en ligne,
// qui y vérifie le commit. Hors de l'API Hono, donc du contrat des clients.
export const GET: RequestHandler = async () => {
	const up = await isDatabaseUp(db);
	return json(
		{ status: up ? 'ok' : 'database_unavailable', commit: BUILD_COMMIT },
		{ status: up ? 200 : 503, headers: { 'cache-control': 'no-store' } }
	);
};
