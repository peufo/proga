import { randomUUID } from 'node:crypto';
import type { Catalog } from '../../catalog/catalog';
import type { Db } from '../db';
import type { Progress } from '../progress/progress';
import { createProgressService } from '../progress/progress.service';
import { createResultsService } from '../results/results.service';
import type { Result } from '../results/types';
import { calendarDate } from '../time';
import { planSession, type SessionPlan } from './plan';

/** À la place d'un identifiant : une nouvelle session. */
export const NEW_SESSION = 'new';

export type SessionService = ReturnType<typeof createSessionService>;

/** Temps sans résultat après lequel une session est finie, en millisecondes. */
export const SESSION_IDLE_MS = 60 * 60 * 1000;

/**
 * Session en cours, ou `null` : celle du dernier résultat enregistré, s'il est récent. Des séries
 * envoyées un autre jour que le leur viennent d'un téléphone resté hors ligne : leur session est
 * finie.
 */
function openSession(results: readonly Result[], now: Date): string | null {
	let last: Result | null = null;
	for (const result of results) {
		if (result.sessionId && (!last || result.createdAt > last.createdAt)) last = result;
	}
	if (!last || last.date !== calendarDate(last.createdAt)) return null;
	return now.getTime() - last.createdAt.getTime() < SESSION_IDLE_MS ? last.sessionId : null;
}

/** La session à faire, d'après l'objectif, les acquis et tous les résultats. */
export function createSessionService(db: Db, catalog: Catalog) {
	const progress = createProgressService(db, catalog);
	const results = createResultsService(db, catalog);

	/**
	 * L'avancement et la session, calculés ensemble. Sans `sessionId`, la session en cours, ou une
	 * nouvelle ; `new` en commence une même si une autre est en cours.
	 */
	async function today(
		ownerId: string,
		now = new Date(),
		sessionId?: string
	): Promise<{ progress: Progress; plan: SessionPlan }> {
		const [overview, newestFirst] = await Promise.all([
			progress.overview(ownerId, now),
			results.list(ownerId)
		]);
		const asked = sessionId === NEW_SESSION ? randomUUID() : sessionId;
		const plan = planSession(
			catalog,
			overview,
			newestFirst.toReversed(),
			{
				sessionId: asked ?? openSession(newestFirst, now) ?? randomUUID(),
				today: calendarDate(now)
			},
			randomUUID
		);
		return { progress: overview, plan };
	}

	return {
		today,
		async plan(ownerId: string, now = new Date(), sessionId?: string): Promise<SessionPlan> {
			return (await today(ownerId, now, sessionId)).plan;
		}
	};
}
