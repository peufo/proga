import { describe, expect, it } from 'vitest';
import { CARD, columnLeft, rowTop, type Cell } from './geometry';
import { linkPath, routeLinks, type Link, type Point } from './links';

const cell = (column: number, row: number): Cell => ({ column, row });

interface Segment {
	link: Link;
	from: Point;
	to: Point;
}

function segmentsOf(links: Link[], cells: Cell[]): Segment[] {
	return routeLinks(links, cells).flatMap(({ points, ...link }) =>
		points.slice(1).flatMap((to, index) => {
			const from = points[index];
			return from ? [{ link, from, to }] : [];
		})
	);
}

/** Rectangle d'un tronçon. */
function boxOf({ from, to }: Segment) {
	return {
		left: Math.min(from[0], to[0]),
		right: Math.max(from[0], to[0]),
		top: Math.min(from[1], to[1]),
		bottom: Math.max(from[1], to[1])
	};
}

function crossesCard(segment: Segment, { column, row }: Cell) {
	const { left, right, top, bottom } = boxOf(segment);
	const cardLeft = columnLeft(column);
	const cardTop = rowTop(row);
	return (
		left < cardLeft + CARD.width &&
		right > cardLeft &&
		top < cardTop + CARD.height &&
		bottom > cardTop
	);
}

/** Longueur commune à deux tronçons, 0 s'ils ne font que se croiser. */
function shared(a: Segment, b: Segment) {
	const [p, q] = [boxOf(a), boxOf(b)];
	const width = Math.min(p.right, q.right) - Math.max(p.left, q.left);
	const height = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
	return width >= 0 && height >= 0 ? Math.max(width, height) : 0;
}

const haveCommonEnd = (a: Link, b: Link) => a.from === b.from || a.to === b.to;

function expectReadable(links: Link[], cells: Cell[]) {
	const segments = segmentsOf(links, cells);
	const crossings = segments.filter((s) => cells.some((c) => crossesCard(s, c)));
	expect(crossings).toEqual([]);
	const confusions = segments.flatMap((a, index) =>
		segments
			.slice(index + 1)
			.filter((b) => !haveCommonEnd(a.link, b.link) && shared(a, b) > 0)
			.map((b) => [a, b])
	);
	expect(confusions).toEqual([]);
}

describe('routeLinks', () => {
	it('goes straight along a free line', () => {
		const [from, to] = [cell(1, 0), cell(3, 0)];
		const y = rowTop(0) + CARD.height / 2;
		const [link] = routeLinks([{ from, to }], [from, to]);
		expect(link?.points).toEqual([
			[columnLeft(1) + CARD.width, y],
			[columnLeft(3), y]
		]);
	});

	it('follows its line, then turns just before the arrival', () => {
		const [from, to, other] = [cell(2, 1), cell(4, 0), cell(3, 0)];
		const [link] = routeLinks([{ from, to }], [from, to, other]);
		expect(link?.points).toHaveLength(4);
		expectReadable([{ from, to }], [from, to, other]);
	});

	it('goes under its line when a card is in the way', () => {
		const [from, to, other] = [cell(1, 0), cell(3, 0), cell(2, 0)];
		const [link] = routeLinks([{ from, to }], [from, to, other]);
		expect(link?.points).toHaveLength(6);
		expectReadable([{ from, to }], [from, to, other]);
	});

	it('goes over its line when a card is in the way and the arrival is higher', () => {
		const [from, to, other] = [cell(1, 1), cell(3, 0), cell(2, 1)];
		const [link] = routeLinks([{ from, to }], [from, to, other]);
		expect(link?.points).toHaveLength(6);
		for (const [, y] of link?.points ?? []) expect(y).toBeLessThan(rowTop(1) + CARD.height);
		expectReadable([{ from, to }], [from, to, other]);
	});

	it('keeps two pairs of steps linked both ways apart', () => {
		const [a, b, c, d] = [cell(1, 0), cell(2, 0), cell(1, 1), cell(2, 1)];
		const links = [
			{ from: a, to: b },
			{ from: a, to: d },
			{ from: c, to: d },
			{ from: c, to: b }
		];
		expectReadable(links, [a, b, c, d]);
	});

	it('stays readable whatever the tree', () => {
		// Suite pseudo-aléatoire fixe : les mêmes arbres à chaque lancement.
		let seed = 1;
		const random = (max: number) => {
			seed = (seed * 48271) % 2147483647;
			return seed % max;
		};
		for (let tree = 0; tree < 200; tree++) {
			const cells: Cell[] = [];
			for (let row = 0; row < 5; row++) {
				for (let column = 1; column <= 6; column++) {
					if (random(10) < 6) cells.push(cell(column, row));
				}
			}
			const links = cells.flatMap((from) =>
				cells.filter((to) => to.column > from.column && random(8) === 0).map((to) => ({ from, to }))
			);
			expectReadable(links, cells);
		}
	});
});

describe('linkPath', () => {
	it('rounds the corners', () => {
		expect(
			linkPath([
				[0, 0],
				[20, 0],
				[20, 40]
			])
		).toBe('M0 0L12 0Q20 0 20 8L20 40');
	});
});
