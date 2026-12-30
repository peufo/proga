// Textes de la session. Les nombres y sont courts : ils se lisent de loin, téléphone au sol.
import type {
	LightReason,
	Objective,
	PlannedExercise,
	PlannedStretch,
	SessionPlan
} from '#lib/server/domain/index.js';
import { stepLabel } from '#lib/components/tree/labels.js';
import { ZONE_LABELS } from '#lib/format/domains.js';
import { formatDay } from '#lib/format/dates.js';
import { formatValue } from '#lib/format/measures.js';
import { isStarted, type ChosenStretch, type Selection } from './choices.js';
import type { Draft } from './draft.js';

type Measure = PlannedExercise['measure'];

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

/** Unité écrite en entier : « 12 secondes », « 10 répétitions », « 10 de chaque côté ». */
export function unit(
	value: number,
	{ measure, oneSided }: Pick<PlannedExercise | PlannedStretch, 'measure' | 'oneSided'>
): string {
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

/** « Environ 38 min », ou « Encore environ 12 min » une fois la session commencée. */
export function durationText(plan: SessionPlan, { minutes }: Selection): string {
	return `${isStarted(plan) ? 'Encore environ' : 'Environ'} ${minutes}\u00a0min`;
}

/** « Renforcement : abdos, puis hanches », ou `null` sans renforcement. */
export function zonesText({ zones }: Selection): string | null {
	if (zones.length === 0) return null;
	return `Renforcement\u00a0: ${zones.map((zone) => ZONE_LABELS[zone]).join(', puis ')}`;
}

/** Les blocs d'une session. */
export const BLOCKS = {
	warmUp: 'Échauffement',
	figure: 'Figure',
	reinforcement: 'Renforcement',
	stretches: 'Souplesse'
} as const;

/** Le bloc de ce qui est en cours. */
export function blockOf(draft: Draft): string {
	if (draft.kind === 'stretch') return BLOCKS.stretches;
	return draft.exercise.zone === null ? BLOCKS.figure : BLOCKS.reinforcement;
}

/** « 2 × 30 s de chaque côté » */
export function stretchSummary({ stretch, count }: ChosenStretch): string {
	const text = dose(count, stretch.hold, stretch.measure);
	return stretch.oneSided ? `${text} de chaque côté` : text;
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
export function overText({ goals, done }: SessionPlan): {
	title: string;
	advice?: string;
	action?: string;
} {
	if (goals.total === 0) {
		return {
			title: 'Choisis d’abord une étape à viser',
			advice: 'La session propose les étapes qui y mènent.',
			action: 'Choisir un objectif'
		};
	}
	if (goals.open === 0) {
		return {
			title: goals.total > 1 ? 'Objectifs atteints' : 'Objectif atteint',
			advice: 'La session reprendra quand tu viseras une étape à franchir.',
			action: 'Voir la progression'
		};
	}
	return { title: done.length > 0 ? 'Session terminée' : 'Rien à faire pour l’instant' };
}

/** Vrai si une autre session peut suivre celle-ci. */
export function canStartNew({ goals, done }: SessionPlan): boolean {
	return goals.open > 0 && isStarted({ done });
}

/** « L-sit (30 s) », l'objectif de la session ; `null` s'il n'y en a qu'un, donc rien à préciser. */
export function goalText({ goal, goals }: SessionPlan): string | null {
	return goal && goals.total > 1 ? stepLabel(goal) : null;
}

/** Une session à choisir, en une ligne : « 38 min · poussée · Position piquée ». */
export function sessionSummary({ minutes, zones, figure }: Selection): string {
	const [zone] = zones;
	return [`${minutes}\u00a0min`, zone && ZONE_LABELS[zone], ...figure.map(({ name }) => name)]
		.filter(Boolean)
		.join(' · ');
}

/** « Franchi dans cette session : L-sit groupé, 20 s. », ou `null`. */
export function passedStepsText({ passed }: SessionPlan): string | null {
	if (passed.length === 0) return null;
	const steps = passed.map(
		({ name, criterion, measure }) => `${name}, ${formatValue(criterion, measure)}`
	);
	return `Franchi dans cette session : ${steps.join('\u00a0· ')}.`;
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
			: `${next}, comme cette fois.`;
	}
	if (reason === 'hold') {
		return `${next}, encore ${plural(holdLeft, 'session')} à réussir avant de remonter.`;
	}
	return `${next}.`;
}

const LIGHT_REASONS: Record<LightReason, string> = {
	failure: 'Échec sur la figure à la dernière session.',
	'two-sessions': 'Deux sessions normales d’affilée.'
};

/** Pourquoi la session est légère, ou comment elle le serait. */
export function lightText(reason: LightReason, { light }: Selection): string {
	return light
		? `${LIGHT_REASONS[reason]} Pour récupérer, la figure garde deux fois moins de séries.`
		: `${LIGHT_REASONS[reason]} Pour récupérer, choisis 20\u00a0min ou moins\u00a0: la figure aura deux fois moins de séries.`;
}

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

/** Séries d'une session finie, enregistrées à l'ouverture. */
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

/** Ce que l'arrêt enregistre, et s'il retire l'exercice de la session. */
export function stopText(count: number, stopsExercise: boolean): string {
	if (count === 0) return 'Aucune nouvelle série ne sera notée.';
	const noted = count === 1 ? 'Ta série sera notée.' : `Tes ${count} séries seront notées.`;
	return stopsExercise ? `${noted} Cet exercice ne sera plus proposé dans cette session.` : noted;
}
