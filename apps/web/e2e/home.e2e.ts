import { expect, test, type Page } from '@playwright/test';
import {
	act,
	addHandstand,
	button,
	holdFor,
	open,
	reseed,
	settle,
	signIn,
	startNormal,
	waitForApp
} from './helpers';

// L'accueil sur le plus petit téléphone. La seed : 19 jours entraînés jusqu'à hier, le L-sit groupé
// en cours et 20 min proposées pour récupérer.

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
	reseed();
	await signIn(page);
});
test.afterAll(reseed);

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name });

const overflow = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Le serveur a-t-il le brouillon de ce téléphone ? */
const isSaved = (page: Page) =>
	page.evaluate(() => {
		const key = Object.keys(localStorage).find((key) => key.startsWith('proga.session.'));
		return JSON.parse((key && localStorage.getItem(key)) || '{}').synced === true;
	});

/** Une session normale au premier repos, une série de 12 s faite. */
async function firstSet(page: Page) {
	await page.clock.install();
	await open(page, '/');
	await link(page, 'Ouvrir la session').click();
	await startNormal(page);
	await settle(page);
	await button(page, 'Démarrer').click();
	await holdFor(page, 12);
	await expect(heading(page, 'Repos')).toBeVisible();
}

test('shows the session, the streak and the way to the goal', async ({ page }) => {
	await expect(page.getByText(/^Environ \d+\smin\s· session légère$/)).toBeVisible();
	await expect(page.getByText('1 × 12 s')).toBeVisible();
	await expect(link(page, 'Ouvrir la session')).toBeInViewport({ ratio: 1 });
	await expect(page.getByText('Série de 19 jours')).toBeInViewport({ ratio: 1 });
	const goal = heading(page, /^Objectif : L‑sit \(30\ss\)$/);
	await expect(goal).toBeInViewport({ ratio: 1 });
	// La barre d'onglets couvre le bas de l'écran.
	const bottom = await goal.evaluate((element) => element.getBoundingClientRect().bottom);
	const tabs = page.getByRole('navigation', { name: 'Navigation principale' });
	expect(bottom).toBeLessThanOrEqual((await tabs.boundingBox())?.y ?? 0);
	await expect(page.getByText('2/7 étapes franchies')).toBeVisible();
	await expect(page.getByText(/^36\s%$/)).toBeVisible();
	await expect(page.getByText(/^11\/20\ss$/)).toBeVisible();

	expect(await overflow(page)).toBe(0);

	await page.getByRole('link', { name: /^L-sit groupé/ }).click();
	await expect(page).toHaveURL(/\/exercises\/tuck-l-sit$/);
	await page.goBack();
	await page.getByRole('link', { name: /^Objectif/ }).click();
	await expect(page).toHaveURL(/\/tree$/);
});

test('shows two goals, the suggested session on top', async ({ page }) => {
	await addHandstand(page);
	await open(page, '/');
	await expect(heading(page, 'Session suggérée')).toBeVisible();
	await expect(link(page, 'Ouvrir la session')).toBeInViewport({ ratio: 1 });
	// Le L-sit a eu sa séance dure hier, le handstand jamais.
	const card = page.getByRole('region', { name: 'Session suggérée' });
	await expect(card).toContainText('Position piquée');
	const other = page.getByRole('link', { name: /^L‑sit \(30\ss\) .*L-sit groupé/ });
	await expect(other).toBeVisible();
	const top = async (target: ReturnType<typeof link>) => (await target.boundingBox())?.y ?? 0;
	expect(await top(link(page, 'Ouvrir la session'))).toBeLessThan(await top(other));

	await expect(heading(page, /^Objectif : L‑sit \(30\ss\)$/)).toBeVisible();
	await expect(heading(page, /^Objectif : Handstand \(30\ss\)$/)).toBeVisible();
	await expect(page.getByText(/^36\s%$/)).toBeVisible();
	await expect(page.getByText(/^0\s%$/)).toBeVisible();
	expect(await overflow(page)).toBe(0);
});

test('suggests the session whose figure the equipment of the day allows', async ({ page }) => {
	await addHandstand(page);
	await act(page, /^Position piquée, \d+\ss/, 'Je sais déjà le faire');
	await open(page, '/session');
	await expect(page.getByText(/^Objectif\s: Handstand/)).toBeVisible();
	await button(page, 'support stable').click();

	await open(page, '/');
	const card = page.getByRole('region', { name: 'Session suggérée' });
	await expect(card).toContainText('L‑sit (30\u00a0s)');
	await expect(card).toContainText('L-sit groupé');
	const other = page.getByRole('link', { name: /^Handstand \(30\ss\) .* · sans support stable$/ });
	await expect(other).toBeVisible();
	expect(await overflow(page)).toBe(0);

	// La session ouverte est bien celle de la carte.
	await link(page, 'Ouvrir la session').click();
	await expect(page.getByText(/^Objectif\s: L‑sit/)).toBeVisible();
	await expect(heading(page, 'L-sit groupé')).toBeVisible();
});

test('tells the sets of a day touched, up to a year back', async ({ page }) => {
	const cells = page.locator('[data-date]');
	await expect(cells.last()).toBeInViewport();
	await expect(cells.first()).not.toBeInViewport();

	await cells.nth(-2).tap();
	await expect(page.getByText(/ : 3 séries, suite de 19 jours$/)).toBeVisible();

	await cells.first().tap();
	await expect(cells.first()).toBeInViewport();
	await expect(page.getByText(/^lundi .* : aucune série$/)).toBeVisible();
	await heading(page, 'Entraînements').tap();
	await expect(page.getByText(/ : aucune série$/)).toBeHidden();
});

test('resumes a session left in the middle, then offers what is left', async ({ page }) => {
	await firstSet(page);

	await open(page, '/');
	await expect(heading(page, 'Session commencée')).toBeVisible();
	await link(page, 'Reprendre').click();
	await expect(heading(page, 'Repos')).toBeVisible();
	await expect(page.getByLabel('Série 1', { exact: true })).toHaveValue('12');

	const other = await page.context().newPage();
	await open(other, '/');
	await expect(heading(other, 'Session commencée')).toBeVisible();

	for (let set = 2; set <= 3; set += 1) {
		await button(page, 'Série suivante').click();
		await holdFor(page, 12);
	}
	await expect(page.getByText('La prochaine fois : 13 s.')).toBeVisible();
	await expect.poll(() => isSaved(page)).toBe(true);

	// Un accueil ouvert avant la fin se relit au retour.
	await other.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));
	await expect(link(other, 'Continuer la session')).toBeVisible();
	await other.close();

	// Fermée sur le retour : tout est déjà noté, rien à reprendre.
	await open(page, '/');
	await expect(link(page, 'Continuer la session')).toBeVisible();
	await expect(page.getByText('Série de 20 jours')).toBeVisible();

	// Même fermée sur un retour changé hors réseau : les séries, elles, sont au serveur.
	await open(page, '/session');
	await page.context().setOffline(true);
	await page.getByRole('radio', { name: /^Facile/ }).check();
	await page.goto('about:blank');
	await page.context().setOffline(false);
	await open(page, '/');
	await expect(link(page, 'Continuer la session')).toBeVisible();
	await expect(page.getByText('Série de 20 jours')).toBeVisible();
	await expect(link(page, 'Reprendre')).toBeHidden();
});

test('says what is left once the last save answers', async ({ page }) => {
	await firstSet(page);
	await button(page, 'Série suivante').click();
	await holdFor(page, 12);

	// La session quittée pendant que le dernier envoi attend.
	let answer = () => {};
	const waiting = new Promise<void>((resolve) => (answer = resolve));
	await page.route(/\/_app\/remote\/.*saveResult/, async (route) => {
		await waiting;
		await route.continue();
	});
	const sent = page.waitForRequest(/saveResult/);
	await button(page, 'Série suivante').click();
	await holdFor(page, 12);
	await sent;
	await page.goBack();
	await expect(heading(page, 'Session commencée')).toBeVisible();

	answer();
	await expect(link(page, 'Continuer la session')).toBeVisible();
	await expect(page.getByText('Série de 20 jours')).toBeVisible();
});

test('keeps the feedback chosen without going on', async ({ page }) => {
	await firstSet(page);
	for (let set = 2; set <= 3; set += 1) {
		await button(page, 'Série suivante').click();
		await holdFor(page, 12);
	}
	await expect.poll(() => isSaved(page)).toBe(true);
	await page.getByRole('radio', { name: /^Facile/ }).check();
	await expect.poll(() => isSaved(page)).toBe(true);

	const other = await page.context().newPage();
	await open(other, '/exercises/tuck-l-sit');
	const results = other.getByRole('region', { name: 'Résultats' }).getByRole('button');
	await expect(results.first()).toContainText('facile');
	await other.close();

	// « Suivant » touché avant la réponse : il compte.
	let answer = () => {};
	const waiting = new Promise<void>((resolve) => (answer = resolve));
	await page.route(/saveResult/, async (route) => {
		await waiting;
		await route.continue();
	});
	await page.getByRole('radio', { name: /^Bien dosé/ }).check();
	await button(page, 'Suivant').click();
	await expect(button(page, 'Suivant')).toBeDisabled();
	answer();
	await expect(button(page, 'Terminer')).toBeVisible();
});

test('opens the session at the first touch after midnight', async ({ page }) => {
	await page.clock.install();
	await open(page, '/');
	await page.clock.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
	await link(page, 'Ouvrir la session').click();
	await expect(page).toHaveURL(/\/session$/);
});

test('announces the sets of another day, then counts them once saved', async ({ page }) => {
	await firstSet(page);
	await open(page, '/');
	// Le même brouillon, laissé il y a deux jours.
	await page.evaluate(() => {
		const [key = ''] = Object.keys(localStorage).filter((key) => key.startsWith('proga.session.'));
		const draft = JSON.parse(localStorage.getItem(key) ?? '');
		const at = Date.now() - 2 * 24 * 60 * 60 * 1000;
		const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(at);
		localStorage.setItem(key, JSON.stringify({ ...draft, date, touchedAt: at }));
	});
	await page.reload();
	await expect(heading(page, 'Séries à enregistrer')).toBeVisible();
	await link(page, 'Ouvrir la session').click();
	await expect(page.getByText(/^Ta série du .* est notée\.$/)).toBeVisible();
	await settle(page);
	await link(page, 'Accueil').click();
	await expect(heading(page, /^Session$/)).toBeVisible();
	await page.locator('[data-date]').nth(-3).tap();
	await expect(page.getByText(/ : 4 séries, suite de 19 jours$/)).toBeVisible();
});

test('offers to add a goal once the last one is reached', async ({ page }) => {
	await addHandstand(page);
	await act(page, /^L-sit, 30\ss/, 'Je sais déjà le faire');

	const titles = page.getByRole('heading', { level: 2 });
	await link(page, 'Accueil').click();
	await expect(titles).toHaveText([
		'Session',
		/^Objectif : Handstand/,
		'Entraînements',
		'Objectifs atteints'
	]);
	const reached = page.getByRole('region', { name: 'Objectifs atteints' });
	await expect(reached.getByText('7/7 étapes franchies')).toBeVisible();
	expect(await overflow(page)).toBe(0);

	await link(page, 'Progression').click();
	await act(page, /^Handstand, 30\ss/, 'Je sais déjà le faire');

	await link(page, 'Accueil').click();
	await expect(titles).toHaveText(['Prochain objectif', 'Entraînements', 'Objectifs atteints']);
	await expect(reached.getByRole('link')).toHaveCount(2);
	await link(page, 'Ajouter un objectif').click();
	await expect(page).toHaveURL(/\/tree$/);
});

test('reads the new day on a page left open overnight', async ({ page, context }) => {
	await page.clock.install();
	await open(page, '/');
	const wake = () =>
		page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));

	// Le même jour, un échec ne change rien.
	await context.setOffline(true);
	await wake();
	await expect(link(page, 'Ouvrir la session')).toBeVisible();

	const reread = page.waitForResponse(/refreshedHome/);
	await context.setOffline(false);
	await (await reread).finished();

	// Le lendemain, un serveur qui ne répond pas : rien d'hier ne passe pour aujourd'hui.
	await page.route(/refreshedHome/, () => {});
	await page.clock.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
	await wake();
	await expect(page.getByText('Mise à jour…')).toHaveCount(2);
	await expect(link(page, 'Ouvrir la session')).toBeHidden();
	await expect(button(page, 'Réessayer')).toBeHidden();
	await page.clock.runFor(5000);
	const failed = page.getByText('Pas à jour. Pas de réseau, ou le serveur ne répond pas.');
	await expect(failed).toHaveCount(2);
	await page.unroute(/refreshedHome/);
	await context.setOffline(true);
	await expect(link(page, 'Ouvrir la session')).toBeHidden();
	await expect(page.getByText('Série de 19 jours')).toBeHidden();
	await expect(heading(page, /^Objectif : /)).toBeVisible();

	await button(page, 'Réessayer').click();
	await expect(button(page, 'Réessayer')).toBeEnabled();
	// Le retour du réseau suffit, sans toucher le bouton.
	await context.setOffline(false);
	await expect(link(page, 'Ouvrir la session')).toBeVisible();
	await expect(page.getByText('Série de 19 jours')).toBeVisible();

	// Connexion expirée : la relecture mène à la connexion.
	await context.clearCookies();
	await wake();
	await waitForApp(page);
	await expect(page).toHaveURL(/\/login$/);
});
