import type { Domain, Zone } from '#lib/server/catalog/schema.js';

/** Nom affiché de chaque domaine. */
export const DOMAIN_LABELS: Record<Domain, string> = {
	pull: 'Tirage',
	core: 'Gainage',
	push: 'Poussée',
	balance: 'Équilibre',
	mobility: 'Souplesse',
	legs: 'Jambes'
};

/** Nom affiché de chaque zone, dans une phrase. */
export const ZONE_LABELS: Record<Zone, string> = {
	abs: 'abdos',
	hips: 'hanches',
	push: 'poussée',
	pull: 'tirage',
	legs: 'jambes'
};
