import { expect, test, type Page } from '@playwright/test';
import { button, open, reseed, saved, signIn } from './helpers';

// Le matériel par défaut, dans les réglages. L'avatar est dans `animations.e2e.ts`.

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
	reseed();
	await signIn(page);
	await open(page, '/settings');
});
test.afterAll(reseed);

const equipment = (page: Page) => page.getByRole('group', { name: 'Matériel' });
const missing = (page: Page) => equipment(page).getByRole('button', { pressed: false });

test('has everything at first, then keeps what is taken out', async ({ page }) => {
	await expect(equipment(page).getByRole('button', { pressed: true })).toHaveText([
		'barre',
		'cales',
		'poignées',
		'support stable',
		'mur'
	]);

	// Deux touchers de suite : le second compte, même pendant l'envoi du premier.
	const both = saved(page, 'chooseEquipment', 2);
	await button(page, 'cales').click();
	await button(page, 'poignées').click();
	await both();
	await page.reload();
	await expect(missing(page)).toHaveText(['cales', 'poignées']);

	// La session part de là.
	await open(page, '/session');
	await expect(missing(page)).toHaveText(['cales', 'poignées']);
	await expect(page.getByText('sans cales ni poignées')).toBeVisible();
});

test('can have nothing at all', async ({ page }) => {
	for (const name of ['barre', 'cales', 'poignées', 'support stable', 'mur']) {
		const sent = saved(page, 'chooseEquipment', 1);
		await button(page, name).click();
		await sent();
	}
	await page.reload();
	await expect(missing(page)).toHaveCount(5);
});

test('goes back to the saved equipment when the choice is not saved', async ({ page }) => {
	await page.route('**/remote/**', (route) => route.abort());
	await button(page, 'mur').click();
	await expect(page.getByText('Matériel pas enregistré')).toBeVisible();
	await expect(missing(page)).toHaveCount(0);
});
