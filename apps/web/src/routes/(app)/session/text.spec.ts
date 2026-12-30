import { expect, it } from 'vitest';
import type { Objective, SessionPlan } from '#lib/server/domain/index.js';
import { selectionOf } from './choices';
import { newDraft, newStretchDraft } from './draft';
import { exercise, fold, plan, reinforcement, stretch } from './fixtures';
import {
	blockOf,
	canStartNew,
	durationText,
	exerciseSummary,
	goalText,
	lightText,
	nextText,
	overText,
	passedStepsText,
	reasonText,
	sessionSummary,
	stopText,
	stretchSummary,
	unsentDraftText,
	zonesText
} from './text';

const done: SessionPlan['done'] = [{ name: 'Pompe', measure: 'reps', sets: [12] }];

it('sums up an exercise on a normal and in a light session', () => {
	expect(exerciseSummary(exercise, false)).toBe('3 × 12\u00a0s · repos 1 min');
	expect(exerciseSummary(exercise, true)).toBe('1 × 12\u00a0s');
	expect(exerciseSummary({ ...exercise, objective: null }, false)).toBe(
		'Une série pour te situer, puis 3 à l’objectif'
	);
});

it('sums up a stretch, and names the block under way', () => {
	expect(stretchSummary({ stretch: fold, count: 4 })).toBe('4 × 30\u00a0s');
	expect(stretchSummary({ stretch, count: 1 })).toBe('1 × 30\u00a0s de chaque côté');
	const session = { date: '2026-12-29', sessionId: 'session-1', goalId: 'hold-1' };
	const sets = { ...session, light: false, kind: 'sets' } as const;
	expect(blockOf(newDraft(exercise, sets))).toBe('Figure');
	expect(blockOf(newDraft(reinforcement, sets))).toBe('Renforcement');
	expect(blockOf(newStretchDraft(stretch, { ...session, count: 1 }))).toBe('Souplesse');
});

it('tells the time and the zones', () => {
	const kick = { ...reinforcement, exerciseId: 'kick', zone: 'hips' as const };
	const full = { ...plan, queue: [exercise, reinforcement, kick] };
	const selection = selectionOf(full, 40);
	expect(durationText(full, selection)).toBe('Environ 13\u00a0min');
	expect(zonesText(selection)).toBe('Renforcement\u00a0: abdos, puis hanches');

	expect(durationText({ ...full, done }, selection)).toBe('Encore environ 13\u00a0min');
	expect(zonesText({ ...selection, zones: [] })).toBeNull();
});

it('says why the session is light, or how it would be', () => {
	const light = { ...plan, lightReason: 'failure' as const };
	expect(lightText('failure', selectionOf(light, 20))).toMatch(/garde deux fois moins de séries/);
	expect(lightText('failure', selectionOf(light, 40))).toMatch(/choisis 20\u00a0min ou moins/);
});

it('says why nothing is proposed', () => {
	const title = (changes: Partial<SessionPlan>) => overText({ ...plan, ...changes }).title;
	expect(title({ goals: { total: 0, open: 0 } })).toBe('Choisis d’abord une étape à viser');
	expect(title({ goals: { total: 1, open: 0 } })).toBe('Objectif atteint');
	expect(title({ goals: { total: 2, open: 0 } })).toBe('Objectifs atteints');
	expect(title({ done })).toBe('Session terminée');
	expect(title({})).toBe('Rien à faire pour l’instant');
});

it('offers another session once something is done', () => {
	expect(canStartNew(plan)).toBe(false);
	expect(canStartNew({ ...plan, done })).toBe(true);
	expect(canStartNew({ ...plan, done, goals: { total: 1, open: 0 } })).toBe(false);
});

it('names the goal of the session only when there are others', () => {
	expect(goalText(plan)).toBeNull();
	expect(goalText({ ...plan, goals: { total: 2, open: 1 } })).toBe('Tenue (20\u00a0s)');
	expect(goalText({ ...plan, goal: null, goals: { total: 2, open: 0 } })).toBeNull();
});

it('sums up a session to choose in one line', () => {
	const full = { ...plan, queue: [exercise, reinforcement] };
	expect(sessionSummary(selectionOf(full, 40))).toBe('8\u00a0min · abdos · Tenue');
	expect(sessionSummary(selectionOf(plan, 40))).toBe('3\u00a0min · Tenue');
});

it('lists the steps passed', () => {
	expect(passedStepsText(plan)).toBeNull();
	expect(
		passedStepsText({ ...plan, passed: [{ name: 'Tenue', measure: 'seconds', criterion: 20 }] })
	).toBe('Franchi dans cette session : Tenue, 20\u00a0s.');
	const step = { name: 'Tenue', measure: 'seconds' as const };
	expect(
		passedStepsText({
			...plan,
			passed: [
				{ ...step, criterion: 10 },
				{ ...step, criterion: 20 }
			]
		})
	).toBe('Franchi dans cette session : Tenue, 10\u00a0s\u00a0· Tenue, 20\u00a0s.');
});

it.each([
	[
		{ target: 11, reason: 'failure', change: -1, holdLeft: 3 },
		'Échec la dernière fois : 1\u00a0s de moins.',
		'La prochaine fois : 11\u00a0s, 1\u00a0s de moins.'
	],
	[
		{ target: 1, reason: 'failure', change: 0, holdLeft: 3 },
		'Échec la dernière fois : même objectif.',
		'La prochaine fois : 1\u00a0s, comme cette fois.'
	],
	[
		{ target: 11, reason: 'hold', change: 0, holdLeft: 2 },
		'Après un échec, encore 2 sessions à réussir avant de remonter.',
		'La prochaine fois : 11\u00a0s, encore 2 sessions à réussir avant de remonter.'
	],
	[
		{ target: 12, reason: 'good', change: 1, holdLeft: 0 },
		'Bien dosé la dernière fois : 1\u00a0s de plus.',
		'La prochaine fois : 12\u00a0s.'
	]
] satisfies [Objective, string, string][])(
	'tells the objective computed: %o',
	(objective, reason, next) => {
		expect(reasonText(objective, 'seconds')).toBe(reason);
		expect(nextText(objective, 'seconds')).toBe(next);
	}
);

it('says what stopping notes, and when it takes the exercise out of the session', () => {
	expect(stopText(0, false)).toBe('Aucune nouvelle série ne sera notée.');
	expect(stopText(1, false)).toBe('Ta série sera notée.');
	expect(stopText(2, true)).toBe(
		'Tes 2 séries seront notées. Cet exercice ne sera plus proposé dans cette session.'
	);
});

it('tells the sets of another day still on the phone, one or more', () => {
	const draft = newDraft(exercise, {
		date: '2026-12-28',
		sessionId: 'session-1',
		goalId: 'hold-1',
		light: false,
		kind: 'sets'
	});
	expect(unsentDraftText({ ...draft, sets: [12] })).toBe(
		'Ta série du 28 décembre 2026 (Tenue) est encore sur ce téléphone. Elle sera notée à cette date.'
	);
	expect(unsentDraftText({ ...draft, sets: [12, 12] })).toMatch(/^Tes 2 séries du 28 .* notées/);
});
