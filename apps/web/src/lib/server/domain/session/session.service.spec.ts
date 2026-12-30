import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it } from 'vitest';
import { testCatalog } from '../../testing/test-catalog';
import { useTestDatabase } from '../../testing/db';
import { createTestUser } from '../../testing/users';
import { createProgressService } from '../progress/progress.service';
import { createResultsService } from '../results/results.service';
import { createSessionService } from './session.service';

const db = useTestDatabase();
const sessions = createSessionService(db, testCatalog);
const progress = createProgressService(db, testCatalog);
const results = createResultsService(db, testCatalog);
/** 00:30 le 30 décembre à Zurich, encore le 29 en UTC. */
const now = new Date('2026-12-29T23:30:00Z');
const today = '2026-12-30';

let owner: string;
beforeEach(async () => {
	owner = await createTestUser(db);
	await progress.chooseGoal(owner, 'hang');
});

it('follows a first session, from the set to situate oneself to the end', async () => {
	const [first] = (await sessions.plan(owner, now)).exercises;
	expect(first).toMatchObject({ exerciseId: 'hang', normal: { opening: 'situate' } });

	const id = first?.ids.opening ?? '';
	await results.save(owner, { id, exerciseId: 'hang', date: today, sets: [9] });
	const [then] = (await sessions.plan(owner, now)).exercises;
	expect(then).toMatchObject({ objective: { target: 6 }, normal: { opening: null, count: 3 } });

	await results.save(owner, {
		id: then?.ids.sets ?? '',
		exerciseId: 'hang',
		date: today,
		sets: [6, 6, 6],
		session: { target: 6, feedback: 'good', light: false }
	});
	const over = await sessions.plan(owner, now);
	expect(over).toMatchObject({ today, goal: 'open', exercises: [] });
	expect(over.done).toMatchObject([{ sets: [9, 6, 6, 6] }]);

	const [tomorrow] = (await sessions.plan(owner, new Date('2026-12-31T12:00:00Z'))).exercises;
	expect(tomorrow).toMatchObject({ objective: { target: 7, reason: 'good' } });
});

it('follows a feedback corrected on the exercise sheet', async () => {
	const session = { target: 6, feedback: 'failure' as const, light: false };
	const noted = { id: randomUUID(), exerciseId: 'hang', date: '2026-12-29', sets: [6, 6, 6] };
	const objective = async () => (await sessions.plan(owner, now)).exercises[0]?.objective;

	await results.save(owner, { ...noted, session });
	expect(await objective()).toMatchObject({ target: 5, reason: 'failure' });
	await results.save(owner, { ...noted, session: { ...session, feedback: 'good' } });
	expect(await objective()).toMatchObject({ target: 7, reason: 'good' });
});

it('reads the results in the order they were noted', async () => {
	for (const [target, feedback] of [
		[4, 'good'],
		[5, 'failure']
	] as const) {
		await results.create(owner, {
			id: randomUUID(),
			exerciseId: 'hang',
			date: '2026-12-29',
			sets: [target],
			session: { target, feedback, light: false }
		});
	}
	const [exercise] = (await sessions.plan(owner, now)).exercises;
	expect(exercise?.objective).toMatchObject({ target: 4, reason: 'failure' });
});

it('ignores the goal and the results of another account', async () => {
	const other = await createTestUser(db, 'other');
	await results.create(owner, { exerciseId: 'hang', date: today, sets: [9] });

	expect(await sessions.plan(other, now)).toMatchObject({ goal: 'missing', done: [] });
	await progress.chooseGoal(other, 'hang');
	expect((await sessions.plan(other, now)).exercises[0]?.normal.opening).toBe('situate');
});

it('gives the progress the session was planned from', async () => {
	await results.create(owner, { exerciseId: 'hang', date: today, sets: [10] });

	expect(await sessions.today(owner, now)).toMatchObject({
		progress: { goal: { id: 'hang' }, current: [], streak: 1 },
		plan: { today, goal: 'passed', exercises: [], passed: [{ criterion: 10 }] }
	});
});
