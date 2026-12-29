import { userOf } from '#lib/server/web/guards.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = (event) => {
	// La page demandée suit jusqu'à la connexion. `untrack` : le layout ne se recharge pas
	// à chaque changement d'URL.
	const user = event.untrack(() => userOf(event));
	return { user: { id: user.id, name: user.name, email: user.email } };
};
