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

/** `stepLabel` des étapes citées, sans celles qui ont disparu de l'arbre. */
export function stepLabels(steps: readonly TreeStep[], ids: readonly string[]): string[] {
	return ids.flatMap((id) => steps.find((step) => step.id === id) ?? []).map(stepLabel);
}

export type ScoredStep = Pick<TreeStep, 'best' | 'criterion' | 'measure' | 'status'>;

/**
 * Meilleure série sur le critère : « 11/20 s ». Le critère seul pour une étape franchie sans
 * l'atteindre, par déclaration ou grâce à une autre : « 5/20 s » dirait le contraire.
 */
export function stepScore({ best, criterion, measure, status }: ScoredStep, over = '/'): string {
	const target = formatValue(criterion, measure);
	return status === 'passed' && best < criterion ? target : `${best}${over}${target}`;
}
