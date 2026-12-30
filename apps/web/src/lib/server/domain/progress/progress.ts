// Règles de progression (doc/story/sport.md, « Modèle »), calculées et jamais enregistrées. Une
// étape inconnue (objectif, acquis) ou un exercice inconnu (résultat) est ignoré.
import type { Catalog } from '../../catalog/catalog';
import type { Step } from '../../catalog/schema';
import type { Result } from '../results/types';
import { addDays, mondayOf } from '../time';
import {
	lastTrained,
	trainingCalendar,
	trainingStreak,
	type LastTrained,
	type TrainingDay
} from './streak';

type Steps = Catalog['steps'];

/** Semaines du calendrier : la semaine en cours et l'année qui la précède. */
const CALENDAR_WEEKS = 53;

/** Ce que les règles lisent d'un résultat. */
export type DatedSets = Pick<Result, 'exerciseId' | 'date' | 'sets'>;

/** Meilleure série de chaque exercice, par identifiant. */
export type BestSets = ReadonlyMap<string, number>;

/** Date de déclaration de chaque acquis, par étape. */
export type DeclaredSteps = ReadonlyMap<string, string>;

export interface StepState {
	/** Franchie, en cours (tout ce qu'elle demande est franchi) ou plus tard. */
	status: 'passed' | 'current' | 'later';
	/** Meilleure série de l'exercice, 0 sans résultat. */
	best: number;
	/** Meilleure série divisée par le critère, de 0 à 1 ; 1 si l'étape est franchie. */
	progress: number;
	/** Date de l'acquis déclaré, `null` sans déclaration. */
	declaredOn: string | null;
}

export interface CurvePoint {
	/** Lundi de la semaine, `AAAA-MM-JJ`. */
	week: string;
	/** Somme de l'avancement des étapes du chemin. */
	value: number;
}

/** Ajoute à `found` l'étape `id` et tout ce qu'elle demande, chaque étape après ses prérequis. */
function collect(steps: Steps, id: string, found: Map<string, Step>) {
	const step = steps.get(id);
	if (!step || found.has(id)) return;
	for (const required of step.requires) collect(steps, required, found);
	found.set(id, step);
}

/** Chemin : l'étape visée et toutes celles qui y mènent, chacune après ses prérequis. */
export function pathTo(steps: Steps, goalId: string): Step[] {
	const path = new Map<string, Step>();
	collect(steps, goalId, path);
	return [...path.values()];
}

export function bestSets(results: readonly DatedSets[]): BestSets {
	const best = new Map<string, number>();
	for (const result of results) keepBest(best, result);
	return best;
}

function keepBest(best: Map<string, number>, { exerciseId, sets }: DatedSets) {
	best.set(exerciseId, Math.max(best.get(exerciseId) ?? 0, ...sets));
}

/** État de chaque étape de l'arbre. */
export function stepStates(
	steps: Steps,
	best: BestSets,
	declared: DeclaredSteps
): Map<string, StepState> {
	const bestOf = (step: Step) => best.get(step.exercise) ?? 0;
	// Une étape franchie, par une série ou par déclaration, franchit tout ce qu'elle demande.
	const passed = new Map<string, Step>();
	for (const step of steps.values()) {
		if (declared.has(step.id) || bestOf(step) >= step.criterion) collect(steps, step.id, passed);
	}

	const statusOf = (step: Step) => {
		if (passed.has(step.id)) return 'passed';
		return step.requires.every((id) => passed.has(id)) ? 'current' : 'later';
	};
	return new Map(
		[...steps.values()].map((step) => [
			step.id,
			{
				status: statusOf(step),
				best: bestOf(step),
				progress: passed.has(step.id) ? 1 : bestOf(step) / step.criterion,
				declaredOn: declared.get(step.id) ?? null
			}
		])
	);
}

/** Avancement sur le chemin, au plus `path.length`. */
export function pathProgress(path: readonly Step[], states: Map<string, StepState>): number {
	return path.reduce((sum, step) => sum + (states.get(step.id)?.progress ?? 0), 0);
}

/**
 * Avancement sur le chemin, semaine par semaine jusqu'à celle de `today`, avec les résultats
 * connus à la fin de chacune. Un acquis déclaré compte dès le début : la courbe ne redescend pas.
 * Elle commence la semaine d'avant le premier gain, et reste vide sans aucun gain.
 */
export function progressCurve(
	steps: Steps,
	path: readonly Step[],
	results: readonly DatedSets[],
	declared: DeclaredSteps,
	today: string
): CurvePoint[] {
	const sorted = results.toSorted((a, b) => a.date.localeCompare(b.date));
	const [first] = sorted;
	if (path.length === 0 || !first) return [];

	const best = new Map<string, number>();
	const remaining = sorted.values();
	let next = remaining.next();
	const points: CurvePoint[] = [];
	for (let week = addDays(mondayOf(first.date), -7); week <= today; week = addDays(week, 7)) {
		const nextWeek = addDays(week, 7);
		for (; !next.done && next.value.date < nextWeek; next = remaining.next()) {
			keepBest(best, next.value);
		}
		const states = stepStates(steps, best, declared);
		points.push({ week, value: pathProgress(path, states) });
	}

	const start = points[0]?.value ?? 0;
	const firstGain = points.findIndex(({ value }) => value > start);
	return firstGain === -1 ? [] : points.slice(firstGain - 1);
}

export interface Progress {
	/** `null` sans objectif choisi, ou si l'étape visée a disparu de l'arbre. */
	goal: Step | null;
	/** L'objectif et tout ce qui y mène, chaque étape après ses prérequis ; vide sans objectif. */
	path: Step[];
	/** Étapes en cours du chemin. */
	current: Step[];
	/** État de toutes les étapes de l'arbre, par identifiant. */
	states: Map<string, StepState>;
	/** Date de chaque acquis déclaré, par étape. */
	declared: DeclaredSteps;
	/** Avancement sur le chemin, au plus `path.length`. */
	curve: CurvePoint[];
	/** Suite de jours. */
	streak: number;
	lastTrained: LastTrained;
	/** L'année écoulée, jour par jour, d'un lundi à aujourd'hui. */
	calendar: TrainingDay[];
}

/** Ce que disent les résultats, l'étape visée et les acquis déclarés. */
export function progressOf(
	steps: Steps,
	{
		goalId,
		results,
		declared
	}: { goalId: string | null; results: readonly DatedSets[]; declared: DeclaredSteps },
	today: string
): Progress {
	const goal = (goalId !== null && steps.get(goalId)) || null;
	const path = goal ? pathTo(steps, goal.id) : [];
	const states = stepStates(steps, bestSets(results), declared);
	const days = results.map((result) => result.date);
	return {
		goal,
		path,
		current: path.filter((step) => states.get(step.id)?.status === 'current'),
		states,
		declared,
		curve: progressCurve(steps, path, results, declared, today),
		streak: trainingStreak(days, today),
		lastTrained: lastTrained(days, today),
		calendar: trainingCalendar(results, today, CALENDAR_WEEKS)
	};
}
