import { expect, test, type Page } from '@playwright/test';
import { act, holdThenFail, open, signIn } from './helpers';

// L'arbre, au format téléphone sauf mention contraire. La seed : les deux points de départ sont franchis, le L-sit groupé
// est en cours et l'objectif est le L-sit de 30 s. Chaque test remet les objectifs et les acquis.

test.use({ viewport: { width: 375, height: 812 } });

const step = (page: Page, name: RegExp) => page.getByRole('button', { name });
const sheet = (page: Page) => page.getByRole('dialog');

const tuck = /^L-sit groupé, /;
const oneLeg = /^L-sit, une jambe tendue, /;
const lsit10 = /^L-sit, (0 sur )?10\ss/;
const lsit30 = /^L-sit, 30\ss/;

test.beforeEach(async ({ page }) => {
	await signIn(page);
	await page.getByRole('link', { name: 'Progression' }).click();
	await expect(page.getByRole('heading', { name: 'Progression' })).toBeVisible();
});

test('opens on the current step, without scrolling the page', async ({ page }) => {
	await expect(page.getByRole('link', { name: 'Progression' })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await expect(step(page, tuck)).toBeInViewport({ ratio: 1 });
	await expect(step(page, tuck)).toHaveAccessibleName(/11 sur 20\ss, gainage, en cours$/);
	await expect(step(page, lsit30)).not.toBeInViewport();
	await expect(step(page, lsit30)).toHaveAccessibleName(/à venir, objectif$/);

	const overflow = await page.evaluate(() => {
		const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement;
		return [scrollWidth - clientWidth, scrollHeight - clientHeight];
	});
	expect(overflow).toEqual([0, 0]);
});

test('takes the whole width of a large screen, unlike the other pages', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	const main = page.getByRole('heading', { level: 1 });
	// Le titre et la première colonne de l'arbre partent de la même marge.
	await expect.poll(async () => (await main.boundingBox())?.x).toBe(16);
	expect((await step(page, /^L-sit, talons au sol, /).boundingBox())?.x).toBe(16);
	const crunch = await step(page, /^Crunch, /).boundingBox();
	const lsit = await step(page, lsit30).boundingBox();
	expect(Math.max(crunch?.x ?? 0, lsit?.x ?? 0)).toBeGreaterThan(480);

	await page.getByRole('link', { name: 'Exercices' }).click();
	await expect(main).toHaveText(/^Exercices/);
	await expect.poll(async () => (await main.boundingBox())?.x).toBe((1280 - 480) / 2 + 17);
});

test('says what reinforces a step, without an arrow for it', async ({ page }) => {
	await step(page, tuck).click();
	await expect(sheet(page).getByText(/^Renforcée par .*Crunch.*\.$/)).toBeVisible();
	await sheet(page).getByRole('button', { name: 'Fermer' }).click();
	await step(page, /^Crunch, /).click();
	await expect(sheet(page).getByText(/^Renforcée par/)).toHaveCount(0);
});

test('adds a goal, then removes it', async ({ page }) => {
	await act(page, lsit10, 'Viser cette étape');
	await expect(page.getByText(/^Objectifs\s: L‑sit \(30\ss\) et L‑sit \(10\ss\)$/)).toBeVisible();
	await expect(step(page, lsit10)).toHaveAccessibleName(/objectif$/);
	await expect(step(page, lsit30)).toHaveAccessibleName(/objectif$/);

	await step(page, lsit10).click();
	await expect(sheet(page).getByText('Objectif', { exact: true })).toBeVisible();
	const choose = sheet(page).getByRole('button', { name: 'Viser cette étape', exact: true });
	await expect(choose).toHaveCount(0);
	await sheet(page).getByRole('button', { name: 'Ne plus viser cette étape' }).click();
	await expect(sheet(page)).toBeHidden();
	await expect(page.getByText(/^Objectif\s: L‑sit \(30\ss\)$/)).toBeVisible();
	await expect(step(page, lsit10)).not.toHaveAccessibleName(/objectif$/);
	await step(page, lsit30).click();
	await expect(sheet(page).getByText('Objectif', { exact: true })).toBeVisible();
});

test('follows a second skill beside the first', async ({ page }) => {
	const handstand30 = /^Handstand, 30\ss/;
	const pike = /^Position piquée, (0 sur )?20\ss/;
	await act(page, handstand30, 'Viser cette étape');
	await expect(
		page.getByText(/^Objectifs\s: L‑sit \(30\ss\) et Handstand \(30\ss\)$/)
	).toBeVisible();
	await expect(step(page, handstand30)).toHaveAccessibleName(/à venir, objectif$/);
	await expect(step(page, lsit30)).toHaveAccessibleName(/à venir, objectif$/);
	await expect(step(page, pike)).toHaveAccessibleName(/en cours$/);
	await expect(step(page, /^Handstand dos au mur, /)).toHaveAccessibleName(/à venir$/);

	// Les deux chemins restent, et rien d'autre.
	await page.getByRole('button', { name: 'Renforcement', exact: true }).click();
	await page.getByRole('button', { name: 'Mes objectifs seuls', exact: true }).click();
	for (const name of [handstand30, pike, lsit30, tuck])
		await expect(step(page, name)).toHaveCount(1);
	await expect(step(page, /^Crunch, /)).toHaveCount(0);

	await act(page, handstand30, 'Ne plus viser cette étape');
	await expect(step(page, handstand30)).toHaveCount(0);
	await expect(step(page, lsit30)).toHaveAccessibleName(/objectif$/);
});

test('shows less of the tree, and remembers it', async ({ page }) => {
	const option = (name: string) => page.getByRole('button', { name, exact: true });
	const crunch = step(page, /^Crunch, /);
	const handstand = step(page, /^Handstand, 30\ss/);
	await expect(option('Renforcement')).toHaveAttribute('aria-pressed', 'true');
	await expect(crunch).toHaveCount(1);

	await option('Renforcement').click();
	await expect(crunch).toHaveCount(0);
	await expect(handstand).toHaveCount(1);
	await expect(step(page, tuck)).toBeInViewport({ ratio: 1 });

	await option('Mon objectif seul').click();
	await expect(handstand).toHaveCount(0);
	await expect(step(page, lsit30)).toHaveCount(1);

	await open(page, '/tree');
	await expect(option('Renforcement')).toHaveAttribute('aria-pressed', 'false');
	await expect(option('Mon objectif seul')).toHaveAttribute('aria-pressed', 'true');
	await expect(handstand).toHaveCount(0);

	await option('Renforcement').click();
	await expect(crunch).toHaveCount(1);
	await expect(handstand).toHaveCount(0);
});

test('declares a step, then takes it back', async ({ page }) => {
	await step(page, oneLeg).click();
	await expect(
		sheet(page).getByText(/^Franchit aussi «\sL‑sit groupé \(20\ss\)\s»\.$/)
	).toBeVisible();
	await sheet(page).getByRole('button', { name: 'Je sais déjà le faire' }).click();
	await expect(sheet(page)).toBeHidden();
	await expect(step(page, oneLeg)).toHaveAccessibleName(/franchie$/);
	await expect(step(page, tuck)).toHaveAccessibleName(/franchie$/);
	await expect(step(page, lsit10)).toHaveAccessibleName(/en cours$/);

	// Franchie seulement grâce à la suivante : rien à retirer ici.
	await step(page, tuck).click();
	await expect(sheet(page).getByText(/^Franchie grâce à «\sL‑sit, une jambe/)).toBeVisible();
	await expect(sheet(page).getByRole('button')).toHaveText(['Fermer']);
	await sheet(page).getByRole('button', { name: 'Fermer' }).click();

	await step(page, oneLeg).click();
	await expect(
		sheet(page).getByText(/^Elle ne sera plus franchie, ni «\sL‑sit groupé/)
	).toBeVisible();
	await sheet(page).getByRole('button', { name: 'Retirer l’acquis' }).click();
	await expect(sheet(page)).toBeHidden();
	await expect(step(page, tuck)).toHaveAccessibleName(/en cours$/);
	await expect(step(page, oneLeg)).toHaveAccessibleName(/à venir$/);
});

test('keeps the sheet open and says so when the network is down', async ({ page, context }) => {
	await step(page, lsit10).click();
	await context.setOffline(true);
	await sheet(page).getByRole('button', { name: 'Viser cette étape' }).click();
	await expect(sheet(page).getByText('L’envoi n’a pas abouti. Réessaie.')).toBeVisible();
	await expect(page.getByText(/^Objectif\s: L‑sit \(30\ss\)$/)).toBeVisible();

	// La feuille fermée, la page le dit à son tour.
	await sheet(page).getByRole('button', { name: 'Fermer' }).click();
	await expect(sheet(page)).toBeHidden();
	await expect(page.getByRole('alert')).toContainText('L’envoi n’a pas abouti. Réessaie.');
	await step(page, lsit10).click();

	// Le réseau revient : le même bouton suffit, et l'échec disparaît.
	await context.setOffline(false);
	await sheet(page).getByRole('button', { name: 'Viser cette étape' }).click();
	await expect(sheet(page)).toBeHidden();
	await expect(page.getByRole('alert')).toHaveCount(0);
	await act(page, lsit10, 'Ne plus viser cette étape');
});

test('tells a failure while the sheet shows another step', async ({ page }) => {
	const fail = await holdThenFail(page);
	await step(page, lsit10).click();
	await sheet(page).getByRole('button', { name: 'Viser cette étape' }).click();
	await sheet(page).getByRole('button', { name: 'Fermer' }).click();
	await expect(sheet(page)).toBeHidden();

	await step(page, oneLeg).click();
	await expect(sheet(page).getByRole('button', { name: 'Viser cette étape' })).toBeEnabled();
	fail();
	const failure = /^Viser cette étape\s: L‑sit \(10\ss\)$/;
	await expect(sheet(page).getByText(failure)).toBeVisible();

	await sheet(page).getByRole('button', { name: 'Fermer' }).click();
	await expect(sheet(page)).toBeHidden();
	await expect(page.getByRole('alert').getByText(failure)).toBeVisible();
	await page.getByRole('button', { name: 'Masquer' }).click();
	await expect(page.getByRole('alert')).toHaveCount(0);
});

test('allows one action at a time on a step', async ({ page }) => {
	const fail = await holdThenFail(page);
	const choose = sheet(page).getByRole('button', { name: 'Viser cette étape' });
	const declare = sheet(page).getByRole('button', { name: 'Je sais déjà le faire' });
	await step(page, lsit10).click();
	await choose.click();
	await expect(declare).toBeDisabled();

	// Rouverte sur la même étape, la feuille attend toujours la réponse.
	await sheet(page).getByRole('button', { name: 'Fermer' }).click();
	await expect(sheet(page)).toBeHidden();
	await step(page, lsit10).click();
	await expect(choose).toBeDisabled();
	await expect(declare).toBeDisabled();

	fail();
	await expect(sheet(page).getByText('L’envoi n’a pas abouti. Réessaie.')).toBeVisible();
	await expect(choose).toBeEnabled();
	await expect(declare).toBeEnabled();
	await expect(declare).toHaveAccessibleDescription(/^Franchit aussi «/);
});

test('allows one action at a time, whichever comes first', async ({ page }) => {
	const fail = await holdThenFail(page);
	await step(page, lsit10).click();
	await sheet(page).getByRole('button', { name: 'Je sais déjà le faire' }).click();
	await expect(sheet(page).getByRole('button', { name: 'Viser cette étape' })).toBeDisabled();
	fail();
	await expect(sheet(page).getByText('L’envoi n’a pas abouti. Réessaie.')).toBeVisible();
});

test('shows a step counted in repetitions', async ({ page }) => {
	await step(page, /^Levée de jambe assis, /).click();
	await expect(sheet(page).getByText(/^Une série de 10\srép\.$/)).toBeVisible();
	await expect(sheet(page).getByText(/^Meilleure série\s: 10\srép\.$/)).toBeVisible();
});

test('leads from a step to the sheet of its exercise', async ({ page }) => {
	await step(page, oneLeg).click();
	await sheet(page).getByRole('link', { name: 'Voir l’exercice' }).click();
	await expect(page).toHaveURL(/\/exercises\/one-leg-l-sit$/);
	await expect(page.getByRole('heading', { name: 'L-sit, une jambe tendue' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Exercices' }).last()).toHaveAttribute(
		'aria-current',
		'page'
	);
});
