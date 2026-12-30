import { describe, expect, it, vi } from 'vitest';
import { addDays, calendarDate } from '#lib/server/domain/index.js';
import { fieldErrors } from '#lib/server/testing/schemas.js';
import {
	chosenGoalSchema,
	exerciseResultSchema,
	removedResultSchema,
	resultSchema,
	sessionResultSchema,
	targetSchema
} from './results';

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

describe('sessionResultSchema', () => {
	const input = {
		id: '019b6a7e-1111-7111-8111-111111111111',
		exerciseId: 'l-sit',
		sessionId: '019b6c1e-0000-7000-8000-000000000001',
		goalId: 'l-sit-3',
		date: '2026-07-05',
		sets: [6, 6],
		session: { target: 6, feedback: 'good', light: false }
	};
	const refused = (changes: Record<string, unknown>) =>
		Object.keys(fieldErrors(sessionResultSchema, { ...input, ...changes }));

	it('accepts a finished exercise, an unfinished one and a first set', () => {
		expect(refused({})).toEqual([]);
		expect(refused({ session: { ...input.session, feedback: null } })).toEqual([]);
		expect(refused({ session: null })).toEqual([]);
		expect(refused({ goalId: null })).toEqual([]);
	});

	it('refuses a tampered id, exercise, day, set or feedback', () => {
		expect(refused({ id: '1' })).toEqual(['id']);
		expect(refused({ exerciseId: '../l-sit' })).toEqual(['exerciseId']);
		expect(refused({ goalId: '../l-sit' })).toEqual(['goalId']);
		expect(refused({ date: '2999-01-01' })).toEqual(['date']);
		expect(refused({ sets: [] })).toEqual(['sets']);
		expect(refused({ session: { ...input.session, feedback: 'great' } })).toHaveLength(1);
		expect(refused({ session: { ...input.session, target: 0 } })).toHaveLength(1);
	});
});

it('reads the goal chosen in the address, and ignores a damaged one', () => {
	expect(chosenGoalSchema.parse('l-sit-3')).toBe('l-sit-3');
	expect(chosenGoalSchema.parse(undefined)).toBeUndefined();
	expect(chosenGoalSchema.parse('../l-sit')).toBeUndefined();
});

describe('exerciseResultSchema', () => {
	const input = {
		id: '019b6a7e-1111-7111-8111-111111111111',
		exerciseId: 'push-up',
		date: '2026-07-05',
		sets: [8, 8]
	};
	const refused = (changes: Record<string, unknown>) =>
		Object.keys(fieldErrors(exerciseResultSchema, { ...input, ...changes }));

	it('accepts sets alone, or with the feedback of a finished session', () => {
		expect(refused({})).toEqual([]);
		expect(refused({ session: { target: 8, feedback: 'easy' } })).toEqual([]);
	});

	it('refuses a tampered id or exercise, and an incomplete session', () => {
		expect(refused({ id: '1' })).toEqual(['id']);
		expect(refused({ exerciseId: '../l-sit' })).toEqual(['exerciseId']);
		expect(refused({ session: { feedback: 'easy' } })).toHaveLength(1);
		expect(refused({ session: { target: 8 } })).toHaveLength(1);
	});
});

describe('removedResultSchema', () => {
	it('refuses a tampered id or exercise', () => {
		const removed = { id: '019b6a7e-1111-7111-8111-111111111111', exerciseId: 'push-up' };
		const refused = (changes: Record<string, unknown>) =>
			Object.keys(fieldErrors(removedResultSchema, { ...removed, ...changes }));
		expect(refused({})).toEqual([]);
		expect(refused({ id: '1' })).toEqual(['id']);
		expect(refused({ exerciseId: '../l-sit' })).toEqual(['exerciseId']);
	});
});
