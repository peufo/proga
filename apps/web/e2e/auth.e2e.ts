import { expect, test } from '@playwright/test';
import { SANDBOX_ACCOUNT } from '../src/lib/server/testing/sandbox-account';
import { open, signIn, submitSignIn } from './helpers';

// Connexion et déconnexion.

test('refuses a wrong password, then signs in', async ({ page }) => {
	await open(page, '/login');
	await submitSignIn(page, 'pas-le-bon');

	await expect(page.getByText('Email ou mot de passe incorrect.')).toBeVisible();
	await expect(page).toHaveURL(/\/login$/);
	await expect(page.getByLabel('Email')).toHaveValue(SANDBOX_ACCOUNT.email);

	await page.getByLabel('Mot de passe').fill(SANDBOX_ACCOUNT.password);
	await page.getByRole('button', { name: 'Se connecter' }).click();
	await expect(page.getByRole('heading', { name: 'Aujourd’hui' })).toBeVisible();
});

test('returns to the requested page after signing in', async ({ page }) => {
	await open(page, '/settings');
	await expect(page).toHaveURL(/\/login\?redirectTo=%2Fsettings$/);
	await submitSignIn(page);
	await expect(page).toHaveURL(/\/settings$/);
});

test('signs out from the settings', async ({ page }) => {
	await signIn(page);
	await page.getByRole('link', { name: 'Réglages et compte' }).click();
	await page.getByRole('button', { name: 'Se déconnecter' }).click();
	await expect(page).toHaveURL(/\/login$/);

	// Plus de session : l'accueil renvoie à la connexion.
	await open(page, '/');
	await expect(page).toHaveURL(/\/login$/);
});
