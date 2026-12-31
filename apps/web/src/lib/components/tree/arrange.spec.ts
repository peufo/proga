import { describe, expect, it } from 'vitest';
import { catalog } from '#lib/server/catalog/index.js';
import { pathTo, progressOf } from '#lib/server/domain/index.js';
import { treeView, type TreeStep, type TreeView } from '#lib/server/web/tree.js';
import { arrange, DEFAULT_OPTIONS, OptionsStore, type PlacedStep } from './arrange';
import { placeSteps, type PlaceableStep } from './placement';

type Steps = Record<string, { requires?: string[]; reinforcement?: boolean }>;

const stepsOf = (steps: Steps): PlaceableStep[] =>
	Object.entries(steps).map(([id, { requires = [], reinforcement = true }]) => ({
		id,
		requires,
		reinforcement
	}));

/** Case de chaque étape, écrite « colonne:ligne ». */
const cellsOf = (steps: readonly PlaceableStep[]) =>
	Object.fromEntries(
		[...placeSteps(steps)].map(([id, { column, row }]) => [id, `${column}:${row}`])
	);

/** L'arbre versionné, avec `goalIds` pour objectifs. */
function realTree(...goalIds: string[]): TreeView {
	const read = { goalIds, results: [], declared: new Map() };
	return treeView(catalog, progressOf(catalog.steps, read, '2026-12-29'));
}

const sizeOf = (steps: readonly PlacedStep[]) => ({
	columns: Math.max(...steps.map(({ column }) => column)),
	rows: 1 + Math.max(...steps.map(({ row }) => row))
});

describe('placeSteps', () => {
	it('puts a step right after the furthest one it requires, whatever the file order', () => {
		const steps = stepsOf({
			last: { requires: ['first', 'middle'] },
			middle: { requires: ['first'] },
			first: {}
		});
		expect(cellsOf(steps)).toEqual({ first: '1:0', middle: '2:0', last: '3:0' });
	});

	it('keeps the longest progression on the line, and forks just below', () => {
		const steps = stepsOf({
			start: {},
			short: { requires: ['start'] },
			long: { requires: ['start'] },
			longer: { requires: ['long'] }
		});
		expect(cellsOf(steps)).toEqual({ start: '1:0', long: '2:0', longer: '3:0', short: '2:1' });
	});

	it('shares a line between two forks', () => {
		const steps = stepsOf({
			a: {},
			b: { requires: ['a'] },
			c: { requires: ['b'] },
			d: { requires: ['c'] },
			early: { requires: ['a'] },
			late: { requires: ['b'] }
		});
		expect(cellsOf(steps)).toMatchObject({ d: '4:0', early: '2:1', late: '3:1' });
	});

	it('fills the free places with the short progressions, without widening the grid', () => {
		const steps = stepsOf({
			alone: {},
			other: {},
			a: { reinforcement: false },
			b: { requires: ['a'], reinforcement: false },
			c: { requires: ['b'], reinforcement: false },
			d: { requires: ['c'], reinforcement: false },
			pair: {},
			pair2: { requires: ['pair'] }
		});
		expect(cellsOf(steps)).toEqual({
			...{ a: '1:0', b: '2:0', c: '3:0', d: '4:0' },
			...{ pair: '1:1', pair2: '2:1', alone: '3:1', other: '4:1' }
		});
	});

	it('keeps the figures on top, in the order of the file', () => {
		const steps = stepsOf({
			small: { reinforcement: false },
			big: {},
			big2: { requires: ['big'] },
			big3: { requires: ['big2'] },
			figure: { reinforcement: false },
			figure2: { requires: ['figure'], reinforcement: false }
		});
		expect(cellsOf(steps)).toMatchObject({ small: '1:0', figure: '2:0', big: '1:1' });
	});

	it('never puts two steps in the same place, and keeps each one after what it requires', () => {
		const steps: Steps = {};
		for (let index = 0; index < 60; index++) {
			// Les liens ne vont que vers des étapes précédentes : pas de boucle.
			const requires = [index - 3, index - 7].filter((n) => n >= 0 && (index * 5 + n) % 4 > 1);
			steps[`s${index}`] = { requires: requires.map((n) => `s${n}`), reinforcement: index % 3 > 0 };
		}
		const list = stepsOf(steps);
		const places = placeSteps(list);
		expect(new Set(Object.values(cellsOf(list))).size).toBe(60);
		for (const { id, requires } of list) {
			for (const before of requires) {
				expect(places.get(before)?.column).toBeLessThan(places.get(id)?.column ?? 0);
			}
		}
	});
});

describe('arrange', () => {
	it('fits the whole tree in 7 lines, each skill on its own', () => {
		const { steps } = arrange(realTree(), DEFAULT_OPTIONS);
		expect(steps).toHaveLength(catalog.steps.size);
		expect(sizeOf(steps)).toEqual({ columns: 7, rows: 7 });
		const rowsOf = (ids: string[]) =>
			new Set(steps.filter(({ id }) => ids.includes(id)).map(({ row }) => row));
		expect([
			...rowsOf(['foot-supported-l-sit-1', 'tuck-l-sit-1', 'one-leg-l-sit-1', 'l-sit-3'])
		]).toEqual([0]);
		expect(
			rowsOf(['pike-hold-1', 'back-to-wall-handstand-1', 'wall-handstand-balance-1', 'handstand-3'])
				.size
		).toBe(1);
	});

	it('leaves only the skills without the reinforcement', () => {
		const { steps, links } = arrange(realTree(), { reinforcement: false, goalOnly: false });
		expect(sizeOf(steps).rows).toBe(4);
		expect(steps.some(({ reinforcement }) => reinforcement)).toBe(false);
		const shown = new Set(steps.map(({ id }) => id));
		expect(links.every(({ from, to }) => shown.has(from) && shown.has(to))).toBe(true);
	});

	it('shows the goal alone, with or without what reinforces it', () => {
		const tree = realTree('handstand-3');
		const path = pathTo(catalog.steps, 'handstand-3').map(({ id }) => id);
		const idsOf = (reinforcement: boolean) =>
			arrange(tree, { reinforcement, goalOnly: true }).steps.map(({ id }) => id);
		expect(idsOf(false).toSorted()).toEqual(path.toSorted());
		expect(idsOf(true)).toEqual(expect.arrayContaining([...path, 'frog-stand-1', 'push-up-1']));
		expect(idsOf(true)).not.toContain('l-sit-1');
		expect(idsOf(true)).not.toContain('crunch-1');
	});

	it('keeps the paths of all the goals with the goal option', () => {
		const ids = arrange(realTree('handstand-1', 'l-sit-1'), {
			reinforcement: false,
			goalOnly: true
		}).steps.map(({ id }) => id);
		const paths = ['handstand-1', 'l-sit-1'].flatMap((id) => pathTo(catalog.steps, id));
		expect(ids.toSorted()).toEqual(paths.map(({ id }) => id).toSorted());
	});

	it('always shows the goal, even when it is a reinforcement', () => {
		const { steps } = arrange(realTree('push-up-1'), { reinforcement: false, goalOnly: false });
		expect(steps.map(({ id }) => id)).toEqual(
			expect.arrayContaining(['incline-push-up-1', 'push-up-1', 'l-sit-3'])
		);
		expect(steps.map(({ id }) => id)).not.toContain('decline-push-up-1');
	});

	it('ignores the goal option without a goal', () => {
		const { steps } = arrange(realTree(), { reinforcement: true, goalOnly: true });
		expect(steps).toHaveLength(catalog.steps.size);
	});

	it('does not move when the goal changes', () => {
		const cells = (...goals: string[]) =>
			arrange(realTree(...goals), DEFAULT_OPTIONS).steps.map(({ id, column, row }) => [
				id,
				column,
				row
			]);
		expect(cells('handstand-3')).toEqual(cells());
		expect(cells('l-sit-3')).toEqual(cells());
	});

	describe('opens', () => {
		const step = (id: string, more: Partial<TreeStep> = {}): TreeStep => ({
			...{ id, exerciseId: id, name: id, domain: 'core', measure: 'seconds', thumbnail: null },
			...{ criterion: 10, requires: [], reinforcedBy: [], reinforcement: false, forGoal: null },
			...{ status: 'later', best: 0, progress: 0, declaredOn: null, passedBy: null },
			...{ wouldPass: [], wouldLose: [] },
			...more
		});
		const focusOf = (steps: TreeStep[], ...goalIds: string[]) =>
			arrange({ steps, links: [], goalIds }, DEFAULT_OPTIONS).focusId;
		const current = { status: 'current' } as const;

		it('on the current step of the path, then on the goal', () => {
			const goal = step('goal', { requires: ['a'], forGoal: 'path' });
			const aside = [step('x'), step('y', { requires: ['x'], ...current })];
			expect(focusOf([step('a', { forGoal: 'path', ...current }), goal, ...aside], 'goal')).toBe(
				'a'
			);
			expect(focusOf([step('a', { forGoal: 'path' }), goal, ...aside], 'goal')).toBe('goal');
		});

		it('on the furthest current step of all the paths', () => {
			const path = { forGoal: 'path', ...current } as const;
			const steps = [step('near', path), step('a', { forGoal: 'path', status: 'passed' })];
			const far = step('far', { requires: ['a'], ...path });
			expect(focusOf([...steps, far], 'near', 'far')).toBe('far');
		});

		it('on the furthest current step in its progression without a goal', () => {
			// `alone` comble une place à droite, sans être plus avancée.
			const line = [step('a'), step('b', { requires: ['a'], ...current }), step('alone', current)];
			expect(focusOf(line)).toBe('b');
			expect(focusOf([step('top', current), step('next', current)])).toBe('top');
			expect(focusOf([step('a')])).toBe(null);
		});
	});
});

describe('OptionsStore', () => {
	function storage(value: string | null = null) {
		return {
			getItem: () => value,
			setItem: (_: string, next: string) => {
				value = next;
			}
		};
	}

	it('keeps the options from one visit to the next', () => {
		const phone = storage();
		new OptionsStore('me', () => phone).write({ reinforcement: false, goalOnly: true });
		expect(new OptionsStore('me', () => phone).read()).toEqual({
			reinforcement: false,
			goalOnly: true
		});
	});

	it.each([null, 'not json', '{"reinforcement":1}'])('starts from the default with %s', (value) => {
		expect(new OptionsStore('me', () => storage(value)).read()).toEqual(DEFAULT_OPTIONS);
	});

	it('goes on without storage', () => {
		const store = new OptionsStore('me', () => {
			throw new Error('denied');
		});
		expect(() => store.write(DEFAULT_OPTIONS)).not.toThrow();
		expect(store.read()).toEqual(DEFAULT_OPTIONS);
	});
});
