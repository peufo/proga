// Lecture de la banque, de l'arbre et de l'échauffement sur le disque, pour
// `scripts/check-catalog.ts`. L'app, elle, les reçoit de Vite (`index.ts`).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCatalog, CatalogError, parseFile, type Catalog } from './catalog';
import { movementSchema } from './schema';

/** Fichiers admis dans le dossier d'un exercice ; `movement.py` est la source de Blender. */
const EXERCISE_FILES = ['exercise.json', 'movement.json', 'movement.py', 'thumbnail.json'];

/**
 * Lit et contrôle `exercises/`, `tree.json` et `warm-up.json` dans `root`, mouvements et
 * fichiers imprévus compris. Lève une `CatalogError` qui liste tous les problèmes.
 */
export function readCatalog(root: string): Catalog {
	const problems: string[] = [];

	const readJson = (file: string): unknown => {
		try {
			return JSON.parse(readFileSync(join(root, file), 'utf8'));
		} catch (error) {
			problems.push(`${file} : ${error instanceof Error ? error.message : error}`);
			return undefined;
		}
	};
	/** Contenu d'un dossier, sans les fichiers cachés (`.DS_Store`). */
	const visibleEntries = (folder: string) =>
		readdirSync(join(root, folder), { withFileTypes: true }).filter(
			(entry) => !entry.name.startsWith('.')
		);

	const exercises: Record<string, unknown> = {};
	const thumbnails: Record<string, unknown> = {};
	for (const entry of visibleEntries('exercises')) {
		const folder = `exercises/${entry.name}`;
		if (!entry.isDirectory()) {
			problems.push(`${folder} : fichier imprévu, un exercice est un dossier`);
			continue;
		}
		const files = visibleEntries(folder).map((file) => file.name);
		for (const file of files.filter((name) => !EXERCISE_FILES.includes(name))) {
			problems.push(`${folder}/${file} : fichier imprévu`);
		}
		exercises[entry.name] = readJson(`${folder}/exercise.json`);
		if (files.includes('movement.json')) {
			const file = `${folder}/movement.json`;
			parseFile(file, movementSchema, readJson(file), problems);
		}
		if (files.includes('thumbnail.json')) {
			thumbnails[entry.name] = readJson(`${folder}/thumbnail.json`);
		}
		if (files.includes('movement.json') !== files.includes('thumbnail.json')) {
			problems.push(`${folder} : \`movement.json\` et \`thumbnail.json\` vont ensemble`);
		}
	}

	try {
		const catalog = buildCatalog(exercises, readJson('tree.json'), {
			thumbnailFiles: thumbnails,
			warmUpFile: readJson('warm-up.json')
		});
		if (problems.length === 0) return catalog;
	} catch (error) {
		if (!(error instanceof CatalogError)) throw error;
		problems.push(...error.problems);
	}
	throw new CatalogError(problems);
}
