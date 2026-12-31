import { randomUUID } from 'node:crypto';
import type { Catalog } from '../../catalog/catalog';
import type { Db } from '../db';
import type { Progress } from '../progress/progress';
import { createProgressService } from '../progress/progress.service';
import { createResultsService } from '../results/results.service';
import type { Result } from '../results/types';
import { createSettingsService } from '../settings/settings.service';
import { calendarDate } from '../time';
import { otherSessions, planSession, type SessionPlan } from './plan';

/** À la place d'un identifiant : une nouvelle session. */
export const NEW_SESSION = 'new';

export type SessionService = ReturnType<typeof createSessionService>;

/** Temps sans résultat après lequel une session est finie, en millisecondes. */
export const SESSION_IDLE_MS = 60 * 60 * 1000;

/** Session demandée. Sans rien, celle en cours, ou une nouvelle sur l'objectif suggéré. */
export interface AskedSession {
	/** `new` en commence une même si une autre est en cours. */
	sessionId?: string;
	/** Objectif choisi. Une session en cours sur un autre ne prend pas sa place. */
	goalId?: string;
}

/**
 * Session en cours, ou `null` : celle du dernier résultat enregistré, s'il est récent. Des séries
 * envoyées un autre jour que le leur viennent d'un téléphone resté hors ligne : leur session est
 * finie.
 */
function openSession(results: readonly Result[], now: Date, goalId?: string): string | null {
	let last: Result | null = null;
	for (const result of results) {
		if (result.sessionId && (!last || result.createdAt > last.createdAt)) last = result;
	}
	if (!last || last.date !== calendarDate(last.createdAt)) return null;
	if (goalId !== undefined && last.goalId !== goalId) return null;
	return now.getTime() - last.createdAt.getTime() < SESSION_IDLE_MS ? last.sessionId : null;
}

/** La session à faire, d'après les objectifs, les acquis, tous les résultats et le matériel. */
export function createSessionService(db: Db, catalog: Catalog) {
	const progress = createProgressService(db, catalog);
	const history = createResultsService(db, catalog);
	const settings = createSettingsService(db);

	async function read(ownerId: string, now: Date, { sessionId, goalId }: AskedSession = {}) {
		const [overview, newestFirst, equipment] = await Promise.all([
			progress.overview(ownerId, now),
			history.list(ownerId),
			settings.equipmentOf(ownerId)
		]);
		const results = newestFirst.toReversed();
		const asked = sessionId === NEW_SESSION ? randomUUID() : sessionId;
		const at = {
			sessionId: asked ?? openSession(newestFirst, now, goalId) ?? randomUUID(),
			goalId,
			today: calendarDate(now),
			equipment
		};
		const plan = planSession(catalog, overview, results, at, randomUUID);
		return { progress: overview, plan, results };
	}

	return {
		/** L'avancement et la session, calculés ensemble. */
		async today(
			ownerId: string,
			now = new Date()
		): Promise<{ progress: Progress; plan: SessionPlan }> {
			return read(ownerId, now);
		},

		/** Avec en plus les nouvelles sessions qu'on peut lui préférer. */
		async choices(
			ownerId: string,
			now = new Date()
		): Promise<{ progress: Progress; plan: SessionPlan; others: SessionPlan[] }> {
			const { progress, plan, results } = await read(ownerId, now);
			const { today, equipment } = plan;
			const at = { sessionId: randomUUID(), today, equipment };
			const others = otherSessions(catalog, progress, plan, results, at, randomUUID);
			return { progress, plan, others };
		},

		async plan(ownerId: string, now = new Date(), asked?: AskedSession): Promise<SessionPlan> {
			return (await read(ownerId, now, asked)).plan;
		}
	};
}
