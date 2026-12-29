import { catalog } from '#lib/server/catalog/index.js';
import { db } from '#lib/server/db/index.js';
import {
	createAccountsService,
	createProgressService,
	createResultsService
} from '#lib/server/domain/index.js';

// Services du domaine partagés par les pages web.
export const accounts = createAccountsService(db);
export const results = createResultsService(db, catalog);
export const progress = createProgressService(db, catalog);
