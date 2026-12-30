import { expect, test, type Page } from '@playwright/test';
import { open, reseed, signIn } from './helpers';

// Animations des exercices : lecture, mouvement réduit, chargement à la demande, choix de l'avatar, crédits.

const ANIMATED = { 'l-sit': 'L-sit', 'push-up': 'Pompe', handstand: 'Handstand' };

const canvas = (page: Page) => page.locator('canvas');

/** L'image change-t-elle en une demi-seconde ? Sans les transitions du bouton posé dessus. */
async function isMoving(page: Page) {
	const capture = () => canvas(page).screenshot({ animations: 'disabled' });
	const before = await capture();
	await page.waitForTimeout(500);
	return !before.equals(await capture());
}

/** Vrai dès qu'un script reçu par la page contient three. */
function watchThree(page: Page) {
	const scripts: Promise<string>[] = [];
	page.on('response', (response) => {
		if (response.request().resourceType() === 'script') scripts.push(response.text());
	});
	return async () => (await Promise.all(scripts)).some((text) => text.includes('WebGLRenderer'));
}

test('plays each movement, with a pause', async ({ page }) => {
	await signIn(page);

	for (const [id, name] of Object.entries(ANIMATED)) {
		await open(page, `/exercises/${id}`);
		await expect(page.getByRole('img', { name: `Animation : ${name}` })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
		await expect.poll(() => isMoving(page)).toBe(true);
	}

	await page.getByRole('button', { name: 'Pause' }).click();
	await expect(page.getByRole('button', { name: 'Lire' })).toBeVisible();
	expect(await isMoving(page)).toBe(false);
});

test('stays still when the system asks for reduced motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await signIn(page);
	await open(page, '/exercises/l-sit');

	await expect(page.getByRole('button', { name: 'Lire' })).toBeVisible();
	expect(await isMoving(page)).toBe(false);

	await page.getByRole('button', { name: 'Lire' }).click();
	await expect.poll(() => isMoving(page)).toBe(true);
});

test('redraws a still image when the system gives the graphics context back', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await signIn(page);
	await open(page, '/exercises/l-sit');
	await expect(page.getByRole('button', { name: 'Lire' })).toBeVisible();
	const before = await canvas(page).screenshot();

	await canvas(page).evaluate(async (element: HTMLCanvasElement) => {
		const context = element.getContext('webgl2')?.getExtension('WEBGL_lose_context');
		const lost = new Promise((done) => element.addEventListener('webglcontextlost', done));
		context?.loseContext();
		await lost;
		// La restauration n'est permise qu'une fois l'événement traité.
		await new Promise((done) => setTimeout(done));
		const restored = new Promise((done) => element.addEventListener('webglcontextrestored', done));
		context?.restoreContext();
		await restored;
	});
	expect(before.equals(await canvas(page).screenshot())).toBe(true);
});

test('loads the player only where it is used', async ({ page }) => {
	const requests: string[] = [];
	page.on('request', (request) => requests.push(request.url()));
	const receivedThree = watchThree(page);
	const receivedAvatar = () => requests.some((url) => url.endsWith('.glb'));

	await signIn(page);
	for (const path of ['/', '/settings', '/exercises/tuck-l-sit', '/exercises']) {
		await open(page, path);
	}
	// La liste a ses miniatures sans rien de la 3D.
	const row = (name: string) => page.getByRole('link', { name, exact: true });
	await expect(row('L-sit').locator('circle')).toBeVisible();
	await expect(row('L-sit groupé').locator('circle')).toHaveCount(0);
	expect(await receivedThree()).toBe(false);
	expect(receivedAvatar()).toBe(false);

	await open(page, '/exercises/l-sit');
	await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
	expect(requests.filter((url) => /\/movement.*\.json$/.test(url))).toHaveLength(1);
	expect(await receivedThree()).toBe(true);
	expect(receivedAvatar()).toBe(true);
});

test.describe('avatar choice', () => {
	test.beforeEach(reseed);
	test.afterAll(reseed);

	const avatar = (page: Page, name: string) => page.getByRole('radio', { name });

	test('plays the movements with the avatar chosen in the settings', async ({ page }) => {
		await signIn(page);
		await open(page, '/settings');
		await expect(avatar(page, 'Bonhomme')).toBeChecked();

		// Deux choix de suite : le dernier l'emporte, même pendant l'envoi du premier.
		let saves = 0;
		page.on('response', (response) => {
			if (response.url().endsWith('/chooseAvatar')) saves++;
		});
		await page.getByText('Ninja', { exact: true }).click();
		await page.getByText('Robot', { exact: true }).click();
		await expect.poll(() => saves).toBe(2);
		await page.reload();
		await expect(avatar(page, 'Robot')).toBeChecked();

		const models: string[] = [];
		page.on('request', (request) => {
			if (request.url().endsWith('.glb')) models.push(request.url());
		});
		await open(page, '/exercises/l-sit');
		await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
		expect(models).toEqual([expect.stringContaining('robot')]);
	});

	test('goes back to the saved avatar when the choice is not saved', async ({ page }) => {
		await signIn(page);
		await open(page, '/settings');
		await page.route('**/remote/**', (route) => route.abort());

		await page.getByText('Ninja', { exact: true }).click();

		await expect(page.getByText('Avatar pas enregistré')).toBeVisible();
		await expect(avatar(page, 'Bonhomme')).toBeChecked();
	});
});

test('credits the authors of the avatar, from the settings', async ({ page }) => {
	await signIn(page);
	await open(page, '/settings');
	await expect(page.getByText('Animations dérivées d’Écorché, CC BY-SA 4.0')).toBeVisible();
	await page.getByRole('link', { name: 'Détails' }).click();

	await expect(page.getByText('The Database Center for Life Science')).toBeVisible();
	await expect(page.getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute(
		'href',
		/creativecommons\.org\/licenses\/by-sa\/4\.0/
	);
});
