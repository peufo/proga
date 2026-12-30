import { assert, describe, expect, it } from 'vitest';
import { SESSION_IDLE_MS } from '#lib/server/domain/index.js';
import {
	DraftStore,
	IDLE_AFTER,
	newDraft,
	newStretchDraft,
	pendingDraft,
	type ExerciseDraft
} from './draft';
import { exercise, stretch } from './fixtures';

/** Brouillon laissé sur le téléphone, relu par une autre page après `drop`. */
function draftAfterDrop(resultId: string) {
	const items = new Map<string, string>();
	const storage = {
		getItem: (key: string) => items.get(key) ?? null,
		setItem: (key: string, value: string) => void items.set(key, value),
		removeItem: (key: string) => void items.delete(key)
	};
	const store = () => new DraftStore('jonas', () => storage);
	store().write(
		newDraft(exercise, { date: '2026-12-29', sessionId: 'session-1', light: false, kind: 'sets' })
	);
	store().drop(resultId);
	return store().read();
}

it.each(['sets-1', 'opening-1'])('drops the draft of the result %s', (id) => {
	expect(draftAfterDrop(id)).toBe(null);
});

it('keeps the draft of another result', () => {
	const draft = draftAfterDrop('sets-2');
	assert.exists(draft);
	expect(draft.exercise.ids).toEqual(exercise.ids);
});

/** Le contenu du téléphone, relu. */
function read(text: string) {
	const storage = { getItem: () => text, setItem() {}, removeItem() {} };
	return new DraftStore('jonas', () => storage).read();
}

const whole = newDraft(exercise, {
	date: '2026-12-29',
	sessionId: 'session-1',
	light: false,
	kind: 'sets'
});

it('reads back a stretch', () => {
	const session = { date: '2026-12-29', sessionId: 'session-1' };
	const draft = newStretchDraft(stretch, { ...session, count: 2 });
	expect(read(JSON.stringify(draft))).toEqual(draft);
	expect(read(JSON.stringify({ ...draft, count: undefined }))).toBeNull();
});

it('reads back a whole draft', () => {
	expect(read(JSON.stringify(whole))).toEqual(whole);
});

it.each([
	['cut', '{"version":2'],
	['a number', '1'],
	['another version', JSON.stringify({ ...whole, version: 0 })],
	['without exercise', JSON.stringify({ ...whole, exercise: undefined })],
	['without ids', JSON.stringify({ ...whole, exercise: { ...exercise, ids: null } })],
	['without sets', JSON.stringify({ ...whole, sets: null })],
	['with unreadable sets', JSON.stringify({ ...whole, sets: ['12'] })],
	['without a session', JSON.stringify({ ...whole, sessionId: undefined })],
	['without a real date', JSON.stringify({ ...whole, date: 'hier' })]
])('ignores a draft of an unexpected shape: %s', (_, text) => {
	expect(read(text)).toBeNull();
});

describe('pendingDraft', () => {
	const now = Date.parse('2026-12-30T12:00:00Z');
	const today = '2026-12-30';
	const yesterday = '2026-12-29';
	const pending = (changes: Partial<ExerciseDraft>) =>
		pendingDraft({ ...whole, touchedAt: now - 2 * 60 * 60 * 1000, ...changes }, now);

	it('is null without a draft', () => {
		expect(pendingDraft(null, now)).toBeNull();
	});

	it('resumes a draft written less than an hour ago, even before the first set', () => {
		const recent = { date: today, touchedAt: now - IDLE_AFTER };
		expect(pending(recent)?.action).toBe('resume');
		expect(pending({ ...recent, phase: 'rest', sets: [12] })?.action).toBe('resume');
	});

	it('waits as long as the server before ending a session', () => {
		expect(IDLE_AFTER).toBe(SESSION_IDLE_MS);
	});

	it('resumes a session going on past midnight', () => {
		const recent = { date: yesterday, touchedAt: now - 60_000, sets: [12] };
		expect(pending(recent)?.action).toBe('resume');
	});

	it('resumes an opening set of another day that waits for its confirmation', () => {
		const opening = { date: yesterday, kind: 'trial', phase: 'check' } as const;
		expect(pending({ ...opening, sets: [20] })?.action).toBe('resume');
		expect(pending({ ...opening, sets: [] })).toBeNull();
	});

	it.each([today, yesterday])('saves the sets of a session over, or forgets it, %s', (date) => {
		expect(pending({ date, phase: 'rest', sets: [12] })?.action).toBe('save');
		expect(pending({ date })).toBeNull();
	});

	it.each([today, yesterday])('leaves sets already on the server alone, on %s', (date) => {
		const over: Partial<ExerciseDraft> = { date, phase: 'feedback', sets: [12, 12, 12] };
		expect(pending({ ...over, synced: true, sent: true })).toBeNull();
		// Écrit avant que le brouillon ne porte `sent`.
		expect(pending({ ...over, synced: true })).toBeNull();
		// Retour choisi depuis, pas encore envoyé.
		expect(pending({ ...over, synced: false, sent: true })).toBeNull();
		expect(pending(over)).not.toBeNull();
	});
});
