import { assert, describe, expect, it } from 'vitest';
import {
	addDays,
	calendarDate,
	otherSessions,
	planSession,
	progressOf,
	type DatedSets
} from '#lib/server/domain/index.js';
import { testCatalog } from '#lib/server/testing/test-catalog.js';
import { homeView } from './home.js';

/** 00:30 le 30 décembre à Zurich, encore le 29 en UTC. */
const now = new Date('2026-12-29T23:30:00Z');
const today = calendarDate(now);
const { steps } = testCatalog;

const result = (daysAgo: number, exerciseId: string, ...sets: number[]): DatedSets => ({
	date: addDays(today, -daysAgo),
	exerciseId,
	sets
});

/** L'accueil pour ces résultats, sans passer par la base. */
function home(goalIds: string[], results: DatedSets[] = [], acquired: string[] = []) {
	const declared = new Map(acquired.map((id) => [id, today]));
	const progress = progressOf(steps, { goalIds, results, declared }, today);
	const noted = results.map((dated) => ({
		...dated,
		sessionId: null,
		goalId: null,
		session: null
	}));
	const at = { sessionId: 'session', today, equipment: [] };
	const plan = planSession(testCatalog, progress, noted, at, () => 'id');
	const others = otherSessions(testCatalog, progress, plan, noted, at, () => 'id');
	return homeView(testCatalog, { progress, plan, others });
}

/** Le seul objectif de l'accueil, atteint ou non, qui doit exister. */
function goalOf(goalId: string, results?: DatedSets[], acquired?: string[]) {
	const { goals, reached } = home([goalId], results, acquired);
	const [goal] = [...goals, ...reached];
	assert.exists(goal);
	return goal;
}

describe('goal', () => {
	it('is absent without one, or once its step left the tree', () => {
		expect(home([]).goals).toEqual([]);
		expect(home(['ghost']).goals).toEqual([]);
	});

	it('starts at 0 %', () => {
		expect(goalOf('figure')).toMatchObject({
			name: 'Exercice',
			criterion: 5,
			measure: 'seconds',
			percent: 0,
			passed: 0,
			total: 5,
			current: [
				{ id: 'hang', exerciseId: 'hang', best: 0, criterion: 10 },
				{ id: 'balance', exerciseId: 'balance', best: 0, criterion: 30 }
			]
		});
	});

	it('counts the part done of a step in progress, rounded down', () => {
		// 2 étapes franchies et 12 s sur 20 : 2,6 sur 5.
		expect(goalOf('figure', [result(0, 'hold', 12)])).toMatchObject({ percent: 52, passed: 2 });
		expect(goalOf('balance', [result(0, 'balance', 29)])).toMatchObject({ percent: 96, passed: 0 });
	});

	it('is at 100 % once passed, by a set or declared', () => {
		const done = { percent: 100, passed: 5, total: 5, current: [] };
		expect(goalOf('figure', [result(0, 'figure', 5)])).toMatchObject(done);
		expect(goalOf('figure', [], ['figure'])).toMatchObject(done);
	});

	it('leaves the goals to reach once passed', () => {
		const { goals, reached } = home(['hold-1', 'balance'], [], ['balance']);
		expect(goals.map(({ id }) => id)).toEqual(['hold-1']);
		expect(reached.map(({ id }) => id)).toEqual(['balance']);
	});

	it('leaves out of its share the tiers after the one in progress', () => {
		// 5 s sur 10 au premier palier de `hold` ; le second, à 20 s, attend.
		const goal = goalOf('figure', [result(0, 'hold', 5)], ['hang']);
		expect(goal).toMatchObject({ percent: 30, passed: 1 });
	});

	it('gives one bar cell for each step, the parallel ones stacked', () => {
		const results = [result(0, 'hold', 12), result(0, 'balance', 27)];
		expect(goalOf('figure', results).parts).toMatchObject([
			{ id: 'hang', from: 1, to: 2, lane: 1, progress: 1 },
			{ id: 'balance', from: 1, to: 4, lane: 2, progress: 0.9 },
			{ id: 'hold-1', from: 2, to: 3, lane: 1, progress: 1, joinsNext: true },
			{ id: 'hold-2', from: 3, to: 4, lane: 1, progress: 0.6, joinsPrevious: true },
			{ id: 'figure', from: 4, to: 5, lane: 1, progress: 0 }
		]);
	});

	it('has its own share and steps in progress, beside the others', () => {
		const { goals } = home(['hold-1', 'balance', 'ghost'], [result(0, 'balance', 15)]);
		expect(goals).toMatchObject([
			{ id: 'hold-1', percent: 0, total: 2, current: [{ id: 'hang' }] },
			{ id: 'balance', percent: 50, total: 1, current: [{ id: 'balance', best: 15 }] }
		]);
	});
});

describe('sessions to choose', () => {
	const goalsOf = (view: ReturnType<typeof home>) => view.others.map(({ goal }) => goal?.id);

	it('are those of the other goals, the suggested one being the session shown', () => {
		const view = home(['hold-1', 'balance', 'stretch']);
		expect(view.plan.goal?.id).toBe('hold-1');
		expect(goalsOf(view)).toEqual(['balance', 'stretch']);
	});

	it('are none with one goal left', () => {
		expect(goalsOf(home(['hold-1']))).toEqual([]);
		expect(goalsOf(home(['hold-1', 'balance'], [], ['balance']))).toEqual([]);
		expect(goalsOf(home([]))).toEqual([]);
	});
});

it('counts the days trained, and tells them on the calendar', () => {
	const { streak } = home([], [result(0, 'stretch', 0), result(1, 'stretch', 0)]);
	expect(streak.days).toBe(2);
	expect(streak.calendar.at(-1)).toMatchObject({ date: today, sets: 1 });
	expect(home([]).streak.days).toBe(0);
});
