/**
 * Contrôle la banque d'exercices (`exercises/`) et l'arbre (`tree.json`), puis liste les points
 * de départ de l'arbre, pour repérer un lien oublié. Code de sortie 1 au moindre problème.
 *
 *   bun scripts/check-catalog.ts
 *
 * Lancé aussi avant `vite build` : une banque invalide arrête le build.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as z from 'zod';
import {
	buildCatalog,
	CatalogError,
	parseFile,
	startingSteps,
	type Catalog
} from '../src/lib/server/catalog/catalog';
import { movementSchema } from '../src/lib/server/catalog/schema';

z.config(z.locales.fr());

const root = fileURLToPath(new URL('../../..', import.meta.url));
/** Fichiers admis dans le dossier d'un exercice ; `movement.py` est la source de Blender. */
const EXERCISE_FILES = ['exercise.json', 'movement.json', 'movement.py'];

const problems: string[] = [];

function readJson(file: string): unknown {
	try {
		return JSON.parse(readFileSync(join(root, file), 'utf8'));
	} catch (error) {
		problems.push(`${file} : ${error instanceof Error ? error.message : error}`);
		return undefined;
	}
}

/** Contenu d'un dossier, sans les fichiers cachés (`.DS_Store`). */
function visibleEntries(folder: string) {
	return readdirSync(join(root, folder), { withFileTypes: true }).filter(
		(entry) => !entry.name.startsWith('.')
	);
}

const exercises: Record<string, unknown> = {};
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
}

let catalog: Catalog | undefined;
try {
	catalog = buildCatalog(exercises, readJson('tree.json'));
} catch (error) {
	if (!(error instanceof CatalogError)) throw error;
	problems.push(...error.problems);
}

if (!catalog || problems.length > 0) {
	console.error(`✗ Banque ou arbre invalide\n${problems.map((line) => `  ${line}`).join('\n')}`);
	process.exit(1);
}
console.log(`✓ Banque et arbre valides : ${catalog.exercises.size} exercices, ${catalog.steps.size} étapes
  points de départ : ${startingSteps(catalog)
		.map((step) => step.id)
		.join(', ')}`);
