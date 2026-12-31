// Règle de dosage (doc/story/sport.md, « Une session ») : ce qu'on fait cette fois sur une étape,
// d'après les résultats passés de son exercice. Tout se recalcule, rien n'est enregistré.
import type { Step } from '../../catalog/schema';
import type { Feedback, Result } from '../results/types';
import { addDays } from '../time';

/** Ce que la règle lit d'un résultat. Les listes vont du plus ancien au plus récent. */
export type SessionResult = Pick<Result, 'exerciseId' | 'sessionId' | 'date' | 'sets' | 'session'>;

/** La session à doser. */
export interface SessionAt {
	/** `null` avant qu'une session n'existe : aucun résultat n'en fait partie. */
	sessionId: string | null;
	/** Jour civil, pour les délais. */
	today: string;
}

/** Vrai si le résultat a été noté pendant cette session. */
export function isIn({ sessionId }: SessionResult, at: SessionAt): boolean {
	return sessionId !== null && sessionId === at.sessionId;
}

/** Ce qui a été fait ensemble : une session, ou les saisies d'un même jour sur la fiche. */
const groupOf = ({ sessionId, date }: SessionResult) => sessionId ?? date;

/** Vrai pour des séries de séance normale, même interrompues, et pour un essai au critère. */
export function isHard({ session }: Pick<SessionResult, 'session'>): boolean {
	return session?.light === false;
}

/** Jours sans l'exercice après lesquels on se situe à nouveau. */
const RESTART_DAYS = 14;
/** Jours entre deux essais au critère. */
const TRIAL_DAYS = 7;
/** Sessions à réussir après un échec avant de remonter. */
const HOLD_SESSIONS = 3;
/** Crans gagnés ou perdus selon le retour. */
const INCREMENTS: Record<Feedback, number> = { easy: 2, good: 1, failure: -1 };

/** D'où vient l'objectif. */
export interface Objective {
	target: number;
	/** Première série, retour de la dernière session, ou objectif gardé après un échec (`hold`). */
	reason: 'first' | Feedback | 'hold';
	/** Écart avec l'objectif de la dernière session. */
	change: number;
	/** Sessions encore à réussir avant de remonter, après un échec. */
	holdLeft: number;
}

/** Séries d'une session, normale ou légère. */
export interface SessionSets {
	/** Série qui précède les autres : se situer, ou tenter le critère, ce qu'on peut refuser. */
	opening: 'situate' | 'trial' | null;
	/** Séries à l'objectif, si l'on ne tente pas le critère. */
	count: number;
}

export interface Dosage {
	/** `null` tant qu'on ne s'est pas situé. */
	objective: Objective | null;
	normal: SessionSets;
	/** Pour la figure seulement : deux fois moins de séries, et jamais d'essai au critère. */
	light: SessionSets;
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

/** Vrai si les deux dernières sessions de `results` n'ont que des séries à 0. */
function endsWithTwoZeroSessions(results: readonly SessionResult[]): boolean {
	const lastHeld = results.findLastIndex(({ sets }) => sets.some((value) => value > 0));
	const held = results[lastHeld];
	const zeros = new Set(results.slice(lastHeld + 1).map(groupOf));
	if (held) zeros.delete(groupOf(held));
	return zeros.size >= 2;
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
 * Résultats depuis le dernier nouveau départ : une longue pause, ou deux sessions de suite à 0.
 * Vide s'il est pour cette session.
 */
function sinceRestart(results: readonly SessionResult[], at: SessionAt): SessionResult[] {
	const recent = sincePause(results, at.today);
	let start = 0;
	for (const [index, result] of recent.entries()) {
		const previous = recent[index - 1];
		const isNew = !previous || groupOf(previous) !== groupOf(result);
		if (isNew && endsWithTwoZeroSessions(recent.slice(0, index))) start = index;
	}
	const last = recent.at(-1);
	if (last && !isIn(last, at) && endsWithTwoZeroSessions(recent)) return [];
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
	for (const { target, outcome } of done) {
		// L'arbre ou un résultat a pu changer entre-temps : l'objectif à tenir n'est plus celui-là.
		const waited: number = next?.target === target ? next.holdLeft : 0;
		const held = outcome === 'good' && waited > 1;
		const holdLeft = outcome === 'failure' ? HOLD_SESSIONS : held ? waited - 1 : 0;
		const moved = target + (held ? 0 : INCREMENTS[outcome]) * step.increment;
		const bounded = Math.min(step.criterion, Math.max(1, moved));
		next = {
			target: bounded,
			reason: held ? 'hold' : outcome,
			change: bounded - target,
			holdLeft
		};
	}
	return next;
}

/**
 * Objectif de la session. On part de la dernière session qui compte ; à défaut, de la première
 * série du dernier résultat noté hors session (pour se situer, ou sur la fiche de l'exercice) ; à
 * défaut, on se situe.
 */
function objectiveOf(step: Step, recent: readonly SessionResult[]): Objective | null {
	const start = recent.findLast(({ session }) => session === null)?.sets[0];
	return (
		nextObjective(step, attempts(recent)) ??
		(start === undefined ? null : firstObjective(step, start))
	);
}

/** Vrai si les séries de la session sont faites, ou interrompues : un essai seul ne compte pas. */
export function isOver(step: Step, results: readonly SessionResult[], at: SessionAt): boolean {
	const objective = objectiveOf(step, sinceRestart(results, at));
	// À l'objectif du critère, il n'y a pas d'essai : une série seule a été interrompue.
	const mayTry = objective?.target !== step.criterion;
	return results.some(
		(result) => isIn(result, at) && result.session !== null && !(mayTry && isTrial(step, result))
	);
}

/** Dosage de `step` pour cette session, d'après les résultats de son exercice. */
export function doseStep(step: Step, results: readonly SessionResult[], at: SessionAt): Dosage {
	const recent = sinceRestart(results, at);
	const done = attempts(recent);
	const objective = objectiveOf(step, recent);

	// La série d'ouverture compte comme la première des séries, qu'elle soit faite ou à faire. Un essai
	// à venir ne compte pas : on peut le refuser.
	const own = recent.filter((result) => isIn(result, at));
	const opened =
		own.some((result) => isTrial(step, result)) || (done.length === 0 && own.length > 0);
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
	const trial = !opened && isTrialDue(step, objective.target, results, at.today);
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

/** Deux sessions de suite à 0, ou plus : l'étape est trop dure pour l'instant, et on se resitue. */
export function isTooHard(results: readonly SessionResult[], today: string): boolean {
	return endsWithTwoZeroSessions(sincePause(results, today));
}

export type LightReason = 'failure' | 'two-sessions' | 'rest';

/**
 * Raison de proposer une session légère, d'après les sessions d'avant : un échec à la dernière,
 * deux sessions normales d'affilée, ou une séance dure de la même zone la veille ou le jour même.
 * Un échec en session légère ne compte pas, sinon on pourrait y rester sans fin. La récupération
 * demande du temps : la dernière doit dater d'hier au plus, et celle d'avant d'avant-hier au plus.
 *
 * @param results ceux des figures seulement : un exercice de renforcement n'en propose pas
 * @param sharesZone vrai pour un exercice qui fatigue une zone de la figure à venir
 */
export function lightReason(
	results: readonly SessionResult[],
	at: SessionAt,
	sharesZone: (exerciseId: string) => boolean
): LightReason | null {
	const before = results.filter((result) => result.sessionId !== null && !isIn(result, at));
	const [previous, last] = [undefined, ...Map.groupBy(before, groupOf).values()].slice(-2);
	const isRecent = (session: SessionResult[] | undefined, days: number) =>
		session?.some(({ date }) => date >= addDays(at.today, -days)) ?? false;
	if (!last || !isRecent(last, 1)) return null;
	if (attempts(last).some(({ outcome }) => outcome === 'failure')) return 'failure';

	const isNormal = (session: SessionResult[] | undefined) => session?.some(isHard) ?? false;
	if (isNormal(last) && isNormal(previous) && isRecent(previous, 2)) return 'two-sessions';

	const yesterday = addDays(at.today, -1);
	const isTiring = (result: SessionResult) =>
		isHard(result) && result.date >= yesterday && sharesZone(result.exerciseId);
	return before.some(isTiring) ? 'rest' : null;
}
