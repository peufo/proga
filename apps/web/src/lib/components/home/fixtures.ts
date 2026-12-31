// Objectifs des specs de l'accueil.
import type { HomeGoal } from '#lib/server/web/home.js';
import type { PathPart } from '#lib/server/web/path-bar.js';

export const tuck: HomeGoal['current'][number] = {
	id: 'tuck-1',
	exerciseId: 'tuck',
	name: 'L-sit groupé',
	measure: 'seconds',
	thumbnail: null,
	criterion: 20,
	best: 11,
	progress: 0.55
};

/** Des étapes à la suite, une par part remplie. */
export const pathParts = (...progress: number[]): PathPart[] =>
	progress.map((part, index) => ({
		id: `step-${index + 1}`,
		from: index + 1,
		to: index + 2,
		lane: 1,
		progress: part,
		joinsPrevious: false,
		joinsNext: false
	}));

/** La deuxième branche du chemin, le long des deux premières étapes. */
const branch: PathPart = {
	id: 'lift-1',
	from: 1,
	to: 3,
	lane: 2,
	progress: 1,
	joinsPrevious: false,
	joinsNext: false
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
	parts: [...pathParts(1, 0.55, 0, 0, 0, 0), branch]
};

export const reachedGoal: HomeGoal = {
	...goal,
	percent: 100,
	passed: 7,
	current: [],
	parts: [...pathParts(1, 1, 1, 1, 1, 1), branch]
};
