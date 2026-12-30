import { describe, expect, it } from 'vitest';
import type { ResultView } from '#lib/server/web/exercises.js';
import { Entry } from './entry.svelte.js';
import { entryText, sessionText } from './text.js';

const TODAY = '2026-12-30';
const finished: ResultView = {
	id: 'r1',
	date: '2026-12-28',
	sets: [11, 11, 10],
	session: { kind: 'finished', target: 11, feedback: 'failure' }
};

describe('Entry', () => {
	it('starts empty today, with its own id', () => {
		const entry = new Entry(null, TODAY);
		expect(entry).toMatchObject({ date: TODAY, sets: [null], isWorthKeeping: false });
		expect(entry.id).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
		expect(new Entry(null, TODAY).id).not.toBe(entry.id);
	});

	it('copies the last set into the next one', () => {
		const entry = new Entry(null, TODAY);
		entry.setValue(0, 8);
		entry.addSet();
		entry.addSet();
		entry.setValue(2, 7);
		expect(entry.sets).toEqual([8, 8, 7]);
		entry.removeLastSet();
		expect(entry.sets).toEqual([8, 8]);
	});

	it('is worth keeping once a set is filled or the day changed', () => {
		const filled = new Entry(null, TODAY);
		filled.setValue(0, 0);
		const dated = new Entry(null, TODAY);
		dated.date = '2026-12-29';
		const corrected = new Entry(finished, TODAY);
		expect(corrected.isWorthKeeping).toBe(false);
		corrected.setValue(2, 11);

		for (const entry of [filled, dated, corrected]) expect(entry.isWorthKeeping).toBe(true);
	});

	it('is worth keeping when only the feedback changed', () => {
		const entry = new Entry(finished, TODAY);
		entry.feedback = 'easy';
		expect(entry.isWorthKeeping).toBe(true);
	});

	it('is unsaved until its sets are, but not for a failed deletion', () => {
		const failure = { title: 'Envoi non confirmé', message: '' };
		const entry = new Entry(finished, TODAY);
		expect(entry.isUnsaved).toBe(false);
		entry.failure = failure;
		expect(entry.isUnsaved).toBe(true);
		entry.removing = true;
		expect(entry).toMatchObject({ isUnsaved: false, isWorthKeeping: true });
		entry.setValue(2, 11);
		expect(entry.isUnsaved).toBe(true);
	});

	it('follows the day while nothing is entered', () => {
		const tomorrow = '2026-12-31';
		const empty = new Entry(null, TODAY);
		empty.moveTo(tomorrow);
		expect(empty).toMatchObject({ date: tomorrow, isWorthKeeping: false });

		const filled = new Entry(null, TODAY);
		filled.setValue(0, 8);
		const dated = new Entry(null, TODAY);
		dated.date = '2026-12-27';
		const corrected = new Entry(finished, TODAY);
		for (const entry of [filled, dated, corrected]) entry.moveTo(tomorrow);
		expect([filled.date, dated.date, corrected.date]).toEqual([TODAY, '2026-12-27', finished.date]);
	});

	it('takes a set below the objective for a failure', () => {
		const entry = new Entry(finished, TODAY);
		expect(entry.missed).toBe(true);
		entry.setValue(2, 11);
		expect(entry.missed).toBe(false);
	});

	it('only corrects the feedback of a finished session', () => {
		const trial = { kind: 'trial', target: 20, feedback: null } as const;
		const entry = new Entry({ ...finished, sets: [18], session: trial }, TODAY);
		expect(entry).toMatchObject({ session: null, isTrial: true, missed: false });
		expect(new Entry(finished, TODAY)).toMatchObject({ session: { target: 11 }, isTrial: false });
	});
});

describe('texts', () => {
	it('says what a session was', () => {
		const text = (kind: NonNullable<ResultView['session']>['kind'], feedback: 'good' | null) =>
			sessionText({ kind, target: 11, feedback }, 'seconds').replaceAll('\u00a0', ' ');
		expect(text('finished', 'good')).toBe('Objectif 11 s · bien dosé');
		expect(text('light', 'good')).toBe('Objectif 11 s · session légère');
		expect(text('trial', null)).toBe('Essai à 11 s');
		expect(text('interrupted', null)).toBe('Objectif 11 s · session interrompue');
	});

	it('sums up an entry, even half filled', () => {
		const text = (date: string, sets: (number | null)[]) =>
			entryText({ date, sets }, 'reps').replaceAll('\u00a0', ' ');
		expect(text('2026-12-28', [8, null, 7])).toBe('28 décembre 2026 : 8 rép. · 7 rép.');
		expect(text('', [null])).toBe('Sans date');
	});
});
