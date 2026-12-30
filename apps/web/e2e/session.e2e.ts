import { expect, test, type Page } from '@playwright/test';
import { button, holdFor, open, reseed, settle, signIn } from './helpers';

// Une session au téléphone, sur la seed : le L-sit groupé, à 12 s, après deux jours normaux.

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

test.beforeEach(reseed);
test.afterAll(reseed);

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

test('reads the session again before starting on a page left open overnight', async ({
	page,
	context
}) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');
	await expect(heading(page, 'Session du jour')).toBeVisible();
	const start = button(page, 'Session normale');

	await page.clock.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
	await context.setOffline(true);
	await start.click();
	await expect(page.getByText('Session du jour pas à jour')).toBeVisible();

	await context.setOffline(false);
	await start.click();
	await expect(page.getByText('Série 1 sur 3')).toBeVisible();
	await settle(page);
	await button(page, 'Terminer').click();
	await expect(heading(page, 'Session du jour')).toBeVisible();

	// Connexion expirée : relire la session mène à la connexion.
	await settle(page);
	await context.clearCookies();
	await start.click();
	await expect(page).toHaveURL(/\/login\?redirectTo=/);
});

test('runs a session, through a reload and a network cut', async ({ page, context }) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');

	// Jour léger proposé, et refusé.
	await expect(page.getByText('une session légère aide à récupérer')).toBeVisible();
	await expect(page.getByText('1 × 12 s')).toBeVisible();
	await button(page, 'Session normale').click();
	await settle(page);
	await expect(page.getByText('Série 1 sur 3')).toBeVisible();
	await expect(page.getByText('Bien dosé la dernière fois : 1 s de plus.')).toBeVisible();

	// Le repos part tout seul, et la valeur se corrige.
	await button(page, 'Démarrer').click();
	await holdFor(page, 12);
	await expect(heading(page, 'Repos')).toBeVisible();
	await expect(page.getByLabel('Série 1', { exact: true })).toHaveValue('12');
	await button(page, 'Série 1 : moins').click();

	// Rechargée en plein repos, la page reprend au même endroit, à l'heure.
	await page.clock.runFor(20_000);
	await page.reload();
	await expect(page.getByRole('timer')).toHaveText(/^0:(40|3\d)$/);
	await expect(page.getByLabel('Série 1', { exact: true })).toHaveValue('11');
	await page.getByLabel('Série 1', { exact: true }).fill('');
	await page.getByLabel('Série 1', { exact: true }).blur();
	await expect(page.getByLabel('Série 1', { exact: true })).toHaveValue('11');
	await button(page, 'Série 1 : plus').click();
	await page.clock.runFor(40_000);
	await expect(heading(page, 'C’est reparti quand tu veux')).toBeVisible();

	await button(page, 'Série suivante').click();
	await holdFor(page, 12);
	await context.setOffline(true);
	await button(page, 'Série suivante').click();
	await holdFor(page, 12);

	// Sans réseau, rien n'est perdu.
	await expect(page.getByRole('radio', { name: /Bien dosé/ })).toBeChecked();
	await expect(page.getByText('La prochaine fois : 13 s.')).toBeVisible();
	await expect(page.getByText('Pas enregistré')).toBeVisible();
	await context.setOffline(false);
	await settle(page);
	await button(page, 'Réessayer').click();
	await expect(page.getByText('Pas enregistré')).toBeHidden();

	await page.getByRole('radio', { name: /Facile/ }).check();
	await expect(page.getByText('La prochaine fois : 14 s.')).toBeVisible();
	await settle(page);
	await button(page, 'Suivant').click();
	await expect(heading(page, 'C’est fait pour aujourd’hui')).toBeVisible();

	// Enregistré : l'exercice n'est plus proposé ce jour-là.
	await page.reload();
	await expect(heading(page, 'C’est fait pour aujourd’hui')).toBeVisible();
	await expect(page.getByText('12 s · 12 s · 12 s')).toBeVisible();
});

for (const answer of ['received', 'lost']) {
	test(`does not write the old sets back over a corrected result, answer ${answer}`, async ({
		page
	}) => {
		await signIn(page);
		await page.clock.install();
		await open(page, '/session');
		await button(page, 'Session normale').click();
		await settle(page);
		await button(page, 'Démarrer').click();
		await holdFor(page, 12);
		await button(page, 'Série suivante').click();
		await holdFor(page, 12);
		await button(page, 'Série suivante').click();
		await holdFor(page, 12);
		// Retour choisi sans réseau, puis page fermée : il n'est encore que sur le téléphone.
		await page.waitForLoadState('networkidle');
		await page.context().setOffline(true);
		await page.getByRole('radio', { name: /Facile/ }).check();
		await expect(page.getByText('Pas enregistré')).toBeVisible();
		await page.goto('about:blank');
		await page.context().setOffline(false);

		await open(page, '/exercises/tuck-l-sit');
		const first = page.getByRole('region', { name: 'Résultats' }).getByRole('button').first();
		await expect(first).toContainText(/12\ss · 12\ss · 12\ss/);
		await first.click();
		await page.getByRole('dialog').getByLabel('Série 1', { exact: true }).fill('14');
		if (answer === 'lost') {
			await page.route('**/remote/**', async (route) => {
				await route.fetch();
				await route.abort();
			});
		}
		await button(page, 'Enregistrer').click();
		if (answer === 'lost') {
			await expect(page.getByText('Envoi non confirmé')).toBeVisible();
			await page.unroute('**/remote/**');
		} else await expect(first).toContainText(/14\ss · 12\ss · 12\ss/);

		await open(page, '/session');
		await expect(heading(page, 'C’est fait pour aujourd’hui')).toBeVisible();
		await expect(page.getByText(/14\ss · 12\ss · 12\ss/)).toBeVisible();
	});
}

test('skips nothing after a double tap on the start or the end of a set', async ({ page }) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');
	// Seul `runFor` avance l'heure : les deux touchers se suivent, quelle que soit la machine.
	await page.clock.pauseAt(Date.now() + 60_000);
	await button(page, 'Session normale').click();
	await settle(page);

	/** Tient 8 s sur 12, puis touche deux fois au même endroit, la seconde après `settled`. */
	async function dropTwice(settled: () => Promise<void>) {
		await page.clock.runFor(13_000);
		const target = await button(page, 'J’ai lâché').boundingBox();
		if (!target) throw new Error('No button to end the set');
		const [x, y] = [target.x + target.width / 2, target.y + target.height / 2];
		await page.mouse.click(x, y);
		await settled();
		await page.mouse.click(x, y);
	}

	await button(page, 'Démarrer').dblclick();
	await expect(page.getByText('En place')).toBeVisible();
	await settle(page);
	await button(page, 'Annuler').click();
	await settle(page);
	await button(page, 'Démarrer').click();
	await dropTwice(() => expect(heading(page, 'Repos')).toBeVisible());
	await expect(heading(page, 'Repos')).toBeVisible();
	await expect(page.getByLabel('Série 1', { exact: true })).toHaveValue('8');

	await settle(page);
	await button(page, 'Série suivante').click();
	await holdFor(page, 12);
	await button(page, 'Série suivante').click();
	// Séries enregistrées : plus rien d'autre ne retient « Suivant ».
	await dropTwice(() => expect(button(page, 'Suivant')).toBeEnabled());
	await expect(heading(page, 'Exercice terminé')).toBeVisible();

	await settle(page);
	await button(page, 'Suivant').click();
	await expect(heading(page, 'C’est fait pour aujourd’hui')).toBeVisible();
});

test('says before stopping that the exercise is over for the day', async ({ page }) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');
	await button(page, 'Session normale').click();
	await settle(page);
	await button(page, 'Démarrer').click();
	await settle(page);
	await button(page, 'Arrêter').click();
	const question = page.getByRole('dialog');
	await expect(question).toContainText('Aucune nouvelle série ne sera notée.');
	await expect(question).not.toContainText('ne sera plus proposé');
	await question.getByRole('button', { name: 'Continuer' }).click();
	await expect(question).toBeHidden();

	await holdFor(page, 12);
	await button(page, 'Arrêter').click();
	await expect(question).toContainText(
		'Ta série sera notée. Cet exercice ne sera plus proposé aujourd’hui.'
	);
	await question.getByRole('button', { name: 'Arrêter' }).click();
	await expect(heading(page, 'C’est fait pour aujourd’hui')).toBeVisible();

	// Sa fiche n'annonce plus de session à faire.
	await open(page, '/exercises/tuck-l-sit');
	await button(page, 'Noter mes séries').click();
	await expect(question.getByText('0 pour une série tentée et ratée.')).toBeVisible();
	await expect(question.getByText('Noté hors session')).toHaveCount(0);
});

test('does not say that nothing is noted once the first set is confirmed', async ({ page }) => {
	await signIn(page);
	// Le L-sit groupé franchi, l'étape suivante commence par une série pour se situer.
	await open(page, '/exercises/tuck-l-sit');
	await button(page, 'Noter mes séries').click();
	await page.getByRole('dialog').getByLabel('Série 1', { exact: true }).fill('20');
	await button(page, 'Enregistrer').click();
	await expect(page.getByText(/^C’est noté/)).toBeVisible();

	await page.clock.install();
	await open(page, '/session');
	await page.clock.pauseAt(Date.now() + 60_000);
	await button(page, 'Session normale').click();
	await settle(page);
	for (const start of ['Démarrer', 'Démarrer l’autre côté']) {
		await button(page, start).click();
		await page.clock.runFor(10_000);
		await button(page, 'J’ai fini').click();
		await settle(page);
	}
	await button(page, 'Continuer').click();
	await expect(heading(page, 'Repos')).toBeVisible();

	await settle(page);
	await button(page, 'Arrêter').click();
	const question = page.getByRole('dialog');
	await expect(question).toContainText('Aucune nouvelle série ne sera notée.');
	await question.getByRole('button', { name: 'Arrêter' }).click();
	await expect(heading(page, 'Session arrêtée')).toBeVisible();
	await expect(page.getByText(/^5\ss$/)).toBeVisible();
});
