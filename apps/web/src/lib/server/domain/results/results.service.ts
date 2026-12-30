// Résultats (doc/story/sport.md) : les séries d'un exercice, un jour donné. Un résultat ne connaît
// ni l'arbre ni ses étapes. Plusieurs résultats peuvent porter sur le même jour et le même exercice.
import { isDeepStrictEqual } from 'node:util';
import type { Catalog } from '../../catalog/catalog';
import type { Result as ResultRow } from '../../db/generated/prisma/client';
import type { Db } from '../db';
import { ConflictError, NotFoundError } from '../errors';
import { fromDateColumn, toDateColumn } from '../time';
import type { Result, ResultChanges, ResultInput } from './types';

export type ResultsService = ReturnType<typeof createResultsService>;

function toResult({ target, feedback, light, ...row }: ResultRow): Result {
	return {
		id: row.id,
		exerciseId: row.exerciseId,
		sessionId: row.sessionId,
		goalId: row.goalId,
		date: fromDateColumn(row.date),
		sets: row.sets,
		session: target === null ? null : { target, feedback, light },
		createdAt: row.createdAt
	};
}

function toColumns({ date, sets, session }: ResultChanges) {
	return { date: toDateColumn(date), sets, ...session };
}

export function createResultsService(db: Db, { exercises }: Pick<Catalog, 'exercises'>) {
	/** Résultat déjà créé avec cet `id`, ou `null` si l'`id` est libre. */
	async function findReplayed(ownerId: string, id: string): Promise<Result | null> {
		const row = await db.result.findUnique({ where: { id } });
		if (!row) return null;
		// Même message pour un résultat supprimé et pour celui d'un autre compte.
		if (row.ownerId !== ownerId || row.deletedAt) {
			throw new ConflictError(`Result id ${id} is not available`);
		}
		return toResult(row);
	}

	return {
		/** Résultats non supprimés, du plus récent au plus ancien. */
		async list(ownerId: string, { exerciseId }: { exerciseId?: string } = {}): Promise<Result[]> {
			const rows = await db.result.findMany({
				where: { ownerId, exerciseId, deletedAt: null },
				orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }]
			});
			return rows.map(toResult);
		},

		/**
		 * Note un résultat, sur un exercice de la banque qui n'est pas retiré. Rejouée avec le même
		 * `id`, la création rend le résultat existant, ou une `ConflictError` s'il a été supprimé.
		 */
		async create(
			ownerId: string,
			{ id, exerciseId, sessionId, goalId, ...input }: ResultInput
		): Promise<Result> {
			// Avant l'exercice : il a pu être retiré depuis le premier envoi.
			const replayed = id ? await findReplayed(ownerId, id) : null;
			if (replayed) return replayed;

			const exercise = exercises.get(exerciseId);
			if (!exercise || exercise.retired) {
				throw new NotFoundError(`Exercise ${exerciseId} not found`);
			}
			const [created] = await db.result.createManyAndReturn({
				data: [{ id, ownerId, exerciseId, sessionId, goalId, ...toColumns(input) }],
				skipDuplicates: true
			});
			// Rien d'inséré : un envoi simultané vient de prendre l'`id`.
			const result = created ? toResult(created) : id && (await findReplayed(ownerId, id));
			if (!result) throw new Error(`Result ${id} was neither created nor found`);
			return result;
		},

		/** Corrige un résultat, même si son exercice a disparu de la banque. */
		async update(ownerId: string, id: string, changes: ResultChanges): Promise<Result> {
			const [updated] = await db.result.updateManyAndReturn({
				where: { id, ownerId, deletedAt: null },
				data: toColumns(changes)
			});
			if (!updated) throw new NotFoundError(`Result ${id} not found`);
			return toResult(updated);
		},

		/**
		 * Note un résultat, ou remplace celui qui porte déjà cet `id`. Rejoué, un même envoi ne
		 * change rien : une session l'utilise pour renvoyer ce que le réseau a pu perdre.
		 */
		async save(ownerId: string, input: ResultInput & { id: string }): Promise<Result> {
			const { id, date, sets, session } = input;
			const saved = await this.create(ownerId, input);
			return isDeepStrictEqual(
				{ date, sets, session: session ?? null },
				{ date: saved.date, sets: saved.sets, session: saved.session }
			)
				? saved
				: this.update(ownerId, id, { date, sets, session });
		},

		/** Supprime un résultat ; sans effet s'il l'est déjà. */
		async remove(ownerId: string, id: string): Promise<void> {
			await db.result.updateMany({
				where: { id, ownerId, deletedAt: null },
				data: { deletedAt: new Date() }
			});
		}
	};
}
