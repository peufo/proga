import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { HomeGoal } from '#lib/server/web/home.js';
import '../../../routes/layout.css';
import GoalProgress from './GoalProgress.svelte';

beforeEach(() => page.viewport(375, 667));

const goal: HomeGoal = {
	id: 'l-sit-3',
	name: 'L-sit',
	measure: 'seconds',
	criterion: 30,
	percent: 36,
	passed: 2,
	total: 7,
	current: [{ id: 'tuck', name: 'L-sit groupé', measure: 'seconds', criterion: 20, best: 11 }],
	curve: [
		{ date: '2026-12-06', percent: 0 },
		{ date: '2026-12-30', percent: 36 }
	]
};

const curve = () => page.getByRole('img');

describe('GoalProgress', () => {
	it('shows the goal, the way done and the step in progress', async () => {
		await render(GoalProgress, { goal });
		await expect
			.element(page.getByRole('heading', { name: 'Objectif : L\u2011sit (30\u00a0s)' }))
			.toBeVisible();
		await expect.element(page.getByText('36 % du chemin, 2 étapes franchies sur 7')).toBeVisible();
		await expect.element(page.getByRole('listitem')).toHaveTextContent('L-sit groupé 11 sur 20 s');
		await expect
			.element(curve())
			.toHaveAccessibleName(
				'Chemin parcouru vers L\u2011sit (30\u00a0s) : 0 % le 6 décembre 2026, 36 % aujourd’hui.'
			);
	});

	it('starts the curve where declared steps put it', async () => {
		const [, end] = goal.curve;
		await render(GoalProgress, {
			goal: { ...goal, curve: [{ date: '2026-12-06', percent: 28 }, ...(end ? [end] : [])] }
		});
		await expect.element(page.getByText(/^6 déc\. : 28\s%$/)).toBeVisible();
	});

	it('dates both ends when they are not of this year or not of today', async () => {
		const curve = [
			{ date: '2025-12-07', percent: 0 },
			{ date: '2026-12-30', percent: 36 }
		];
		await render(GoalProgress, { goal: { ...goal, curve }, outdated: true });
		await expect.element(page.getByText(/^7 déc\. 2025 : 0\s%$/)).toBeVisible();
		await expect.element(page.getByText(/^30 déc\. : 36\s%$/)).toBeVisible();
	});

	it('keeps a year and a long name within the width of a phone', async () => {
		const weeks = Array.from({ length: 60 }, (_, index) => ({
			date: new Date(Date.UTC(2025, 10, 9 + 7 * index)).toISOString().slice(0, 10),
			percent: index
		}));
		await render(GoalProgress, {
			goal: { ...goal, name: 'Étirement de l’avant de la hanche', curve: weeks }
		});
		await expect.element(curve()).toBeVisible();
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
	});

	it('says why there is no curve yet, unless the goal is passed', async () => {
		const text = 'La courbe commencera à ton prochain progrès sur ce chemin.';
		const { rerender } = await render(GoalProgress, { goal: { ...goal, curve: [] } });
		await expect.element(page.getByText(text)).toBeVisible();
		expect(curve().query()).toBeNull();

		await rerender({ goal: { ...goal, curve: [], current: [], percent: 100, passed: 7 } });
		await expect.element(page.getByText('100 % du chemin, 7 étapes franchies sur 7')).toBeVisible();
		expect(page.getByText(text).query()).toBeNull();
		expect(page.getByText(/en cours$/).query()).toBeNull();
	});
});
