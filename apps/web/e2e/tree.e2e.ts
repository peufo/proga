import { expect, test, type Page } from '@playwright/test';
import { signIn } from './helpers';

// L'arbre au format téléphone. La seed : les deux points de départ sont franchis, le L-sit groupé
// est en cours et l'objectif est le L-sit de 30 s. Chaque test remet l'objectif et les acquis.

test.use({ viewport: { width: 375, height: 812 } });

const step = (page: Page, name: RegExp) => page.getByRole('button', { name });
const sheet = (page: Page) => page.getByRole('dialog');

const tuck = /^L-sit groupé, /;
const oneLeg = /^L-sit, une jambe tendue, /;
const lsit10 = /^L-sit, (0 sur )?10\ss/;
const lsit30 = /^L-sit, 30\ss/;

/** Ouvre la feuille d'une étape, touche `action` et attend la fermeture. */
async function act(page: Page, name: RegExp, action: string) {
	await step(page, name).click();
	await sheet(page).getByRole('button', { name: action }).click();
	await expect(sheet(page)).toBeHidden();
}

test.beforeEach(async ({ page }) => {
	await signIn(page);
	await page.getByRole('link', { name: 'Arbre' }).click();
	await expect(page.getByRole('heading', { name: 'Arbre' })).toBeVisible();
});

test('opens on the current step, without scrolling the page', async ({ page }) => {
	await expect(page.getByRole('link', { name: 'Arbre' })).toHaveAttribute('aria-current', 'page');
	await expect(step(page, tuck)).toBeInViewport({ ratio: 1 });
	await expect(step(page, tuck)).toHaveAccessibleName(/11 sur 20\ss, en cours$/);
	await expect(step(page, lsit30)).not.toBeInViewport();
	await expect(step(page, lsit30)).toHaveAccessibleName(/à venir, objectif$/);

	const overflow = await page.evaluate(() => {
		const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement;
		return [scrollWidth - clientWidth, scrollHeight - clientHeight];
	});
	expect(overflow).toEqual([0, 0]);
});

test('chooses a goal', async ({ page }) => {
	await act(page, lsit10, 'Viser cette étape');
	await expect(page.getByText(/^Objectif\s: L‑sit \(10\ss\)$/)).toBeVisible();
	await expect(step(page, lsit10)).toHaveAccessibleName(/objectif$/);
	await expect(step(page, lsit30)).not.toHaveAccessibleName(/objectif$/);

	await act(page, lsit30, 'Viser cette étape');
	await expect(page.getByText(/^Objectif\s: L‑sit \(30\ss\)$/)).toBeVisible();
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
	await expect(sheet(page).getByText('L’envoi n’a pas abouti.')).toBeVisible();
	await expect(page.getByText(/^Objectif\s: L‑sit \(30\ss\)$/)).toBeVisible();

	// Le réseau revient : le même bouton suffit.
	await context.setOffline(false);
	await sheet(page).getByRole('button', { name: 'Viser cette étape' }).click();
	await expect(sheet(page)).toBeHidden();
	await act(page, lsit30, 'Viser cette étape');
});

test('comes back with the error when it was closed before the answer', async ({ page }) => {
	await step(page, lsit10).click();
	await page.route('**/remote/**', async (route) => {
		await new Promise((done) => setTimeout(done, 800));
		await route.abort();
	});
	await sheet(page).getByRole('button', { name: 'Viser cette étape' }).click();
	await sheet(page).getByRole('button', { name: 'Fermer' }).click();
	await expect(sheet(page)).toBeHidden();
	await expect(sheet(page).getByText('L’envoi n’a pas abouti.')).toBeVisible();
});

test('shows a step counted in repetitions', async ({ page }) => {
	await step(page, /^Levée de jambe assis, /).click();
	await expect(sheet(page).getByText(/^Une série de 10\srép\., niveau 2 sur 10$/)).toBeVisible();
	await expect(sheet(page).getByText(/^Meilleure série\s: 10\srép\.$/)).toBeVisible();
});
