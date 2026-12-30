import { error } from '@sveltejs/kit';
import { catalog } from '#lib/server/catalog/index.js';
import { RESULT_DATE_MIN, SETS_MAX } from '#lib/server/domain/index.js';
import { exerciseView } from '#lib/server/web/exercises.js';
import { ownerOf } from '#lib/server/web/guards.js';
import type { PageServerLoad } from './$types';
import { historyOf } from './history.server.js';

export const load: PageServerLoad = async (event) => {
	const exercise = catalog.exercises.get(event.params.id);
	if (!exercise) error(404, 'Exercice introuvable');

	return {
		exercise: exerciseView(exercise),
		history: await historyOf(ownerOf(event), exercise.id),
		limits: { dateMin: RESULT_DATE_MIN, sets: SETS_MAX }
	};
};
