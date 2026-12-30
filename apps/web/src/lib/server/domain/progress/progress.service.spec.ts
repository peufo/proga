import { beforeEach, describe, expect, it } from 'vitest';
import { testCatalog } from '../../testing/test-catalog';
import { useTestDatabase } from '../../testing/db';
import { createTestUser } from '../../testing/users';
import { NotFoundError } from '../errors';
import { createResultsService } from '../results/results.service';
import { createProgressService } from './progress.service';

const db = useTestDatabase();
const progress = createProgressService(db, testCatalog);
const results = createResultsService(db, testCatalog);
/** 00:30 le 30 décembre à Zurich, encore le 29 en UTC. */
const now = new Date('2026-12-29T23:30:00Z');

let owner: string;
beforeEach(async () => {
	owner = await createTestUser(db);
});

const stateOf = async (stepId: string, account = owner) =>
	(await progress.overview(account, now)).states.get(stepId);

describe('overview', () => {
	it('is empty but complete for a new account', async () => {
		expect(await progress.overview(owner, now)).toMatchObject({
			goals: [],
			streak: 0,
			lastTrained: 'never'
		});
		expect((await stateOf('hang'))?.status).toBe('current');
	});

	it('gathers the goals, their paths, the steps in progress and the streak', async () => {
		await progress.addGoal(owner, 'hold-1');
		await results.create(owner, { exerciseId: 'hang', date: '2026-12-30', sets: [10] });
		await results.create(owner, { exerciseId: 'stretch', date: '2026-12-28', sets: [0] });

		const overview = await progress.overview(owner, now);

		expect(overview.goals).toMatchObject([
			{
				goal: { id: 'hold-1' },
				path: [{ id: 'hang' }, { id: 'hold-1' }],
				current: [{ id: 'hold-1' }]
			}
		]);
		expect(overview.streak).toBe(2);
		expect(overview.lastTrained).toBe('today');
		expect(overview.calendar).toHaveLength(52 * 7 + 3);
		const streak = { start: '2026-12-28', end: '2026-12-30', days: 2 };
		expect(overview.calendar.slice(-4)).toEqual([
			{ date: '2026-12-27', sets: 0, streak: null },
			{ date: '2026-12-28', sets: 1, streak },
			{ date: '2026-12-29', sets: 0, streak },
			{ date: '2026-12-30', sets: 1, streak }
		]);
	});

	it('has nothing in progress once the goal is passed', async () => {
		await progress.addGoal(owner, 'hang');
		await results.create(owner, { exerciseId: 'hang', date: '2026-12-30', sets: [10] });

		expect(await progress.overview(owner, now)).toMatchObject({
			goals: [{ goal: { id: 'hang' }, current: [] }]
		});
	});

	it('ignores deleted results', async () => {
		const input = { exerciseId: 'hang', date: '2026-12-30', sets: [10] };
		const { id } = await results.create(owner, input);
		await results.remove(owner, id);

		expect((await stateOf('hang'))?.status).toBe('current');
		expect((await progress.overview(owner, now)).streak).toBe(0);
	});

	it('survives references that left the tree and the bank, and keeps their rows', async () => {
		await db.goal.create({ data: { ownerId: owner, stepId: 'ghost' } });
		await progress.addGoal(owner, 'hang');
		const day = new Date('2026-12-30');
		await db.declaredStep.create({ data: { ownerId: owner, stepId: 'ghost', declaredOn: day } });
		await db.result.createMany({
			data: ['ghost', 'old'].map((exerciseId) => ({
				ownerId: owner,
				exerciseId,
				date: day,
				sets: [5]
			}))
		});

		expect(await progress.overview(owner, now)).toMatchObject({
			goals: [{ goal: { id: 'hang' } }],
			streak: 1
		});
		expect(await db.goal.count({ where: { deletedAt: null } })).toBe(2);
		expect(await db.declaredStep.count({ where: { deletedAt: null } })).toBe(1);
		expect(await results.list(owner)).toHaveLength(2);
	});

	it('does not mix accounts', async () => {
		const other = await createTestUser(db, 'other');
		await progress.addGoal(other, 'hang');
		await progress.declareStep(other, 'hang', now);
		await results.create(other, { exerciseId: 'hang', date: '2026-12-30', sets: [10] });

		expect(await progress.overview(owner, now)).toMatchObject({ goals: [], streak: 0 });
		expect((await stateOf('hang'))?.status).toBe('current');
	});
});

describe('goals', () => {
	const goalsOf = async (account = owner) =>
		(await progress.overview(account, now)).goals.map(({ goal }) => goal.id);

	it('are kept in the order they were added, each once', async () => {
		await progress.addGoal(owner, 'figure');
		await progress.addGoal(owner, 'hang');
		await progress.addGoal(owner, 'figure');

		expect(await goalsOf()).toEqual(['figure', 'hang']);
		expect(await db.goal.count()).toBe(2);
	});

	it('can be removed, twice without error, then added again', async () => {
		await progress.addGoal(owner, 'figure');
		await progress.addGoal(owner, 'hang');
		await progress.removeGoal(owner, 'figure');
		await progress.removeGoal(owner, 'figure');
		expect(await goalsOf()).toEqual(['hang']);

		await progress.addGoal(owner, 'figure');
		expect(await goalsOf()).toEqual(['figure', 'hang']);
		expect(await db.goal.count()).toBe(2);
	});

	it('are those of the account only', async () => {
		const other = await createTestUser(db, 'other');
		await progress.addGoal(owner, 'hang');
		await progress.addGoal(other, 'hang');
		await progress.removeGoal(other, 'hang');
		await progress.addGoal(owner, 'hang');

		expect(await goalsOf()).toEqual(['hang']);
		expect(await goalsOf(other)).toEqual([]);
	});

	it('refuse an unknown step, but let go of one that left the tree', async () => {
		await expect(progress.addGoal(owner, 'ghost')).rejects.toThrow(NotFoundError);
		await db.goal.create({ data: { ownerId: owner, stepId: 'ghost' } });
		await progress.removeGoal(owner, 'ghost');
		expect(await db.goal.count({ where: { deletedAt: null } })).toBe(0);
	});
});

describe('declared steps', () => {
	it('passes the step on the Zurich day, without creating a result', async () => {
		await progress.declareStep(owner, 'hang', now);

		expect(await stateOf('hang')).toMatchObject({ status: 'passed', declaredOn: '2026-12-30' });
		expect(await results.list(owner)).toEqual([]);
	});

	it('keeps the first date when declared twice', async () => {
		await progress.declareStep(owner, 'hang', new Date('2026-12-01T12:00:00Z'));
		await progress.declareStep(owner, 'hang', now);

		expect((await stateOf('hang'))?.declaredOn).toBe('2026-12-01');
	});

	it('can be retracted, twice without error, then declared again on the new day', async () => {
		await progress.declareStep(owner, 'hang', new Date('2026-12-01T12:00:00Z'));
		await progress.retractStep(owner, 'hang');
		await progress.retractStep(owner, 'hang');
		expect(await stateOf('hang')).toMatchObject({ status: 'current', declaredOn: null });

		await progress.declareStep(owner, 'hang', now);
		expect((await stateOf('hang'))?.declaredOn).toBe('2026-12-30');
	});

	it('stays passed after a retraction if a set reached the criterion', async () => {
		await progress.declareStep(owner, 'hang', now);
		await results.create(owner, { exerciseId: 'hang', date: '2026-12-30', sets: [10] });
		await progress.retractStep(owner, 'hang');

		expect((await stateOf('hang'))?.status).toBe('passed');
	});

	it('retracts only that step of that account', async () => {
		const other = await createTestUser(db, 'other');
		await progress.declareStep(owner, 'hang', now);
		await progress.declareStep(owner, 'stretch', now);
		await progress.declareStep(other, 'hang', now);

		await progress.retractStep(owner, 'hang');

		expect((await stateOf('hang'))?.declaredOn).toBeNull();
		expect((await stateOf('stretch'))?.declaredOn).toBe('2026-12-30');
		expect((await stateOf('hang', other))?.declaredOn).toBe('2026-12-30');
	});

	it('does not bring back what another account retracted', async () => {
		const other = await createTestUser(db, 'other');
		await progress.declareStep(other, 'hang', now);
		await progress.retractStep(other, 'hang');

		await progress.declareStep(owner, 'hang', now);

		expect((await stateOf('hang', other))?.declaredOn).toBeNull();
	});

	it('refuses to declare an unknown step, but retracts one that left the tree', async () => {
		await expect(progress.declareStep(owner, 'ghost', now)).rejects.toThrow(NotFoundError);
		await db.declaredStep.create({ data: { ownerId: owner, stepId: 'ghost', declaredOn: now } });
		await progress.retractStep(owner, 'ghost');
		expect(await db.declaredStep.count({ where: { deletedAt: null } })).toBe(0);
	});
});
