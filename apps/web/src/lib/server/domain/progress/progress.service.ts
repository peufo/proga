import type { Catalog } from '../../catalog/catalog';
import type { Db } from '../db';
import { NotFoundError } from '../errors';
import { calendarDate, fromDateColumn, toDateColumn } from '../time';
import { progressOf, type Progress } from './progress';

export type ProgressService = ReturnType<typeof createProgressService>;

/** Objectif et acquis déclarés, et tout ce qui se calcule à partir des résultats. */
export function createProgressService(db: Db, { steps }: Pick<Catalog, 'steps'>) {
	function assertStep(stepId: string) {
		if (!steps.has(stepId)) throw new NotFoundError(`Step ${stepId} not found`);
	}

	return {
		async overview(ownerId: string, now = new Date()): Promise<Progress> {
			const today = calendarDate(now);
			const [rows, declaredRows, goalRow] = await Promise.all([
				db.result.findMany({
					where: { ownerId, deletedAt: null },
					select: { exerciseId: true, date: true, sets: true }
				}),
				db.declaredStep.findMany({ where: { ownerId, deletedAt: null } }),
				db.goal.findUnique({ where: { ownerId } })
			]);
			const results = rows.map((row) => ({ ...row, date: fromDateColumn(row.date) }));
			const declared = new Map(
				declaredRows.map((row) => [row.stepId, fromDateColumn(row.declaredOn)])
			);
			return progressOf(steps, { goalId: goalRow?.stepId ?? null, results, declared }, today);
		},

		/** Choisit l'étape visée, à la place de la précédente. */
		async chooseGoal(ownerId: string, stepId: string): Promise<void> {
			assertStep(stepId);
			await db.goal.upsert({
				where: { ownerId },
				create: { ownerId, stepId },
				update: { stepId }
			});
		},

		/** Déclare une étape acquise ; une étape déjà déclarée garde sa date. */
		async declareStep(ownerId: string, stepId: string, now = new Date()): Promise<void> {
			assertStep(stepId);
			const declaredOn = toDateColumn(calendarDate(now));
			await db.declaredStep.createMany({
				data: [{ ownerId, stepId, declaredOn }],
				skipDuplicates: true
			});
			await db.declaredStep.updateMany({
				where: { ownerId, stepId, deletedAt: { not: null } },
				data: { declaredOn, deletedAt: null }
			});
		},

		/** Retire un acquis déclaré, même si l'étape a disparu ; sans effet s'il l'est déjà. */
		async retractStep(ownerId: string, stepId: string): Promise<void> {
			await db.declaredStep.updateMany({
				where: { ownerId, stepId, deletedAt: null },
				data: { deletedAt: new Date() }
			});
		}
	};
}
