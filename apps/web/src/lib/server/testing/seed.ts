// Jeu de données du bac à sable (`bun run sandbox:reset`) et des tests e2e : un compte connu.
import { hashPassword } from 'better-auth/crypto';
import type { Db } from '../domain/index';
import { assertDisposableName, resetDatabase } from './database';
import { SANDBOX_ACCOUNT } from './sandbox-account';

export { SANDBOX_ACCOUNT };

/** Vide la base désignée par `db` (jetable seulement), puis y crée le compte du bac à sable. */
export async function seedSandbox(db: Db): Promise<{ userId: string }> {
	const [current] = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
	if (!current) throw new Error('Could not read the current database name');
	assertDisposableName(current.name);
	await resetDatabase(db);

	const { name, email, password } = SANDBOX_ACCOUNT;
	const user = await db.user.create({ data: { name, email, emailVerified: true } });
	await db.account.create({
		data: {
			accountId: user.id,
			providerId: 'credential',
			userId: user.id,
			password: await hashPassword(password)
		}
	});
	return { userId: user.id };
}
