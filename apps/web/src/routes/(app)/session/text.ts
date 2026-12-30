// Textes de la session. Les nombres y sont courts : ils se lisent de loin, téléphone au sol.
import type {
	LightDayReason,
	Objective,
	PlannedExercise,
	SessionPlan
} from '#lib/server/domain/index.js';
import { formatDay } from '#lib/format/dates.js';
import { formatValue } from '#lib/format/measures.js';
import type { Draft } from './draft.js';

type Measure = PlannedExercise['measure'];

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

/** Unité écrite en entier : « 12 secondes », « 10 répétitions », « 10 de chaque côté ». */
export function unit(value: number, { measure, oneSided }: PlannedExercise): string {
	if (oneSided) return measure === 'seconds' ? 's de chaque côté' : 'de chaque côté';
	const word = measure === 'seconds' ? 'seconde' : 'répétition';
	return value > 1 ? `${word}s` : word;
}

/** « 3 × 12 s ». */
export function dose(sets: number, target: number, measure: Measure): string {
	return `${sets} × ${formatValue(target, measure)}`;
}

/** Repos : « 45 s », « 1 min », « 1 min 30 ». */
export function restText(seconds: number): string {
	if (seconds < 60) return `${seconds} s`;
	const rest = seconds % 60;
	return `${Math.floor(seconds / 60)} min${rest ? ` ${String(rest).padStart(2, '0')}` : ''}`;
}

/** Jour léger : proposé et pas encore choisi, et ce que la session prévoit en attendant. */
export function lightDay({ light: { chosen, reason } }: SessionPlan) {
	const proposed = chosen === null && reason !== null;
	return { proposed, light: chosen ?? proposed };
}

/** Vrai si une session a déjà noté un résultat aujourd'hui ; une saisie sur une fiche n'en est pas. */
export function isStarted({ light }: SessionPlan): boolean {
	return light.chosen !== null;
}

/** « 3 × 12 s · repos 1 min », ou la série pour se situer. */
export function exerciseSummary(exercise: PlannedExercise, light: boolean): string {
	const { objective, measure, rest } = exercise;
	const { count } = exercise[light ? 'light' : 'normal'];
	if (!objective) return `Une série pour te situer, puis ${count} à l’objectif`;
	const text = dose(count, objective.target, measure);
	return count > 1 ? `${text} · repos ${restText(rest)}` : text;
}

/** Pourquoi la session ne propose rien, et le bouton vers la progression si elle attend un objectif. */
export function overText({ goal, done }: SessionPlan): {
	title: string;
	advice?: string;
	action?: string;
} {
	if (goal === 'missing') {
		return {
			title: 'Choisis d’abord une étape à viser',
			advice: 'La session propose les étapes qui y mènent.',
			action: 'Choisir un objectif'
		};
	}
	if (goal === 'passed') {
		return {
			title: 'Objectif atteint',
			advice: 'La session reprendra quand tu viseras une étape à franchir.',
			action: 'Voir la progression'
		};
	}
	return { title: done.length > 0 ? 'C’est fait pour aujourd’hui' : 'Rien à faire aujourd’hui' };
}

/** « Franchi aujourd'hui : L-sit groupé, 20 s. », ou `null`. */
export function passedTodayText({ passed }: SessionPlan): string | null {
	if (passed.length === 0) return null;
	const steps = passed.map(
		({ name, criterion, measure }) => `${name}, ${formatValue(criterion, measure)}`
	);
	return `Franchi aujourd’hui : ${steps.join('\u00a0· ')}.`;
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
	const by = formatValue(Math.abs(change), measure);
	const raised = change > 0 ? `${by} de plus` : 'l’objectif est au niveau du critère';
	switch (reason) {
		case 'first':
			return 'Deux tiers de ta première série.';
		case 'easy':
			return `Facile la dernière fois : ${raised}.`;
		case 'good':
			return `Bien dosé la dernière fois : ${raised}.`;
		case 'failure':
			return `Échec la dernière fois : ${change < 0 ? `${by} de moins` : 'même objectif'}.`;
		case 'hold':
			return `Après un échec, encore ${plural(holdLeft, 'session')} à réussir avant de remonter.`;
	}
}

/** Objectif annoncé avec le retour. */
export function nextText(
	{ target, reason, change, holdLeft }: Objective,
	measure: Measure
): string {
	const next = `La prochaine fois : ${formatValue(target, measure)}`;
	if (reason === 'failure') {
		return change < 0
			? `${next}, ${formatValue(-change, measure)} de moins.`
			: `${next}, comme aujourd’hui.`;
	}
	if (reason === 'hold') {
		return `${next}, encore ${plural(holdLeft, 'session')} à réussir avant de remonter.`;
	}
	return `${next}.`;
}

export const lightReasonText: Record<LightDayReason, string> = {
	failure: 'Échec hier : une session légère aide à récupérer.',
	'two-days': 'Deux jours normaux d’affilée : une session légère aide à récupérer.'
};

/** « Étape franchie : L-sit groupé, 20 s. » */
export function passedText({
	name,
	criterion,
	measure
}: Pick<PlannedExercise, 'name' | 'criterion' | 'measure'>): string {
	return `Étape franchie : ${name}, ${formatValue(criterion, measure)}.`;
}

/** « Tes 2 séries du 28 décembre 2026 (L-sit groupé) » */
function draftSetsText({ exercise, sets, date }: Draft): string {
	const count = sets.length > 1 ? `Tes ${sets.length} séries` : 'Ta série';
	return `${count} du ${formatDay(date)} (${exercise.name})`;
}

/** Séries d'un autre jour, enregistrées à l'ouverture. */
export function closedDraftText(draft: Draft): string {
	return `${draftSetsText(draft)} ${draft.sets.length > 1 ? 'sont notées' : 'est notée'}.`;
}

/** Les mêmes, avant l'ouverture de la session. */
export function unsentDraftText(draft: Draft): string {
	const rest =
		draft.sets.length > 1
			? 'sont encore sur ce téléphone. Elles seront notées à cette date.'
			: 'est encore sur ce téléphone. Elle sera notée à cette date.';
	return `${draftSetsText(draft)} ${rest}`;
}

/** Une lecture ou un envoi sans réponse : on ne sait pas d'où vient la panne. */
export const UNREACHABLE = 'Pas de réseau, ou le serveur ne répond pas.';

/** Ce que l'arrêt enregistre, et s'il retire l'exercice de la session du jour. */
export function stopText(count: number, forToday: boolean): string {
	if (count === 0) return 'Aucune nouvelle série ne sera notée.';
	const noted = count === 1 ? 'Ta série sera notée.' : `Tes ${count} séries seront notées.`;
	return forToday ? `${noted} Cet exercice ne sera plus proposé aujourd’hui.` : noted;
}
