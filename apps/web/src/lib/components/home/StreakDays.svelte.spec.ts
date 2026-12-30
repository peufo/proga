import { page, userEvent } from 'vitest/browser';
import { assert, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { trainingCalendar } from '#lib/server/domain/progress/streak.js';
import { addDays } from '#lib/server/domain/time.js';
import type { HomeStreak } from '#lib/server/web/home.js';
import '../../../routes/layout.css';
import StreakDays from './StreakDays.svelte';

beforeEach(() => page.viewport(375, 667));

/** Mercredi. */
const TODAY = '2026-12-30';

/** Le calendrier jusqu'à `today`, avec trois séries chacun de ces jours, comptés à rebours. */
const calendarOf = (daysAgo: number[], { weeks = 53, today = TODAY } = {}) =>
	trainingCalendar(
		daysAgo.map((days) => ({ date: addDays(today, -days), sets: [12, 12, 12] })),
		today,
		weeks
	);

/** Les jours `from` à `to`, comptés à rebours. */
const range = (from: number, to: number) =>
	Array.from({ length: from - to + 1 }, (_, index) => from - index);

/** 19 jours entraînés jusqu'à hier, sauf le vendredi 25. */
const trained = range(20, 1).filter((daysAgo) => daysAgo !== 5);
const calendar = calendarOf(trained);

const streak = (days: number, last: HomeStreak['last']): HomeStreak => ({ days, last, calendar });
const current = streak(19, 'yesterday');

function cell(daysAgo: number) {
	const found = document.querySelector<HTMLElement>(`[data-date="${addDays(TODAY, -daysAgo)}"]`);
	assert.exists(found);
	return found;
}

/** Le carré visible d'une case, sans l'écart. */
function square(daysAgo: number) {
	const found = cell(daysAgo).lastElementChild;
	assert.exists(found);
	return { box: found.getBoundingClientRect(), style: getComputedStyle(found) };
}

/** Le fond qui relie une case à sa suite. */
function link(daysAgo: number) {
	const found = cell(daysAgo).querySelector<HTMLElement>('[data-link]');
	assert.exists(found);
	return { box: found.getBoundingClientRect(), style: getComputedStyle(found) };
}

const corners = (daysAgo: number) => {
	const { style } = link(daysAgo);
	return [
		style.borderTopLeftRadius,
		style.borderTopRightRadius,
		style.borderBottomRightRadius,
		style.borderBottomLeftRadius
	].map((radius) => radius !== '0px');
};

const slider = () => page.getByRole('slider', { name: 'Jour du calendrier' });
const detail = (text: string) => page.getByText(text, { exact: true });
const HIER = 'mardi 29 décembre 2026 : 3 séries, suite de 19 jours';

describe('StreakDays', () => {
	it.each([
		[20, 'today', '20 jours entraînés', 'Aujourd’hui compris.'],
		[1, 'today', '1 jour entraîné', 'Aujourd’hui compris.'],
		[19, 'yesterday', '19 jours entraînés', 'Pas encore aujourd’hui.'],
		[
			19,
			'two-days-ago',
			'19 jours entraînés',
			'Rien hier. Un jour raté est toléré, pas deux : une série aujourd’hui garde ta suite.'
		],
		[0, 'earlier', 'Pas de suite en cours', 'Une série notée en commence une nouvelle.']
	] as const)('tells %i days, last trained %s', async (days, last, count, text) => {
		await render(StreakDays, { streak: streak(days, last) });
		await expect.element(page.getByRole('heading', { name: 'Suite de jours' })).toBeVisible();
		await expect.element(page.getByText(count, { exact: true })).toBeVisible();
		await expect.element(page.getByText(text, { exact: true })).toBeVisible();
	});

	it('counts nothing before the first set', async () => {
		await render(StreakDays, { streak: streak(0, 'never') });
		await expect.element(page.getByText('Elle commence à ta première série notée.')).toBeVisible();
		expect(page.getByText('Pas de suite en cours').query()).toBeNull();
	});

	it('does not say a day was missed while its sets wait on the phone', async () => {
		await render(StreakDays, { streak: streak(19, 'two-days-ago'), unsent: TODAY });
		await expect.element(page.getByText('Sans les séries gardées sur ce téléphone.')).toBeVisible();
		expect(page.getByText(/^Rien hier/).query()).toBeNull();

		cell(0).click();
		await expect
			.element(detail('mercredi 30 décembre 2026 : séries pas encore envoyées'))
			.toBeVisible();
		cell(1).click();
		await expect.element(detail(HIER)).toBeVisible();
	});

	it('claims nothing about a day it could not read, nor picks one again after', async () => {
		const { rerender } = await render(StreakDays, { streak: current });
		cell(1).click();
		await expect.element(detail(HIER)).toBeVisible();

		await rerender({ notice: 'Pas à jour.' });
		await expect.element(page.getByText('Pas à jour.')).toBeVisible();
		expect(page.getByText('19 jours entraînés').query()).toBeNull();
		await expect.element(slider()).not.toBeInTheDocument();
		expect(document.querySelector('[data-date]')).toBeNull();

		await rerender({ notice: null });
		await expect.element(slider()).toBeInTheDocument();
		expect(detail(HIER).query()).toBeNull();
	});
});

describe('calendar', () => {
	it('opens on the week in progress, and scrolls to the past', async () => {
		await render(StreakDays, { streak: current });
		await expect.element(cell(0)).toBeInViewport({ ratio: 0.9 });
		await expect.element(cell(300)).not.toBeInViewport();
		cell(300).scrollIntoView();
		await expect.element(cell(300)).toBeInViewport({ ratio: 0.9 });
		expect(document.documentElement.scrollWidth).toBe(375);
	});

	it('writes the month above its first week, whole even on the last one', async () => {
		const days = calendarOf([], { today: '2027-01-01' });
		await render(StreakDays, { streak: { ...current, calendar: days } });
		const month = page.getByText('janv.').elements().at(-1);
		assert.exists(month);
		expect(month.getBoundingClientRect().right).toBeLessThanOrEqual(375);
	});

	it('joins the days of a streak, down a week and from one week to the next', async () => {
		await render(StreakDays, { streak: current });
		// Lundi 28 et mardi 29, puis les lundis 21 et 28 ; le vendredi 25 est toléré.
		expect(link(2).box.bottom).toBeGreaterThanOrEqual(link(1).box.top);
		expect(link(9).box.right).toBeGreaterThanOrEqual(link(2).box.left);
		expect(link(5).box.bottom).toBeGreaterThanOrEqual(link(4).box.top);
		expect(cell(0).querySelector('[data-link]')).toBeNull();
	});

	it('rounds only the start and the end of a streak', async () => {
		await render(StreakDays, { streak: current });
		// Du jeudi 10 au mardi 29 : un coin où la suite continue à côté reste droit.
		expect(corners(20)).toEqual([true, false, false, false]);
		expect(corners(1)).toEqual([false, false, true, false]);
		// Du dimanche 27 au lundi 28.
		expect([...corners(3), ...corners(2)]).not.toContain(true);
	});

	it('keeps two streaks apart when they meet from one week to the next', async () => {
		const days = calendarOf([9, 8, 2, 1]);
		await render(StreakDays, { streak: { ...current, calendar: days } });
		// Chacune s'arrête au bord de sa case.
		expect(link(9).box.right).toBeCloseTo(square(9).box.right);
		expect(link(2).box.left).toBeCloseTo(square(2).box.left);
		expect(corners(9)).toEqual([true, true, false, false]);
	});

	it('leaves the edge straight where a streak began before the first week', async () => {
		const days = calendarOf(range(40, 1), { weeks: 3 });
		await render(StreakDays, { streak: { ...current, calendar: days } });
		expect(corners(16)).toEqual([false, false, false, false]);
	});

	it('marks today, by its border until a set is noted, then by an outline', async () => {
		const { rerender } = await render(StreakDays, { streak: current });
		expect(square(0).style.borderTopWidth).not.toBe('0px');
		expect(square(1).style.borderTopWidth).toBe('0px');

		await rerender({ streak: { ...current, calendar: calendarOf([1, 0]) } });
		expect(square(0).style.borderTopWidth).toBe('0px');
		expect(square(0).style.outlineStyle).toBe('solid');
		expect(square(1).style.outlineStyle).toBe('none');
	});

	it('gives no background to a day on its own', async () => {
		const days = calendarOf([3]);
		await render(StreakDays, { streak: { ...current, calendar: days } });
		expect(cell(3).querySelector('[data-link]')).toBeNull();
	});

	it('tells the day touched without moving the page, until a second touch', async () => {
		await render(StreakDays, { streak: current });
		const height = () => document.querySelector('section')?.getBoundingClientRect().height;
		const before = height();
		expect(page.getByText(/2026 :/).query()).toBeNull();

		// Dans l'écart, sous la case.
		await page.elementLocator(cell(1)).click({ position: { x: 5, y: 12 } });
		await expect.element(detail(HIER)).toBeVisible();
		await expect.element(page.getByText('Pas encore aujourd’hui.')).toBeVisible();
		expect(height()).toBe(before);

		await page.elementLocator(cell(5)).click();
		await expect
			.element(detail('vendredi 25 décembre 2026 : jour toléré dans la suite'))
			.toBeVisible();
		await page.elementLocator(cell(5)).click();
		await expect.element(page.getByText(/2026 :/)).not.toBeInTheDocument();
	});

	it('forgets the day picked at a touch elsewhere', async () => {
		await render(StreakDays, { streak: current });
		await page.elementLocator(cell(1)).click();
		await expect.element(detail(HIER)).toBeVisible();
		await page.getByRole('heading', { name: 'Suite de jours' }).click();
		await expect.element(detail(HIER)).not.toBeInTheDocument();
	});

	it('keeps the day picked when read again, not when the day changes', async () => {
		const { rerender } = await render(StreakDays, { streak: current });
		cell(1).click();
		await expect.element(detail(HIER)).toBeVisible();

		await rerender({ streak: { ...current, calendar: [...calendar] } });
		await expect.element(detail(HIER)).toBeVisible();

		const next = calendarOf(
			trained.map((daysAgo) => daysAgo + 1),
			{ today: '2026-12-31' }
		);
		await rerender({ streak: { ...current, calendar: next } });
		await expect.element(detail(HIER)).not.toBeInTheDocument();
	});

	it('is a single stop at the keyboard, moved by day and by week', async () => {
		await render(StreakDays, { streak: current });
		// Le focus part de la page, pas du cadre de Vitest.
		await page.getByRole('heading', { name: 'Suite de jours' }).click();
		await userEvent.tab();
		await expect.element(slider()).toHaveFocus();
		await expect.element(slider()).toHaveAttribute('step', '1');
		const says = (text: string) => expect.element(slider()).toHaveAttribute('aria-valuetext', text);

		await says('mercredi 30 décembre 2026 : aucune série');
		await userEvent.keyboard('{ArrowDown}');
		await says('mercredi 30 décembre 2026 : aucune série');
		await userEvent.keyboard('{ArrowUp}');
		await says(HIER);
		await userEvent.keyboard('{ArrowLeft}');
		await says('mardi 22 décembre 2026 : 3 séries, suite de 19 jours');
		await userEvent.keyboard('{ArrowDown}');
		await says('mercredi 23 décembre 2026 : 3 séries, suite de 19 jours');
		await userEvent.keyboard('{ArrowRight}');
		await says('mercredi 30 décembre 2026 : aucune série');

		await userEvent.keyboard('{ArrowLeft>40/}');
		await says('mercredi 25 mars 2026 : aucune série');
		await expect.element(cell(280)).toBeInViewport({ ratio: 0.9 });

		await userEvent.tab();
		await expect.element(page.getByText(/2026 :/)).not.toBeInTheDocument();
	});

	it('follows the slider when a screen reader moves it', async () => {
		await render(StreakDays, { streak: current });
		const input = slider().element() as HTMLInputElement;
		input.valueAsNumber -= 1;
		input.dispatchEvent(new Event('input', { bubbles: true }));
		await expect.element(slider()).toHaveAttribute('aria-valuetext', HIER);
		await expect.element(detail(HIER)).toBeVisible();
	});

	it('starts again from today once a touch elsewhere left the focus in place', async () => {
		await render(StreakDays, { streak: current });
		(slider().element() as HTMLElement).focus();
		await userEvent.keyboard('{ArrowLeft}');
		document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		await expect.element(page.getByText(/2026 :/)).not.toBeInTheDocument();
		await userEvent.keyboard('{ArrowUp}');
		await expect.element(slider()).toHaveAttribute('aria-valuetext', HIER);
	});

	it('keeps its cells apart with a larger font', async () => {
		document.documentElement.style.fontSize = '24px';
		try {
			await render(StreakDays, { streak: current });
			expect(square(2).box.bottom).toBeLessThan(square(1).box.top);
			expect(square(9).box.right).toBeLessThan(square(2).box.left);
		} finally {
			document.documentElement.style.fontSize = '';
		}
	});
});
