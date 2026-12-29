import { buildCatalog } from '../catalog/catalog';

const exercise = {
	name: 'Exercice',
	domain: 'core',
	secondaryDomains: [],
	measure: 'seconds',
	muscles: ['abdominaux'],
	cues: ['Bras tendus'],
	sources: [],
	estimated: ['muscles', 'cues']
};

/**
 * Petit catalogue pour tester les règles, sans dépendre du vrai contenu. `hold-1` puis `hold-2`
 * portent sur le même exercice ; `figure` demande `hold-2` et `balance`.
 *
 *     hang ── hold-1 ── hold-2 ─┬─ figure
 *                      balance ─┘
 *     stretch
 *
 * `old` est retiré de la banque.
 */
export const testCatalog = buildCatalog(
	{
		hang: exercise,
		hold: exercise,
		balance: exercise,
		figure: exercise,
		stretch: exercise,
		old: { ...exercise, retired: true }
	},
	{
		steps: [
			step('figure', 'figure', 5, ['hold-2', 'balance']),
			step('hang', 'hang', 10),
			step('hold-1', 'hold', 10, ['hang']),
			step('hold-2', 'hold', 20, ['hold-1']),
			step('balance', 'balance', 30),
			step('stretch', 'stretch', 60)
		]
	}
);

function step(id: string, exercise: string, criterion: number, requires: string[] = []) {
	return {
		id,
		exercise,
		criterion,
		requires,
		difficulty: 3,
		sets: 4,
		rest: 90,
		increment: 1,
		sources: [],
		estimated: ['criterion', 'difficulty', 'requires', 'sets', 'rest', 'increment']
	};
}
