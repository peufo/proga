// Règles de progression (doc/story/sport.md, « Modèle »), calculées et jamais enregistrées. Une
// étape inconnue (objectif, acquis) ou un exercice inconnu (résultat) est ignoré.
import type { Catalog } from '../../catalog/catalog';
import type { Step } from '../../catalog/schema';
import type { Result } from '../results/types';
import { trainingCalendar, trainingStreak, type TrainingDay } from './streak';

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
	/**
	 * Meilleure série divisée par le critère, de 0 à 1 ; 1 si l'étape est franchie. Un palier contient
	 * ceux d'avant : seul le premier à franchir d'un exercice se remplit, les suivants restent à 0.
	 */
	progress: number;
	/** Date de l'acquis déclaré, `null` sans déclaration. */
	declaredOn: string | null;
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
	for (const { exerciseId, sets } of results) {
		best.set(exerciseId, Math.max(best.get(exerciseId) ?? 0, ...sets));
	}
	return best;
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
	const open = [...steps.values()].filter(({ id }) => !passed.has(id));
	const partOf = (step: Step) => {
		if (passed.has(step.id)) return 1;
		const waits = open.some(
			({ exercise, criterion }) => exercise === step.exercise && criterion < step.criterion
		);
		return waits ? 0 : bestOf(step) / step.criterion;
	};
	return new Map(
		[...steps.values()].map((step) => [
			step.id,
			{
				status: statusOf(step),
				best: bestOf(step),
				progress: partOf(step),
				declaredOn: declared.get(step.id) ?? null
			}
		])
	);
}

/** Avancement sur le chemin, au plus `path.length`. */
export function pathProgress(path: readonly Step[], states: Map<string, StepState>): number {
	return path.reduce((sum, step) => sum + (states.get(step.id)?.progress ?? 0), 0);
}

/** Un objectif et son chemin. */
export interface GoalPath {
	goal: Step;
	/** L'objectif et tout ce qui y mène, chaque étape après ses prérequis. */
	path: Step[];
	/** Étapes en cours du chemin ; vide une fois l'objectif atteint. */
	current: Step[];
}

/** Vrai tant que l'objectif n'est pas atteint : il a alors une étape en cours. */
export const isOpen = ({ current }: GoalPath) => current.length > 0;

/** Le chemin de l'étape `goalId`, ou `null` si elle a disparu de l'arbre. */
export function goalPath(
	steps: Steps,
	goalId: string,
	states: ReadonlyMap<string, StepState>
): GoalPath | null {
	const goal = steps.get(goalId);
	if (!goal) return null;
	const path = pathTo(steps, goalId);
	return { goal, path, current: path.filter(({ id }) => states.get(id)?.status === 'current') };
}

export interface Progress {
	/** Dans l'ordre où ils ont été ajoutés, sans ceux dont l'étape a disparu de l'arbre. */
	goals: GoalPath[];
	/** État de toutes les étapes de l'arbre, par identifiant. */
	states: Map<string, StepState>;
	/** Date de chaque acquis déclaré, par étape. */
	declared: DeclaredSteps;
	/** Suite de jours. */
	streak: number;
	/** L'année écoulée, jour par jour, d'un lundi à aujourd'hui. */
	calendar: TrainingDay[];
}

/** Ce que disent les résultats, les étapes visées et les acquis déclarés. */
export function progressOf(
	steps: Steps,
	{
		goalIds,
		results,
		declared
	}: { goalIds: readonly string[]; results: readonly DatedSets[]; declared: DeclaredSteps },
	today: string
): Progress {
	const states = stepStates(steps, bestSets(results), declared);
	const days = results.map((result) => result.date);
	return {
		goals: goalIds.flatMap((id) => goalPath(steps, id, states) ?? []),
		states,
		declared,
		streak: trainingStreak(days, today),
		calendar: trainingCalendar(results, today, CALENDAR_WEEKS)
	};
}
