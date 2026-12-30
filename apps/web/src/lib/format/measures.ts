import type { Measure } from '#lib/server/catalog/schema.js';

/** Unité abrégée, quand elle s'écrit à part de la valeur. */
export const UNITS: Record<Measure, string> = { seconds: 's', reps: 'rép.' };

/** Valeur d'une série avec son unité, insécable : « 20 s », « 10 rép. ». */
export function formatValue(value: number, measure: Measure): string {
	return `${value}\u00a0${UNITS[measure]}`;
}
