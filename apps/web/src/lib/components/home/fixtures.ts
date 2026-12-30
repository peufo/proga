// Objectifs des specs de l'accueil.
import type { HomeGoal } from '#lib/server/web/home.js';

export const tuck: HomeGoal['current'][number] = {
	id: 'tuck-1',
	exerciseId: 'tuck',
	name: 'L-sit groupé',
	measure: 'seconds',
	thumbnail: null,
	criterion: 20,
	best: 11
};

export const goal: HomeGoal = {
	id: 'l-sit-3',
	name: 'L-sit',
	measure: 'seconds',
	thumbnail: null,
	criterion: 30,
	percent: 36,
	passed: 2,
	total: 7,
	current: [tuck],
	parts: [1, 1, 0.55, 0, 0, 0, 0]
};

export const reachedGoal: HomeGoal = {
	...goal,
	percent: 100,
	passed: 7,
	current: [],
	parts: [1, 1, 1, 1, 1, 1, 1]
};
