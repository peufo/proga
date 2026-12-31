import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import {
	button,
	hold,
	holdThenFail,
	open,
	reseed,
	settle,
	signIn,
	startNormal,
	submitSignIn
} from './helpers';

// La banque et les fiches au téléphone, sur la seed : sept résultats de pompes, notés hors session.

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

test.beforeEach(reseed);
test.afterAll(reseed);

const sheet = (page: Page) => page.getByRole('dialog');
const field = (page: Page, name: string) => sheet(page).getByLabel(name, { exact: true });
const save = (page: Page) => sheet(page).getByRole('button', { name: 'Enregistrer' });
/** Lignes de résultats : la date, les séries, puis ce qu'a été la session. */
const rows = (page: Page) =>
	page.getByRole('region', { name: 'Résultats' }).getByRole('button', { name: /Corriger$/ });

/** Échec d'un envoi, sur la fiche. L'animation, coupée du réseau, affiche aussi le sien. */
const failure = (page: Page) => page.getByRole('alert').filter({ hasText: 'non confirmé' });

async function openExercise(page: Page, id: string) {
	await signIn(page);
	await open(page, `/exercises/${id}`);
}

/** Ferme la feuille d'un toucher à côté. */
async function tapOutside(page: Page) {
	await page.mouse.click(187, 20);
	await expect(sheet(page)).toBeHidden();
}

test('lists the bank by domain, without sideways scrolling', async ({ page }) => {
	await signIn(page);
	await page.getByRole('link', { name: 'Exercices' }).click();

	await expect(page.getByRole('heading', { name: 'Exercices' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Exercices' })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await expect(page.getByRole('heading', { level: 2 })).toHaveText([
		'Gainage',
		'Poussée',
		'Équilibre',
		'Souplesse',
		'Jambes'
	]);
	await expect(page.locator('section').getByRole('listitem')).toHaveCount(37);
	// L'onglet est le bon dès le rendu serveur.
	const html = await (await page.request.get('/exercises/push-up')).text();
	expect(html).toMatch(/aria-current="page"[^>]*>(?:(?!<\/a>).)*Exercices/s);

	// Hors de l'arbre.
	await page.getByRole('link', { name: 'Flexion avant assise' }).click();
	await expect(page.getByRole('heading', { name: 'Flexion avant assise' })).toBeVisible();
	await expect(page.getByText('Le graphique commencera à ta première série.')).toBeVisible();

	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBe(0);
});

test('reads a sheet and loads its movement from the bank', async ({ page }) => {
	await signIn(page);
	const answered = page.waitForResponse((response) => /\/movement.*\.json$/.test(response.url()));
	await open(page, '/exercises/l-sit');

	const bank = new URL('../../../exercises/l-sit/movement.json', import.meta.url);
	expect(await (await answered).json()).toEqual(JSON.parse(await readFile(bank, 'utf8')));
	await expect(page.getByRole('img', { name: 'Animation : L-sit' })).toBeVisible();
	await expect(button(page, 'Pause')).toBeVisible();

	await expect(page.getByText('Gainage · Poussée')).toBeVisible();
	await expect(page.getByRole('region', { name: 'Matériel' })).toHaveText(/cales ou poignées/);
	await expect(page.getByText('Coudes verrouillés')).toBeVisible();
	await expect(page.getByText(/^fléchisseurs de hanche, abdominaux/)).toBeVisible();
	await expect(page.getByRole('link', { name: 'FitCraft, L Sit' })).toHaveAttribute(
		'href',
		'https://getfitcraft.com/guides/l-sit'
	);
	// Lire une source ne quitte pas la fiche.
	await expect(page.getByRole('link', { name: 'FitCraft, L Sit' })).toHaveAttribute(
		'target',
		'_blank'
	);
});

test('says that an exercise does not exist', async ({ page }) => {
	await openExercise(page, 'ghost');
	await expect(page.getByRole('heading', { name: 'Exercice introuvable' })).toBeVisible();
});

test('notes sets on another day, corrects them, then deletes them', async ({ page }) => {
	await openExercise(page, 'push-up');
	await expect(rows(page)).toHaveCount(5);
	await button(page, 'Tout afficher (7)').click();
	await expect(rows(page)).toHaveCount(7);

	await button(page, 'Noter mes séries').click();
	await expect(sheet(page)).toBeFocused();
	await save(page).click();
	await expect(sheet(page).getByText('Indique un nombre entier, 0 pour')).toBeVisible();
	await field(page, 'Série 1').fill('8');
	await expect(sheet(page).getByText('Indique un nombre entier, 0 pour')).toHaveCount(0);
	await sheet(page).getByRole('button', { name: 'Ajouter une série' }).click();
	await sheet(page).getByRole('button', { name: 'Ajouter une série' }).click();
	await sheet(page).getByRole('button', { name: 'Série 3 : moins' }).click();
	await field(page, 'Date').fill('2026-07-05');
	await save(page).click();

	await expect(sheet(page)).toBeHidden();
	await expect(
		page.getByText(/^C’est noté : 5 juillet 2026 : 8\srép\. · 8\srép\. · 7\srép\.$/)
	).toBeVisible();
	await expect(rows(page)).toHaveCount(8);
	// Les résultats à jour n'arrêtent pas l'animation.
	await expect(button(page, 'Pause')).toBeVisible();
	const noted = rows(page).filter({ hasText: '5 juillet 2026' });

	await noted.click();
	await expect(field(page, 'Date')).toHaveValue('2026-07-05');
	await sheet(page).getByRole('button', { name: 'Retirer la dernière' }).click();
	await field(page, 'Série 2').fill('9');
	await save(page).click();
	await expect(sheet(page)).toBeHidden();
	await expect(noted).toContainText(/8\srép\. · 9\srép\./);
	await expect(rows(page)).toHaveCount(8);

	await noted.click();
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await expect(sheet(page).getByRole('heading')).toHaveText('Supprimer ce résultat ?');
	await sheet(page).getByRole('button', { name: 'Garder' }).click();
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await expect(page.getByText('Résultat supprimé.')).toBeVisible();
	await expect(rows(page)).toHaveCount(7);
});

test('draws the best set of each day, and follows a correction', async ({ page }) => {
	await openExercise(page, 'tuck-l-sit');
	const performance = page.getByRole('region', { name: 'Performances' });
	const chart = performance.getByRole('slider', { name: 'Jour affiché' });
	await expect(performance.getByText(/^11\/20\ss$/)).toBeVisible();
	await expect(performance.getByText('session légère', { exact: true })).toBeVisible();
	await expect(performance.getByText(/^Objectif 11\ss · bien dosé$/)).toBeVisible();

	await chart.press('Home');
	await expect(chart).toHaveAttribute('aria-valuetext', / : 9\ss$/);

	await rows(page).first().click();
	await field(page, 'Série 1').fill('20');
	await save(page).click();
	await expect(performance.getByText(/^20\/20\ss$/)).toBeVisible();
	await expect(performance.getByText('Franchie', { exact: true })).toBeVisible();
});

test('corrects the feedback of a session, and leaves a trial in one set', async ({ page }) => {
	await openExercise(page, 'tuck-l-sit');
	await rows(page).first().click();
	await expect(sheet(page).getByText(/^Objectif 11\ss · bien dosé$/)).toBeVisible();
	await sheet(page)
		.getByRole('radio', { name: /Facile/ })
		.check();
	await save(page).click();
	await expect(rows(page).first()).toContainText(/Objectif 11\ss · facile/);

	// Sous l'objectif, plus de choix : c'est un échec.
	await rows(page).first().click();
	await field(page, 'Série 3').fill('9');
	await expect(sheet(page).getByText('Une série est sous l’objectif')).toBeVisible();
	await expect(sheet(page).getByRole('radio')).toHaveCount(0);
	await save(page).click();
	await expect(rows(page).first()).toContainText(/11\ss · 11\ss · 9\ss.*échec/);

	await open(page, '/exercises/foot-supported-l-sit');
	await rows(page).first().click();
	await expect(sheet(page).getByText(/^Essai à 30\ss$/)).toBeVisible();
	await expect(sheet(page).getByRole('button', { name: 'Ajouter une série' })).toHaveCount(0);
	await field(page, 'Série 1').fill('28');
	await save(page).click();
	await expect(rows(page).first()).toContainText(/28\ss.*Essai à 30\ss/);
});

test('guides the first entry of an exercise of the tree', async ({ page }) => {
	await openExercise(page, 'one-leg-l-sit');
	await button(page, 'Noter mes séries').click();
	await expect(sheet(page).getByText('Commence par ta meilleure série')).toBeVisible();
	await expect(sheet(page).getByText('Une série = les deux côtés.')).toBeVisible();
	await field(page, 'Série 1').fill('5');
	await save(page).click();
	await expect(rows(page)).toHaveCount(1);

	await button(page, 'Noter mes séries').click();
	await expect(sheet(page).getByText('Commence par ta meilleure série')).toHaveCount(0);
});

test('says that sets noted here leave the session to do', async ({ page }) => {
	const note = sheet(page).getByText('Noté hors session : la session reste à faire.');
	await openExercise(page, 'tuck-l-sit');
	await button(page, 'Noter mes séries').click();
	await expect(note).toBeVisible();
	// Au critère, l'étape serait franchie : la session n'aurait plus cet exercice.
	await field(page, 'Série 1').fill('20');
	await expect(note).toHaveCount(0);
	await field(page, 'Série 1').fill('19');
	await expect(note).toBeVisible();
	await save(page).click();
	await expect(rows(page).first()).toContainText(/19\ss/);
	await button(page, 'Noter mes séries').click();
	await expect(note).toBeVisible();
	await sheet(page).getByRole('button', { name: 'Annuler' }).click();

	await rows(page).first().click();
	await expect(field(page, 'Série 1')).toHaveValue('19');
	await expect(note).toHaveCount(0);

	// Étape déjà franchie, puis exercice hors de l'arbre.
	for (const id of ['foot-supported-l-sit', 'hip-flexor-stretch']) {
		await open(page, `/exercises/${id}`);
		await button(page, 'Noter mes séries').click();
		await expect(field(page, 'Série 1')).toBeVisible();
		await expect(note).toHaveCount(0);
	}
});

test('keeps an entry closed by mistake, until it is cancelled', async ({ page }) => {
	await openExercise(page, 'push-up');
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');
	await tapOutside(page);
	await button(page, 'Noter mes séries').click();
	await expect(field(page, 'Série 1')).toHaveValue('8');

	await sheet(page).getByRole('button', { name: 'Annuler' }).click();
	await button(page, 'Noter mes séries').click();
	await expect(field(page, 'Série 1')).toHaveValue('');
});

test('takes an unsent entry back once the network returns', async ({ page, context }) => {
	await openExercise(page, 'push-up');
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');
	await context.setOffline(true);
	await save(page).click();
	await expect(sheet(page).getByText('Envoi non confirmé')).toBeVisible();
	await expect(field(page, 'Série 1')).toHaveValue('8');

	await tapOutside(page);
	await expect(failure(page)).toContainText(/Envoi non confirmé.*8\srép\./);
	await context.setOffline(false);
	await button(page, 'Reprendre').click();
	await save(page).click();
	await expect(page.getByText(/^C’est noté/)).toBeVisible();
	await expect(failure(page)).toHaveCount(0);
	await expect(button(page, 'Tout afficher (8)')).toBeVisible();
});

/** Le serveur enregistre, mais sa réponse se perd. */
const loseAnswers = (page: Page) =>
	page.route('**/remote/**', async (route) => {
		await route.fetch();
		await route.abort();
	});

test('notes nothing twice when an answer is lost', async ({ page }) => {
	await openExercise(page, 'push-up');
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');
	await loseAnswers(page);
	await save(page).click();
	await expect(sheet(page).getByText('Envoi non confirmé')).toBeVisible();
	await tapOutside(page);
	await page.unroute('**/remote/**');

	// Corriger une autre ligne rend les résultats à jour : celui qui s'est perdu y est déjà.
	await rows(page).first().click();
	await field(page, 'Série 1').fill('19');
	await save(page).click();
	await expect(page.getByText(/^Corrigé/)).toBeVisible();
	await expect(button(page, 'Tout afficher (8)')).toBeVisible();

	await button(page, 'Reprendre').click();
	await field(page, 'Série 1').fill('9');
	await save(page).click();
	await expect(page.getByText(/^C’est noté.* 9\srép\./)).toBeVisible();
	await expect(rows(page).first()).toContainText(/2026\s*9\srép\./);
	await expect(button(page, 'Tout afficher (8)')).toBeVisible();
});

test('reads the results again when an unconfirmed entry is given up', async ({ page, context }) => {
	await openExercise(page, 'push-up');
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');
	await loseAnswers(page);
	await save(page).click();
	await expect(sheet(page).getByText('Envoi non confirmé')).toBeVisible();
	await tapOutside(page);
	await button(page, 'Abandonner').click();
	await expect(button(page, 'Tout afficher (8)')).toBeVisible();
	await page.unroute('**/remote/**');

	// Sans réseau, abandonner laisse la fiche en place.
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('5');
	await context.setOffline(true);
	await save(page).click();
	await expect(sheet(page).getByText('Envoi non confirmé')).toBeVisible();
	await sheet(page).getByRole('button', { name: 'Annuler' }).click();
	await expect(sheet(page)).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Pompe' })).toBeVisible();

	// Au retour du réseau, elle se relit.
	const read = page.waitForResponse(/\/exercises\/push-up\/__data\.json/);
	await context.setOffline(false);
	await read;
	await expect(button(page, 'Tout afficher (8)')).toBeVisible();
});

test('tells a deletion that failed in the same place', async ({ page, context }) => {
	await openExercise(page, 'push-up');
	await rows(page).first().click();
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await context.setOffline(true);
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await expect(sheet(page).getByText('Suppression non confirmée')).toBeVisible();
	await tapOutside(page);
	await expect(failure(page)).toContainText('Suppression non confirmée');

	await context.setOffline(false);
	await button(page, 'Reprendre').click();
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await expect(page.getByText('Résultat supprimé.')).toBeVisible();
	await expect(button(page, 'Tout afficher (6)')).toBeVisible();
});

test('changes nothing on Enter in an emptied field, nor on a double tap on delete', async ({
	page
}) => {
	await openExercise(page, 'push-up');
	const first = rows(page).first();
	const before = await first.innerText();
	await first.click();
	const value = await field(page, 'Série 1').inputValue();
	await field(page, 'Série 1').fill('');
	await field(page, 'Série 1').press('Enter');
	await expect(sheet(page)).toBeHidden();
	expect(await first.innerText()).toBe(before);
	expect(value).not.toBe('');

	// Vide au départ, la série le redevient.
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').pressSequentially('8');
	await field(page, 'Série 1').press('Backspace');
	await field(page, 'Série 1').press('Enter');
	await expect(sheet(page).getByText('Indique un nombre entier, 0 pour')).toBeVisible();
	await sheet(page).getByRole('button', { name: 'Annuler' }).click();

	await first.click();
	const target = await sheet(page).getByRole('button', { name: 'Supprimer' }).boundingBox();
	if (!target) throw new Error('No delete button');
	await page.mouse.dblclick(target.x + target.width / 2, target.y + target.height / 2);
	await expect(button(page, 'Tout afficher (7)')).toBeVisible();
	await expect(first).toBeVisible();
	expect(await first.innerText()).toBe(before);
});

test('keeps the entry of an expired session, and says so', async ({ page, context }) => {
	await openExercise(page, 'push-up');
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');
	await context.clearCookies();
	await save(page).click();
	await expect(
		sheet(page).getByText('Note tes séries ailleurs avant de recharger la page')
	).toBeVisible();
	await expect(field(page, 'Série 1')).toHaveValue('8');

	// Abandonner cette saisie ne mène pas à la connexion.
	const probed = page.waitForResponse((response) => response.request().method() === 'HEAD');
	await sheet(page).getByRole('button', { name: 'Annuler' }).click();
	await probed;
	await expect(page.getByRole('heading', { name: 'Pompe' })).toBeVisible();
	await expect(page).toHaveURL(/\/exercises\/push-up$/);
});

/** Corrige la première série de la première ligne. */
async function correctFirst(page: Page, value: string) {
	await rows(page).first().click();
	await field(page, 'Série 1').fill(value);
	await save(page).click();
}

test('shows each change at once, without reading the page again', async ({ page }) => {
	await openExercise(page, 'push-up');
	// Réseau lent : une relecture n'aboutirait pas.
	await page.route('**/exercises/push-up**', () => {});

	await correctFirst(page, '21');
	await expect(rows(page).first()).toContainText(/21\srép\./);

	// La seconde correction part de la première.
	await rows(page).first().click();
	await expect(field(page, 'Série 1')).toHaveValue('21');
	await sheet(page).getByRole('button', { name: 'Ajouter une série' }).click();
	await save(page).click();
	await expect(rows(page).first()).toContainText(/21\srép\. · .* · /);

	// Corrigée à une date plus ancienne, la ligne change de place.
	const second = await rows(page).nth(1).innerText();
	await rows(page).first().click();
	await field(page, 'Date').fill('2020-01-01');
	await save(page).click();
	await expect(rows(page).first()).toHaveText(second, { useInnerText: true });
	await button(page, 'Tout afficher (7)').click();
	await expect(rows(page).last()).toContainText('janvier 2020');
	await expect(rows(page).last()).toContainText(/21\srép\./);

	await rows(page).last().click();
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await expect(page.getByText('Résultat supprimé.')).toBeVisible();
	await expect(rows(page)).toHaveCount(6);

	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('24');
	await save(page).click();
	await expect(rows(page)).toHaveCount(7);
	await expect(rows(page).first()).toContainText(/24\srép\./);
});

test('does not open a page read before the save', async ({ page }) => {
	await openExercise(page, 'push-up');
	let readings = 0;
	page.on('request', (request) => {
		if (/\/tree\/__data\.json/.test(request.url())) readings += 1;
	});
	const tree = page.getByRole('navigation').getByRole('link', { name: 'Progression' });
	await tree.hover();
	await expect.poll(() => readings).toBe(1);

	await correctFirst(page, '21');
	await expect(page.getByText(/^Corrigé/)).toBeVisible();
	await tree.click();
	await expect(page).toHaveURL(/\/tree$/);
	expect(readings).toBe(2);
});

const UNSAVED = 'Tes séries ne sont pas enregistrées. Quitter quand même ?';

/** Questions posées par la page ; `accept` y répond. */
function answerQuestions(page: Page, accept = () => false) {
	const asked: string[] = [];
	page.on('dialog', async (dialog) => {
		asked.push(dialog.type() === 'confirm' ? dialog.message() : dialog.type());
		await (accept() ? dialog.accept() : dialog.dismiss());
	});
	return asked;
}

const exercisesTab = (page: Page) =>
	page.getByRole('navigation').getByRole('link', { name: 'Exercices' });

test('asks before leaving with an entry that is not saved', async ({ page, context }) => {
	let leave = false;
	const asked = answerQuestions(page, () => leave);
	await signIn(page);
	await open(page, '/exercises');
	await page.getByRole('link', { name: 'Pompe', exact: true }).click();
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');

	// Retour du téléphone, feuille ouverte.
	await page.evaluate(() => history.back());
	await expect.poll(() => asked).toEqual([UNSAVED]);
	await expect(page).toHaveURL(/\/exercises\/push-up$/);
	await expect(field(page, 'Série 1')).toHaveValue('8');

	await tapOutside(page);
	await exercisesTab(page).click();
	await expect.poll(() => asked).toEqual([UNSAVED, UNSAVED]);
	await expect(page.getByRole('heading', { name: 'Pompe' })).toBeVisible();

	// La connexion a expiré : une seule question, puis la page de connexion.
	leave = true;
	await context.clearCookies();
	await page.getByRole('navigation').getByRole('link', { name: 'Progression' }).click();
	await expect(page).toHaveURL(/\/login/);
	expect(asked).toEqual([UNSAVED, UNSAVED, UNSAVED]);
});

test('asks before leaving while an entry is being sent, or was not confirmed', async ({ page }) => {
	const asked = answerQuestions(page);
	await openExercise(page, 'push-up');
	const fail = await holdThenFail(page);
	await correctFirst(page, '21');
	await tapOutside(page);
	await exercisesTab(page).click();
	await expect.poll(() => asked).toEqual([UNSAVED]);

	fail();
	await expect(failure(page)).toContainText('Envoi non confirmé');
	await exercisesTab(page).click();
	await expect.poll(() => asked).toEqual([UNSAVED, UNSAVED]);
	await expect(page.getByRole('heading', { name: 'Pompe' })).toBeVisible();

	// Le navigateur pose sa propre question avant de recharger.
	await page.evaluate(() => location.reload());
	await expect.poll(() => asked).toEqual([UNSAVED, UNSAVED, 'beforeunload']);
});

test('reads the results again after a refused way back', async ({ page }) => {
	const asked = answerQuestions(page);
	// La page d'avant est la connexion, qui renvoie ailleurs une fois connecté.
	await open(page, '/exercises/push-up');
	await submitSignIn(page);
	await rows(page).first().click();
	await field(page, 'Série 1').fill('21');
	await tapOutside(page);

	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');
	await loseAnswers(page);
	await save(page).click();
	await expect(sheet(page).getByText('Envoi non confirmé')).toBeVisible();

	// Le retour du téléphone arrive pendant la relecture, et l'interrompt.
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	const reading = page.waitForRequest(/\/exercises\/push-up\/__data\.json/);
	await page.route('**/exercises/push-up/__data.json*', async (route) => {
		await held;
		await route.continue();
	});
	await sheet(page).getByRole('button', { name: 'Annuler' }).click();
	await reading;
	await page.evaluate(() => history.back());
	await expect.poll(() => asked).toEqual([UNSAVED]);
	release();
	await expect(button(page, 'Tout afficher (8)')).toBeVisible();
});

for (const place of ['its sheet', 'the home']) {
	test(`updates ${place}, opened while the entry was being sent`, async ({ page }) => {
		answerQuestions(page, () => true);
		await openExercise(page, 'tuck-l-sit');
		let release = () => {};
		const held = new Promise<void>((resolve) => (release = resolve));
		await page.route(/saveResult/, async (route) => {
			await held;
			await route.continue();
		});
		await correctFirst(page, '19');
		await tapOutside(page);
		if (place === 'its sheet') {
			await exercisesTab(page).click();
			await page.getByRole('link', { name: 'L-sit groupé' }).click();
			await expect(rows(page).first()).toContainText(/11\ss/);
			release();
			await expect(rows(page).first()).toContainText(/19\ss/);
		} else {
			await page.getByRole('navigation').getByRole('link', { name: 'Accueil' }).click();
			await expect(page.getByText(/^11\/20\ss$/)).toBeVisible();
			await page.waitForLoadState('networkidle');
			release();
			await expect(page.getByText(/^19\/20\ss$/)).toBeVisible();
		}
	});
}

for (const after of ['given up', 'saved']) {
	test(`leaves alone a session opened while the network is tried, entry ${after}`, async ({
		page
	}) => {
		answerQuestions(page, () => true);
		await page.clock.install();
		await openExercise(page, 'tuck-l-sit');
		const home = page.getByRole('navigation').getByRole('link', { name: 'Accueil' });
		const answerTry = await hold(page, /localhost:\d+\/(exercises\/tuck-l-sit)?$/, 'HEAD');
		const trying = page.waitForRequest((request) => request.method() === 'HEAD');

		if (after === 'given up') {
			await loseAnswers(page);
			await correctFirst(page, '19');
			await expect(sheet(page).getByText('Envoi non confirmé')).toBeVisible();
			await page.unroute('**/remote/**');
			await sheet(page).getByRole('button', { name: 'Annuler' }).click();
			await trying;
			await home.click();
		} else {
			const answerSave = await hold(page, /saveResult/, 'POST');
			await correctFirst(page, '19');
			await tapOutside(page);
			await home.click();
			await expect(page.getByRole('heading', { name: 'Aujourd’hui', exact: true })).toBeVisible();
			answerSave();
			await trying;
		}
		await page.getByRole('link', { name: 'Ouvrir la session' }).click();
		await expect(button(page, 'Commencer')).toBeVisible();

		// Le réseau retombe juste après l'essai : relire la page l'aurait remplacée par une erreur.
		let readings = 0;
		await page.route('**/session/__data.json*', async (route) => {
			readings += 1;
			await route.abort();
		});
		const tried = page.waitForResponse((response) => response.request().method() === 'HEAD');
		answerTry();
		await tried;
		await startNormal(page);
		await expect(page.getByText('Série 1 sur 3')).toBeVisible();
		await settle(page);
		await button(page, 'Terminer').click();
		await expect(page.getByRole('heading', { name: 'Session arrêtée' })).toBeVisible();
		expect(readings).toBe(0);
	});
}

test('asks about a deletion only while it is being sent', async ({ page }) => {
	const asked = answerQuestions(page);
	await openExercise(page, 'push-up');
	const fail = await holdThenFail(page);
	await rows(page).first().click();
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await sheet(page).getByRole('button', { name: 'Supprimer' }).click();
	await tapOutside(page);
	await exercisesTab(page).click();
	await expect
		.poll(() => asked)
		.toEqual(['La suppression n’est pas confirmée. Quitter quand même ?']);

	// Ratée, elle n'a rien fait perdre.
	fail();
	await expect(failure(page)).toContainText('Suppression non confirmée');
	await exercisesTab(page).click();
	await expect(page.getByRole('heading', { name: 'Exercices' })).toBeVisible();
	expect(asked).toHaveLength(1);
});

test('asks nothing when nothing is lost', async ({ page }) => {
	const asked = answerQuestions(page);
	await openExercise(page, 'push-up');
	await exercisesTab(page).click();
	await page.getByRole('link', { name: 'Pompe', exact: true }).click();

	// Une feuille ouverte sans rien y changer, une saisie annulée, un résultat enregistré.
	await button(page, 'Noter mes séries').click();
	await tapOutside(page);
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');
	await sheet(page).getByRole('button', { name: 'Annuler' }).click();
	await correctFirst(page, '21');
	await expect(page.getByText(/^Corrigé/)).toBeVisible();
	await exercisesTab(page).click();
	await expect(page.getByRole('heading', { name: 'Exercices' })).toBeVisible();

	await page.getByRole('link', { name: 'Pompe', exact: true }).click();
	await button(page, 'Noter mes séries').click();
	await page.evaluate(() => location.reload());
	await expect(sheet(page)).toBeHidden();
	expect(asked).toEqual([]);
});

test('moves an empty entry to the new day, and leaves a filled one', async ({ page }) => {
	const day = (time: number) =>
		new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(time);
	const now = Date.now();
	const nextDay = now + 24 * 60 * 60 * 1000;
	/** Le téléphone se rallume le lendemain. */
	const wakeTomorrow = async () => {
		await page.clock.setFixedTime(nextDay);
		await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
	};
	await page.clock.setFixedTime(now);
	await openExercise(page, 'tuck-l-sit');

	await button(page, 'Noter mes séries').click();
	await expect(field(page, 'Date')).toHaveValue(day(now));
	await wakeTomorrow();
	await expect(field(page, 'Date')).toHaveValue(day(nextDay));
	await expect(sheet(page).getByText('Aujourd’hui')).toBeVisible();
	await sheet(page).getByRole('button', { name: 'Annuler' }).click();

	await page.clock.setFixedTime(now);
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');
	await wakeTomorrow();
	await expect(sheet(page).getByText('Aujourd’hui')).toHaveCount(0);
	await expect(field(page, 'Date')).toHaveValue(day(now));
	await sheet(page).getByRole('button', { name: 'Annuler' }).click();

	// Minuit passe sans que l'écran s'éteigne : le premier toucher change le jour.
	await page.clock.setFixedTime(now);
	await button(page, 'Noter mes séries').click();
	await page.clock.setFixedTime(nextDay);
	await sheet(page).getByRole('button', { name: 'Série 1 : plus' }).click();
	await expect(field(page, 'Date')).toHaveValue(day(nextDay));
});

test('starts afresh from one exercise to the next', async ({ page }) => {
	await openExercise(page, 'push-up');
	await page.getByRole('link', { name: 'Exercices' }).first().click();
	await page.getByRole('link', { name: 'L-sit groupé' }).click();
	await button(page, 'Noter mes séries').click();
	await field(page, 'Série 1').fill('8');
	await tapOutside(page);
	page.once('dialog', (dialog) => dialog.accept());
	await page.evaluate(() => history.go(-2));
	await expect(page.getByRole('heading', { name: 'Pompe' })).toBeVisible();
	await button(page, 'Noter mes séries').click();
	await expect(field(page, 'Série 1')).toHaveValue('');
});
