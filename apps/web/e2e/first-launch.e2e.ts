import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { open } from './helpers';

// Premier lancement : sans aucun compte, la connexion renvoie vers l'inscription, et le
// compte est créé. La base est vidée : ce spec passe après tous les autres
// (projet `first-launch` de playwright.config.ts).

test.beforeAll(() => {
	execFileSync('bun', ['scripts/e2e.ts', 'empty'], {
		cwd: new URL('..', import.meta.url),
		stdio: 'inherit'
	});
});

test('creates the first account', async ({ page }) => {
	await open(page, '/login');
	await expect(page).toHaveURL(/\/register$/);

	await page.getByLabel('Nom').fill('Jonas');
	// Acceptée par le navigateur, refusée par le schéma (pas de domaine de premier niveau).
	await page.getByLabel('Email').fill('jonas@proga');
	await page.getByLabel('Mot de passe').fill('motdepasse-jonas');
	await page.getByRole('button', { name: 'Créer mon compte' }).click();
	await expect(page.getByText('Adresse email invalide.')).toBeVisible();

	await page.getByLabel('Email').fill('jonas@proga.local');
	await page.getByRole('button', { name: 'Créer mon compte' }).click();
	await expect(page.getByRole('heading', { name: 'Aujourd’hui' })).toBeVisible();

	// Sans objectif, l'accueil mène à l'arbre ; ensuite, il propose de se situer.
	await expect(page.getByText('Suite de jours')).toBeHidden();
	await page.getByRole('link', { name: 'Choisir un objectif' }).click();
	await page.getByRole('button', { name: /^L-sit groupé, / }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Viser cette étape' }).click();
	await expect(page.getByRole('dialog')).toBeHidden();
	await page.getByRole('link', { name: 'Accueil' }).click();
	await expect(page.getByText('Une série pour te situer, puis 2 à l’objectif')).toBeVisible();
	await expect(page.getByText('Elle commence à ta première série notée.')).toBeVisible();
	await expect(page.getByText(/^0\s% du chemin, 0 étape franchie sur 2$/)).toBeVisible();
	await expect(page.getByText(/^La courbe commencera/)).toBeVisible();

	// Le compte existe : l'inscription est fermée.
	await page.getByRole('link', { name: 'Réglages et compte' }).click();
	await expect(page.getByText('jonas@proga.local')).toBeVisible();
	await page.getByRole('button', { name: 'Se déconnecter' }).click();
	await expect(page).toHaveURL(/\/login$/);
	await open(page, '/register');
	await expect(page).toHaveURL(/\/login$/);
});
