import { error } from '@sveltejs/kit';
import { catalog } from '#lib/server/catalog/index.js';
import { RESULT_DATE_MIN, SETS_MAX } from '#lib/server/domain/index.js';
import { exerciseView } from '#lib/server/web/exercises.js';
import { ownerOf } from '#lib/server/web/guards.js';
import { settings } from '#lib/server/web/services.js';
import type { PageServerLoad } from './$types';
import { historyOf } from './history.server.js';

export const load: PageServerLoad = async (event) => {
	const exercise = catalog.exercises.get(event.params.id);
	if (!exercise) error(404, 'Exercice introuvable');

	const owner = ownerOf(event);
	const [history, avatar] = await Promise.all([
		historyOf(owner, exercise.id),
		settings.avatarOf(owner)
	]);
	return {
		exercise: exerciseView(exercise),
		history,
		avatar,
		limits: { dateMin: RESULT_DATE_MIN, sets: SETS_MAX }
	};
};
