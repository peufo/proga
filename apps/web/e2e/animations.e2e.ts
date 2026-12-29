import { expect, test, type Page } from '@playwright/test';
import { open, signIn } from './helpers';

// Animations des exercices : lecture, mouvement réduit, chargement à la demande, crédits.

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
	await open(page, '/animations');

	for (const name of ['L-sit', 'Pompe', 'Handstand']) {
		await page.getByRole('button', { name }).click();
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
	await open(page, '/animations');

	await expect(page.getByRole('button', { name: 'Lire' })).toBeVisible();
	expect(await isMoving(page)).toBe(false);

	await page.getByRole('button', { name: 'Lire' }).click();
	await expect.poll(() => isMoving(page)).toBe(true);
});

test('redraws a still image when the system gives the graphics context back', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await signIn(page);
	await open(page, '/animations');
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
	await open(page, '/');
	await open(page, '/settings');
	expect(await receivedThree()).toBe(false);
	expect(receivedAvatar()).toBe(false);

	await open(page, '/animations');
	await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
	expect(await receivedThree()).toBe(true);
	expect(receivedAvatar()).toBe(true);
});

test('credits the authors of the avatar in the settings', async ({ page }) => {
	await signIn(page);
	await open(page, '/settings');

	await expect(page.getByText('The Database Center for Life Science')).toBeVisible();
	await expect(page.getByRole('link', { name: 'CC BY-SA 4.0' })).toHaveAttribute(
		'href',
		/creativecommons\.org\/licenses\/by-sa\/4\.0/
	);
	await page.getByRole('link', { name: 'Voir les animations' }).click();
	await expect(page.getByRole('heading', { name: 'Animations' })).toBeVisible();
});
