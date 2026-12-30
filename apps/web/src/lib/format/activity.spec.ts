import { describe, expect, it } from 'vitest';
import type { TrainingDay } from '#lib/server/domain/index.js';
import { activityLevel, activityWeeks, describeDay } from './activity';

const day = (date: string, sets = 0, streak: TrainingDay['streak'] = null) => ({
	date,
	sets,
	streak
});

describe('activityWeeks', () => {
	it('fills the week in progress with days to come, and names the month that begins', () => {
		// Du lundi 26 octobre au mardi 3 novembre 2026.
		const dates = ['26', '27', '28', '29', '30', '31'].map((date) => `2026-10-${date}`);
		const days = [...dates, '2026-11-01', '2026-11-02', '2026-11-03'].map((date) => day(date));

		const weeks = activityWeeks(days);

		expect(weeks.map(({ month }) => month)).toEqual(['nov.', null]);
		expect(weeks[1]?.days).toEqual([days[7], days[8], null, null, null, null, null]);
	});
});

it('shades a day by its number of sets', () => {
	expect([0, 1, 2, 3, 5, 6, 20].map(activityLevel)).toEqual([0, 1, 1, 2, 2, 3, 3]);
});

describe('describeDay', () => {
	const streak = { start: '2026-12-10', end: '2026-12-29', days: 19 };

	it.each([
		['3 séries, suite de 19 jours', 3, streak],
		['1 série', 1, null],
		['jour toléré dans la suite', 0, streak],
		['aucune série', 0, null]
	])('says « %s »', (text, sets, streak) => {
		expect(describeDay(day('2026-12-21', sets, streak), false)).toBe(
			`lundi 21 décembre 2026 : ${text}`
		);
	});

	it.each([
		['séries pas encore envoyées', 0, null],
		['séries pas encore envoyées', 0, streak],
		['1 série et d’autres à envoyer', 1, null],
		['3 séries et d’autres à envoyer, suite de 19 jours', 3, streak]
	])('says « %s » while sets wait on the phone', (text, sets, streak) => {
		expect(describeDay(day('2026-12-21', sets, streak), true)).toBe(
			`lundi 21 décembre 2026 : ${text}`
		);
	});
});
