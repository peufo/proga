import { assert, describe, expect, it } from 'vitest';
import { buildCatalog, type Catalog } from '#lib/server/catalog/catalog.js';
import { catalog } from '#lib/server/catalog/index.js';
import type { Domain } from '#lib/server/catalog/schema.js';
import { goalPath, pathTo, progressOf, stepStates } from '#lib/server/domain/index.js';
import { treeView } from './tree';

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

describe('a reinforcing step', () => {
	it('changes neither the path, nor what is passed', () => {
		const steps = { a: {}, b: { requires: ['a'] }, extra: {} };
		const plain = catalogOf(steps);
		const reinforced = catalogOf({ ...steps, b: { requires: ['a'], reinforcedBy: ['extra'] } });
		const statesOf = (tree: Catalog) => stepStates(tree.steps, new Map([['b', 10]]), new Map());

		expect(pathTo(reinforced.steps, 'b').map(({ id }) => id)).toEqual(['a', 'b']);
		expect(statesOf(reinforced)).toEqual(statesOf(plain));
		expect(statesOf(reinforced).get('extra')?.status).toBe('current');
	});
});

describe('treeView', () => {
	it('gives each step the thumbnail of its exercise', () => {
		const states = stepStates(catalog.steps, new Map(), new Map());
		const { steps } = treeView(catalog, { goals: [], states });
		for (const { exerciseId, thumbnail } of steps) {
			expect(thumbnail).toBe(catalog.exercises.get(exerciseId)?.thumbnail);
		}
		expect(steps.find(({ exerciseId }) => exerciseId === 'l-sit')?.thumbnail).toMatchObject({
			line: 7
		});
	});

	/** e → f, et a → b → c → d à part. */
	const chain = catalogOf({
		e: { domain: 'legs' },
		f: { domain: 'legs', requires: ['e'] },
		a: {},
		b: { requires: ['a'] },
		c: { requires: ['b'] },
		d: { requires: ['c'] }
	});

	function view(
		progress: { best?: Record<string, number>; declared?: string[]; goals?: string[] } = {}
	) {
		const { steps } = chain;
		const declared = new Map((progress.declared ?? []).map((id) => [id, '2026-12-01']));
		const states = stepStates(steps, new Map(Object.entries(progress.best ?? {})), declared);
		const goals = (progress.goals ?? []).flatMap((id) => goalPath(steps, id, states) ?? []);
		return treeView(chain, { goals, states });
	}

	function stepOf(tree: ReturnType<typeof view>, id: string) {
		const step = tree.steps.find((step) => step.id === id);
		assert.exists(step);
		return step;
	}

	it('marks the links still ahead on the way to the goal', () => {
		expect(view({ goals: ['c'], best: { b: 10 } }).links).toEqual([
			{ from: 'e', to: 'f', ahead: false },
			{ from: 'a', to: 'b', ahead: false },
			{ from: 'b', to: 'c', ahead: true },
			{ from: 'c', to: 'd', ahead: false }
		]);
	});

	it('marks the paths of all the goals', () => {
		const tree = view({ goals: ['f', 'b', 'ghost'] });
		expect(tree.goalIds).toEqual(['f', 'b']);
		expect(tree.links.filter(({ ahead }) => ahead).map(({ to }) => to)).toEqual(['f', 'b']);
	});

	it('tells the reinforcement from what leads to a skill', () => {
		const tree = catalogOf({
			start: {},
			figure: { requires: ['start'], reinforcedBy: ['helper'] },
			first: {},
			helper: { requires: ['first'] },
			alone: {}
		});
		const partsOf = (...goalIds: string[]) => {
			const read = { goalIds, results: [], declared: new Map() };
			const { steps } = treeView(tree, progressOf(tree.steps, read, '2026-12-29'));
			return steps.map(({ reinforcement, forGoal }) => [reinforcement, forGoal]);
		};
		expect(partsOf('figure')).toEqual([
			[false, 'path'],
			[false, 'path'],
			[true, 'reinforcement'],
			[true, 'reinforcement'],
			[true, null]
		]);
		// Le chemin d'un objectif passe avant ce qui en renforce un autre.
		expect(partsOf('figure', 'first').map(([, forGoal]) => forGoal)).toEqual([
			'path',
			'path',
			'path',
			'reinforcement',
			null
		]);
		expect(partsOf().every(([, forGoal]) => forGoal === null)).toBe(true);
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
