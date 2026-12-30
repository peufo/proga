import { describe, expect, it } from 'vitest';
import type { Catalog } from '../../catalog/catalog';
import { testCatalog } from '../../testing/test-catalog';
import { bestSets, pathTo, stepStates } from '../progress/progress';
import { addDays } from '../time';
import type { SessionResult } from './dosage';
import { planSession } from './plan';

const TODAY = '2026-12-29';

const result = (
	daysAgo: number,
	exerciseId: string,
	sets: number[],
	session: SessionResult['session'] = null
): SessionResult => ({
	exerciseId,
	sessionId: `session-${daysAgo}`,
	date: addDays(TODAY, -daysAgo),
	sets,
	session
});
const good = (target: number) => ({ target, feedback: 'good' as const, light: false });
const trial = (target: number) => ({ target, feedback: null, light: false });

interface Options {
	goal?: string | null;
	declared?: string[];
	catalog?: Catalog;
}

function plan(
	results: SessionResult[],
	{ goal = 'figure', declared = [], catalog = testCatalog }: Options = {}
) {
	const { steps } = catalog;
	const path = goal ? pathTo(steps, goal) : [];
	const acquired = new Map(declared.map((id) => [id, '2026-12-01']));
	const states = stepStates(steps, bestSets(results), acquired);
	const current = path.filter(({ id }) => states.get(id)?.status === 'current');
	const overview = {
		goal: (goal && steps.get(goal)) || null,
		path,
		current,
		states,
		declared: acquired
	};
	let id = 0;
	return planSession(
		catalog,
		overview,
		results,
		{ sessionId: 'session-0', today: TODAY },
		() => `id-${id++}`
	);
}

const exercisesOf = (...args: Parameters<typeof plan>) =>
	plan(...args).exercises.map(({ exerciseId }) => exerciseId);

describe('exercises of the session', () => {
	it('are the steps in progress on the path, each with its dosage and rest', () => {
		const { exercises } = plan([result(1, 'hang', [6, 6, 6, 6], good(6))]);

		expect(exercises.map(({ exerciseId }) => exerciseId)).toEqual(['balance', 'hang']);
		expect(exercises[0]).toMatchObject({ normal: { opening: 'situate' }, objective: null });
		expect(exercises[1]).toMatchObject({
			ids: { opening: 'id-2', sets: 'id-3' },
			objective: { target: 7, change: 1 },
			normal: { opening: 'trial', count: 4 },
			light: { opening: null, count: 2 },
			rest: 90,
			criterion: 10
		});
	});

	it('come from the least recently trained to the latest', () => {
		expect(
			exercisesOf([result(3, 'hang', [4], good(4)), result(2, 'balance', [9], good(9))])
		).toEqual(['hang', 'balance']);
	});

	it('are three at most, those already done included', () => {
		const base = testCatalog.steps.get('stretch');
		if (!base) throw new Error('stretch is missing');
		const start = (exercise: string) => ({ ...base, id: exercise, exercise });
		const starts = ['hang', 'hold', 'balance', 'stretch'].map(start);
		const goal = { ...start('figure'), requires: starts.map(({ id }) => id) };
		const steps = new Map([...starts, goal].map((step) => [step.id, step]));
		const catalog = { ...testCatalog, steps };

		expect(exercisesOf([], { catalog })).toEqual(['hang', 'hold', 'balance']);
		const done = result(0, 'hang', [4], good(4));
		expect(exercisesOf([done], { catalog })).toEqual(['hold', 'balance']);
		const passed = result(0, 'hang', [100]);
		expect(exercisesOf([passed], { catalog })).toEqual(['hold', 'balance']);
	});

	it('are none without a goal, or once it is passed', () => {
		expect(plan([], { goal: null })).toMatchObject({ goal: 'missing', exercises: [] });
		expect(plan([], { goal: 'hang', declared: ['hang'] })).toMatchObject({
			goal: 'passed',
			exercises: []
		});
	});
});

describe('exercises already started in the session', () => {
	it('are over after a session, interrupted or not', () => {
		expect(exercisesOf([result(0, 'hang', [4, 4], good(4))])).toEqual(['balance']);
		expect(exercisesOf([result(0, 'hang', [4], trial(4))])).toEqual(['balance']);
	});

	it('are over after one set when the objective is the criterion, where no trial exists', () => {
		const atCriterion = result(1, 'balance', [29, 29], good(29));
		expect(exercisesOf([atCriterion, result(0, 'balance', [25], trial(30))])).toEqual(['hang']);
	});

	it('go on, first in the list, after a first set or a missed trial', () => {
		const situated = plan([result(0, 'balance', [12])]);
		expect(situated.exercises[0]).toMatchObject({
			exerciseId: 'balance',
			objective: { target: 8 },
			normal: { opening: null, count: 3 }
		});
		const missed = plan([
			result(1, 'balance', [22, 22], good(22)),
			result(0, 'balance', [25], trial(30))
		]);
		expect(missed.exercises[0]).toMatchObject({
			exerciseId: 'balance',
			normal: { opening: null, count: 3 }
		});
	});

	it('are over once a step is passed, even if the next one uses the same exercise', () => {
		const declared = ['hang'];
		for (const results of [
			[result(0, 'hold', [12])],
			[result(1, 'hold', [7, 7], good(7)), result(0, 'hold', [10], trial(10))]
		]) {
			const { exercises, passed } = plan(results, { goal: 'hold-2', declared });
			expect(exercises).toEqual([]);
			expect(passed).toMatchObject([{ criterion: 10 }]);
		}
	});

	it('go on when the step reached was already acquired', () => {
		const { exercises, passed } = plan([result(0, 'hold', [12])], {
			goal: 'hold-2',
			declared: ['hold-1']
		});
		expect(exercises).toMatchObject([{ exerciseId: 'hold', objective: { target: 8 } }]);
		expect(passed).toEqual([]);
	});

	it('open the next step, on another exercise', () => {
		expect(exercisesOf([result(0, 'hang', [10])], { goal: 'hold-1' })).toEqual(['hold']);
	});

	it('are to do again in another session of the same day', () => {
		const morning = { ...result(0, 'hang', [4, 4], good(4)), sessionId: 'morning' };
		const { exercises, done } = plan([morning]);
		expect(exercises.map(({ exerciseId }) => exerciseId)).toEqual(['balance', 'hang']);
		expect(done).toEqual([]);
	});

	it('do not count what was noted on the sheet of an exercise', () => {
		const entry = { ...result(0, 'hang', [10]), sessionId: null };
		expect(plan([entry])).toMatchObject({ done: [], passed: [] });
	});

	it('are listed with their sets', () => {
		const { done } = plan([
			result(1, 'hang', [9]),
			result(0, 'balance', [25], trial(30)),
			result(0, 'balance', [22, 20], good(22)),
			result(0, 'gone', [5])
		]);
		expect(done).toEqual([{ name: 'Exercice', measure: 'seconds', sets: [25, 22, 20] }]);
	});
});

it('still proposes a step held at 0 two sessions in a row, and says it is too hard', () => {
	const zero = (daysAgo: number) => result(daysAgo, 'hold', [0, 0], good(1));
	const { exercises, tooHard } = plan([zero(2), zero(1)], { goal: 'hold-1', declared: ['hang'] });

	expect(exercises).toMatchObject([
		{ exerciseId: 'hold', normal: { opening: 'situate' }, objective: null }
	]);
	expect(tooHard).toEqual([{ name: 'Exercice', previous: ['Exercice'] }]);
});

describe('light session', () => {
	it('is proposed after two normal ones, all exercises together', () => {
		const results = [result(2, 'hang', [4], good(4)), result(1, 'push-up', [9], good(9))];
		expect(plan(results).light).toEqual({ reason: 'two-sessions', chosen: null });
	});

	it('is settled by the first result', () => {
		const light = { ...good(4), light: true };
		expect(plan([result(0, 'hang', [4], light)]).light.chosen).toBe(true);
		expect(plan([result(0, 'balance', [25], trial(30))]).light.chosen).toBe(false);
	});
});
