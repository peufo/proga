import { page } from 'vitest/browser';
import { assert, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Thumbnail } from '#lib/server/catalog/schema.js';
import '../../../routes/layout.css';
import type { ArrangedTree, PlacedStep } from './arrange';
import TreeGrid from './TreeGrid.svelte';

function step(id: string, column: number, row: number, more: Partial<PlacedStep> = {}): PlacedStep {
	return {
		...{
			id,
			exerciseId: id,
			name: id,
			measure: 'seconds',
			thumbnail: null,
			criterion: 20,
			requires: [],
			reinforcedBy: [],
			reinforcement: false,
			forGoal: null
		},
		...{
			column,
			row,
			depth: column,
			domain: 'core',
			status: 'later',
			best: 0,
			progress: 0,
			declaredOn: null
		},
		...{ passedBy: null, wouldPass: [], wouldLose: [] },
		...more
	};
}

const path: ArrangedTree = {
	steps: [
		step('Appui', 1, 0, { status: 'passed', best: 30 }),
		step('Groupé', 2, 0, { status: 'current', best: 11 }),
		step('Figure', 3, 0, { measure: 'reps', criterion: 5 })
	],
	links: [
		{ from: 'Appui', to: 'Groupé', ahead: true },
		{ from: 'Groupé', to: 'Figure', ahead: true }
	],
	goalIds: ['Figure'],
	focusId: 'Groupé'
};

/** Affiche `tree` dans un écran de téléphone. */
async function show(tree: ArrangedTree, onselect = vi.fn()) {
	const target = document.createElement('div');
	target.style.cssText = 'display: flex; flex-direction: column; height: 500px';
	document.body.append(target);
	await render(TreeGrid, { target, props: { tree, onselect } });
	return { onselect };
}

/** Bords de la grille et d'une étape à l'écran. */
function boxes(name: RegExp) {
	const card = page.getByRole('button', { name }).element();
	const grid = card.closest('.overflow-auto');
	assert.exists(grid);
	return { card: card.getBoundingClientRect(), grid: grid.getBoundingClientRect() };
}

describe('TreeGrid', () => {
	beforeEach(() => page.viewport(375, 812));

	it('tells the state of each step, and the goal', async () => {
		const { onselect } = await show(path);

		await expect
			.element(page.getByRole('button', { name: /^Appui, 20\ss, gainage, franchie$/ }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: /^Figure, 5\srép\., gainage, à venir, objectif$/ }))
			.toBeInTheDocument();
		const current = page.getByRole('button', { name: /^Groupé, 11 sur 20\ss, gainage, en cours$/ });
		await current.click();
		expect(onselect).toHaveBeenCalledExactlyOnceWith(path.steps[1]);
	});

	it('shows the best set over the target, and names the goal', async () => {
		await show(path);
		const card = (name: RegExp) => page.getByRole('button', { name });
		await expect.element(card(/^Appui/)).toHaveTextContent('Appui Franchie 30/20 s');
		await expect.element(card(/^Groupé/)).toHaveTextContent('Groupé 11/20 s');
		await expect.element(card(/^Figure/)).toHaveTextContent('Figure Objectif 0/5 rép.');
	});

	it('draws the exercise of a step, and the same figure for all those without a movement', async () => {
		const line = 'M10 20L30 40';
		const thumbnail: Thumbnail = {
			line: 7,
			parts: [{ tone: 'near', path: line }],
			head: [10, 20, 8]
		};
		const [first, ...others] = path.steps;
		assert.exists(first);
		await show({ ...path, steps: [{ ...first, thumbnail }, ...others] });
		const drawing = `path[d="${line}"]`;
		const card = (name: RegExp) => page.getByRole('button', { name }).element();
		expect(card(/^Appui/).querySelector(drawing)).not.toBeNull();
		expect(card(/^Groupé/).querySelector(drawing)).toBeNull();
		expect(card(/^Groupé/).querySelector('svg')).not.toBeNull();
	});

	it('fits three columns in the width of a phone', async () => {
		await show({ ...path, focusId: null });
		const { card, grid } = boxes(/^Figure/);
		expect(card.right).toBeLessThanOrEqual(grid.right);
	});

	it('marks each step with the sign of its domain', async () => {
		const [first, ...others] = path.steps;
		assert.exists(first);
		await show({ ...path, steps: [{ ...first, domain: 'balance' }, ...others] });
		const signOf = (name: RegExp) =>
			page.getByRole('button', { name }).element().querySelector('[data-domain]');
		expect(signOf(/^Appui, 20\ss, équilibre/)?.getAttribute('data-domain')).toBe('balance');
		expect(signOf(/^Groupé/)?.getAttribute('data-domain')).toBe('core');
		expect(signOf(/^Appui/)?.innerHTML).not.toBe(signOf(/^Groupé/)?.innerHTML);
	});

	it('shows a long name whole', async () => {
		const [first, ...others] = path.steps;
		assert.exists(first);
		const name = 'Sortie du handstand sur le côté';
		await show({ ...path, steps: [{ ...first, name }, ...others] });
		const text = page.getByText(name).element();
		expect(text.scrollHeight).toBeLessThanOrEqual(text.clientHeight);
	});

	it('opens on the current step, in a tree wider and taller than the screen', async () => {
		const steps = Array.from({ length: 12 }, (_, row) => step(`Étape ${row}`, 1, row));
		const current = step('Ici', 6, 9, { status: 'current' });
		await show({
			steps: [...steps, current],
			links: [],
			goalIds: [],
			focusId: 'Ici'
		});

		await expect.element(page.getByRole('button', { name: /^Ici/ })).toBeInViewport();
		const { card, grid } = boxes(/^Ici/);
		expect(card.left).toBeGreaterThan(grid.left);
		expect(card.right).toBeLessThan(grid.right);
		expect(card.top).toBeGreaterThan(grid.top);
		expect(card.bottom).toBeLessThan(grid.bottom);
		// La grille défile, pas la page.
		expect(document.scrollingElement?.scrollTop).toBe(0);
	});
});
