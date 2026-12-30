// Mesures de la grille, en pixels pour un texte de 16 px. L'affichage les convertit en rem : la
// grille suit la taille du texte choisie sur le téléphone.

/** Case d'une étape dans la grille : colonne à partir de 1, ligne à partir de 0. */
export interface Cell {
	column: number;
	row: number;
}

/** Haute assez pour un nom sur trois lignes. */
export const CARD = { width: 104, height: 138 };
/** Espace entre deux colonnes, où passent les liens. */
export const COLUMN_GAP = 20;
/** Espace sous chaque ligne, où passent les liens. */
export const ROW_GAP = 20;
export const MARGIN = 16;

export const rem = (pixels: number) => `${pixels / 16}rem`;

export const columnLeft = (column: number) => MARGIN + (column - 1) * (CARD.width + COLUMN_GAP);

export const rowTop = (row: number) => MARGIN + row * (CARD.height + ROW_GAP);
