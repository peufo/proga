import { assert, describe, expect, it } from 'vitest';
import { buildCatalog, type Catalog } from '#lib/server/catalog/catalog.js';
import { catalog } from '#lib/server/catalog/index.js';
import type { Domain } from '#lib/server/catalog/schema.js';
import { pathTo, stepStates } from '#lib/server/domain/index.js';
import { placeSteps, treeView } from './tree';

/** Étapes d'un arbre fictif, chacune sur son propre exercice, à 10 s. */
type Steps = Record<string, { domain?: Domain; requires?: string[]; reinforcedBy?: string[] }>;

function catalogOf(steps: Steps): Catalog {
	const entries = Object.entries(steps);
	return buildCatalog(
		Object.fromEntries(
			entries.map(([id, { domain = 'core' }]) => [
				id,
				{
					name: id,
					domain,
					zone: 'abs',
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
			steps: entries.map(([id, { requires = [], reinforcedBy }]) => ({
				id,
				exercise: id,
				criterion: 10,
				requires,
				reinforcedBy,
				sets: 3,
				rest: 60,
				increment: 1,
				sources: [],
				estimated: ['criterion', 'requires', 'sets', 'rest', 'increment']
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
	it('puts the l-sit path on the top line, and its second start below', () => {
		expect(cellsOf(catalog)).toMatchObject({
			'foot-supported-l-sit-1': '1:0',
			'tuck-l-sit-1': '2:0',
			'one-leg-l-sit-1': '3:0',
			'l-sit-1': '4:0',
			'l-sit-2': '5:0',
			'l-sit-3': '6:0',
			'seated-leg-lift-1': '1:1'
		});
		expect(placeSteps(catalog).categories.map(({ domain }) => domain)).toEqual([
			'core',
			'push',
			'balance'
		]);
	});

	it('puts a step right after the furthest one it requires, whatever the file order', () => {
		const cells = cellsOf(
			catalogOf({
				last: { requires: ['first', 'middle'] },
				middle: { requires: ['first'] },
				first: {}
			})
		);
		expect(cells).toEqual({ first: '1:0', middle: '2:0', last: '3:0' });
	});

	it('keeps the longest progression on the line, and forks just below', () => {
		const cells = cellsOf(
			catalogOf({
				start: {},
				other: {},
				short: { requires: ['start'] },
				long: { requires: ['start'] },
				longer: { requires: ['long'] }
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
			push: { domain: 'push' },
			pull: { domain: 'pull' },
			hold: { domain: 'core' },
			figure: { domain: 'push', requires: ['pull', 'hold'] }
		});
		expect(cellsOf(tree)).toEqual({ pull: '1:0', hold: '1:1', push: '1:2', figure: '2:3' });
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
				requires: requires.map((n) => `s${n}`)
			};
		}
		const cells = Object.values(cellsOf(catalogOf(steps)));
		expect(new Set(cells).size).toBe(40);
	});
});

describe('a reinforcing step', () => {
	it('changes neither the grid, nor the path, nor what is passed', () => {
		const steps = { a: {}, b: { requires: ['a'] }, extra: {} };
		const plain = catalogOf(steps);
		const reinforced = catalogOf({ ...steps, b: { requires: ['a'], reinforcedBy: ['extra'] } });
		const statesOf = (tree: Catalog) => stepStates(tree.steps, new Map([['b', 10]]), new Map());

		expect(placeSteps(reinforced)).toEqual(placeSteps(plain));
		expect(pathTo(reinforced.steps, 'b').map(({ id }) => id)).toEqual(['a', 'b']);
		expect(statesOf(reinforced)).toEqual(statesOf(plain));
		expect(statesOf(reinforced).get('extra')?.status).toBe('current');
	});
});

describe('treeView', () => {
	it('gives each step the thumbnail of its exercise', () => {
		const states = stepStates(catalog.steps, new Map(), new Map());
		const { steps } = treeView(catalog, placeSteps(catalog), { goal: null, path: [], states });
		const drawn = steps.filter(({ thumbnail }) => thumbnail).map(({ exerciseId }) => exerciseId);
		expect(drawn).toEqual([
			...['l-sit', 'l-sit', 'l-sit'],
			'push-up',
			...['handstand', 'handstand', 'handstand']
		]);
	});

	/** a → b → c → d, et e → f à part, plus bas dans la grille. */
	const chain = catalogOf({
		e: { domain: 'legs' },
		f: { domain: 'legs', requires: ['e'] },
		a: {},
		b: { requires: ['a'] },
		c: { requires: ['b'] },
		d: { requires: ['c'] }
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
		// `f`, en cours plus à droite, n'est pas sur le chemin.
		expect(view({ goal: 'd', best: { e: 10 } }).focusId).toBe('a');
		expect(view({ goal: 'b', best: { b: 10 } }).focusId).toBe('b');
	});

	it('opens on the furthest current step of the tree without a goal', () => {
		expect(view({ best: { e: 10 } }).focusId).toBe('f');
		expect(view({ declared: ['d', 'f'] }).focusId).toBe(null);
	});

	it('opens on the top line when two current steps are as far', () => {
		expect(view().focusId).toBe('a');
	});

	it('marks the links still ahead on the way to the goal', () => {
		expect(view({ goal: 'c', best: { b: 10 } }).links).toEqual([
			{ from: 'a', to: 'b', ahead: false },
			{ from: 'b', to: 'c', ahead: true },
			{ from: 'c', to: 'd', ahead: false },
			{ from: 'e', to: 'f', ahead: false }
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
