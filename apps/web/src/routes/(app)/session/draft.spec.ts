import { assert, expect, it } from 'vitest';
import type { PlannedExercise } from '#lib/server/domain/index.js';
import { DraftStore, newDraft } from './draft';

const exercise: PlannedExercise = {
	ids: { opening: 'opening-1', sets: 'sets-1' },
	exerciseId: 'hold',
	name: 'Tenue',
	measure: 'seconds',
	oneSided: false,
	cues: [],
	criterion: 20,
	rest: 60,
	objective: null,
	normal: { opening: null, count: 3 },
	light: { opening: null, count: 1 },
	next: null
};

/** Brouillon laissé sur le téléphone, relu par une autre page après `drop`. */
function draftAfterDrop(resultId: string) {
	const items = new Map<string, string>();
	const storage = {
		getItem: (key: string) => items.get(key) ?? null,
		setItem: (key: string, value: string) => void items.set(key, value),
		removeItem: (key: string) => void items.delete(key)
	};
	const store = () => new DraftStore('jonas', () => storage);
	store().write(newDraft(exercise, { date: '2026-12-29', light: false, kind: 'sets' }));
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
