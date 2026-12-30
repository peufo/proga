import { error } from '@sveltejs/kit';
import { catalog } from '#lib/server/catalog/index.js';
import { calendarDate, RESULT_DATE_MIN, SETS_MAX } from '#lib/server/domain/index.js';
import { exerciseView, resultView, setsFirstObjective } from '#lib/server/web/exercises.js';
import { ownerOf } from '#lib/server/web/guards.js';
import { progress, results } from '#lib/server/web/services.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const exercise = catalog.exercises.get(event.params.id);
	if (!exercise) error(404, 'Exercice introuvable');

	const owner = ownerOf(event);
	const [own, overview] = await Promise.all([
		results.list(owner, { exerciseId: exercise.id }),
		progress.overview(owner)
	]);
	return {
		exercise: exerciseView(exercise),
		results: own.map((result) => resultView(catalog, result)),
		setsFirstObjective: setsFirstObjective(
			catalog,
			exercise.id,
			overview,
			own,
			calendarDate(new Date())
		),
		limits: { dateMin: RESULT_DATE_MIN, sets: SETS_MAX }
	};
};
