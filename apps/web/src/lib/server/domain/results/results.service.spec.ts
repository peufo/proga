import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { testCatalog } from '../../testing/test-catalog';
import { useTestDatabase } from '../../testing/db';
import { createTestUser } from '../../testing/users';
import { ConflictError, NotFoundError } from '../errors';
import { createResultsService } from './results.service';

const db = useTestDatabase();
const results = createResultsService(db, testCatalog);
const input = { exerciseId: 'hang', date: '2026-07-05', sets: [6, 6, 6, 4] };

let owner: string;
let other: string;
beforeEach(async () => {
	owner = await createTestUser(db);
	other = await createTestUser(db, 'other');
});

describe('create', () => {
	it('stores the sets on their calendar day', async () => {
		const created = await results.create(owner, input);

		expect(created).toMatchObject({ ...input, session: null });
		expect(await results.list(owner)).toEqual([created]);
		const [row] = await db.$queryRaw<{ date: string }[]>`SELECT date::text FROM results`;
		expect(row?.date).toBe('2026-07-05');
	});

	it.each([
		['a finished session', { target: 6, feedback: 'failure' as const, light: false }],
		['a light session', { target: 6, feedback: 'good' as const, light: true }],
		['an interrupted session', { target: 6, feedback: null, light: false }]
	])('stores %s', async (_, session) => {
		await results.create(owner, { ...input, session });
		expect(await results.list(owner)).toMatchObject([{ session }]);
	});

	it('keeps several results of the same exercise on the same day', async () => {
		await results.create(owner, input);
		await results.create(owner, input);
		expect(await results.list(owner)).toHaveLength(2);
	});

	it('refuses an unknown or retired exercise', async () => {
		for (const exerciseId of ['ghost', 'old']) {
			await expect(results.create(owner, { ...input, exerciseId })).rejects.toThrow(NotFoundError);
		}
	});

	it('returns the existing result when replayed with the same id', async () => {
		const id = randomUUID();
		const first = await results.create(owner, { ...input, id });
		const replayed = await results.create(owner, { ...input, id, sets: [1] });

		expect(replayed).toEqual(first);
	});

	it('returns the existing result when replayed after its exercise was retired', async () => {
		const id = randomUUID();
		await db.result.create({
			data: { id, ownerId: owner, exerciseId: 'old', date: new Date('2026-07-05'), sets: [6] }
		});

		expect(await results.create(owner, { ...input, id, exerciseId: 'old' })).toMatchObject({ id });
	});

	it('creates one result when sent twice at once', async () => {
		const id = randomUUID();
		const [a, b] = await Promise.all([
			results.create(owner, { ...input, id }),
			results.create(owner, { ...input, id })
		]);

		expect(a).toEqual(b);
		expect(await db.result.count()).toBe(1);
	});

	it('leaves a deleted result deleted when replayed', async () => {
		const id = randomUUID();
		await results.create(owner, { ...input, id });
		await results.remove(owner, id);

		await expect(results.create(owner, { ...input, id })).rejects.toThrow(ConflictError);
		expect(await results.list(owner)).toEqual([]);
	});

	it('says no more about the id of another account than about a deleted one', async () => {
		const id = randomUUID();
		await results.create(other, { ...input, id });

		await expect(results.create(owner, { ...input, id })).rejects.toThrow(
			new ConflictError(`Result id ${id} is not available`)
		);
	});
});

describe('list', () => {
	it('gives the latest day first, then the latest entry, for one exercise or all', async () => {
		const add = (exerciseId: string, date: string, set: number) =>
			results.create(owner, { exerciseId, date, sets: [set] });
		await add('hang', '2026-07-05', 1);
		await add('hold', '2026-07-06', 2);
		await add('hang', '2026-07-05', 3);
		await add('hang', '2026-07-01', 4);

		const values = async (filter?: { exerciseId: string }) =>
			(await results.list(owner, filter)).flatMap(({ sets }) => sets);
		expect(await values()).toEqual([2, 3, 1, 4]);
		expect(await values({ exerciseId: 'hang' })).toEqual([3, 1, 4]);
	});

	it('leaves out the results of another account', async () => {
		await results.create(other, input);

		expect(await results.list(owner)).toEqual([]);
		expect(await results.list(owner, { exerciseId: input.exerciseId })).toEqual([]);
	});
});

describe('save', () => {
	const session = { target: 6, feedback: 'good' as const, light: false };

	it('creates, then corrects the same result', async () => {
		const id = randomUUID();
		const noted = { ...input, id, sessionId: randomUUID(), goalId: 'hold-1' };
		await results.save(owner, { ...noted, session });
		await results.save(owner, { ...noted, session });
		const failed = { ...session, feedback: 'failure' as const };
		await results.save(owner, { ...noted, sets: [6, 5], session: failed });

		const corrected = { ...noted, sets: [6, 5], session: failed };
		expect(await results.list(owner)).toMatchObject([corrected]);

		// La fiche de l'exercice ne connaît ni la session ni son objectif : elle les laisse.
		await results.save(owner, { ...input, id, sets: [6, 4], session: failed });
		expect(await results.list(owner)).toMatchObject([{ ...corrected, sets: [6, 4] }]);
	});

	it('refuses a deleted result and the one of another account', async () => {
		const id = randomUUID();
		await results.save(owner, { ...input, id });
		await expect(results.save(other, { ...input, id, sets: [1] })).rejects.toThrow(ConflictError);
		await results.remove(owner, id);
		await expect(results.save(owner, { ...input, id, sets: [1] })).rejects.toThrow(ConflictError);
	});
});

describe('update', () => {
	const session = { target: 6, feedback: 'failure' as const, light: false };

	it('corrects the day and the sets, and leaves the session as it is', async () => {
		const { id } = await results.create(owner, { ...input, session });
		const updated = await results.update(owner, id, { date: '2026-07-04', sets: [5] });

		expect(updated).toMatchObject({ id, date: '2026-07-04', sets: [5], session });
		expect(await results.list(owner)).toEqual([updated]);
	});

	it('corrects the feedback', async () => {
		const { id } = await results.create(owner, { ...input, session });
		const corrected = { ...session, feedback: 'good' as const };

		expect(await results.update(owner, id, { ...input, session: corrected })).toMatchObject({
			session: corrected
		});
	});

	it('corrects and removes a result whose exercise left the bank', async () => {
		const { id } = await db.result.create({
			data: { ownerId: owner, exerciseId: 'ghost', date: new Date('2026-07-05'), sets: [1] }
		});

		expect(await results.update(owner, id, { date: '2026-07-05', sets: [2] })).toMatchObject({
			exerciseId: 'ghost',
			sets: [2]
		});
		await results.remove(owner, id);
		expect(await results.list(owner)).toEqual([]);
	});

	it('refuses an unknown, deleted or foreign result', async () => {
		const deleted = await results.create(owner, input);
		await results.remove(owner, deleted.id);
		const foreign = await results.create(other, input);

		for (const id of [randomUUID(), deleted.id, foreign.id]) {
			await expect(results.update(owner, id, input)).rejects.toThrow(NotFoundError);
		}
	});
});

describe('remove', () => {
	it('hides the result, keeps its row and can be repeated', async () => {
		const { id } = await results.create(owner, input);
		await results.remove(owner, id);
		await results.remove(owner, id);

		expect(await results.list(owner)).toEqual([]);
		expect(await db.result.count()).toBe(1);
	});

	it('does not touch the result of another account', async () => {
		const { id } = await results.create(other, input);
		await results.remove(owner, id);
		expect(await results.list(other)).toHaveLength(1);
	});
});
