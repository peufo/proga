import { execFileSync } from 'node:child_process';
import { expect, type Page } from '@playwright/test';
import { SANDBOX_ACCOUNT } from '../src/lib/server/testing/sandbox-account';

// Outils partagés des specs e2e. La base est chargée avec la seed du bac à sable
// (`src/lib/server/testing/seed.ts`) : le compte `SANDBOX_ACCOUNT`.

/**
 * Remet la seed, comptes et connexions compris : pour les specs qui notent des résultats, avant
 * chaque test et après le dernier.
 */
export function reseed() {
	execFileSync('bun', ['scripts/e2e.ts', 'seed'], {
		cwd: new URL('..', import.meta.url),
		stdio: 'inherit'
	});
}

/**
 * Ouvre `path` et attend que l'app ait démarré (SvelteKit marque alors l'entrée
 * d'historique) et que plus rien ne charge : avant, un envoi partirait sans les remote
 * functions, en rechargeant la page.
 */
export async function open(page: Page, path: string) {
	await page.goto(path);
	await waitForApp(page);
}

/** Attend que l'app ait démarré sur la page affichée (après une redirection, par exemple). */
export async function waitForApp(page: Page) {
	await page.waitForFunction(() => history.state !== null);
	await page.waitForLoadState('networkidle');
}

/** Connexion au compte de la seed (formulaire `/login`). */
export async function signIn(page: Page) {
	await open(page, '/login');
	await submitSignIn(page);
	await expect(page).toHaveURL(/:\d+\/$/);
}

/** Envoie le formulaire de connexion affiché avec le compte de la seed. */
export async function submitSignIn(page: Page, password: string = SANDBOX_ACCOUNT.password) {
	await page.getByLabel('Email').fill(SANDBOX_ACCOUNT.email);
	await page.getByLabel('Mot de passe').fill(password);
	await page.getByRole('button', { name: 'Se connecter' }).click();
}

/** Retient les envois jusqu'à l'appel de la fonction rendue, qui les fait échouer. */
export async function holdThenFail(page: Page) {
	let release = () => {};
	const released = new Promise<void>((done) => (release = done));
	await page.route('**/remote/**', async (route) => {
		await released;
		await route.abort();
	});
	return release;
}

/** Retient les requêtes `method` vers `url` jusqu'à l'appel de la fonction rendue. */
export async function hold(page: Page, url: RegExp, method: 'HEAD' | 'POST') {
	let release = () => {};
	const released = new Promise<void>((done) => (release = done));
	await page.route(url, async (route) => {
		if (route.request().method() === method) await released;
		await route.continue();
	});
	return release;
}

/** À appeler avant d'envoyer : attend ensuite la réponse des `count` envois de `action`. */
export function saved(page: Page, action: string, count: number) {
	let saves = 0;
	page.on('response', (response) => {
		if (response.url().endsWith(`/${action}`)) saves++;
	});
	return () => expect.poll(() => saves).toBe(count);
}

/** Un bouton par son nom exact. */
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Dans une session : le temps où un nouvel écran ignore les touchers. */
export const settle = (page: Page) => page.clock.runFor(800);

/** Dans une session : mise en place, tenue, puis le temps où l'écran suivant ignore les touchers. */
export const holdFor = (page: Page, seconds: number) => page.clock.runFor((6 + seconds) * 1000);

/** Dans l'arbre : ouvre la feuille d'une étape, touche `action` et attend la fermeture. */
export async function act(page: Page, step: RegExp, action: string) {
	const sheet = page.getByRole('dialog');
	await page.getByRole('button', { name: step }).click();
	await sheet.getByRole('button', { name: action }).click();
	await expect(sheet).toBeHidden();
}

/** Ajoute le handstand de 30 s aux objectifs, à côté du L-sit de la seed. */
export async function addHandstand(page: Page) {
	await open(page, '/tree');
	await act(page, /^Handstand, 30\ss/, 'Viser cette étape');
}

/** Le curseur de durée, sur l'écran de départ d'une session. */
export const duration = (page: Page) => page.getByRole('slider', { name: 'Durée' });

/**
 * Commence une session de 40 min, donc normale, même si 20 min sont proposées pour récupérer, et
 * passe l'échauffement.
 */
export async function startNormal(page: Page) {
	await duration(page).fill('40');
	await button(page, 'Commencer').click();
	await skipWarmUp(page);
}

/** Dans une session : passe l'échauffement, affiché. */
export async function skipWarmUp(page: Page) {
	const skip = button(page, 'Passer l’échauffement');
	await expect(skip).toBeVisible();
	await settle(page);
	await skip.click();
}
