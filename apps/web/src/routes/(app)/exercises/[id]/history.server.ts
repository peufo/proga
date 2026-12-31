import { catalog } from '#lib/server/catalog/index.js';
import {
	exerciseSteps,
	resultView,
	setsFirstObjective,
	type ExerciseStep,
	type ResultView
} from '#lib/server/web/exercises.js';
import { results, sessions } from '#lib/server/web/services.js';
import { possibleQueue } from '../../session/choices.js';

export interface ExerciseHistory {
	results: ResultView[];
	steps: ExerciseStep[];
	/** Jour de la lecture, à Zurich. */
	today: string;
	/** La session partira de la première série notée. */
	setsFirstObjective: boolean;
	/**
	 * Critère de l'étape de la figure que la session propose encore avec cet exercice, ou `null`. Pas
	 * le renforcement : ce qu'il en reste dépend de la durée choisie sur le téléphone. Le matériel est
	 * celui par défaut : l'ajustement du jour est aussi sur le téléphone.
	 */
	plannedCriterion: number | null;
}

/** Ce que les résultats changent à la fiche : lu à l'ouverture, et rendu par chaque envoi. */
export async function historyOf(owner: string, exerciseId: string): Promise<ExerciseHistory> {
	const [own, { progress, plan }] = await Promise.all([
		results.list(owner, { exerciseId }),
		sessions.today(owner)
	]);
	const planned = possibleQueue(plan.queue, plan.equipment).find(
		(exercise) => exercise.exerciseId === exerciseId && exercise.zone === null && !exercise.done
	);
	return {
		results: own.map((result) => resultView(catalog, result)),
		steps: exerciseSteps(catalog, exerciseId, progress),
		today: plan.today,
		setsFirstObjective: setsFirstObjective(catalog, exerciseId, progress, own, plan.today),
		plannedCriterion: planned?.criterion ?? null
	};
}
