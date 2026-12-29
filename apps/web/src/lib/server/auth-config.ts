import { prismaAdapter } from 'better-auth/adapters/prisma';
import { bearer } from 'better-auth/plugins';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, type Db } from '#lib/server/domain/index.js';
import { signUpHooks } from '#lib/server/sign-up-hooks.js';

/**
 * Préfixe des cookies. Propre à Proga : les cookies de `localhost` ne tiennent pas compte du
 * port, et une autre app Better Auth lancée à côté (Poj) écraserait la session.
 */
export const COOKIE_PREFIX = 'proga';

/**
 * Options Better Auth partagées par l'app (`auth.ts`, qui ajoute `sveltekitCookies` en
 * dernier) et les tests (`testing/auth.ts`). Sans import SvelteKit.
 */
export function createAuthOptions({
	db,
	origin,
	secret
}: {
	db: Db;
	origin: string;
	secret: string;
}) {
	return {
		baseURL: origin,
		secret,
		database: prismaAdapter(db, { provider: 'postgresql' }),
		emailAndPassword: {
			enabled: true,
			minPasswordLength: PASSWORD_MIN_LENGTH,
			maxPasswordLength: PASSWORD_MAX_LENGTH
		},
		advanced: { cookiePrefix: COOKIE_PREFIX, database: { generateId: 'uuid' as const } },
		databaseHooks: signUpHooks(db),
		plugins: [
			bearer() // session via `Authorization: Bearer <token>` (client mobile)
		]
	};
}
