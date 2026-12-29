// Mesures de la grille, en pixels pour un texte de 16 px. L'affichage les convertit en rem : la
// grille suit la taille du texte choisie sur le téléphone.
import type { TreeStep, TreeView } from '#lib/server/web/tree.js';

/** Case d'une étape dans la grille. */
export type Cell = Pick<TreeStep, 'column' | 'row'>;

export const CARD = { width: 100, height: 84 };
/** Espace entre deux colonnes, où passent les liens. */
export const COLUMN_GAP = 24;
/** Espace sous chaque ligne, où passent les liens. */
export const ROW_GAP = 20;
export const MARGIN = 16;
/** Hauteur de la ligne des niveaux, en haut de la grille. */
export const LEVELS_HEIGHT = 28;
/** Hauteur du nom d'une catégorie, au-dessus de ses lignes. */
export const HEADING_HEIGHT = 36;

export const rem = (pixels: number) => `${pixels / 16}rem`;

export const columnLeft = (column: number) => MARGIN + (column - 1) * (CARD.width + COLUMN_GAP);

export const categoryHeight = (rows: number) => HEADING_HEIGHT + rows * (CARD.height + ROW_GAP);

/** Haut de chaque ligne de la grille, catégories comprises. */
export function rowTops(categories: TreeView['categories']): number[] {
	let top = LEVELS_HEIGHT;
	return categories.flatMap(({ rows }) => {
		const first = top + HEADING_HEIGHT;
		top += categoryHeight(rows);
		return Array.from({ length: rows }, (_, index) => first + index * (CARD.height + ROW_GAP));
	});
}
