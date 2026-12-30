import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ResultView } from '#lib/server/web/exercises.js';
import '../../../layout.css';
import Performance from './Performance.svelte';

beforeEach(() => page.viewport(375, 667));

const result = (date: string, ...sets: number[]): ResultView => ({
	id: date,
	date,
	sets,
	session: null
});
const props = {
	measure: 'seconds',
	results: [result('2026-12-29', 11, 11), result('2026-12-24', 10, 8), result('2026-12-19', 9)],
	steps: [{ criterion: 20, status: 'current' }],
	today: '2026-12-30'
} as const;

const chart = () => page.getByRole('slider', { name: 'Jour affiché' });

describe('Performance', () => {
	it('shows the best set over the target, and the latest day', async () => {
		await render(Performance, props);
		await expect.element(page.getByText('11/20\u00a0s')).toBeVisible();
		await expect.element(page.getByText('En cours')).toBeVisible();
		await expect.element(page.getByText('Cible 20\u00a0s')).toBeVisible();
		await expect.element(chart()).toHaveAttribute('aria-valuetext', '29 décembre 2026 : 11\u00a0s');
		await expect.element(page.getByText('11\u00a0s · 11\u00a0s')).toBeVisible();
	});

	it('shows another day, at a touch or with the keyboard', async () => {
		await render(Performance, props);
		await chart().click({ position: { x: 2, y: 20 } });
		await expect.element(page.getByText('19 décembre 2026')).toBeVisible();

		await userEvent.keyboard('{ArrowRight}');
		await expect.element(page.getByText('10\u00a0s · 8\u00a0s')).toBeVisible();
		await userEvent.keyboard('{End}{ArrowRight}');
		await expect.element(page.getByText('29 décembre 2026')).toBeVisible();
	});

	it('narrows a long history to a period, even an empty one', async () => {
		const results = [result('2026-11-20', 8), result('2026-07-01', 5)];
		await render(Performance, { ...props, results });
		await expect.element(chart()).toHaveAttribute('aria-valuemax', '2');
		await page.getByRole('button', { name: '3 mois' }).click();
		await expect.element(chart()).toHaveAttribute('aria-valuemax', '1');
		await page.getByRole('button', { name: '1 mois' }).click();
		await expect.element(page.getByText('Rien de noté sur cette période.')).toBeVisible();
		await page.getByRole('button', { name: 'Tout' }).click();
		await expect.element(chart()).toBeVisible();
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
	});

	it('has no target out of the tree', async () => {
		await render(Performance, { ...props, measure: 'reps', steps: [] });
		await expect.element(page.getByText('Meilleure série par jour, en répétitions')).toBeVisible();
		expect(page.getByText(/Cible/).query()).toBeNull();
	});

	it('says when the chart will start', async () => {
		await render(Performance, { ...props, results: [] });
		await expect
			.element(page.getByText(/^Le graphique commencera à ta première série\. Cible : 20\ss\.$/))
			.toBeVisible();
		expect(chart().query()).toBeNull();
	});
});
