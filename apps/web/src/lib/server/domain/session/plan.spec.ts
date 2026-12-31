import { describe, expect, it } from 'vitest';
import type { Catalog } from '../../catalog/catalog';
import { EQUIPMENT } from '../../catalog/schema';
import { testCatalog } from '../../testing/test-catalog';
import { progressOf } from '../progress/progress';
import { addDays } from '../time';
import { otherSessions, planSession } from './plan';
import type { GoalResult } from './reinforcement';

const TODAY = '2026-12-29';

const result = (
	daysAgo: number,
	exerciseId: string,
	sets: number[],
	session: GoalResult['session'] = null
): GoalResult => ({
	exerciseId,
	sessionId: `session-${daysAgo}`,
	goalId: null,
	date: addDays(TODAY, -daysAgo),
	sets,
	session
});
const good = (target: number) => ({ target, feedback: 'good' as const, light: false });
const trial = (target: number) => ({ target, feedback: null, light: false });

interface Options {
	goals?: string[];
	/** Objectif choisi. */
	goalId?: string;
	declared?: string[];
	catalog?: Catalog;
}

const AT = { sessionId: 'session-0', today: TODAY, equipment: EQUIPMENT };

function overviewOf(
	results: GoalResult[],
	{ goals: goalIds = ['figure'], declared = [], catalog = testCatalog }: Options = {}
) {
	const acquired = new Map(declared.map((id) => [id, '2026-12-01']));
	return progressOf(catalog.steps, { goalIds, results, declared: acquired }, TODAY);
}

function plan(results: GoalResult[], options: Options = {}) {
	const { goalId, catalog = testCatalog } = options;
	let id = 0;
	const at = { ...AT, goalId };
	const overview = overviewOf(results, options);
	const session = planSession(catalog, overview, results, at, () => `id-${id++}`);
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

	it('tell the equipment they need, and the default one stays apart', () => {
		const hang = testCatalog.exercises.get('hang');
		if (!hang) throw new Error('hang is missing');
		const needing = { ...hang, equipment: ['bar' as const] };
		const exercises = new Map([...testCatalog.exercises, ['hang', needing]]);
		const session = plan([], { catalog: { ...testCatalog, exercises } });
		expect(session.equipment).toBe(EQUIPMENT);
		expect(session.exercises).toMatchObject([
			{ exerciseId: 'hang', equipment: ['bar'], fallbackFor: [] },
			{ exerciseId: 'balance', equipment: [], fallbackFor: [] }
		]);
	});

	it('are none without a goal, or once it is passed', () => {
		expect(plan([], { goals: [] })).toMatchObject({
			goal: null,
			goals: { total: 0, open: 0 },
			exercises: []
		});
		expect(plan([], { goals: ['hang'], declared: ['hang'] })).toMatchObject({
			goal: null,
			goals: { total: 1, open: 0 },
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
			const { exercises, passed } = plan(results, { goals: ['hold-2'], declared });
			expect(exercises).toEqual([]);
			expect(passed).toMatchObject([{ criterion: 10 }]);
		}
	});

	it('go on when the step reached was already acquired', () => {
		const { exercises, passed } = plan([result(0, 'hold', [12])], {
			goals: ['hold-2'],
			declared: ['hold-1']
		});
		expect(exercises).toMatchObject([{ exerciseId: 'hold', objective: { target: 8 } }]);
		expect(passed).toEqual([]);
	});

	it('open the next step, on another exercise', () => {
		const { queue } = plan([result(0, 'hang', [10])], { goals: ['hold-1'] });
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
	const { exercises, tooHard } = plan([zero(2), zero(1)], {
		goals: ['hold-1'],
		declared: ['hang']
	});

	expect(exercises).toMatchObject([
		{ exerciseId: 'hold', normal: { opening: 'situate' }, objective: null }
	]);
	expect(tooHard).toEqual([{ exerciseId: 'hold', name: 'Exercice', previous: ['Exercice'] }]);
});

describe('the goal of the session', () => {
	/** Séries d'une session sur `goalId`. */
	const worked = (daysAgo: number, goalId: string, exerciseId = goalId, sets = [5]) => ({
		...result(daysAgo, exerciseId, sets, good(5)),
		goalId
	});
	const goals = ['balance', 'stretch'];
	/** Objectifs des sessions à choisir, celle qui est affichée d'abord. */
	const choicesOf = (results: GoalResult[], options: Options = {}) => {
		const progress = overviewOf(results, options);
		const shown = planSession(testCatalog, progress, results, AT, () => 'id');
		const others = otherSessions(testCatalog, progress, shown, results, AT, () => 'id');
		return [shown, ...others].map(({ goal }) => goal?.id);
	};

	it('is the least recently trained, then the first added', () => {
		expect(plan([], { goals })).toMatchObject({
			goal: { id: 'balance', name: 'Exercice', measure: 'seconds', criterion: 30 },
			goals: { total: 2, open: 2 },
			exercises: [{ exerciseId: 'balance' }]
		});
		expect(choicesOf([], { goals })).toEqual(['balance', 'stretch']);
		expect(choicesOf([worked(1, 'balance')], { goals })).toEqual(['stretch', 'balance']);
	});

	it('is the one chosen, and the one put aside is suggested next', () => {
		const chosen = plan([], { goals, goalId: 'stretch' });
		expect(chosen).toMatchObject({
			goal: { id: 'stretch' },
			exercises: [{ exerciseId: 'stretch' }]
		});
		expect(choicesOf([worked(1, 'stretch')], { goals })).toEqual(['balance', 'stretch']);
	});

	it('can be any of them during a session, the suggested one first', () => {
		const noted = [worked(0, 'stretch')];
		const progress = overviewOf(noted, { goals });
		const shown = planSession(testCatalog, progress, noted, AT, () => 'id');
		const next = { ...AT, sessionId: 'next' };
		const others = otherSessions(testCatalog, progress, shown, noted, next, () => 'id');
		expect(shown.goal?.id).toBe('stretch');
		expect(others).toMatchObject([
			{ sessionId: 'next', goal: { id: 'balance' }, done: [] },
			{ sessionId: 'next', goal: { id: 'stretch' }, done: [] }
		]);
		// Un seul objectif : le bouton « Nouvelle session » suffit.
		expect(choicesOf(noted, { goals: ['stretch'] })).toEqual(['stretch']);
	});

	it('is the suggested one when the one chosen is unknown, passed or removed', () => {
		for (const goalId of ['ghost', 'hang', 'hold-1']) {
			const options = { goals: ['hang', ...goals], declared: ['hang'], goalId };
			expect(plan([], options)).toMatchObject({
				goal: { id: 'balance' },
				goals: { total: 3, open: 2 }
			});
		}
	});

	it('stays the same once something is noted, even removed since', () => {
		const noted = [worked(1, 'stretch'), worked(0, 'stretch')];
		expect(plan(noted, { goals, goalId: 'balance' }).goal?.id).toBe('stretch');
		expect(plan(noted, { goals: ['balance'] })).toMatchObject({
			goal: { id: 'stretch' },
			goals: { total: 1, open: 1 },
			queue: [{ exerciseId: 'stretch', done: true }]
		});
	});

	it('does not change with a goal added on the way', () => {
		const noted = [worked(0, 'stretch')];
		expect(plan(noted, { goals: ['hang', 'stretch'] }).goal?.id).toBe('stretch');
	});

	it('goes on once reached, as long as another one is open', () => {
		const reached = worked(0, 'stretch', 'stretch', [60]);
		expect(plan([reached], { goals })).toMatchObject({
			goal: { id: 'stretch' },
			goals: { total: 2, open: 1 },
			passed: [{ criterion: 60 }]
		});
		expect(plan([reached], { goals: ['stretch'] }).goals).toEqual({ total: 1, open: 0 });
		const before = [{ ...reached, sessionId: 'before' }];
		expect(choicesOf(before, { goals })).toEqual(['balance']);
	});
});

describe('light session', () => {
	it('is proposed by the figure only', () => {
		const failure = { ...good(4), feedback: 'failure' as const };
		expect(plan([result(1, 'hang', [4], failure)]).lightReason).toBe('failure');
		expect(plan([result(1, 'push-up', [4], failure)]).lightReason).toBeNull();
		const normal = [result(2, 'hang', [4], good(4)), result(1, 'balance', [9], good(9))];
		expect(plan(normal).lightReason).toBe('two-sessions');
	});

	it('follows a failure on the figure of any goal, not on what reinforced another', () => {
		const failure = { ...good(4), feedback: 'failure' as const };
		const failed = (goalId: string) => ({ ...result(1, 'hang', [4], failure), goalId });
		const goals = ['balance', 'hang'];
		const reasonOf = (goalId: string) =>
			plan([failed(goalId)], { goals, goalId: 'balance' }).lightReason;
		expect(reasonOf('hang')).toBe('failure');
		expect(reasonOf('balance')).toBeNull();
	});

	it('stays the same whatever is noted in the session', () => {
		const failure = { ...good(4), feedback: 'failure' as const };
		expect(plan([result(0, 'hang', [4], failure)]).lightReason).toBeNull();
	});
});

describe('rest between two hard sessions', () => {
	const exercise = testCatalog.exercises.get('hang');
	if (!exercise) throw new Error('hang is missing');
	/** `hang` et `hold` en tirage, `balance` en équilibre, `stretch` en poussée. */
	const catalog: Catalog = {
		...testCatalog,
		exercises: new Map([
			...testCatalog.exercises,
			['hang', { ...exercise, zone: 'pull' as const }],
			['hold', { ...exercise, id: 'hold', zone: 'pull' as const }],
			[
				'balance',
				{ ...exercise, id: 'balance', zone: 'push' as const, domain: 'balance' as const }
			],
			['stretch', { ...exercise, id: 'stretch', zone: 'push' as const }]
		])
	};
	const hard = (daysAgo: number, exerciseId: string, goalId: string | null = exerciseId) => ({
		...result(daysAgo, exerciseId, [4, 4], good(4)),
		goalId
	});
	const reasonOf = (results: GoalResult[], goal = 'hang') =>
		plan(results, { catalog, goals: ['hang', 'balance', 'stretch'], goalId: goal }).lightReason;

	it('proposes a light one the day after, and the same day, not two days after', () => {
		expect(reasonOf([hard(1, 'hang')])).toBe('rest');
		expect(reasonOf([{ ...hard(0, 'hang'), sessionId: 'morning' }])).toBe('rest');
		expect(reasonOf([hard(2, 'hang')])).toBeNull();
	});

	it('counts trials and interrupted sets, not light ones nor the sheet of an exercise', () => {
		const noted = (session: GoalResult['session']) => ({ ...hard(1, 'hang'), session });
		expect(reasonOf([noted(trial(10))])).toBe('rest');
		expect(reasonOf([noted({ ...good(4), light: true })])).toBeNull();
		expect(reasonOf([{ ...noted(null), sessionId: null, goalId: null }])).toBeNull();
	});

	it('follows the zone, even from another goal, not the reinforcement', () => {
		expect(reasonOf([hard(1, 'hang')], 'stretch')).toBeNull();
		const options = { catalog, goals: ['hang', 'hold-1'], declared: ['hang'] };
		expect(plan([hard(1, 'hang')], options)).toMatchObject({
			goal: { id: 'hold-1' },
			lightReason: 'rest'
		});
		expect(reasonOf([hard(1, 'hang', 'stretch')])).toBeNull();
	});

	it('leaves balance out, the day before and the day itself', () => {
		expect(reasonOf([hard(1, 'balance')], 'balance')).toBeNull();
		expect(reasonOf([hard(1, 'balance')], 'stretch')).toBeNull();
		expect(reasonOf([hard(1, 'stretch')], 'balance')).toBeNull();
	});

	it('reads an old session without a goal', () => {
		expect(reasonOf([hard(1, 'hang', null)])).toBe('rest');
	});

	it('stays the same during the session, even past midnight', () => {
		expect(reasonOf([hard(0, 'hang')])).toBeNull();
		// Commencée hier, deux jours après la séance dure, puis un jour après.
		const started = { ...hard(1, 'hang'), sessionId: AT.sessionId };
		expect(reasonOf([hard(3, 'hang'), started])).toBeNull();
		expect(reasonOf([hard(2, 'hang'), started])).toBe('rest');
	});

	it('goes for each session one can choose', () => {
		const results = [hard(1, 'hang')];
		const progress = overviewOf(results, { catalog, goals: ['hang', 'stretch'] });
		const shown = planSession(catalog, progress, results, AT, () => 'id');
		const others = otherSessions(catalog, progress, shown, results, AT, () => 'id');
		expect([shown, ...others]).toMatchObject([
			{ goal: { id: 'stretch' }, lightReason: null },
			{ goal: { id: 'hang' }, lightReason: 'rest' }
		]);
	});
});

describe('estimated time', () => {
	const secondsOf = (results: GoalResult[], exerciseId = 'hang') =>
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
		const { queue } = plan([result(1, 'hang', [6, 6], good(6))], { goals: ['hang'], catalog });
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
	const stretchesOf = (catalog: Catalog, results: GoalResult[] = [], goal = 'figure') =>
		plan(results, { catalog, goals: [goal] }).stretches.map(({ exerciseId }) => exerciseId);

	it('names the movements of both warm-ups', () => {
		expect(plan([], { catalog: stretched({}) }).warmUp).toEqual({
			normal: [
				{
					exerciseId: 'jacks',
					name: 'Jumping jacks',
					cues: ['Doucement'],
					oneSided: false,
					seconds: 90,
					equipment: []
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
		expect(plan([], { catalog, goals: [] }).stretches).toEqual([]);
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
