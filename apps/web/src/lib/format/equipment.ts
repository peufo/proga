import type { Equipment } from '#lib/server/catalog/schema.js';

/** Nom affiché de chaque matériel, dans une phrase. */
export const EQUIPMENT_LABELS: Record<Equipment, string> = {
	bar: 'barre',
	blocks: 'cales',
	handles: 'poignées',
	support: 'support stable',
	wall: 'mur'
};

const anyOf = new Intl.ListFormat('fr', { type: 'disjunction' });

const namesOf = (equipment: readonly Equipment[]) =>
	equipment.map((each) => EQUIPMENT_LABELS[each]);

/** Ce qu'il faut pour un exercice, un seul suffit : « cales ou poignées ». */
export function neededText(equipment: readonly Equipment[]): string {
	return anyOf.format(namesOf(equipment));
}

/** Pourquoi un exercice est infaisable : « sans cales ni poignées ». */
export function withoutText(equipment: readonly Equipment[]): string {
	return `sans ${namesOf(equipment).join(' ni ')}`;
}
