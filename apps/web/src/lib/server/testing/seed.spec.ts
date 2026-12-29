import { describe, expect, it } from 'vitest';
import { createTestAuth } from './auth';
import { useTestDatabase } from './db';
import { SANDBOX_ACCOUNT, seedSandbox } from './seed';

const db = useTestDatabase();

describe('sandbox seed', () => {
	it('creates a single account that can sign in, however many times it runs', async () => {
		await seedSandbox(db);
		const { userId } = await seedSandbox(db);

		expect(await db.user.count()).toBe(1);
		const { email, password } = SANDBOX_ACCOUNT;
		const { user } = await createTestAuth(db).api.signInEmail({ body: { email, password } });
		expect(user.id).toBe(userId);
	});
});
