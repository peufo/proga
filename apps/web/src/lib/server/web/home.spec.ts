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
		results.map((dated) => ({ ...dated, sessionId: null, session: null })),
		{ sessionId: 'session', today },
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
			],
			parts: [0, 0, 0, 0, 0]
		});
	});

	it('counts the part done of a step in progress, rounded down', () => {
		// 2 étapes franchies et 12 s sur 20 : 2,6 sur 5.
		expect(goalOf('figure', [result(0, 'hold', 12)])).toMatchObject({ percent: 52, passed: 2 });
		expect(goalOf('balance', [result(0, 'balance', 29)])).toMatchObject({ percent: 96, passed: 0 });
	});

	it('is at 100 % once passed, by a set or declared', () => {
		const done = { percent: 100, passed: 5, total: 5, current: [], parts: [1, 1, 1, 1, 1] };
		expect(goalOf('figure', [result(0, 'figure', 5)])).toMatchObject(done);
		expect(goalOf('figure', [], ['figure'])).toMatchObject(done);
	});

	it('gives the part done of each step, the most advanced first', () => {
		const results = [result(0, 'hold', 12), result(0, 'balance', 27)];
		expect(goalOf('figure', results).parts).toEqual([1, 1, 0.9, 0.6, 0]);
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
		expect(streak.calendar.at(-1)).toMatchObject({ date: today, sets: last === 'today' ? 1 : 0 });
	});
});
