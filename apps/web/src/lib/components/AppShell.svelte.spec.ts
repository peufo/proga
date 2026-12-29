import { page } from 'vitest/browser';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AppShell from './AppShell.svelte';

const children = createRawSnippet(() => ({ render: () => '<main>Contenu</main>' }));

describe('AppShell', () => {
	it('shows the tabs, and marks the current one', async () => {
		await render(AppShell, { current: 'tree', children });

		const nav = page.getByRole('navigation', { name: 'Navigation principale' });
		const home = nav.getByRole('link', { name: 'Accueil' });
		const tree = nav.getByRole('link', { name: 'Arbre' });
		await expect.element(home).toHaveAttribute('href', '/');
		await expect.element(home).not.toHaveAttribute('aria-current');
		await expect.element(tree).toHaveAttribute('href', '/tree');
		await expect.element(tree).toHaveAttribute('aria-current', 'page');
	});

	it('hides the tabs on a full-screen task', async () => {
		await render(AppShell, { current: 'home', focus: true, children });

		await expect.element(page.getByText('Contenu')).toBeVisible();
		await expect.element(page.getByRole('navigation')).not.toBeInTheDocument();
	});
});
