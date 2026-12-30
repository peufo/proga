import { page } from 'vitest/browser';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../../routes/layout.css';
import { reachedGoal } from './fixtures.js';
import ReachedGoals from './ReachedGoals.svelte';

it('lists the goals reached with their steps, and leads to the tree', async () => {
	await page.viewport(375, 667);
	await render(ReachedGoals, {
		goals: [reachedGoal, { ...reachedGoal, id: 'crow', name: 'Corbeau' }]
	});
	const list = page.getByRole('region', { name: 'Objectifs atteints' });
	await expect.element(list.getByRole('link', { name: /^Corbeau/ })).toBeVisible();
	const link = list.getByRole('link', { name: /^L.sit/ });
	await expect.element(link).toHaveTextContent('L\u2011sit (30 s) 7/7 étapes franchies 100 %');
	await expect.element(link).toHaveAttribute('href', '/tree');
});
