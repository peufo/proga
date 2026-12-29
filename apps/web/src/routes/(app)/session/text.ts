// Textes de la session. Les nombres y sont courts : ils se lisent de loin, téléphone au sol.
import type {
	Feedback,
	LightDayReason,
	Objective,
	PlannedExercise
} from '#lib/server/domain/index.js';
import { formatDay } from '#lib/format/dates.js';
import type { Draft } from './draft.js';

type Measure = PlannedExercise['measure'];

/** « 12 s », « 10 rép. ». */
export function amount(value: number, measure: Measure): string {
	return `${value} ${shortUnit(measure)}`;
}

export function shortUnit(measure: Measure): string {
	return measure === 'seconds' ? 's' : 'rép.';
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

/** Unité écrite en entier : « 12 secondes », « 10 répétitions », « 10 de chaque côté ». */
export function unit(value: number, { measure, oneSided }: PlannedExercise): string {
	if (oneSided) return measure === 'seconds' ? 's de chaque côté' : 'de chaque côté';
	const word = measure === 'seconds' ? 'seconde' : 'répétition';
	return value > 1 ? `${word}s` : word;
}

/** « 3 × 12 s ». */
export function dose(sets: number, target: number, measure: Measure): string {
	return `${sets} × ${amount(target, measure)}`;
}

/** Repos : « 45 s », « 1 min », « 1 min 30 ». */
export function restText(seconds: number): string {
	if (seconds < 60) return `${seconds} s`;
	const rest = seconds % 60;
	return `${Math.floor(seconds / 60)} min${rest ? ` ${String(rest).padStart(2, '0')}` : ''}`;
}

/** Minuteur : « 1:05 ». */
export function clock(seconds: number): string {
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Secondes à afficher d'ici `end` : 1 jusqu'à la toute fin, puis 0. */
export function secondsUntil(end: number, now: number): number {
	return Math.max(0, Math.ceil((end - now) / 1000));
}

/** Pourquoi cet objectif. */
export function reasonText({ reason, change, holdLeft }: Objective, measure: Measure): string {
	const by = amount(Math.abs(change), measure);
	const raised = change > 0 ? `${by} de plus` : 'l’objectif est au niveau du critère';
	switch (reason) {
		case 'first':
			return 'Deux tiers de ta première série.';
		case 'easy':
			return `Facile la dernière fois : ${raised}.`;
		case 'good':
			return `Bien dosé la dernière fois : ${raised}.`;
		case 'failure':
			return 'Échec la dernière fois : même objectif.';
		case 'lowered':
			return `Deux échecs de suite : ${by} de moins.`;
		case 'hold':
			return `Après la baisse, encore ${plural(holdLeft, 'session')} à réussir avant de remonter.`;
	}
}

/** Objectif annoncé avec le retour. */
export function nextText({ target, reason, holdLeft }: Objective, measure: Measure): string {
	const next = `La prochaine fois : ${amount(target, measure)}`;
	if (reason === 'lowered') return `${next}. Deux échecs de suite, on baisse un peu.`;
	if (reason === 'failure') return `${next}, comme aujourd’hui.`;
	if (reason === 'hold') {
		return `${next}, encore ${plural(holdLeft, 'session')} à réussir avant de remonter.`;
	}
	return `${next}.`;
}

export const lightReasonText: Record<LightDayReason, string> = {
	failure: 'Échec hier : une session légère aide à récupérer.',
	'two-days': 'Deux jours normaux d’affilée : une session légère aide à récupérer.'
};

export const feedbackTexts: { value: Feedback; label: string; hint: string }[] = [
	{ value: 'easy', label: 'Facile', hint: 'Il en restait beaucoup' },
	{ value: 'good', label: 'Bien dosé', hint: 'Dur, mais il en restait un peu' },
	{ value: 'failure', label: 'Échec', hint: 'Je ne pouvais plus' }
];

/** « Étape franchie : L-sit groupé, 20 s. » */
export function passedText({
	name,
	criterion,
	measure
}: Pick<PlannedExercise, 'name' | 'criterion' | 'measure'>): string {
	return `Étape franchie : ${name}, ${amount(criterion, measure)}.`;
}

/** Séries d'un autre jour, enregistrées à l'ouverture. */
export function closedDraftText({ exercise, sets, date }: Draft): string {
	const noted = sets.length > 1 ? `Tes ${sets.length} séries` : 'Ta série';
	return `${noted} du ${formatDay(date)} (${exercise.name}) ${sets.length > 1 ? 'sont notées' : 'est notée'}.`;
}

/** Ce que l'arrêt enregistre. */
export function stopText(count: number): string {
	if (count === 0) return 'Rien n’est encore noté pour cet exercice.';
	return count === 1 ? 'Ta série sera notée.' : `Tes ${count} séries seront notées.`;
}
