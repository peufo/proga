import { describe, expect, it } from 'vitest';
import type { Step } from '#lib/server/catalog/schema.js';
import { pathBar } from './path-bar.js';

/** `hold-2` est un palier de `hold`. */
const step = (id: string, ...requires: string[]): Step => ({
	id,
	exercise: id.replace(/-\d$/, ''),
	criterion: 10,
	requires,
	reinforcedBy: [],
	stretches: [],
	sets: 3,
	rest: 60,
	increment: 1,
	sources: [],
	estimated: []
});

/** Une ligne par voie, une lettre par colonne : l'initiale de l'étape, « . » sans étape. */
function draw(path: Step[]) {
	const parts = pathBar(path, new Map());
	const width = Math.max(...parts.map(({ to }) => to)) - 1;
	const rows: string[][] = [];
	for (const { id, from, to, lane } of parts) {
		const row = (rows[lane - 1] ??= Array<string>(width).fill('.'));
		for (let column = from; column < to; column++) {
			expect(row[column - 1], `${id} covers another step`).toBe('.');
			row[column - 1] = id.charAt(0);
		}
	}
	return rows.map((row) => row.join(''));
}

/** Les paliers qui se touchent, de gauche à droite : « hold-1+hold-2 ». */
const joined = (path: Step[]) =>
	pathBar(path, new Map())
		.toSorted((a, b) => a.from - b.from)
		.filter(({ joinsPrevious, joinsNext }) => joinsPrevious || joinsNext)
		.map(
			({ id, joinsPrevious, joinsNext }) =>
				`${joinsPrevious ? '+' : ''}${id}${joinsNext ? '+' : ''}`
		);

const lSit = [
	step('heels'),
	step('tuck', 'heels'),
	step('lift'),
	step('one-leg', 'tuck', 'lift'),
	step('sit-1', 'one-leg'),
	step('sit-2', 'sit-1'),
	step('sit-3', 'sit-2')
];

describe('pathBar', () => {
	it('keeps steps that follow each other side by side', () => {
		expect(draw([step('a')])).toEqual(['a']);
		expect(draw([step('a'), step('b', 'a'), step('c', 'b')])).toEqual(['abc']);
	});

	it('stretches a short branch along the one it is parallel to', () => {
		expect(draw(lSit)).toEqual(['htosss', 'll....']);
	});

	it('stacks the branches in the middle of a path', () => {
		const handstand = [
			step('pike'),
			step('wall', 'pike'),
			step('balance', 'wall'),
			step('exit', 'wall'),
			step('handstand', 'balance', 'exit')
		];
		expect(draw(handstand)).toEqual(['pwbh', '..e.']);
	});

	it('stacks three branches, the ones that wait below', () => {
		const path = [
			step('x'),
			step('y'),
			step('a'),
			step('b', 'a'),
			step('c', 'b', 'y'),
			step('d', 'c', 'x')
		];
		expect(draw(path)).toEqual(['abcd', 'yy..', 'xxx.']);
	});

	it('uses a lane again once its branch is over', () => {
		const path = [
			step('a'),
			step('b'),
			step('c', 'a', 'b'),
			step('d', 'c'),
			step('e', 'c'),
			step('f', 'd', 'e')
		];
		expect(draw(path)).toEqual(['acdf', 'b.e.']);
	});

	it('does not cover a step whose requirement leads to two others', () => {
		const path = [step('a'), step('b', 'a'), step('c', 'b'), step('d', 'a'), step('e', 'c', 'd')];
		expect(draw(path)).toEqual(['abce', '.dd.']);
	});

	it('joins the tiers of an exercise, not two exercises', () => {
		expect(joined(lSit)).toEqual(['sit-1+', '+sit-2+', '+sit-3']);
		expect(joined([step('a-1'), step('b', 'a-1'), step('a-2', 'b')])).toEqual([]);
	});

	it('gives the part done of each step', () => {
		const state = { status: 'current', best: 5, declaredOn: null } as const;
		const parts = pathBar(
			[step('a'), step('b', 'a')],
			new Map([['a', { ...state, progress: 0.5 }]])
		);
		expect(parts).toMatchObject([
			{ id: 'a', progress: 0.5 },
			{ id: 'b', progress: 0 }
		]);
	});
});
