import { catalog } from '#lib/server/catalog/index.js';
import { db } from '#lib/server/db/index.js';
import {
	createAccountsService,
	createProgressService,
	createResultsService,
	createSessionService,
	createSettingsService
} from '#lib/server/domain/index.js';
import { homeView, type HomeView } from '#lib/server/web/home.js';

// Services du domaine partagés par les pages web.
export const accounts = createAccountsService(db);
export const results = createResultsService(db, catalog);
export const progress = createProgressService(db, catalog);
export const sessions = createSessionService(db, catalog);
export const settings = createSettingsService(db);

/** L'accueil, pour la page et sa relecture. */
export async function readHome(ownerId: string, now = new Date()): Promise<HomeView> {
	return homeView(catalog, await sessions.choices(ownerId, now), now);
}
