import { assert, describe, expect, it } from 'vitest';
import { buildCatalog, type Catalog } from '../../catalog/catalog';
import type { Equipment, Zone } from '../../catalog/schema';
import { progressOf } from '../progress/progress';
import { rankGoals, reinforcementQueue, zoneRotation, type GoalResult } from './reinforcement';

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
 * `kick`; `bridge` suit `lift`. Poussée : `decline` et `diamond`, après `push`.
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
		bridge: exercise('hips'),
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
			step('bridge', ['lift'], ['crunch']),
			step('kick'),
			step('push'),
			step('decline', ['push']),
			step('diamond', ['push'])
		]
	}
);

/** Une session par liste d'exercices, faits à 5. */
const sessions = (...lists: string[][]): GoalResult[] =>
	lists.flatMap((exercises, index) =>
		exercises.map((exerciseId) => ({
			exerciseId,
			sessionId: `session-${index}`,
			goalId: null,
			date: '2026-12-29',
			sets: [5],
			session: { target: 5, feedback: 'good' as const, light: false }
		}))
	);

/** Les objectifs avant la session, leur ordre et la rotation. */
function rankedOf(
	goals: string[],
	results: GoalResult[],
	passed: string[] = [],
	bank: Catalog = catalog
) {
	const { steps } = bank;
	const declared = new Map(passed.map((id) => [`${id}-1`, '2026-12-01']));
	const read = { goalIds: goals.map((id) => `${id}-1`), results, declared };
	const { goals: targets, states } = progressOf(steps, read, '2026-12-29');
	const rotation = zoneRotation(bank, targets, results);
	return { states, rotation, ranked: rankGoals(bank, targets, rotation, results) };
}

/** Renforcement de la session de `goal`, à côté des `others`. */
function queueOf(
	results: GoalResult[],
	passed: string[] = [],
	goal = 'figure',
	others: string[] = [],
	bank: Catalog = catalog
) {
	const { states, rotation, ranked } = rankedOf([goal, ...others], results, passed, bank);
	const target = ranked.find((each) => each.goal.id === `${goal}-1`);
	assert.exists(target);
	return reinforcementQueue(bank, rotation, target, states, results);
}
const exercisesOf = (...args: Parameters<typeof queueOf>) =>
	queueOf(...args).map(({ step }) => step.exercise);
const zonesOf = (results: GoalResult[]) => [...new Set(queueOf(results).map(({ zone }) => zone))];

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

describe('steps before one that needs equipment', () => {
	const needing = (needed: Record<string, Equipment[]>): Catalog => ({
		...catalog,
		exercises: new Map(
			[...catalog.exercises].map(([id, each]) => [id, { ...each, equipment: needed[id] }])
		)
	});
	/** « exercice < ceux qu'il remplace ». */
	const fallbacks = (bank: Catalog, passed: string[], goal?: string, others?: string[]) =>
		queueOf([], passed, goal, others, bank)
			.filter(({ step }) => ['push', 'decline', 'diamond', 'sit', 'lift'].includes(step.exercise))
			.map(({ step, fallbackFor }) => [step.exercise, ...fallbackFor].join(' < '));

	it('follow it, the most advanced first, down to one that needs nothing', () => {
		expect(fallbacks(needing({ decline: ['support'] }), ['push'])).toEqual([
			'decline',
			'push < decline',
			'diamond'
		]);
		expect(fallbacks(needing({ push: ['support'] }), ['push'])).toEqual(['decline', 'diamond']);
		// Rien avant la première étape : la progression n'a qu'elle.
		expect(fallbacks(needing({ push: ['support'] }), [])).toEqual(['push']);
	});

	it('follow the last step of a progression all passed', () => {
		const bank = needing({ decline: ['support'], push: ['support'] });
		expect(fallbacks(bank, ['decline', 'diamond'])).toEqual([
			'decline',
			'push < decline',
			'diamond'
		]);
	});

	it('stand in for a step of the figure, itself never a reinforcement', () => {
		// `lift`, en cours dans la figure, renforce aussi `press`.
		const ask = (bank: Catalog) => fallbacks(bank, ['sit'], 'lift', ['press']);
		expect(ask(catalog)).toEqual([]);
		expect(ask(needing({ lift: ['bar'] }))).toEqual(['sit < lift']);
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

describe('several goals', () => {
	const orderOf = (goals: string[], results: GoalResult[], passed?: string[]) =>
		rankedOf(goals, results, passed).ranked.map(({ goal }) => goal.exercise);
	const zonesFor = (goal: string, others: string[], results: GoalResult[] = []) => [
		...new Set(queueOf(results, [], goal, others).map(({ zone }) => zone))
	];
	/** `sit` demande les trois zones, `press` les hanches seulement. */
	const goals = ['sit', 'press'];

	it('suggest the one whose zone is the least recently trained', () => {
		expect(orderOf(goals, [])).toEqual(['sit', 'press']);
		expect(orderOf(goals, sessions(['crunch', 'knees', 'push']))).toEqual(['sit', 'press']);
		// Les hanches d'abord : les deux les demandent, dans l'ordre d'ajout.
		const push = sessions(['crunch'], ['push']);
		expect(orderOf(goals, push)).toEqual(['sit', 'press']);
		expect(orderOf(['press', 'sit'], push)).toEqual(['press', 'sit']);
	});

	it('suggest the least recently trained of those that share the zone', () => {
		const last = sessions(['crunch'], ['push']).map((result) => ({ ...result, goalId: 'sit-1' }));
		expect(orderOf(goals, last)).toEqual(['press', 'sit']);
	});

	it('suggest first the one that waits for a hard session since the longest time', () => {
		const pushed = sessions(['decline'], ['sit'], ['press'], ['sit']).map((result, index) => ({
			...result,
			goalId: index === 2 ? 'press-1' : 'sit-1'
		}));
		expect(orderOf(goals, pushed)).toEqual(['press', 'sit']);
		// Légère, la dernière de `sit` ne lui fait pas perdre son tour ; en renforcement non plus.
		const last = pushed.at(-1);
		assert.exists(last?.session);
		const lightLast = pushed.with(-1, { ...last, session: { ...last.session, light: true } });
		expect(orderOf(goals, lightLast)).toEqual(['sit', 'press']);
	});

	it('read the goal of an old session in its exercises', () => {
		// Sans objectif noté. Les hanches viennent d'abord : la zone seule garderait l'ordre d'ajout.
		const old = sessions(['crunch'], ['push'], ['sit']);
		expect(orderOf(goals, old)).toEqual(['press', 'sit']);
	});

	it('start with a zone of the goal, then go around the others', () => {
		expect(zonesFor('press', ['sit'])).toEqual(['hips', 'abs', 'push']);
		expect(zonesFor('sit', ['press'])).toEqual(['abs', 'hips', 'push']);
		expect(zonesFor('press', ['sit'], sessions(['kick']))).toEqual(['hips', 'abs', 'push']);
	});

	it('serve the zone of its own exercises when nothing reinforces one', () => {
		expect(orderOf(['sit', 'push'], sessions(['crunch'], ['kick']))).toEqual(['sit', 'push']);
		expect(orderOf(['push', 'sit'], sessions(['crunch'], ['kick']))).toEqual(['push', 'sit']);
		// Ses résultats datent la zone, d'une étape à l'autre.
		expect(orderOf(['push', 'sit'], sessions(['push']))).toEqual(['sit', 'push']);
		expect(orderOf(['raise', 'press'], sessions(['knees']), ['knees'])).toEqual(['press', 'raise']);
	});

	it('never leave a zone first for ever, when all of it is on their paths', () => {
		// `lift`, seul à renforcer `press`, est sur le chemin de `bridge`.
		const { rotation } = rankedOf(['press', 'bridge'], sessions(['lift']), ['sit', 'lift']);
		expect(rotation.map(({ zone }) => zone)).toEqual(['abs', 'hips']);
	});
});
