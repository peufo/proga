import '../../routes/layout.css';
import { createRawSnippet } from 'svelte';
import { page } from 'vitest/browser';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ToggleChip from './ToggleChip.svelte';

it('keeps its width and the place of its text, pressed or not', async () => {
	const children = createRawSnippet(() => ({ render: () => '<span>Cales</span>' }));
	const { rerender } = await render(ToggleChip, { pressed: true, onclick: () => {}, children });
	const chip = page.getByRole('button', { name: 'Cales' });
	const layout = () => [chip, page.getByText('Cales', { exact: true })].map(boxOf);
	const boxOf = (locator: typeof chip) => {
		const { x, width } = locator.element().getBoundingClientRect();
		return { x, width };
	};

	await expect.element(chip).toHaveAttribute('aria-pressed', 'true');
	const pressed = layout();
	await rerender({ pressed: false });
	await expect.element(chip).toHaveAttribute('aria-pressed', 'false');
	expect(layout()).toEqual(pressed);
});
