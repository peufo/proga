// Règle de dosage (doc/story/sport.md, « Une session ») : ce qu'on fait aujourd'hui sur une étape,
// d'après les résultats passés de son exercice. Tout se recalcule, rien n'est enregistré.
import type { Step } from '../../catalog/schema';
import type { Feedback, Result } from '../results/types';
import { addDays } from '../time';

/** Ce que la règle lit d'un résultat. Les listes vont du plus ancien au plus récent. */
export type SessionResult = Pick<Result, 'exerciseId' | 'date' | 'sets' | 'session'>;

/** Jours sans l'exercice après lesquels on se situe à nouveau. */
const RESTART_DAYS = 14;
/** Jours entre deux essais au critère. */
const TRIAL_DAYS = 7;
/** Sessions réussies à l'objectif baissé avant de remonter. */
const HOLD_SESSIONS = 3;

/** D'où vient l'objectif du jour. */
export interface Objective {
	target: number;
	/**
	 * Première série, retour de la dernière session, deux échecs de suite (`lowered`), ou
	 * objectif gardé après cette baisse (`hold`).
	 */
	reason: 'first' | Feedback | 'lowered' | 'hold';
	/** Écart avec l'objectif de la dernière session. */
	change: number;
	/** Sessions encore à réussir avant de remonter, après une baisse. */
	holdLeft: number;
}

/** Séries du jour, normal ou léger. */
export interface DaySets {
	/** Série qui précède les autres : se situer, ou tenter le critère, ce qu'on peut refuser. */
	opening: 'situate' | 'trial' | null;
	/** Séries à l'objectif, si l'on ne tente pas le critère. */
	count: number;
}

export interface Dosage {
	/** `null` tant qu'on ne s'est pas situé. */
	objective: Objective | null;
	normal: DaySets;
	/** Deux fois moins de séries, et jamais d'essai au critère. */
	light: DaySets;
	/** Objectif de la fois suivante, selon le retour ; `null` tant qu'on ne s'est pas situé. */
	next: Record<Feedback, Objective> | null;
}

/** Séries d'une session, faites avec leur objectif. */
interface Attempt {
	target: number;
	outcome: Feedback;
}

/**
 * Essai au critère : une série visant le critère, sans retour. Le retour absent l'écarte déjà du
 * calcul de l'objectif. Des séries interrompues après la première y ressemblent quand l'objectif
 * est au critère : voir `isOver`.
 */
export function isTrial(step: Pick<Step, 'criterion'>, { sets, session }: SessionResult): boolean {
	return (
		session?.feedback === null &&
		!session.light &&
		session.target >= step.criterion &&
		sets.length === 1
	);
}

/** Une série sous l'objectif vaut un échec, quel que soit le retour. */
function outcomeOf(sets: readonly number[], target: number, feedback: Feedback): Feedback {
	return sets.some((value) => value < target) ? 'failure' : feedback;
}

/** Sessions qui comptent pour l'objectif : ni légères, ni interrompues. */
function attempts(results: readonly SessionResult[]): Attempt[] {
	return results.flatMap(({ sets, session }) =>
		session?.feedback && !session.light
			? [{ target: session.target, outcome: outcomeOf(sets, session.target, session.feedback) }]
			: []
	);
}

/** Vrai si les deux derniers jours de `results` n'ont que des séries à 0. */
function endsWithTwoZeroDays(results: readonly SessionResult[]): boolean {
	const lastHeld = results.findLastIndex(({ sets }) => sets.some((value) => value > 0));
	const heldOn = results[lastHeld]?.date;
	const zeroDays = new Set(results.slice(lastHeld + 1).map(({ date }) => date));
	if (heldOn) zeroDays.delete(heldOn);
	return zeroDays.size >= 2;
}

/** Vrai si l'exercice n'a pas été fait depuis `results` quand vient `date`. */
function isPaused(results: readonly SessionResult[], date: string): boolean {
	const last = results.at(-1);
	return last !== undefined && addDays(last.date, RESTART_DAYS) <= date;
}

/** Résultats depuis la dernière longue pause. Vide si elle dure encore. */
function sincePause(results: readonly SessionResult[], today: string): SessionResult[] {
	let recent: SessionResult[] = [];
	for (const result of results) {
		if (isPaused(recent, result.date)) recent = [];
		recent.push(result);
	}
	return isPaused(recent, today) ? [] : recent;
}

/**
 * Résultats depuis le dernier nouveau départ : une longue pause, ou deux jours de suite à 0. Vide
 * s'il est pour `today`.
 */
function sinceRestart(results: readonly SessionResult[], today: string): SessionResult[] {
	const recent = sincePause(results, today);
	let start = 0;
	for (const [index, { date }] of recent.entries()) {
		const newDay = recent[index - 1]?.date !== date;
		if (newDay && endsWithTwoZeroDays(recent.slice(0, index))) start = index;
	}
	if (recent.at(-1)?.date !== today && endsWithTwoZeroDays(recent)) return [];
	return recent.slice(start);
}

/** Deux tiers de la première série, 1 au moins. */
function firstObjective(step: Step, value: number): Objective {
	const target = Math.max(1, Math.floor((value * 2) / 3));
	return { target: Math.min(target, step.criterion), reason: 'first', change: 0, holdLeft: 0 };
}

/** Objectif qui suit `done`, sessions de la plus ancienne à la plus récente. */
function nextObjective(step: Step, done: readonly [...Attempt[], Attempt]): Objective;
function nextObjective(step: Step, done: readonly Attempt[]): Objective | null;
function nextObjective(step: Step, done: readonly Attempt[]): Objective | null {
	let next: Objective | null = null;
	let failures = 0;
	let holdLeft = 0;
	for (const [index, { target, outcome }] of done.entries()) {
		const from = (reason: Objective['reason'], increments: number): Objective => {
			const raised = target + increments * step.increment;
			const bounded = Math.min(step.criterion, Math.max(1, raised));
			return { target: bounded, reason, change: bounded - target, holdLeft };
		};
		// L'arbre a pu changer entre-temps : l'objectif à tenir n'est plus celui-là.
		if (target !== next?.target) holdLeft = 0;

		if (outcome === 'failure') {
			failures = done[index - 1]?.target === target ? failures + 1 : 1;
			// À 1, on ne descend plus : l'objectif reste, sans période à tenir.
			if (failures === 2 && target > 1) {
				failures = 0;
				holdLeft = HOLD_SESSIONS;
				next = from('lowered', -1);
			} else {
				next = from('failure', 0);
			}
			continue;
		}
		failures = 0;
		holdLeft = outcome === 'easy' ? 0 : Math.max(0, holdLeft - 1);
		if (holdLeft > 0) next = from('hold', 0);
		else next = from(outcome, outcome === 'easy' ? 2 : 1);
	}
	return next;
}

/**
 * Objectif du jour. On part de la dernière session qui compte ; à défaut, de la première série du
 * dernier résultat noté hors session (pour se situer, ou sur la fiche de l'exercice) ; à défaut,
 * on se situe.
 */
function objectiveOf(step: Step, recent: readonly SessionResult[]): Objective | null {
	const start = recent.findLast(({ session }) => session === null)?.sets[0];
	return (
		nextObjective(step, attempts(recent)) ??
		(start === undefined ? null : firstObjective(step, start))
	);
}

/** Vrai si les séries de `today` sont faites, ou interrompues : un essai seul ne compte pas. */
export function isOver(step: Step, results: readonly SessionResult[], today: string): boolean {
	const objective = objectiveOf(step, sinceRestart(results, today));
	// À l'objectif du critère, il n'y a pas d'essai : une série seule a été interrompue.
	const mayTry = objective?.target !== step.criterion;
	return results.some(
		(result) =>
			result.date === today && result.session !== null && !(mayTry && isTrial(step, result))
	);
}

/** Dosage de `step` pour `today`, d'après les résultats de son exercice. */
export function doseStep(step: Step, results: readonly SessionResult[], today: string): Dosage {
	const recent = sinceRestart(results, today);
	const done = attempts(recent);
	const objective = objectiveOf(step, recent);

	// La série d'ouverture compte comme la première du jour, qu'elle soit faite ou à faire. Un essai
	// à venir ne compte pas : on peut le refuser.
	const todays = recent.filter(({ date }) => date === today);
	const opened =
		todays.some((result) => isTrial(step, result)) || (done.length === 0 && todays.length > 0);
	const count = (total: number) => Math.max(1, opened || !objective ? total - 1 : total);
	const normal = count(step.sets);
	const light = count(Math.floor(step.sets / 2));
	if (!objective) {
		return {
			objective,
			normal: { opening: 'situate', count: normal },
			light: { opening: 'situate', count: light },
			next: null
		};
	}

	const after = (outcome: Feedback) =>
		nextObjective(step, [...done, { target: objective.target, outcome }]);
	const trial = !opened && isTrialDue(step, objective.target, results, today);
	return {
		objective,
		normal: { opening: trial ? 'trial' : null, count: normal },
		light: { opening: null, count: light },
		next: { easy: after('easy'), good: after('good'), failure: after('failure') }
	};
}

function isTrialDue(
	step: Step,
	target: number,
	results: readonly SessionResult[],
	today: string
): boolean {
	return (
		target * 3 >= step.criterion * 2 &&
		target < step.criterion &&
		!results.some((result) => isTrial(step, result) && addDays(result.date, TRIAL_DAYS) > today)
	);
}

/** Deux jours de suite à 0, ou plus : l'étape est trop dure pour l'instant, et on se resitue. */
export function isTooHard(results: readonly SessionResult[], today: string): boolean {
	return endsWithTwoZeroDays(sincePause(results, today));
}

export type LightDayReason = 'failure' | 'two-days';

/**
 * Raison de proposer un jour léger, d'après les résultats de tous les exercices : un échec la
 * veille, ou deux jours normaux d'affilée. Un échec un jour léger ne compte pas, sinon on
 * pourrait rester en léger sans fin.
 */
export function lightDayReason(
	results: readonly SessionResult[],
	today: string
): LightDayReason | null {
	const isNormal = (day: string) =>
		results.some(({ date, session }) => date === day && session?.light === false);
	const yesterday = addDays(today, -1);
	const failed = attempts(results.filter(({ date }) => date === yesterday)).some(
		({ outcome }) => outcome === 'failure'
	);
	if (failed) return 'failure';
	return isNormal(yesterday) && isNormal(addDays(today, -2)) ? 'two-days' : null;
}
