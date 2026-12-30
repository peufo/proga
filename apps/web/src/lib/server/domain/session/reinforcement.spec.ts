import { describe, expect, it } from 'vitest';
import { buildCatalog } from '../../catalog/catalog';
import type { Zone } from '../../catalog/schema';
import { bestSets, pathTo, stepStates } from '../progress/progress';
import type { SessionResult } from './dosage';
import { reinforcementQueue } from './reinforcement';

const exercise = (zone: Zone) => ({
	name: 'Exercice',
	domain: 'core',
	zone,
	secondaryDomains: [],
	measure: 'reps',
	muscles: ['abdominaux'],
	cues: ['Bras tendus'],
	sources: [],
	estimated: ['muscles', 'cues']
});
const step = (exerciseId: string, requires: string[] = [], reinforcedBy?: string[]) => ({
	id: `${exerciseId}-1`,
	exercise: exerciseId,
	criterion: 10,
	requires: requires.map((id) => `${id}-1`),
	reinforcedBy: reinforcedBy?.map((id) => `${id}-1`),
	sets: 3,
	rest: 60,
	increment: 1,
	sources: [],
	estimated: ['criterion', 'requires', 'sets', 'rest', 'increment']
});

/**
 * `sit` et `press` mènent à `figure`. Abdos : `crunch`, et `raise` après `knees`. Hanches : `lift` après `sit`, et
 * `kick`. Poussée : `decline` et `diamond`, après `push`.
 */
const catalog = buildCatalog(
	{
		sit: exercise('hips'),
		press: exercise('push'),
		figure: exercise('abs'),
		crunch: exercise('abs'),
		knees: exercise('abs'),
		raise: exercise('abs'),
		lift: exercise('hips'),
		kick: exercise('hips'),
		push: exercise('push'),
		decline: exercise('push'),
		diamond: exercise('push')
	},
	{
		steps: [
			step('sit', [], ['crunch', 'raise', 'kick', 'decline', 'diamond']),
			step('press', [], ['lift']),
			step('figure', ['sit', 'press'], ['crunch']),
			step('crunch'),
			step('knees'),
			step('raise', ['knees']),
			step('lift', ['sit']),
			step('kick'),
			step('push'),
			step('decline', ['push']),
			step('diamond', ['push'])
		]
	}
);

/** Une session par liste d'exercices, faits à 5. */
const sessions = (...lists: string[][]): SessionResult[] =>
	lists.flatMap((exercises, index) =>
		exercises.map((exerciseId) => ({
			exerciseId,
			sessionId: `session-${index}`,
			date: '2026-12-29',
			sets: [5],
			session: { target: 5, feedback: 'good' as const, light: false }
		}))
	);

function queueOf(results: SessionResult[], passed: string[] = []) {
	const { steps } = catalog;
	const declared = new Map(passed.map((id) => [`${id}-1`, '2026-12-01']));
	const states = stepStates(steps, bestSets(results), declared);
	const path = pathTo(steps, 'figure-1');
	const current = path.filter(({ id }) => states.get(id)?.status === 'current');
	return reinforcementQueue(catalog, { path, current, states }, results);
}
const exercisesOf = (...args: Parameters<typeof queueOf>) =>
	queueOf(...args).map(({ step }) => step.exercise);
const zonesOf = (results: SessionResult[]) => [
	...new Set(queueOf(results).map(({ zone }) => zone))
];

describe('exercises of a zone', () => {
	it('are the step in progress of each progression, or its last one once passed', () => {
		expect(exercisesOf([]).slice(0, 2)).toEqual(['crunch', 'knees']);
		expect(exercisesOf([], ['knees']).slice(0, 2)).toEqual(['crunch', 'raise']);
		expect(exercisesOf([], ['raise', 'crunch']).slice(0, 2)).toEqual(['crunch', 'raise']);
	});

	it('leave out those of the figure, and name an exercise once', () => {
		expect(exercisesOf([])).toEqual(['crunch', 'knees', 'kick', 'push']);
	});

	it('start with the least recently trained, even outside a session', () => {
		const entry = sessions(['crunch']).map((result) => ({ ...result, sessionId: null }));
		expect(exercisesOf(entry).slice(0, 2)).toEqual(['knees', 'crunch']);
	});

	it('are only those that help the steps in progress', () => {
		expect(exercisesOf([], ['sit', 'press'])).toEqual(['crunch']);
	});
});

describe('zones', () => {
	it('come from the least recently trained to the latest', () => {
		expect(zonesOf([])).toEqual(['abs', 'hips', 'push']);
		expect(zonesOf(sessions(['sit', 'crunch']))).toEqual(['hips', 'push', 'abs']);
		expect(zonesOf(sessions(['crunch'], ['push'], ['kick']))).toEqual(['abs', 'push', 'hips']);
	});

	it('never start with the main one of the session before', () => {
		// Les trois zones ont servi : la principale passe en dernier, la moins servie en premier.
		expect(zonesOf(sessions(['crunch', 'knees', 'kick', 'lift', 'push']))).toEqual([
			'push',
			'hips',
			'abs'
		]);
		expect(zonesOf(sessions(['kick', 'crunch', 'knees', 'push', 'decline']))[2]).toBe('hips');
	});

	it('ignore the figure and what was noted on the sheet of an exercise', () => {
		const entry = sessions(['crunch']).map((result) => ({ ...result, sessionId: null }));
		expect(zonesOf([...sessions(['sit']), ...entry])).toEqual(['abs', 'hips', 'push']);
	});
});
