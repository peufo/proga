import { setTimeout } from 'node:timers/promises';
import type { Db } from '#lib/server/domain/index.js';

/** Plus court que le délai du contrôle de santé de `compose.prod.yml` (5 s). */
const TIMEOUT_MS = 3000;

/** Vrai si la base répond à temps. Une base figée laisserait sinon la requête en attente. */
export async function isDatabaseUp(db: Db, timeoutMs = TIMEOUT_MS): Promise<boolean> {
	const query = db.$queryRaw`SELECT 1`.then(
		() => true,
		() => false
	);
	return Promise.race([query, setTimeout(timeoutMs, false, { ref: false })]);
}
