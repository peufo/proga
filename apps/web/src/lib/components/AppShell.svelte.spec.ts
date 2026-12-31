import { page } from 'vitest/browser';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AppShell from './AppShell.svelte';

const children = createRawSnippet(() => ({ render: () => '<main>Contenu</main>' }));

describe('AppShell', () => {
	it('shows the tabs, and marks the current one', async () => {
		await render(AppShell, { pathname: '/tree', children });

		const nav = page.getByRole('navigation', { name: 'Navigation principale' });
		const home = nav.getByRole('link', { name: 'Accueil' });
		const tree = nav.getByRole('link', { name: 'Progression' });
		await expect.element(home).toHaveAttribute('href', '/');
		await expect.element(home).not.toHaveAttribute('aria-current');
		await expect.element(tree).toHaveAttribute('href', '/tree');
		await expect.element(tree).toHaveAttribute('aria-current', 'page');
	});

	it.each([
		['/exercises', 'Exercices'],
		['/exercises/l-sit', 'Exercices'],
		['/settings', 'Réglages'],
		['/settings/credits', 'Réglages'],
		['/treehouse', 'Accueil']
	])('puts %s under the tab %s', async (pathname, name) => {
		await render(AppShell, { pathname, children });

		const current = page.getByRole('link').filter({ hasText: name });
		await expect.element(current).toHaveAttribute('aria-current', 'page');
		expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
	});

	it('hides the tabs on a full-screen task', async () => {
		await render(AppShell, { pathname: '/session', focus: true, children });

		await expect.element(page.getByText('Contenu')).toBeVisible();
		await expect.element(page.getByRole('navigation')).not.toBeInTheDocument();
	});
});
