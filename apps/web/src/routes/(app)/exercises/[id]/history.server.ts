import { catalog } from '#lib/server/catalog/index.js';
import {
	exerciseSteps,
	resultView,
	setsFirstObjective,
	type ExerciseStep,
	type ResultView
} from '#lib/server/web/exercises.js';
import { results, sessions } from '#lib/server/web/services.js';

export interface ExerciseHistory {
	results: ResultView[];
	steps: ExerciseStep[];
	/** Jour de la lecture, à Zurich. */
	today: string;
	/** La session partira de la première série notée. */
	setsFirstObjective: boolean;
	/** Critère de l'étape que la session propose encore aujourd'hui avec cet exercice, ou `null`. */
	plannedCriterion: number | null;
}

/** Ce que les résultats changent à la fiche : lu à l'ouverture, et rendu par chaque envoi. */
export async function historyOf(owner: string, exerciseId: string): Promise<ExerciseHistory> {
	const [own, { progress, plan }] = await Promise.all([
		results.list(owner, { exerciseId }),
		sessions.today(owner)
	]);
	const planned = plan.exercises.find((exercise) => exercise.exerciseId === exerciseId);
	return {
		results: own.map((result) => resultView(catalog, result)),
		steps: exerciseSteps(catalog, exerciseId, progress),
		today: plan.today,
		setsFirstObjective: setsFirstObjective(catalog, exerciseId, progress, own, plan.today),
		plannedCriterion: planned?.criterion ?? null
	};
}
