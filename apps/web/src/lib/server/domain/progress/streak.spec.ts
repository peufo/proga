import { describe, expect, it } from 'vitest';
import { addDays } from '../time';
import { lastTrained, recentDays, trainingStreak } from './streak';

const today = '2026-03-30';
/** Suite pour des jours entraînés, comptés à rebours depuis aujourd'hui (0). */
const streak = (...daysAgo: number[]) =>
	trainingStreak(
		daysAgo.map((days) => addDays(today, -days)),
		today
	);

describe('trainingStreak', () => {
	it('counts the days trained in a row, across the clock change', () => {
		expect(streak(0, 1, 2)).toBe(3);
	});

	it('is 0 without any result', () => {
		expect(streak()).toBe(0);
	});

	it('does not count today as missed until it is over', () => {
		expect(streak(1, 2)).toBe(2);
	});

	it('tolerates one missed day without counting it', () => {
		expect(streak(0, 2, 3)).toBe(3);
		expect(streak(2, 3)).toBe(2);
	});

	it('tolerates one missed day again and again', () => {
		expect(streak(0, 2, 4, 6)).toBe(4);
	});

	it('breaks after two missed days in a row', () => {
		expect(streak(0, 3, 4)).toBe(1);
		expect(streak(3, 4)).toBe(0);
	});

	it('counts a day once, in any order', () => {
		expect(streak(1, 0, 1, 0)).toBe(2);
	});

	it('ignores future days', () => {
		expect(streak(-1, 0)).toBe(1);
	});
});

describe('lastTrained', () => {
	it.each([
		['today', [0, 1]],
		['yesterday', [2, 1]],
		['two-days-ago', [3, 2]],
		['earlier', [4, 3]],
		['never', []],
		// Un jour à venir ne compte pas.
		['never', [-1]]
	] as const)('is %s for days trained %j days ago', (last, daysAgo) => {
		const dates = daysAgo.map((days) => addDays(today, -days));
		expect(lastTrained(dates, today)).toBe(last);
	});
});

describe('recentDays', () => {
	it('goes up to today, across the clock change', () => {
		expect(recentDays(['2026-03-28', today, today], today, 3)).toEqual([
			{ date: '2026-03-28', trained: true },
			{ date: '2026-03-29', trained: false },
			{ date: today, trained: true }
		]);
	});
});
