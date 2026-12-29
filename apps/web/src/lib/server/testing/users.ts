import type { Db } from '../domain/index';

/** Compte minimal, propriétaire de données de test ; rend son identifiant. */
export async function createTestUser(db: Db, name = 'jonas'): Promise<string> {
	const user = await db.user.create({ data: { name, email: `${name}@example.com` } });
	return user.id;
}
