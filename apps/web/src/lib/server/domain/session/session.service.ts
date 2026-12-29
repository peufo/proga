import { randomUUID } from 'node:crypto';
import type { Catalog } from '../../catalog/catalog';
import type { Db } from '../db';
import { createProgressService } from '../progress/progress.service';
import { createResultsService } from '../results/results.service';
import { calendarDate } from '../time';
import { planSession, type SessionPlan } from './plan';

export type SessionService = ReturnType<typeof createSessionService>;

/** La session du jour, d'après l'objectif, les acquis et tous les résultats. */
export function createSessionService(db: Db, catalog: Catalog) {
	const progress = createProgressService(db, catalog);
	const results = createResultsService(db, catalog);

	return {
		async plan(ownerId: string, now = new Date()): Promise<SessionPlan> {
			const [overview, newestFirst] = await Promise.all([
				progress.overview(ownerId, now),
				results.list(ownerId)
			]);
			return planSession(
				catalog,
				overview,
				newestFirst.toReversed(),
				calendarDate(now),
				randomUUID
			);
		}
	};
}
