import { assert } from 'vitest';
import { CatalogError } from '../catalog/catalog';

/** Problèmes de la `CatalogError` levée par `run` ; échoue si la banque est acceptée. */
export function catalogProblems(run: () => unknown): string[] {
	try {
		run();
	} catch (error) {
		assert.instanceOf(error, CatalogError);
		return error.problems;
	}
	return assert.fail('The catalog was accepted');
}
