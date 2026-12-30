import { formatValue } from '#lib/format/measures.js';
import type { TreeStep } from '#lib/server/web/tree.js';

export const STATUS_LABELS: Record<TreeStep['status'], string> = {
	passed: 'Franchie',
	current: 'En cours',
	later: 'À venir'
};

/**
 * Une étape et son critère, car un exercice peut servir deux fois : « L‑sit (20 s) ». Le trait
 * d'union est insécable.
 */
export function stepLabel({
	name,
	criterion,
	measure
}: Pick<TreeStep, 'name' | 'criterion' | 'measure'>): string {
	return `${name.replaceAll('-', '\u2011')} (${formatValue(criterion, measure)})`;
}
