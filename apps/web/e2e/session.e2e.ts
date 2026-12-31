import { expect, test, type Page } from '@playwright/test';
import {
	addHandstand,
	button,
	duration,
	holdFor,
	open,
	reseed,
	settle,
	signIn,
	skipWarmUp,
	startNormal
} from './helpers';

// Une session au téléphone, sur la seed : le L-sit groupé, à 12 s, après deux sessions normales, puis du
// renforcement.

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
	await expect(heading(page, 'Session')).toBeVisible();
	const start = button(page, 'Commencer');
	await duration(page).fill('40');

	await page.clock.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
	await context.setOffline(true);
	await start.click();
	await expect(page.getByText('Session pas à jour')).toBeVisible();

	await context.setOffline(false);
	await start.click();
	await skipWarmUp(page);
	await expect(page.getByText('Série 1 sur 3')).toBeVisible();
	await settle(page);
	await button(page, 'Terminer').click();
	await expect(heading(page, 'Session arrêtée')).toBeVisible();

	// Connexion expirée : relire la session mène à la connexion.
	await open(page, '/session');
	await expect(start).toBeVisible();
	await context.clearCookies();
	await start.click();
	await expect(page).toHaveURL(/\/login\?redirectTo=/);
});

test('runs a session, through a reload and a network cut', async ({ page, context }) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');

	// 20 min proposées pour récupérer, et refusées.
	const light = page.getByText('session légère', { exact: true });
	await expect(light).toBeVisible();
	await expect(duration(page)).toHaveValue('20');
	await expect(duration(page)).toHaveAttribute('aria-valuetext', '20 minutes, session légère');
	await expect(page.getByText('1 × 12 s')).toBeVisible();
	await duration(page).fill('30');
	await expect(light).toHaveCount(0);
	await expect(page.getByText('3 × 12 s · repos 1 min')).toBeVisible();
	await startNormal(page);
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

	// Le renforcement suit, dans la même session.
	await settle(page);
	await button(page, 'Terminer').click();
	await expect(heading(page, 'Session arrêtée')).toBeVisible();
	await expect(page.getByText('12 s · 12 s · 12 s')).toBeVisible();

	// Enregistré : l'exercice n'est plus proposé dans cette session.
	await page.reload();
	await expect(button(page, 'Continuer')).toBeVisible();
	await expect(duration(page)).toHaveValue('40');
	await expect(heading(page, 'L-sit groupé')).toHaveCount(0);
});

test('fits the session to the time chosen, on the home page too', async ({ page }) => {
	await signIn(page);
	await open(page, '/session');
	const exercises = page.getByRole('listitem');
	const names = () => exercises.getByRole('heading').allInnerTexts();
	/** Les blocs, dans l'ordre. */
	const blocks = () => page.getByRole('heading', { level: 2 }).allInnerTexts();

	await duration(page).focus();
	for (let step = 0; step < 2; step += 1) await page.keyboard.press('ArrowRight');
	await expect(duration(page)).toHaveValue('40');
	await expect(duration(page)).toHaveAttribute('aria-valuetext', '40 minutes');
	await expect(page.getByText('3 × 12 s · repos 1 min')).toBeVisible();
	const usual = await names();
	expect((await blocks()).slice(0, 2)).toEqual(['Échauffement', 'Figure']);
	expect((await blocks()).at(-1)).toBe('Souplesse');
	await duration(page).fill('80');
	const long = await names();
	expect(long.length).toBeGreaterThan(usual.length);
	expect(long.slice(0, 2)).toEqual(usual.slice(0, 2));
	expect(new Set(long).size).toBe(long.length);

	// Hors réseau aussi, et la page rechargée s'en souvient.
	await page.context().setOffline(true);
	await duration(page).fill('10');
	expect((await names()).length).toBeLessThan(usual.length);
	// Pas de souplesse en 10 min.
	expect(await blocks()).not.toContain('Souplesse');
	await duration(page).fill('60');
	const chosen = await names();
	expect(chosen.length).toBeGreaterThan(usual.length);
	await page.context().setOffline(false);
	await open(page, '/');
	const card = page.getByRole('region', { name: 'Session' });
	for (const name of chosen) await expect(card).toContainText(name);
	await page.getByRole('link', { name: 'Ouvrir la session' }).click();
	await expect(duration(page)).toHaveValue('60');
});

test('fits the session to the equipment of the day, without changing the settings', async ({
	page
}) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');
	await duration(page).fill('40');
	const figure = page.getByText('3 × 12 s · repos 1 min');
	const without = page.getByText('sans cales ni poignées');
	await expect(figure).toBeVisible();

	// Hors réseau aussi : la figure laisse son temps au renforcement.
	await page.context().setOffline(true);
	await button(page, 'cales').click();
	await expect(figure).toBeVisible();
	await button(page, 'poignées').click();
	await expect(figure).toBeHidden();
	await expect(without).toBeVisible();
	await expect(heading(page, 'L-sit groupé')).toHaveCount(0);
	await expect(page.getByRole('listitem').getByRole('heading')).not.toHaveCount(0);
	await page.context().setOffline(false);

	await page.reload();
	await expect(without).toBeVisible();
	await open(page, '/');
	await expect(without).toBeVisible();
	await open(page, '/settings');
	await expect(button(page, 'cales')).toHaveAttribute('aria-pressed', 'true');

	// Le lendemain, le réglage par défaut.
	await page.clock.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
	await open(page, '/session');
	await expect(button(page, 'cales')).toHaveAttribute('aria-pressed', 'true');
	await expect(without).toBeHidden();
});

test('goes through the reinforcement to the end of a short session', async ({ page }) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');
	await duration(page).fill('10');
	await button(page, 'Commencer').click();
	await skipWarmUp(page);
	await settle(page);
	await button(page, 'Démarrer').click();
	await holdFor(page, 12);
	await expect(page.getByText('Session légère : ton objectif ne bouge pas.')).toBeVisible();
	await button(page, 'Suivant').click();

	// Un gainage jamais fait : une série pour se situer, puis deux à l'objectif, sans moitié.
	await settle(page);
	await button(page, 'Démarrer').click();
	await page.clock.runFor(14_500);
	await button(page, 'J’ai fini').click();
	await settle(page);
	await button(page, 'Continuer').click();
	await expect(heading(page, 'Repos')).toBeVisible();
	for (let set = 1; set <= 2; set += 1) {
		await settle(page);
		await button(page, 'Série suivante').click();
		await holdFor(page, 6);
	}
	await settle(page);
	// Le renforcement progresse, même dans une session légère.
	await expect(page.getByText(/^La prochaine fois : /)).toBeVisible();
	await button(page, 'Suivant').click();
	await expect(heading(page, 'Session terminée')).toBeVisible();
});

test('guides the warm-up and the stretches of a short session', async ({ page }) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');
	await expect(duration(page)).toHaveValue('20');
	await button(page, 'Commencer').click();

	// Les mouvements s'enchaînent seuls ; rechargée, la page attend un toucher sur le même.
	await expect(heading(page, 'Jumping jacks')).toBeVisible();
	await page.clock.runFor(66_000);
	await expect(heading(page, 'Cercles de poignets')).toBeVisible();
	await page.reload();
	await expect(heading(page, 'Cercles de poignets')).toBeVisible();
	await button(page, 'Reprendre').click();
	await page.clock.runFor(51_000);
	await expect(heading(page, 'Pompe scapulaire')).toBeVisible();
	await settle(page);
	await button(page, 'Mouvement suivant').click();
	await page.clock.runFor(35_000);
	await expect(page.getByText('Change de côté')).toBeVisible();
	await page.clock.runFor(20_000);
	await expect(heading(page, 'L-sit groupé')).toBeVisible();

	// Fait : une page rechargée n'y revient pas.
	await page.reload();
	await button(page, 'Démarrer').click();
	await holdFor(page, 12);
	await button(page, 'Suivant').click();

	// Le renforcement, quel qu'il soit : le bouton principal de chaque écran, jusqu'à la souplesse.
	const block = page.getByText('Souplesse', { exact: true });
	const primary = page.getByRole('button', {
		name: /^(Démarrer|J’ai fini|Série faite|Continuer|Série suivante|Suivant)$/
	});
	const value = page.getByLabel('Ta série', { exact: true });
	for (let step = 0; step < 60 && !(await block.isVisible()); step += 1) {
		await settle(page);
		// Lu sans attendre : l'écran change dès que l'envoi d'avant répond.
		const toFill = await value.evaluateAll((fields) =>
			fields.some((field) => field instanceof HTMLInputElement && !field.value)
		);
		if (toFill) await value.fill('9');
		if (await primary.isVisible()) await primary.click();
		// Mise en place et tenue de 9 s.
		await page.clock.runFor(14_000);
	}

	// Un étirement, un côté puis l'autre, enregistré sans rien demander.
	const stretch = heading(page, 'Étirement de l’avant de la hanche');
	await expect(stretch).toBeVisible();
	await expect(page.getByText('Tenue 1 sur 2')).toBeVisible();
	await settle(page);
	await button(page, 'Démarrer').click();
	await holdFor(page, 30);
	await expect(page.getByText('Souffle, puis change de côté')).toBeVisible();
	await button(page, 'Démarrer l’autre côté').click();
	await holdFor(page, 30);
	await expect(page.getByText('Tenue 2 sur 2')).toBeVisible();
	await button(page, 'Démarrer').click();
	await holdFor(page, 30);
	await button(page, 'Démarrer l’autre côté').click();
	await holdFor(page, 30);
	await expect(heading(page, 'Session terminée')).toBeVisible();
	await expect(page.getByText('30 s · 30 s')).toBeVisible();
});

test('starts another session on the same day, from its end and from the home page', async ({
	page
}) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');
	await startNormal(page);
	await settle(page);
	await button(page, 'Démarrer').click();
	await holdFor(page, 12);
	for (let set = 2; set <= 3; set += 1) {
		await button(page, 'Série suivante').click();
		await holdFor(page, 12);
	}
	await button(page, 'Suivant').click();
	await settle(page);
	await button(page, 'Terminer').click();
	await expect(heading(page, 'Session arrêtée')).toBeVisible();

	// L'objectif a monté d'un cran, et deux sessions normales se suivent.
	await settle(page);
	await button(page, 'Nouvelle session').click();
	await expect(heading(page, 'Session')).toBeVisible();
	await expect(page.getByText('session légère', { exact: true })).toBeVisible();
	await expect(page.getByText('1 × 13 s')).toBeVisible();

	// Rien n'y est noté : la session en cours reste celle d'avant.
	await open(page, '/');
	await expect(page.getByRole('link', { name: 'Continuer la session' })).toBeVisible();
	await page.getByRole('link', { name: 'Nouvelle session' }).click();
	await expect(page).toHaveURL(/\/session$/);
	await settle(page);
	await expect(duration(page)).toHaveValue('20');
	await button(page, 'Commencer').click();
	await skipWarmUp(page);
	await settle(page);
	await button(page, 'Démarrer').click();
	await holdFor(page, 13);
	await expect(page.getByText('Session légère : ton objectif ne bouge pas.')).toBeVisible();
	await button(page, 'Suivant').click();
	await settle(page);
	await button(page, 'Terminer').click();

	// C'est bien la seconde.
	await expect(heading(page, 'Session arrêtée')).toBeVisible();
	await expect(page.getByText(/^13\ss$/)).toBeVisible();
	await expect(page.getByText('12 s · 12 s · 12 s')).toHaveCount(0);
});

test('keeps the session chosen, through reloads before and after its first set', async ({
	page
}) => {
	await signIn(page);
	await addHandstand(page);
	await page.clock.install();
	await open(page, '/');
	const choice = page.getByRole('link', { name: /^Handstand \(30\ss\)/ });
	const goal = page.getByText(/^Objectif\s: Handstand \(30\ss\)$/);
	await choice.click();
	await expect(goal).toBeVisible();
	await expect(heading(page, 'Position piquée')).toBeVisible();

	// Rien n'est encore noté : l'adresse garde le choix.
	await button(page, 'Commencer').click();
	await page.clock.runFor(66_000);
	await expect(heading(page, 'Cercles de poignets')).toBeVisible();
	await page.reload();
	await expect(page).toHaveURL(/\/session\?goal=handstand-3$/);
	await button(page, 'Reprendre').click();
	await skipWarmUp(page);
	await expect(heading(page, 'Position piquée')).toBeVisible();
	await settle(page);
	await button(page, 'Démarrer').click();
	await page.clock.runFor(14_500);
	await button(page, 'J’ai fini').click();
	await settle(page);
	await button(page, 'Continuer').click();
	await expect(heading(page, 'Repos')).toBeVisible();

	// Ensuite, ses résultats le portent.
	await expect(page).toHaveURL(/\/session$/);
	await settle(page);
	await button(page, 'Arrêter').click();
	await page.getByRole('dialog').getByRole('button', { name: 'Arrêter' }).click();
	await expect(heading(page, 'Session arrêtée')).toBeVisible();
	await page.reload();
	await expect(goal).toBeVisible();
	await expect(button(page, 'Continuer')).toBeVisible();

	await open(page, '/');
	await expect(page.getByRole('link', { name: 'Continuer la session' })).toBeVisible();
	await expect(heading(page, 'Nouvelle session')).toBeVisible();
	const suggested = page.getByRole('link', { name: /Suggérée/ });
	await expect(suggested).toContainText('L‑sit');
	await expect(choice).toBeVisible();
	await suggested.click();
	await expect(page.getByText(/^Objectif\s: L‑sit \(30\ss\)$/)).toBeVisible();
	await expect(button(page, 'Commencer')).toBeVisible();
	await expect(page).toHaveURL(/\/session\?goal=l-sit-3$/);
});

for (const answer of ['received', 'lost']) {
	test(`does not write the old sets back over a corrected result, answer ${answer}`, async ({
		page
	}) => {
		await signIn(page);
		await page.clock.install();
		await open(page, '/session');
		await startNormal(page);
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
		await expect(button(page, 'Continuer')).toBeVisible();
		await open(page, '/exercises/tuck-l-sit');
		await expect(first).toContainText(/14\ss · 12\ss · 12\ss/);
	});
}

test('skips nothing after a double tap on the start or the end of a set', async ({ page }) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');
	// Seul `runFor` avance l'heure : les deux touchers se suivent, quelle que soit la machine.
	await page.clock.pauseAt(Date.now() + 60_000);
	await startNormal(page);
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
	await expect(heading(page, 'Exercice terminé')).toBeHidden();
	await expect(button(page, 'Terminer')).toBeVisible();
});

test('says before stopping that the exercise is over for the session', async ({ page }) => {
	await signIn(page);
	await page.clock.install();
	await open(page, '/session');
	await startNormal(page);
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
		'Ta série sera notée. Cet exercice ne sera plus proposé dans cette session.'
	);
	await question.getByRole('button', { name: 'Arrêter' }).click();
	await expect(heading(page, 'Session arrêtée')).toBeVisible();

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
	await startNormal(page);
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
