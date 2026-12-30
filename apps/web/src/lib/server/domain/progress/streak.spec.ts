import { describe, expect, it } from 'vitest';
import { addDays } from '../time';
import { lastTrained, trainingCalendar, trainingStreak } from './streak';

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

describe('trainingCalendar', () => {
	/** Une série notée chacun de ces jours, comptés à rebours depuis aujourd'hui (0), un lundi. */
	const calendar = (weeks: number, ...daysAgo: number[]) =>
		trainingCalendar(
			daysAgo.map((days) => ({ date: addDays(today, -days), sets: [10] })),
			today,
			weeks
		);
	/** Jours d'une suite, comptés à rebours. */
	const linked = (days: ReturnType<typeof calendar>) =>
		days.flatMap(({ streak }, index) => (streak ? [days.length - 1 - index] : []));

	it('goes from a Monday to today, across the clock change', () => {
		const dates = calendar(2).map(({ date }) => date);
		expect(dates).toHaveLength(8);
		expect(dates[0]).toBe('2026-03-23');
		expect(dates.slice(-2)).toEqual(['2026-03-29', today]);
	});

	it('adds up the sets of a day', () => {
		const results = [
			{ date: today, sets: [10, 10, 8] },
			{ date: today, sets: [0] }
		];
		expect(trainingCalendar(results, today, 1)).toEqual([{ date: today, sets: 4, streak: null }]);
	});

	it('links the days of a streak, the tolerated one included', () => {
		const days = calendar(2, 1, 2, 4);
		expect(linked(days)).toEqual([4, 3, 2, 1]);
		expect(days.at(-2)?.streak).toEqual({
			start: addDays(today, -4),
			end: addDays(today, -1),
			days: 3
		});
	});

	it('leaves today and a missed yesterday out until the next set', () => {
		expect(linked(calendar(2, 2, 3))).toEqual([3, 2]);
		expect(linked(calendar(2, 0, 2, 3))).toEqual([3, 2, 1, 0]);
	});

	it('separates two streaks after two missed days', () => {
		const days = calendar(2, 0, 1, 4, 5);
		expect(linked(days)).toEqual([5, 4, 1, 0]);
		expect(days.at(-1)?.streak?.start).toBe(addDays(today, -1));
	});

	it('does not link a day on its own', () => {
		expect(linked(calendar(2, 0, 3, 6))).toEqual([]);
	});

	it('ignores future days', () => {
		expect(linked(calendar(1, 0, -1))).toEqual([]);
		expect(calendar(1, 0, -1)).toHaveLength(1);
	});

	it('knows the whole of a streak that began before its first day', () => {
		const [monday] = calendar(1, 0, 1, 2, 3);
		expect(monday?.streak).toEqual({ start: addDays(today, -3), end: today, days: 4 });
	});

	it('counts the days of the current streak as trainingStreak does', () => {
		for (const daysAgo of [
			[0, 1, 2],
			[1, 3, 4],
			[2, 4, 7]
		]) {
			const last = calendar(3, ...daysAgo).findLast((day) => day.streak);
			expect(last?.streak?.days).toBe(streak(...daysAgo));
		}
	});
});
