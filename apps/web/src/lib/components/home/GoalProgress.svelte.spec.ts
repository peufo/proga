import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { HomeGoal } from '#lib/server/web/home.js';
import '../../../routes/layout.css';
import GoalProgress from './GoalProgress.svelte';

beforeEach(() => page.viewport(375, 667));

const tuck: HomeGoal['current'][number] = {
	id: 'tuck-1',
	exerciseId: 'tuck',
	name: 'L-sit groupé',
	measure: 'seconds',
	thumbnail: null,
	criterion: 20,
	best: 11
};
const goal: HomeGoal = {
	id: 'l-sit-3',
	name: 'L-sit',
	measure: 'seconds',
	thumbnail: null,
	criterion: 30,
	percent: 36,
	passed: 2,
	total: 7,
	current: [tuck],
	parts: [1, 1, 0.55, 0, 0, 0, 0]
};

describe('GoalProgress', () => {
	it('shows the way done, and leads to the tree', async () => {
		await render(GoalProgress, { goal });
		await expect
			.element(page.getByRole('heading', { name: 'Objectif : L\u2011sit (30\u00a0s)' }))
			.toBeVisible();
		const link = page.getByRole('link', { name: /^Objectif/ });
		await expect
			.element(link)
			.toHaveTextContent('Objectif : L\u2011sit (30 s) 2/7 étapes franchies 36 %');
		await expect.element(link).toHaveAttribute('href', '/tree');
	});

	it('shows each step in progress, and leads to its exercise', async () => {
		const lift = { ...tuck, id: 'lift-1', exerciseId: 'lift', name: 'Levée', best: 8 };
		await render(GoalProgress, {
			goal: { ...goal, current: [tuck, { ...lift, measure: 'reps', criterion: 10 }] }
		});
		const list = page.getByRole('list', { name: 'Étapes en cours' });
		await expect.element(list.getByText('11/20\u00a0s')).toBeVisible();
		await expect.element(list.getByText('8/10\u00a0rép.')).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: /^L-sit groupé En cours 11 sur 20\ss$/ }))
			.toHaveAttribute('href', '/exercises/tuck');
	});

	it('leaves only the goal once it is passed', async () => {
		await render(GoalProgress, {
			goal: { ...goal, current: [], percent: 100, passed: 7, parts: [1, 1, 1, 1, 1, 1, 1] }
		});
		await expect.element(page.getByText('7/7 étapes franchies')).toBeVisible();
		expect(page.getByRole('list').query()).toBeNull();
	});

	it('keeps a long path and a long name within the width of a phone', async () => {
		const name = 'Étirement de l’avant de la hanche';
		await render(GoalProgress, {
			goal: { ...goal, name, parts: Array.from({ length: 30 }, () => 0.5) }
		});
		await expect.element(page.getByRole('heading')).toBeVisible();
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
	});
});
