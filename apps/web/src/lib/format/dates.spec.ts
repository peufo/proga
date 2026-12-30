import { expect, it } from 'vitest';
import { calendarDate } from '#lib/server/domain/index.js';
import { calendarDay } from './dates';

it('gives the same calendar day as the server, in Zurich', () => {
	for (const time of ['2026-07-04T21:59:00Z', '2026-07-04T22:00:00Z', '2026-01-01T00:30:00Z']) {
		const now = new Date(time);
		expect(calendarDay(now)).toBe(calendarDate(now));
	}
	expect(calendarDay(new Date('2026-07-04T22:00:00Z'))).toBe('2026-07-05');
});
