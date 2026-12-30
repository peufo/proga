// La place de chaque étape dans la grille (doc/story/sport.md, « La grille ») : calculée d'après les
// liens, jamais enregistrée. Elle se recalcule sur la page, à chaque option d'affichage.
import type { TreeStep } from '#lib/server/web/tree.js';
import type { Cell } from './geometry';

export type PlaceableStep = Pick<TreeStep, 'id' | 'requires' | 'reinforcement'>;

export interface Place extends Cell {
	/** Rang dans sa progression, à partir de 1 pour un point de départ. */
	depth: number;
}

/** Étapes reliées entre elles, en lignes : la première étape de chacune a la plus petite colonne. */
interface Block<S> {
	rows: S[][];
	width: number;
	/** Vrai si une de ses étapes mène à une figure. */
	figure: boolean;
}

/** Largeur d'un téléphone : de petites progressions seules la remplissent avant d'aller à la ligne. */
const MIN_COLUMNS = 3;

/**
 * Place `steps`, qui contient tout ce que chacune demande. Une étape va juste à droite de ce qu'elle
 * demande. Les étapes reliées forment un bloc : ceux des figures d'abord, dans l'ordre du fichier,
 * puis les autres, du plus grand au plus petit. Chacun prend la première place libre, sans dépasser
 * la largeur du plus large.
 */
export function placeSteps<S extends PlaceableStep>(steps: readonly S[]): Map<string, Place> {
	const depths = depthsOf(steps);
	const depthOf = ({ id }: S) => depths.get(id) ?? 1;
	const blocks = groupsOf(steps).map((group): Block<S> => ({
		rows: rowsOf(group, depthOf),
		width: Math.max(...group.map(depthOf)),
		figure: group.some(({ reinforcement }) => !reinforcement)
	}));
	const areaOf = ({ rows, width }: Block<S>) => rows.length * width;
	const ordered = [
		...blocks.filter(({ figure }) => figure),
		...blocks.filter(({ figure }) => !figure).sort((a, b) => areaOf(b) - areaOf(a))
	];

	const columns = Math.max(MIN_COLUMNS, ...blocks.map(({ width }) => width));
	const taken = new Set<string>();
	const places = new Map<string, Place>();
	for (const { rows, width } of ordered) {
		const { left, top } = firstFree(taken, columns, width, rows.length);
		for (const [index, row] of rows.entries()) {
			// Tout le rectangle est pris : les cases vides d'un bloc restent à ses liens.
			for (let column = 1; column <= width; column++) taken.add(`${left + column}:${top + index}`);
			for (const step of row) {
				const depth = depthOf(step);
				places.set(step.id, { column: left + depth, row: top + index, depth });
			}
		}
	}
	return places;
}

/** Première place libre d'un rectangle, de haut en bas puis de gauche à droite. */
function firstFree(taken: ReadonlySet<string>, columns: number, width: number, height: number) {
	const isFree = (left: number, top: number) => {
		for (let row = top; row < top + height; row++) {
			for (let column = left + 1; column <= left + width; column++) {
				if (taken.has(`${column}:${row}`)) return false;
			}
		}
		return true;
	};
	for (let top = 0; ; top++) {
		for (let left = 0; left + width <= columns; left++) {
			if (isFree(left, top)) return { left, top };
		}
	}
}

function depthsOf(steps: readonly PlaceableStep[]): Map<string, number> {
	const byId = new Map(steps.map((step) => [step.id, step]));
	const depths = new Map<string, number>();
	const visit = (id: string): number => {
		const known = depths.get(id);
		if (known !== undefined) return known;
		const depth = 1 + Math.max(0, ...(byId.get(id)?.requires ?? []).map(visit));
		depths.set(id, depth);
		return depth;
	};
	for (const { id } of steps) visit(id);
	return depths;
}

/** Étapes reliées, directement ou non. Chaque groupe garde l'ordre du fichier, comme leur suite. */
function groupsOf<S extends PlaceableStep>(steps: readonly S[]): S[][] {
	const groupOf = new Map<string, Set<string>>();
	for (const { id, requires } of steps) {
		const merged = new Set([id]);
		for (const linked of [id, ...requires]) {
			for (const other of groupOf.get(linked) ?? [linked]) merged.add(other);
		}
		for (const other of merged) groupOf.set(other, merged);
	}
	return [...Map.groupBy(steps, ({ id }) => groupOf.get(id)).values()];
}

/**
 * Lignes d'un bloc. Une étape prolonge la ligne d'une étape qu'elle demande, la plus longue suite
 * d'abord. Sinon elle va plus bas : dans une ligne libre à partir de sa colonne, ou dans une nouvelle.
 */
function rowsOf<S extends PlaceableStep>(group: readonly S[], depthOf: (step: S) => number): S[][] {
	/** Longueur de la plus longue suite d'étapes à partir de chacune. */
	const lengths = new Map<string, number>();
	const byDepth = [...group].sort((a, b) => depthOf(a) - depthOf(b));
	for (const { id } of byDepth.toReversed()) {
		const next = group.filter(({ requires }) => requires.includes(id));
		lengths.set(id, 1 + Math.max(0, ...next.map((step) => lengths.get(step.id) ?? 0)));
	}
	const lengthOf = ({ id }: S) => lengths.get(id) ?? 0;

	const rows: S[][] = [];
	for (const sameColumn of Map.groupBy(byDepth, depthOf).values()) {
		const waiting: S[] = [];
		for (const step of sameColumn.toSorted((a, b) => lengthOf(b) - lengthOf(a))) {
			const [line] = rows
				.filter((row) => step.requires.includes(row.at(-1)?.id ?? ''))
				.sort((a, b) => lastDepth(b) - lastDepth(a));
			if (line) line.push(step);
			else waiting.push(step);
		}
		for (const step of waiting) {
			const above = rows.findLastIndex((row) => row.some(({ id }) => step.requires.includes(id)));
			const shared = rows.find((row, index) => index > above && lastDepth(row) < depthOf(step));
			if (above !== -1 && shared) shared.push(step);
			else rows.splice(above === -1 ? rows.length : above + 1, 0, [step]);
		}
	}
	return rows;

	function lastDepth(row: S[]): number {
		const last = row.at(-1);
		return last ? depthOf(last) : 0;
	}
}
