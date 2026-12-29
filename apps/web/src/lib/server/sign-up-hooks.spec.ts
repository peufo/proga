import { describe, expect, it } from 'vitest';
import { createAccountsService } from './domain/index.js';
import { createTestAuth, TEST_ORIGIN } from './testing/auth';
import { useTestDatabase } from './testing/db';

const db = useTestDatabase();
const auth = createTestAuth(db);

const password = 'motdepasse123';
const signUp = (email: string) =>
	auth.api.signUpEmail({ body: { name: 'Jonas', email, password } });

/** Appel HTTP direct à un endpoint Better Auth, comme le ferait un client quelconque. */
const post = (path: string, body: unknown) =>
	auth.handler(
		new Request(`${TEST_ORIGIN}/api/auth${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: TEST_ORIGIN },
			body: JSON.stringify(body)
		})
	);

describe('sign-up hooks', () => {
	it('opens sign-up only while no account exists', async () => {
		const accounts = createAccountsService(db);
		expect(await accounts.isSignUpOpen()).toBe(true);

		await signUp('jonas@test.dev');

		expect(await accounts.isSignUpOpen()).toBe(false);
	});

	it('refuses a second sign-up through the Better Auth API', async () => {
		await signUp('jonas@test.dev');

		await expect(signUp('intrus@test.dev')).rejects.toMatchObject({ status: 'FORBIDDEN' });
		expect(await db.user.count()).toBe(1);
	});

	it('refuses a second sign-up through the HTTP endpoint', async () => {
		await signUp('jonas@test.dev');

		const response = await post('/sign-up/email', {
			name: 'Intrus',
			email: 'intrus@test.dev',
			password
		});

		expect(response.status).toBe(403);
		expect(await response.json()).toMatchObject({ code: 'SIGN_UP_CLOSED' });
		expect(await db.user.count()).toBe(1);
	});
});
