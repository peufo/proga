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
	const session = planSession(
		catalog,
		overview,
		results,
		{ sessionId: 'session-0', today: TODAY },
		() => `id-${id++}`
	);
	/** Ce qui reste à faire. */
	return { ...session, exercises: session.queue.filter(({ done }) => !done) };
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
		const { queue } = plan([result(0, 'hang', [10])], { goal: 'hold-1' });
		expect(queue).toMatchObject([
			{ exerciseId: 'hang', done: true, opened: false },
			{ exerciseId: 'hold', done: false, opened: true }
		]);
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
	it('is proposed by the figure only', () => {
		const failure = { ...good(4), feedback: 'failure' as const };
		expect(plan([result(1, 'hang', [4], failure)]).lightReason).toBe('failure');
		expect(plan([result(1, 'push-up', [4], failure)]).lightReason).toBeNull();
		const normal = [result(2, 'hang', [4], good(4)), result(1, 'balance', [9], good(9))];
		expect(plan(normal).lightReason).toBe('two-sessions');
	});

	it('stays the same whatever is noted in the session', () => {
		const failure = { ...good(4), feedback: 'failure' as const };
		expect(plan([result(0, 'hang', [4], failure)]).lightReason).toBeNull();
	});
});

describe('estimated time', () => {
	const secondsOf = (results: SessionResult[], exerciseId = 'hang') =>
		plan(results).queue.find((exercise) => exercise.exerciseId === exerciseId)?.seconds;

	it('counts the sets, the setup, the rests and the change of exercise', () => {
		// 4 × (7 + 5) s, 3 repos de 90 s, 30 s pour changer ; en léger, 2 séries et 1 repos.
		expect(secondsOf([result(1, 'hang', [6, 6], good(6))])).toEqual({ normal: 348, light: 144 });
	});

	it('is the same before and after the first set and the end of the exercise', () => {
		const before = secondsOf([]);
		expect(before).toBeDefined();
		expect(secondsOf([result(0, 'hang', [6])])).toEqual(before);
		expect(secondsOf([result(0, 'hang', [6]), result(0, 'hang', [4, 4], good(4))])).toEqual(before);
	});

	it('doubles the sets done on each side, and counts 3 s per repetition', () => {
		const hang = testCatalog.exercises.get('hang');
		if (!hang) throw new Error('hang is missing');
		const oneSided = { ...hang, measure: 'reps' as const, oneSided: true as const };
		const catalog = {
			...testCatalog,
			exercises: new Map([...testCatalog.exercises, ['hang', oneSided]])
		};
		const { queue } = plan([result(1, 'hang', [6, 6], good(6))], { goal: 'hang', catalog });
		expect(queue).toMatchObject([{ seconds: { normal: 4 * 42 + 270 + 30 } }]);
	});
});

describe('warm-up and stretches', () => {
	const hang = testCatalog.exercises.get('hang');
	if (!hang) throw new Error('hang is missing');
	const bank = {
		...hang,
		zone: undefined,
		cues: ['Doucement']
	};
	const stretched = (of: Record<string, string[]>): Catalog => ({
		exercises: new Map([
			...testCatalog.exercises,
			['fold', { ...bank, id: 'fold', name: 'Flexion', hold: 30 }],
			['lunge', { ...bank, id: 'lunge', name: 'Fente', hold: 20, oneSided: true as const }],
			['jacks', { ...bank, id: 'jacks', name: 'Jumping jacks' }]
		]),
		steps: new Map(
			[...testCatalog.steps].map(([id, step]) => [id, { ...step, stretches: of[id] }])
		),
		warmUp: {
			normal: [{ exercise: 'jacks', seconds: 90 }],
			short: [{ exercise: 'jacks', seconds: 60 }]
		}
	});
	const stretchesOf = (catalog: Catalog, results: SessionResult[] = [], goal = 'figure') =>
		plan(results, { catalog, goal }).stretches.map(({ exerciseId }) => exerciseId);

	it('names the movements of both warm-ups', () => {
		expect(plan([], { catalog: stretched({}) }).warmUp).toEqual({
			normal: [
				{
					exerciseId: 'jacks',
					name: 'Jumping jacks',
					cues: ['Doucement'],
					oneSided: false,
					seconds: 90
				}
			],
			short: [expect.objectContaining({ seconds: 60 })]
		});
	});

	it('takes the stretches of the figure, each once', () => {
		const catalog = stretched({ hang: ['fold'], balance: ['lunge', 'fold'], figure: ['lunge'] });
		expect(stretchesOf(catalog)).toEqual(['fold', 'lunge']);
		expect(plan([], { catalog }).stretches[1]).toMatchObject({
			name: 'Fente',
			hold: 20,
			oneSided: true,
			done: false
		});
	});

	it('takes those of the goal when the figure has none', () => {
		expect(stretchesOf(stretched({ figure: ['fold'] }))).toEqual(['fold']);
	});

	it('has none without a figure', () => {
		const catalog = stretched({ figure: ['fold'] });
		expect(plan([], { catalog, goal: null }).stretches).toEqual([]);
		expect(stretchesOf(catalog, [result(1, 'figure', [5])], 'figure')).toEqual([]);
	});

	it('keeps the same ones during the session, and tells those done', () => {
		const catalog = stretched({ hang: ['fold'], 'hold-1': ['lunge'] });
		const passed = result(0, 'hang', [10]);
		const { stretches } = plan([passed, result(0, 'fold', [30])], { catalog });
		expect(stretches).toMatchObject([{ exerciseId: 'fold', done: true }]);
		expect(plan([result(1, 'fold', [30])], { catalog }).stretches).toMatchObject([{ done: false }]);
	});

	it('does not count a stretch as a normal session', () => {
		const catalog = stretched({ hang: ['fold'] });
		const results = [result(2, 'hang', [4], good(4)), result(1, 'fold', [30])];
		expect(plan(results, { catalog }).lightReason).toBeNull();
	});
});
