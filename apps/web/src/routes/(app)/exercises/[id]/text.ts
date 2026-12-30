// Textes d'un résultat, sur la fiche et dans la feuille de saisie.
import { formatDay } from '#lib/format/dates.js';
import { formatSets, formatValue } from '#lib/format/measures.js';
import type { Feedback } from '#lib/server/domain/index.js';
import type { ExerciseView, ResultView } from '#lib/server/web/exercises.js';
import type { Entry } from './entry.svelte.js';

type Measure = ExerciseView['measure'];

const FEEDBACK_NAMES: Record<Feedback, string> = {
	easy: 'facile',
	good: 'bien dosé',
	failure: 'échec'
};

/** « Objectif 11 s · bien dosé », « Essai à 20 s ». */
export function sessionText(
	{ kind, target, feedback }: NonNullable<ResultView['session']>,
	measure: Measure
): string {
	const value = formatValue(target, measure);
	if (kind === 'trial') return `Essai à ${value}`;
	const names = { light: 'session légère', interrupted: 'session interrompue' };
	const outcome = kind === 'finished' ? feedback && FEEDBACK_NAMES[feedback] : names[kind];
	return [`Objectif ${value}`, outcome].filter(Boolean).join(' · ');
}

/** « 28 décembre 2026 : 11 s · 11 s ». Les séries vides n'y sont pas. */
export function entryText({ date, sets }: Pick<Entry, 'date' | 'sets'>, measure: Measure): string {
	const filled = sets.filter((value) => value !== null);
	const day = date ? formatDay(date) : 'Sans date';
	return filled.length > 0 ? `${day} : ${formatSets(filled, measure)}` : day;
}

const ESTIMATED_NAMES: Record<ExerciseView['estimated'][number], string> = {
	muscles: 'muscles',
	cues: 'points d’attention'
};

/** Ce que la fiche affirme sans source. */
export function estimatedText(estimated: ExerciseView['estimated']): string {
	return `Estimé, sans source : ${estimated.map((field) => ESTIMATED_NAMES[field]).join(', ')}.`;
}
