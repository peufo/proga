import { describe, expect, it, vi } from 'vitest';
import { addDays, calendarDate } from '#lib/server/domain/index.js';
import { fieldErrors } from '#lib/server/testing/schemas.js';
import { resultSchema, targetSchema } from './results';

const errors = (changes: Record<string, unknown>) =>
	fieldErrors(resultSchema, { date: '2026-07-05', sets: [6, 6, 4], ...changes });

describe('resultSchema', () => {
	it('accepts sets, failed ones included, up to today', () => {
		expect(errors({})).toEqual({});
		expect(errors({ sets: [0] })).toEqual({});
		expect(errors({ sets: Array(20).fill(3600) })).toEqual({});
		expect(errors({ date: '2000-01-01' })).toEqual({});
		expect(errors({ date: calendarDate(new Date()) })).toEqual({});
	});

	it('refuses a future day', () => {
		expect(errors({ date: addDays(calendarDate(new Date()), 1) })).toEqual({
			date: 'La date ne peut pas être dans le futur.'
		});
	});

	it('reads today again at each validation, in Zurich', () => {
		vi.useFakeTimers({ now: new Date('2026-07-04T21:59:00Z') });
		try {
			expect(errors({})).toHaveProperty('date');
			vi.setSystemTime(new Date('2026-07-04T22:00:00Z'));
			expect(errors({})).toEqual({});
		} finally {
			vi.useRealTimers();
		}
	});

	it.each([
		['a mistyped year', '0202-07-05', 'Cette date est trop ancienne.'],
		['a day that does not exist', '2026-02-30', 'Indique une date.'],
		['an empty date', '', 'Indique une date.'],
		['a missing date', undefined, 'Indique une date.']
	])('refuses %s', (_, date, message) => {
		expect(errors({ date })).toEqual({ date: message });
	});

	it.each([
		['no set', []],
		['a missing list', undefined],
		['an empty field', [6, undefined]],
		['a negative value', [-1]],
		['a decimal value', [7.5]],
		['a value above the limit', [3601]],
		['too many sets', Array(21).fill(1)]
	])('refuses %s', (_, sets) => {
		expect(errors({ sets })).toEqual({ sets: expect.any(String) });
	});
});

describe('targetSchema', () => {
	it('goes from 1 to 3600, in whole numbers', () => {
		for (const target of [1, 3600]) expect(targetSchema.safeParse(target).success).toBe(true);
		for (const target of [0, 3601, 1.5, null]) {
			expect(targetSchema.safeParse(target).success).toBe(false);
		}
	});
});
