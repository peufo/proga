// Tracé des liens de l'arbre, à angles droits. Un lien suit la ligne de son départ si elle est
// libre jusqu'à l'arrivée, sinon l'espace sous cette ligne, ou au-dessus quand l'arrivée est plus
// haut ; il rejoint l'arrivée dans l'espace juste avant elle. Il ne passe donc jamais sur une carte.
import { CARD, COLUMN_GAP, columnLeft, ROW_GAP, rowTop, type Cell } from './geometry';

export interface Link {
	from: Cell;
	to: Cell;
}

export type Point = [x: number, y: number];

/**
 * Écart entre le milieu d'une carte, où arrive le lien de sa ligne, et l'arrivée des autres : ils
 * ne se confondent pas.
 */
const PORT = 14;
const CORNER = 8;

const keyOf = ({ column, row }: Cell) => `${column}:${row}`;

/**
 * Voies parallèles dans les espaces de la grille. Les tronçons d'un même `owner` partagent leur
 * voie ; deux tronçons qui se croisent en longueur en ont chacun une.
 */
class Lanes {
	readonly #spaces = new Map<number, Map<string, { from: number; to: number }>>();

	/** Réserve dans `space` le tronçon de `a` à `b`. */
	reserve(space: number, owner: string, a: number, b: number) {
		const owners = this.#spaces.get(space) ?? new Map<string, { from: number; to: number }>();
		this.#spaces.set(space, owners);
		const { from, to } = owners.get(owner) ?? { from: a, to: a };
		owners.set(owner, { from: Math.min(from, a, b), to: Math.max(to, a, b) });
	}

	/** Place de chaque voie dans la largeur de son espace, entre 0 et 1, une fois tout réservé. */
	positions(): (space: number, owner: string) => number {
		const positions = new Map<string, number>();
		for (const [space, owners] of this.#spaces) {
			// Fin du dernier tronçon de chaque voie.
			const ends: number[] = [];
			const lanes = new Map<string, number>();
			for (const [owner, { from, to }] of [...owners].sort(([, a], [, b]) => a.from - b.from)) {
				const free = ends.findIndex((end) => end < from);
				const lane = free === -1 ? ends.length : free;
				ends[lane] = to;
				lanes.set(owner, lane);
			}
			for (const [owner, lane] of lanes) {
				positions.set(`${space} ${owner}`, (lane + 1) / (ends.length + 1));
			}
		}
		return (space, owner) => positions.get(`${space} ${owner}`) ?? 0.5;
	}
}

/**
 * Chaque lien avec les points de son tracé. Deux liens sans extrémité commune ne partagent
 * aucun tronçon.
 *
 * @param cells cases occupées par une carte
 */
export function routeLinks<L extends Link>(
	links: readonly L[],
	cells: readonly Cell[]
): (L & { points: Point[] })[] {
	const occupied = new Set(cells.map(keyOf));
	const isRowFree = ({ from, to }: Link) => {
		for (let column = from.column + 1; column < to.column; column++) {
			if (occupied.has(keyOf({ column, row: from.row }))) return false;
		}
		return true;
	};

	// Verticales, par espace après une colonne, et horizontales, par espace sous une ligne. En
	// hauteur, la ligne `n` compte pour `2n` et l'espace en dessous pour `2n + 1`.
	const vertical = new Lanes();
	const horizontal = new Lanes();
	const routes = links.map((link) => {
		const { from, to } = link;
		const free = isRowFree(link);
		const straight = free && from.row === to.row;
		// Espace par lequel passe un lien barré, désigné par la ligne au-dessus de lui.
		const gap = to.row < from.row ? from.row - 1 : from.row;
		if (!straight) {
			const start = free ? 2 * from.row : 2 * gap + 1;
			vertical.reserve(to.column - 1, `to ${keyOf(to)}`, start, 2 * to.row);
		}
		if (!free) {
			vertical.reserve(from.column, `from ${keyOf(from)}`, 2 * from.row, 2 * gap + 1);
			horizontal.reserve(gap, keyOf(from), from.column, to.column - 1);
		}
		return { link, free, straight, gap };
	});
	const xIn = vertical.positions();
	const yIn = horizontal.positions();

	const middle = (row: number) => rowTop(row) + CARD.height / 2;
	const laneX = (column: number, owner: string) =>
		columnLeft(column) + CARD.width + COLUMN_GAP * xIn(column, owner);

	const pointsOf = ({ from, to }: Link, free: boolean, straight: boolean, gap: number): Point[] => {
		const start: Point = [columnLeft(from.column) + CARD.width, middle(from.row)];
		const endX = columnLeft(to.column);
		if (straight) return [start, [endX, middle(to.row)]];

		const arrivalX = laneX(to.column - 1, `to ${keyOf(to)}`);
		const arrivalY = middle(to.row) + (to.row > from.row ? -PORT : PORT);
		const arrival: Point[] = [
			[arrivalX, arrivalY],
			[endX, arrivalY]
		];
		if (free) return [start, [arrivalX, start[1]], ...arrival];

		const departureX = laneX(from.column, `from ${keyOf(from)}`);
		const gapY = rowTop(gap) + CARD.height + ROW_GAP * yIn(gap, keyOf(from));
		return [start, [departureX, start[1]], [departureX, gapY], [arrivalX, gapY], ...arrival];
	};
	return routes.map(({ link, free, straight, gap }) => ({
		...link,
		points: pointsOf(link, free, straight, gap)
	}));
}

/** Tracé SVG d'une suite de points, aux angles arrondis. */
export function linkPath(points: readonly Point[]): string {
	return points
		.map((point, index) => {
			const before = points[index - 1];
			const after = points[index + 1];
			if (!before) return `M${point.join(' ')}`;
			if (!after) return `L${point.join(' ')}`;
			const enter = towards(point, before);
			const leave = towards(point, after);
			return `L${enter.join(' ')}Q${point.join(' ')} ${leave.join(' ')}`;
		})
		.join('');
}

/** Point à une distance `CORNER` de `from` vers `to`, sans dépasser la moitié du chemin. */
function towards([x, y]: Point, [toX, toY]: Point): Point {
	const length = Math.hypot(toX - x, toY - y);
	const ratio = length === 0 ? 0 : Math.min(CORNER, length / 2) / length;
	return [x + (toX - x) * ratio, y + (toY - y) * ratio];
}
