import { assert, expect, it } from 'vitest';
import { calendarDay } from '#lib/format/dates.js';
import {
	addDays,
	bestSets,
	pathTo,
	planSession,
	stepStates,
	type SessionResult
} from '#lib/server/domain/index.js';
import { testCatalog } from '#lib/server/testing/test-catalog.js';
import { ChoiceStore } from './choices';
import { DraftStore } from './draft';
import { resultOf, SessionRunner } from './runner.svelte.js';

// La question d'arrêt annonce si l'exercice sera encore proposé dans la session. Le serveur en décide :
// la réponse du téléphone est comparée à la session qu'il rendrait après l'arrêt.

const today = calendarDay();

/** Session vers la seconde étape de `hold`, à 20 s ; la première est à 10 s. */
function planOf(results: SessionResult[]) {
	const { steps } = testCatalog;
	const path = pathTo(steps, 'hold-2');
	const declared = new Map([['hang', today]]);
	const states = stepStates(steps, bestSets(results), declared);
	const current = path.filter(({ id }) => states.get(id)?.status === 'current');
	const progress = { goal: steps.get('hold-2') ?? null, path, current, states, declared };
	return planSession(testCatalog, progress, results, { sessionId: 'session', today }, () =>
		crypto.randomUUID()
	);
}

/** Session réussie hier à `target`. */
const yesterday = (target: number): SessionResult => ({
	exerciseId: 'hold',
	sessionId: 'before',
	date: addDays(today, -1),
	sets: [target, target, target, target],
	session: { target, feedback: 'good', light: false }
});

const cases: {
	name: string;
	before: SessionResult[];
	kind: 'situate' | 'trial' | 'sets';
	light?: boolean;
	refused?: boolean;
	sets: number[];
	over: boolean;
}[] = [
	{ name: 'a first set', before: [], kind: 'situate', sets: [6], over: false },
	{
		name: 'a first set in a light session',
		before: [],
		kind: 'situate',
		light: true,
		sets: [6],
		over: false
	},
	{ name: 'a first set at the criterion', before: [], kind: 'situate', sets: [10], over: true },
	{ name: 'a missed trial', before: [yesterday(7)], kind: 'trial', sets: [9], over: false },
	{ name: 'a passed trial', before: [yesterday(7)], kind: 'trial', sets: [10], over: true },
	{ name: 'one set', before: [yesterday(4)], kind: 'sets', sets: [5], over: true },
	{ name: 'two sets, one missed', before: [yesterday(4)], kind: 'sets', sets: [5, 3], over: true },
	{
		name: 'one set, the trial refused',
		before: [yesterday(7)],
		kind: 'sets',
		refused: true,
		sets: [8],
		over: true
	},
	{
		name: 'one set at the criterion',
		before: [yesterday(9)],
		kind: 'sets',
		sets: [10],
		over: true
	},
	{
		name: 'one missed set at the criterion',
		before: [yesterday(9)],
		kind: 'sets',
		sets: [8],
		over: true
	},
	{
		name: 'a light session',
		before: [yesterday(7)],
		kind: 'sets',
		light: true,
		sets: [8],
		over: true
	}
];

it.each(cases)(
	'says the same as the server after $name',
	async ({ before, kind, light = false, refused, sets, over }) => {
		const store = new DraftStore('jonas', () => {
			throw new Error('No storage in this test');
		});
		const runner = new SessionRunner({
			plan: { ...planOf(before), lightReason: light ? 'failure' : null },
			store,
			choices: new ChoiceStore('jonas', () => {
				throw new Error('No storage in this test');
			}),
			save: async () => ({ status: 'signed-out' }),
			reload: async () => planOf(before)
		});
		await runner.start();
		if (refused) runner.refuseTrial();
		for (const [index, value] of sets.entries()) runner.setValue(index, value);
		const { draft } = runner;
		assert.exists(draft);
		expect(draft.kind).toBe(kind);

		const result = resultOf(draft);
		assert.exists(result);
		const { queue } = planOf([...before, result]);
		expect(queue.map(({ exerciseId, done }) => [exerciseId, done])).toEqual([['hold', over]]);
		expect(runner.stopsExercise).toBe(over);
	}
);
