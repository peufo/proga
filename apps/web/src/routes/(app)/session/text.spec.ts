import { expect, it } from 'vitest';
import type { Objective, SessionPlan } from '#lib/server/domain/index.js';
import { newDraft } from './draft';
import { exercise, plan } from './fixtures';
import {
	exerciseSummary,
	isStarted,
	lightDay,
	nextText,
	overText,
	passedTodayText,
	reasonText,
	stopText,
	unsentDraftText
} from './text';

const done: SessionPlan['done'] = [{ name: 'Pompe', measure: 'reps', sets: [12] }];

it('sums up an exercise on a normal and on a light day', () => {
	expect(exerciseSummary(exercise, false)).toBe('3 × 12\u00a0s · repos 1 min');
	expect(exerciseSummary(exercise, true)).toBe('1 × 12\u00a0s');
	expect(exerciseSummary({ ...exercise, objective: null }, false)).toBe(
		'Une série pour te situer, puis 3 à l’objectif'
	);
});

it('plans a light day once proposed, until it is refused', () => {
	const light = (reason: 'failure' | null, chosen: boolean | null) =>
		lightDay({ ...plan, light: { reason, chosen } });
	expect(light(null, null)).toEqual({ proposed: false, light: false });
	expect(light('failure', null)).toEqual({ proposed: true, light: true });
	expect(light('failure', false)).toEqual({ proposed: false, light: false });
	expect(light(null, true)).toEqual({ proposed: false, light: true });
});

it('is started by a result of the session, not by one noted on a sheet', () => {
	expect(isStarted({ ...plan, done })).toBe(false);
	expect(isStarted({ ...plan, light: { reason: null, chosen: false } })).toBe(true);
});

it('says why nothing is proposed', () => {
	const title = (changes: Partial<SessionPlan>) => overText({ ...plan, ...changes }).title;
	expect(title({ goal: 'missing' })).toBe('Choisis d’abord une étape à viser');
	expect(title({ goal: 'passed' })).toBe('Objectif atteint');
	expect(title({ done })).toBe('C’est fait pour aujourd’hui');
	expect(title({})).toBe('Rien à faire aujourd’hui');
});

it('lists the steps passed today', () => {
	expect(passedTodayText(plan)).toBeNull();
	expect(
		passedTodayText({ ...plan, passed: [{ name: 'Tenue', measure: 'seconds', criterion: 20 }] })
	).toBe('Franchi aujourd’hui : Tenue, 20\u00a0s.');
	const step = { name: 'Tenue', measure: 'seconds' as const };
	expect(
		passedTodayText({
			...plan,
			passed: [
				{ ...step, criterion: 10 },
				{ ...step, criterion: 20 }
			]
		})
	).toBe('Franchi aujourd’hui : Tenue, 10\u00a0s\u00a0· Tenue, 20\u00a0s.');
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
		'La prochaine fois : 1\u00a0s, comme aujourd’hui.'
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

it('says what stopping notes, and when it takes the exercise out of the day', () => {
	expect(stopText(0, false)).toBe('Aucune nouvelle série ne sera notée.');
	expect(stopText(1, false)).toBe('Ta série sera notée.');
	expect(stopText(2, true)).toBe(
		'Tes 2 séries seront notées. Cet exercice ne sera plus proposé aujourd’hui.'
	);
});

it('tells the sets of another day still on the phone, one or more', () => {
	const draft = newDraft(exercise, { date: '2026-12-28', light: false, kind: 'sets' });
	expect(unsentDraftText({ ...draft, sets: [12] })).toBe(
		'Ta série du 28 décembre 2026 (Tenue) est encore sur ce téléphone. Elle sera notée à cette date.'
	);
	expect(unsentDraftText({ ...draft, sets: [12, 12] })).toMatch(/^Tes 2 séries du 28 .* notées/);
});
