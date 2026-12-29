import { expect, test } from '@playwright/test';
import { SANDBOX_ACCOUNT } from '../src/lib/server/testing/sandbox-account';

// L'API telle que l'appellera un client mobile : connexion, puis jeton Bearer.

test('gives the signed-in account to a Bearer token', async ({ playwright, baseURL }) => {
	const { name, email, password } = SANDBOX_ACCOUNT;
	const signedIn = await playwright.request.newContext({ baseURL });
	const response = await signedIn.post('/api/auth/sign-in/email', { data: { email, password } });
	expect(response.status()).toBe(200);
	const token = response.headers()['set-auth-token'];

	// Un contexte neuf, sans cookie : seul le jeton authentifie.
	const mobile = await playwright.request.newContext({ baseURL });
	expect((await mobile.get('/api/v1/me')).status()).toBe(401);
	const me = await mobile.get('/api/v1/me', { headers: { authorization: `Bearer ${token}` } });
	expect(me.status()).toBe(200);
	expect(await me.json()).toMatchObject({ name, email });
});
