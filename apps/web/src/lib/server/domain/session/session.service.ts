import { randomUUID } from 'node:crypto';
import type { Catalog } from '../../catalog/catalog';
import type { Db } from '../db';
import type { Progress } from '../progress/progress';
import { createProgressService } from '../progress/progress.service';
import { createResultsService } from '../results/results.service';
import { calendarDate } from '../time';
import { planSession, type SessionPlan } from './plan';

export type SessionService = ReturnType<typeof createSessionService>;

/** La session du jour, d'après l'objectif, les acquis et tous les résultats. */
export function createSessionService(db: Db, catalog: Catalog) {
	const progress = createProgressService(db, catalog);
	const results = createResultsService(db, catalog);

	/** L'avancement et la session, calculés ensemble. */
	async function today(
		ownerId: string,
		now = new Date()
	): Promise<{ progress: Progress; plan: SessionPlan }> {
		const [overview, newestFirst] = await Promise.all([
			progress.overview(ownerId, now),
			results.list(ownerId)
		]);
		const plan = planSession(
			catalog,
			overview,
			newestFirst.toReversed(),
			calendarDate(now),
			randomUUID
		);
		return { progress: overview, plan };
	}

	return {
		today,
		async plan(ownerId: string, now = new Date()): Promise<SessionPlan> {
			return (await today(ownerId, now)).plan;
		}
	};
}
