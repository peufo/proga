import { catalog } from '#lib/server/catalog/index.js';
import { calendarDate } from '#lib/server/domain/index.js';
import { resultView, setsFirstObjective, type ResultView } from '#lib/server/web/exercises.js';
import { progress, results } from '#lib/server/web/services.js';

export interface ExerciseHistory {
	results: ResultView[];
	/** La session partira de la première série notée. */
	setsFirstObjective: boolean;
}

/** Ce que les résultats changent à la fiche : lu à l'ouverture, et rendu par chaque envoi. */
export async function historyOf(owner: string, exerciseId: string): Promise<ExerciseHistory> {
	const [own, overview] = await Promise.all([
		results.list(owner, { exerciseId }),
		progress.overview(owner)
	]);
	return {
		results: own.map((result) => resultView(catalog, result)),
		setsFirstObjective: setsFirstObjective(
			catalog,
			exerciseId,
			overview,
			own,
			calendarDate(new Date())
		)
	};
}
