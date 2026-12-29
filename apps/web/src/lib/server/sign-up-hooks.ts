import { APIError } from 'better-auth/api';
import type { BetterAuthOptions } from 'better-auth/minimal';
import { createAccountsService, type Db } from '#lib/server/domain/index.js';
import { SIGN_UP_CLOSED } from '#lib/server/auth-errors.js';

/**
 * Proga n'a qu'un compte, créé au premier lancement. Ensuite, toute création d'utilisateur
 * est refusée, quel que soit le chemin (page d'inscription ou appel direct à l'endpoint).
 */
export function signUpHooks(db: Db): BetterAuthOptions['databaseHooks'] {
	const accounts = createAccountsService(db);
	return {
		user: {
			create: {
				async before() {
					if (!(await accounts.isSignUpOpen())) {
						throw new APIError('FORBIDDEN', {
							message: 'Les inscriptions sont fermées.',
							code: SIGN_UP_CLOSED
						});
					}
				}
			}
		}
	};
}
