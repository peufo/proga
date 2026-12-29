import { describe, expect, it } from 'vitest';
import { calendarDate, startOfDay, startOfNextDay, weekdayOf } from './time';

describe('startOfNextDay', () => {
	it('returns the next Zurich midnight in winter (UTC+1)', () => {
		expect(startOfNextDay(new Date('2026-01-05T08:00:00Z'))).toEqual(
			new Date('2026-01-05T23:00:00Z')
		);
	});

	it('returns the next Zurich midnight in summer (UTC+2)', () => {
		expect(startOfNextDay(new Date('2026-07-05T08:00:00Z'))).toEqual(
			new Date('2026-07-05T22:00:00Z')
		);
	});

	it('uses the local date, not the UTC one, late in the evening', () => {
		// 23:30 UTC le 5 janvier = 00:30 le 6 à Zurich
		expect(startOfNextDay(new Date('2026-01-05T23:30:00Z'))).toEqual(
			new Date('2026-01-06T23:00:00Z')
		);
	});
});

describe('startOfDay', () => {
	it('returns the Zurich midnight that starts the day, shifted by whole days', () => {
		const now = new Date('2026-01-05T08:00:00Z');
		expect(startOfDay(now)).toEqual(new Date('2026-01-04T23:00:00Z'));
		expect(startOfDay(now, 2)).toEqual(new Date('2026-01-06T23:00:00Z'));
	});

	it('follows the change to summer time', () => {
		// Passage à l'heure d'été dans la nuit du 28 au 29 mars 2026
		const now = new Date('2026-03-28T12:00:00Z');
		expect(startOfDay(now, 1)).toEqual(new Date('2026-03-28T23:00:00Z'));
		expect(startOfDay(now, 2)).toEqual(new Date('2026-03-29T22:00:00Z'));
	});
});

describe('calendarDate', () => {
	it('gives the Zurich day, not the UTC one, late in the evening', () => {
		expect(calendarDate(new Date('2026-01-05T23:30:00Z'))).toBe('2026-01-06');
	});
});

describe('weekdayOf', () => {
	it('counts from Monday (0) to Sunday (6)', () => {
		expect(weekdayOf('2026-01-05')).toBe(0);
		expect(weekdayOf('2026-01-11')).toBe(6);
	});
});
