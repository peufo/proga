import { db } from '#lib/server/db/index.js';
import { createAccountsService } from '#lib/server/domain/index.js';

// Services du domaine partagés par les pages web.
export const accounts = createAccountsService(db);
