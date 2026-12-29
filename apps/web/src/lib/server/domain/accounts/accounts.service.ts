import type { Db } from '../db';

/** Bornes du mot de passe : passées à Better Auth et au schéma de l'inscription. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type AccountsService = ReturnType<typeof createAccountsService>;

/** Compte de Proga : un seul, créé au premier lancement. */
export function createAccountsService(db: Db) {
	return {
		/** Vrai tant qu'aucun compte n'existe. */
		async isSignUpOpen(): Promise<boolean> {
			return (await db.user.count()) === 0;
		}
	};
}
