import { assert, describe, expect, it } from 'vitest';
import { buildCatalog, type Catalog } from '#lib/server/catalog/catalog.js';
import { catalog } from '#lib/server/catalog/index.js';
import type { Domain } from '#lib/server/catalog/schema.js';
import { pathTo, stepStates } from '#lib/server/domain/index.js';
import { placeSteps, treeView } from './tree';

/** Étapes d'un arbre fictif, chacune sur son propre exercice, à 10 s. */
type Steps = Record<string, { domain?: Domain; difficulty: number; requires?: string[] }>;

function catalogOf(steps: Steps): Catalog {
	const entries = Object.entries(steps);
	return buildCatalog(
		Object.fromEntries(
			entries.map(([id, { domain = 'core' }]) => [
				id,
				{
					name: id,
					domain,
					secondaryDomains: [],
					measure: 'seconds',
					muscles: ['abdominaux'],
					cues: ['Bras tendus'],
					sources: [],
					estimated: ['muscles', 'cues']
				}
			])
		),
		{
			steps: entries.map(([id, { difficulty, requires = [] }]) => ({
				id,
				exercise: id,
				criterion: 10,
				difficulty,
				requires,
				sets: 3,
				rest: 60,
				increment: 1,
				sources: [],
				estimated: ['criterion', 'difficulty', 'requires', 'sets', 'rest', 'increment']
			}))
		}
	);
}

/** Case de chaque étape, écrite « colonne:ligne ». */
function cellsOf(catalog: Catalog) {
	const { cells } = placeSteps(catalog);
	return Object.fromEntries([...cells].map(([id, { column, row }]) => [id, `${column}:${row}`]));
}

describe('placeSteps', () => {
	it('puts the l-sit path on one line, and its second start below', () => {
		expect(cellsOf(catalog)).toEqual({
			'foot-supported-l-sit-1': '1:0',
			'tuck-l-sit-1': '3:0',
			'one-leg-l-sit-1': '4:0',
			'l-sit-1': '5:0',
			'l-sit-2': '6:0',
			'l-sit-3': '7:0',
			'seated-leg-lift-1': '2:1'
		});
		expect(placeSteps(catalog).categories).toEqual([{ domain: 'core', rows: 2 }]);
	});

	it('pushes a step to the right of what it requires, whatever the file order', () => {
		const cells = cellsOf(
			catalogOf({
				last: { difficulty: 2, requires: ['middle'] },
				middle: { difficulty: 1, requires: ['first'] },
				first: { difficulty: 4 }
			})
		);
		expect(cells).toEqual({ first: '4:0', middle: '5:0', last: '6:0' });
	});

	it('keeps the longest progression on the line, and forks just below', () => {
		const cells = cellsOf(
			catalogOf({
				start: { difficulty: 1 },
				other: { difficulty: 1 },
				short: { difficulty: 2, requires: ['start'] },
				long: { difficulty: 2, requires: ['start'] },
				longer: { difficulty: 3, requires: ['long'] }
			})
		);
		expect(cells).toEqual({
			start: '1:0',
			long: '2:0',
			longer: '3:0',
			short: '2:1',
			other: '1:2'
		});
	});

	it('opens a line for a step that only requires another category', () => {
		const tree = catalogOf({
			push: { domain: 'push', difficulty: 2 },
			pull: { domain: 'pull', difficulty: 1 },
			hold: { domain: 'core', difficulty: 1 },
			figure: { domain: 'push', difficulty: 3, requires: ['pull', 'hold'] }
		});
		expect(cellsOf(tree)).toEqual({ pull: '1:0', hold: '1:1', push: '2:2', figure: '3:3' });
		expect(placeSteps(tree).categories).toEqual([
			{ domain: 'pull', rows: 1 },
			{ domain: 'core', rows: 1 },
			{ domain: 'push', rows: 2 }
		]);
	});

	it('never puts two steps in the same place', () => {
		const steps: Steps = {};
		for (let index = 0; index < 40; index++) {
			// Les liens ne vont que vers des étapes précédentes : pas de boucle.
			const requires = [index - 3, index - 7].filter((n) => n >= 0 && (index * 5 + n) % 3 > 0);
			steps[`s${index}`] = {
				domain: (['pull', 'core', 'push'] as const)[index % 3],
				difficulty: 1 + (index % 10),
				requires: requires.map((n) => `s${n}`)
			};
		}
		const cells = Object.values(cellsOf(catalogOf(steps)));
		expect(new Set(cells).size).toBe(40);
	});
});

describe('treeView', () => {
	/** a → b → c → d, et e à part. */
	const chain = catalogOf({
		a: { difficulty: 1 },
		b: { difficulty: 2, requires: ['a'] },
		c: { difficulty: 3, requires: ['b'] },
		d: { difficulty: 4, requires: ['c'] },
		e: { difficulty: 6, domain: 'legs' }
	});

	function view(
		progress: { best?: Record<string, number>; declared?: string[]; goal?: string } = {}
	) {
		const { steps } = chain;
		const declared = new Map((progress.declared ?? []).map((id) => [id, '2026-12-01']));
		const states = stepStates(steps, new Map(Object.entries(progress.best ?? {})), declared);
		const goal = (progress.goal && steps.get(progress.goal)) || null;
		const path = goal ? pathTo(steps, goal.id) : [];
		return treeView(chain, placeSteps(chain), { goal, path, states });
	}

	function stepOf(tree: ReturnType<typeof view>, id: string) {
		const step = tree.steps.find((step) => step.id === id);
		assert.exists(step);
		return step;
	}

	it('opens on the furthest current step of the path, then on the goal', () => {
		expect(view({ goal: 'd', best: { a: 10 } }).focusId).toBe('b');
		expect(view({ goal: 'b', best: { b: 10 } }).focusId).toBe('b');
	});

	it('opens on the furthest current step of the tree without a goal', () => {
		expect(view().focusId).toBe('e');
		expect(view({ declared: ['d', 'e'] }).focusId).toBe(null);
	});

	it('marks the links still ahead on the way to the goal', () => {
		expect(view({ goal: 'c', best: { b: 10 } }).links).toEqual([
			{ from: 'a', to: 'b', ahead: false },
			{ from: 'b', to: 'c', ahead: true },
			{ from: 'c', to: 'd', ahead: false }
		]);
	});

	it('tells what declaring a step would also pass', () => {
		expect(stepOf(view({ best: { a: 10 } }), 'd').wouldPass).toEqual(['b', 'c']);
	});

	it('names the further step that passes one', () => {
		const tree = view({ best: { c: 12 } });
		expect(stepOf(tree, 'a').passedBy).toBe('c');
		expect(stepOf(tree, 'c').passedBy).toBe('c');
		expect(stepOf(tree, 'd').passedBy).toBe(null);
	});

	it('tells which steps are lost without a declaration', () => {
		const tree = view({ declared: ['c'], best: { a: 10 } });
		expect(stepOf(tree, 'c')).toMatchObject({ passedBy: null, wouldLose: ['b'] });
	});

	it('tells what keeps a step passed without its declaration', () => {
		expect(stepOf(view({ declared: ['b'], best: { b: 10 } }), 'b')).toMatchObject({
			passedBy: 'b',
			wouldLose: []
		});
		expect(stepOf(view({ declared: ['b', 'd'] }), 'b')).toMatchObject({
			passedBy: 'd',
			wouldLose: []
		});
	});
});
