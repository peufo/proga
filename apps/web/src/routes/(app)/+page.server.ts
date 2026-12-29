import type { PageServerLoad } from './$types';

// `now` vient du serveur : le premier rendu et le navigateur affichent la même date.
export const load: PageServerLoad = () => ({ now: new Date() });
