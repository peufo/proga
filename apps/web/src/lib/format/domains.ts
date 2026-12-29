import type { Domain } from '#lib/server/catalog/schema.js';

/** Nom affiché de chaque domaine. */
export const DOMAIN_LABELS: Record<Domain, string> = {
	pull: 'Tirage',
	core: 'Gainage',
	push: 'Poussée',
	balance: 'Équilibre',
	mobility: 'Souplesse',
	legs: 'Jambes'
};
