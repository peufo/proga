/**
 * Contrôle la banque d'exercices (`exercises/`) et l'arbre (`tree.json`), puis liste les points
 * de départ de l'arbre, pour repérer un lien oublié. Code de sortie 1 au moindre problème.
 *
 *   bun scripts/check-catalog.ts
 *
 * Lancé aussi avant `vite build` : une banque invalide arrête le build.
 */
import { fileURLToPath } from 'node:url';
import * as z from 'zod';
import { CatalogError, startingSteps } from '../src/lib/server/catalog/catalog';
import { readCatalog } from '../src/lib/server/catalog/files';

z.config(z.locales.fr());

try {
	const catalog = readCatalog(fileURLToPath(new URL('../../..', import.meta.url)));
	console.log(`✓ Banque et arbre valides : ${catalog.exercises.size} exercices, ${catalog.steps.size} étapes
  points de départ : ${startingSteps(catalog)
		.map((step) => step.id)
		.join(', ')}`);
} catch (error) {
	if (!(error instanceof CatalogError)) throw error;
	const lines = error.problems.map((line) => `  ${line}`);
	console.error(`✗ Banque ou arbre invalide\n${lines.join('\n')}`);
	process.exit(1);
}
