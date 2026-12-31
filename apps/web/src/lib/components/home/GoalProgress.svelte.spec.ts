import { page } from 'vitest/browser';
import { assert, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../../routes/layout.css';
import { goal, pathParts, tuck } from './fixtures.js';
import GoalProgress from './GoalProgress.svelte';

beforeEach(() => page.viewport(375, 667));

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
			.element(page.getByRole('link', { name: /^L-sit groupé 11 sur 20\ss$/ }))
			.toHaveAttribute('href', '/exercises/tuck');
	});

	it('stacks the parallel steps of the way, and keeps the others in line', async () => {
		const { container } = await render(GoalProgress, { goal });
		const boxOf = (id: string) => {
			const cell = container.querySelector(`[data-step="${id}"]`);
			assert.exists(cell);
			return cell.getBoundingClientRect();
		};
		const first = boxOf('step-1');
		const second = boxOf('step-2');
		const third = boxOf('step-3');
		const branch = boxOf('lift-1');
		expect(second.top).toBe(first.top);
		expect(second.left).toBeGreaterThan(first.right);
		expect(branch.top).toBeGreaterThan(first.bottom);
		expect(branch.left).toBe(first.left);
		expect(branch.right).toBe(second.right);
		expect(branch.right).toBeLessThan(third.left);
	});

	it('keeps a long path and a long name within the width of a phone', async () => {
		const name = 'Étirement de l’avant de la hanche';
		await render(GoalProgress, {
			goal: { ...goal, name, parts: pathParts(...Array.from({ length: 30 }, () => 0.5)) }
		});
		await expect.element(page.getByRole('heading')).toBeVisible();
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
	});
});
