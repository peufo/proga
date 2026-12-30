import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { HomeStreak } from '#lib/server/web/home.js';
import '../../../routes/layout.css';
import StreakDays from './StreakDays.svelte';

/** Du jeudi 24 au mercredi 30 décembre 2026, entraînés ou non. */
const weekOf = (...trained: boolean[]) =>
	trained.map((trained, index) => ({ date: `2026-12-${24 + index}`, trained }));

const streak = (days: number, last: HomeStreak['last']): HomeStreak => ({
	days,
	last,
	week: weekOf(true, false, true, true, true, last === 'yesterday', last === 'today')
});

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

	it('names each day, today last', async () => {
		await render(StreakDays, { streak: streak(19, 'yesterday') });
		const days = page.getByRole('listitem').elements();
		expect(days.map((day) => day.querySelector('.sr-only')?.textContent.trim())).toEqual([
			'jeudi : entraîné',
			'vendredi : rien de noté',
			'samedi : entraîné',
			'dimanche : entraîné',
			'lundi : entraîné',
			'mardi : entraîné',
			'aujourd’hui : rien de noté'
		]);
	});

	it('does not say a day was missed while its sets wait on the phone', async () => {
		await render(StreakDays, { streak: streak(19, 'two-days-ago'), unsent: true });
		await expect.element(page.getByText('Sans les séries gardées sur ce téléphone.')).toBeVisible();
		expect(page.getByText(/^Rien hier/).query()).toBeNull();
	});

	it('claims nothing about a day it could not read', async () => {
		await render(StreakDays, {
			streak: streak(19, 'yesterday'),
			unsent: true,
			notice: 'Pas à jour.'
		});
		await expect.element(page.getByText('Pas à jour.')).toBeVisible();
		expect(page.getByText('19 jours entraînés').query()).toBeNull();
		expect(page.getByRole('listitem').query()).toBeNull();
	});
});
