import { expect, it } from 'vitest';
import type { SessionPlan } from '#lib/server/domain/index.js';
import { newDraft } from './draft';
import { exercise, plan } from './fixtures';
import {
	exerciseSummary,
	isStarted,
	lightDay,
	overText,
	passedTodayText,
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

it('says what stopping notes, and when it takes the exercise out of the day', () => {
	expect(stopText(0, false)).toBe('Rien n’est encore noté pour cet exercice.');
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
