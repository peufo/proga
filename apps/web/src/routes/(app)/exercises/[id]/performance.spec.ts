import { describe, expect, it } from 'vitest';
import type { ResultView } from '#lib/server/web/exercises.js';
import {
	dayPoints,
	periodsOf,
	targetLines,
	targetStep,
	timeScale,
	valueScale
} from './performance';

const today = '2026-12-30';
const result = (date: string, sets: number[], light = false): ResultView => ({
	id: `${date} ${sets.join()}`,
	date,
	sets,
	session: light ? { kind: 'light', target: 9, feedback: null } : null
});

describe('dayPoints', () => {
	it('keeps the best set of each day, oldest first', () => {
		const points = dayPoints([
			result('2026-12-29', [10, 10]),
			result('2026-12-29', [18, 15]),
			result('2026-12-20', [12])
		]);
		expect(points).toMatchObject([
			{ date: '2026-12-20', best: 12 },
			{ date: '2026-12-29', best: 18, results: [{ sets: [18, 15] }, { sets: [10, 10] }] }
		]);
	});

	it('takes a day for light only if all of it was', () => {
		const light = result('2026-12-28', [9], true);
		expect(dayPoints([light])).toMatchObject([{ light: true }]);
		expect(dayPoints([light, result('2026-12-28', [11])])).toMatchObject([{ light: false }]);
	});
});

describe('targets', () => {
	const passed = (criterion: number) => ({ criterion, status: 'passed' }) as const;
	const next = { criterion: 30, status: 'current' } as const;
	const later = { criterion: 40, status: 'later' } as const;

	it('aims at the first step not passed, else at the last one', () => {
		expect(targetStep([passed(10), next, later])).toBe(next);
		expect(targetStep([passed(10), passed(20)])).toEqual(passed(20));
		expect(targetStep([])).toBeUndefined();
	});

	it('draws the last step passed and the next one', () => {
		expect(targetLines([passed(10), passed(20), next, later])).toEqual([passed(20), next]);
		expect(targetLines([next, later])).toEqual([next]);
		expect(targetLines([])).toEqual([]);
	});
});

describe('periodsOf', () => {
	const labels = (first: string) => periodsOf(first, today).map(({ label }) => label);

	it('offers only the periods shorter than the history', () => {
		expect(labels('2026-12-10')).toEqual([]);
		expect(labels('2026-11-01')).toEqual(['1 mois', 'Tout']);
		expect(labels('2026-08-01')).toEqual(['1 mois', '3 mois', 'Tout']);
	});
});

describe('timeScale', () => {
	const ticks = (first: string, days: number | null = null) =>
		timeScale(first, today, days).ticks.map(({ label }) => label);

	it('goes from the first result to today', () => {
		const { from, x } = timeScale('2026-12-20', today, null);
		expect(from).toBe('2026-12-20');
		expect([x('2026-12-20'), x('2026-12-25'), x(today)]).toEqual([0, 50, 100]);
		expect(ticks('2026-12-20')).toEqual(['20 déc.', '25 déc.', 'aujourd’hui']);
	});

	it('covers a week for a single result today', () => {
		const { from, x } = timeScale(today, today, null);
		expect(from).toBe('2026-12-24');
		expect(x(today)).toBe(100);
	});

	it('stops at the period, never before the first result', () => {
		expect(timeScale('2026-01-01', today, 31).from).toBe('2026-11-29');
		expect(timeScale('2026-12-10', today, 31).from).toBe('2026-12-10');
	});

	it('marks months, then years, five at most', () => {
		expect(ticks('2026-08-10')).toEqual(['sept.', 'oct.', 'nov.', 'déc.']);
		expect(ticks('2025-11-10')).toEqual(['2026', 'avr.', 'juil.', 'oct.']);
		expect(ticks('2020-01-01')).toEqual(['2020', '2022', '2024', '2026']);
	});
});

describe('valueScale', () => {
	it('starts at 0 and leaves room above the highest value', () => {
		const { y, ticks } = valueScale([11, 20]);
		expect(ticks).toEqual([0, 5, 10, 15, 20]);
		expect(y(0)).toBe(100);
		expect(y(20)).toBeGreaterThan(0);
	});

	it('stays readable from nothing to the longest set', () => {
		expect(valueScale([0]).ticks).toEqual([0, 1]);
		expect(valueScale([3600]).ticks).toEqual([0, 1000, 2000, 3000, 4000]);
	});
});
