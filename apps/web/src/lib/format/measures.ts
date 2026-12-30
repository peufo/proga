import type { Measure } from '#lib/server/catalog/schema.js';

/** Unité abrégée, quand elle s'écrit à part de la valeur. */
export const UNITS: Record<Measure, string> = { seconds: 's', reps: 'rép.' };

/** Plafond d'une série, celui de la saisie (`SET_VALUE_MAX`) : le serveur refuserait plus. */
export const VALUE_MAX = 3600;

/** Valeur d'une série avec son unité, insécable : « 20 s », « 10 rép. ». */
export function formatValue(value: number, measure: Measure): string {
	return `${value}\u00a0${UNITS[measure]}`;
}

/** Séries d'un résultat : « 12 s · 12 s · 10 s ». */
export function formatSets(sets: readonly number[], measure: Measure): string {
	return sets.map((value) => formatValue(value, measure)).join(' · ');
}
