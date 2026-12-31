import { assert, describe, expect, it } from 'vitest';
import { catalog } from '#lib/server/catalog/index.js';
import { stepStates, type Result, type ResultSession } from '#lib/server/domain/index.js';
import { testCatalog } from '#lib/server/testing/test-catalog.js';
import {
	exerciseGroups,
	exerciseSteps,
	exerciseView,
	resultView,
	setsFirstObjective
} from './exercises';

const result = (sets: number[], session: ResultSession | null = null): Result => ({
	id: 'r1',
	exerciseId: 'hold',
	sessionId: session && 'session',
	goalId: null,
	date: '2026-07-05',
	sets,
	session,
	createdAt: new Date('2026-07-05T10:00:00Z')
});

describe('exerciseGroups', () => {
	it('lists the whole bank, by domain then by name, even what the tree does not use', () => {
		const groups = exerciseGroups(catalog);

		expect(groups.map(({ domain }) => domain)).toEqual([
			'core',
			'push',
			'balance',
			'mobility',
			'legs'
		]);
		expect(groups.flatMap(({ exercises }) => exercises)).toHaveLength(catalog.exercises.size);
		expect(groups[1]?.exercises.find(({ id }) => id === 'push-up')).toMatchObject({
			name: 'Pompe',
			thumbnail: { line: 7 }
		});
		const core = groups[0]?.exercises.map(({ name }) => name) ?? [];
		expect(core).toEqual(core.toSorted((a, b) => a.localeCompare(b, 'fr')));
	});

	it('leaves out a retired exercise', () => {
		const ids = exerciseGroups(testCatalog).flatMap(({ exercises }) => exercises.map((e) => e.id));
		expect(ids).toContain('stretch');
		expect(ids).not.toContain('old');
	});
});

describe('exerciseView', () => {
	it('gives the main domain first, and marks a retired exercise', () => {
		const lSit = catalog.exercises.get('l-sit');
		const old = testCatalog.exercises.get('old');
		assert.exists(lSit);
		assert.exists(old);

		expect(exerciseView(lSit)).toMatchObject({
			domains: ['core', 'push'],
			equipment: ['blocks', 'handles'],
			retired: false
		});
		expect(exerciseView(old)).toMatchObject({
			equipment: [],
			retired: true,
			estimated: ['muscles', 'cues']
		});
	});
});

describe('exerciseSteps', () => {
	const ask = (exerciseId: string, best: Record<string, number> = {}) =>
		exerciseSteps(testCatalog, exerciseId, {
			states: stepStates(testCatalog.steps, new Map(Object.entries(best)), new Map())
		});

	it('gives the steps of the exercise, easiest first, with their status', () => {
		expect(ask('hold', { hold: 12 })).toEqual([
			{ criterion: 10, status: 'passed' },
			{ criterion: 20, status: 'current' }
		]);
	});

	it('is empty out of the tree', () => {
		expect(ask('old')).toEqual([]);
	});
});

describe('resultView', () => {
	const kindOf = (sets: number[], session: Partial<ResultSession>) =>
		resultView(testCatalog, result(sets, { target: 6, feedback: null, light: false, ...session }))
			.session?.kind;

	it('tells a finished session, a light day, a trial and an interrupted session apart', () => {
		// `hold` a deux étapes, à 10 et 20 s.
		expect(kindOf([6, 6], { feedback: 'good' })).toBe('finished');
		expect(kindOf([6], { feedback: 'good', light: true })).toBe('light');
		expect(kindOf([9], { target: 10 })).toBe('trial');
		expect(kindOf([20], { target: 20 })).toBe('trial');
		expect(kindOf([6], {})).toBe('interrupted');
		expect(kindOf([10, 10], { target: 10 })).toBe('interrupted');
	});

	it('does not take one set above a step already passed for a trial', () => {
		expect(kindOf([15], { target: 15 })).toBe('interrupted');
	});

	it('leaves a result noted out of a session without one', () => {
		expect(resultView(testCatalog, result([6]))).toEqual({
			id: 'r1',
			date: '2026-07-05',
			sets: [6],
			session: null
		});
	});
});

describe('setsFirstObjective', () => {
	const ask = (exerciseId: string, results: Result[], today = '2026-07-06') => {
		const best = new Map(results.map((r) => [r.exerciseId, Math.max(...r.sets)]));
		const states = stepStates(testCatalog.steps, best, new Map());
		return setsFirstObjective(testCatalog, exerciseId, { states }, results, today);
	};

	it('is true for an exercise of the tree without an objective yet', () => {
		expect(ask('hold', [])).toBe(true);
		expect(ask('hold', [result([6])])).toBe(false);
	});

	it('is true again after a long pause, unless every step is passed', () => {
		expect(ask('hold', [result([6])], '2026-07-19')).toBe(true);
		expect(ask('hold', [result([20])], '2026-07-19')).toBe(false);
	});

	it('looks at the latest result, not at the oldest', () => {
		const old = { ...result([6]), date: '2026-06-01' };
		expect(ask('hold', [result([6]), old])).toBe(false);
	});

	it('is false out of the tree', () => {
		expect(ask('old', [])).toBe(false);
	});
});
