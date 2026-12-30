import { assert, describe, expect, it } from 'vitest';
import {
	addDays,
	calendarDate,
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
function home(goalId: string | null, results: DatedSets[] = [], acquired: string[] = []) {
	const declared = new Map(acquired.map((id) => [id, today]));
	const progress = progressOf(steps, { goalId, results, declared }, today);
	const plan = planSession(
		testCatalog,
		progress,
		results.map((dated) => ({ ...dated, session: null })),
		today,
		() => 'id'
	);
	return homeView(testCatalog, { progress, plan }, now);
}

/** Objectif de l'accueil, qui doit exister. */
function goalOf(...args: Parameters<typeof home>) {
	const { goal } = home(...args);
	assert.exists(goal);
	return goal;
}

describe('goal', () => {
	it('is absent without one, or once its step left the tree', () => {
		expect(home(null).goal).toBeNull();
		expect(home('ghost').goal).toBeNull();
	});

	it('starts at 0 %, without a curve', () => {
		expect(goalOf('figure')).toMatchObject({
			name: 'Exercice',
			criterion: 5,
			measure: 'seconds',
			percent: 0,
			passed: 0,
			total: 5,
			current: [
				{ id: 'hang', best: 0, criterion: 10 },
				{ id: 'balance', best: 0, criterion: 30 }
			],
			curve: []
		});
	});

	it('counts the part done of a step in progress, rounded down', () => {
		// 2 étapes franchies et 12 s sur 20 : 2,6 sur 5.
		expect(goalOf('figure', [result(0, 'hold', 12)])).toMatchObject({ percent: 52, passed: 2 });
		expect(goalOf('balance', [result(0, 'balance', 29)])).toMatchObject({ percent: 96, passed: 0 });
	});

	it('is at 100 % once passed, by a set or declared', () => {
		const done = { percent: 100, passed: 5, total: 5, current: [] };
		const { curve, ...passed } = goalOf('figure', [result(0, 'figure', 5)]);
		expect(passed).toMatchObject(done);
		expect(curve.at(-1)).toEqual({ date: today, percent: 100 });
		expect(goalOf('figure', [], ['figure'])).toMatchObject({ ...done, curve: [] });
	});

	it('keeps its percentage when declared steps leave nothing to draw', () => {
		const goal = goalOf('figure', [result(9, 'hang', 5)], ['hold-1']);
		expect(goal).toMatchObject({ percent: 40, curve: [] });
	});

	it('dates each point of the curve at the end of its week, the last one today', () => {
		expect(goalOf('hold-1', [result(9, 'hang', 5)], []).curve).toEqual([
			{ date: '2026-12-20', percent: 0 },
			{ date: '2026-12-27', percent: 25 },
			{ date: today, percent: 25 }
		]);
	});
});

describe('streak', () => {
	it.each([
		['never', [], 0],
		['today', [0, 1], 2],
		['yesterday', [1, 2], 2],
		['two-days-ago', [2, 3], 2],
		['earlier', [3, 4], 0]
	] as const)('was last trained %s', (last, daysAgo, days) => {
		const { streak } = home(
			null,
			daysAgo.map((ago) => result(ago, 'stretch', 0))
		);
		expect(streak).toMatchObject({ last, days });
		expect(streak.week).toHaveLength(7);
		expect(streak.week.at(-1)).toEqual({ date: today, trained: last === 'today' });
	});
});
