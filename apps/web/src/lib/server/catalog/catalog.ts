import type * as z from 'zod';
import {
	exerciseSchema,
	idSchema,
	thumbnailSchema,
	treeSchema,
	type Step,
	type Thumbnail
} from './schema';

export interface Exercise extends z.infer<typeof exerciseSchema> {
	id: string;
	/** Adresse du fichier de mouvement, ou `null` si l'exercice n'est pas animé. */
	movementUrl: string | null;
	/** Dessin de la liste, tiré du mouvement, ou `null` si l'exercice n'est pas animé. */
	thumbnail: Thumbnail | null;
}

/** La banque et l'arbre, par identifiant. */
export interface Catalog {
	exercises: ReadonlyMap<string, Exercise>;
	steps: ReadonlyMap<string, Step>;
}

/** Banque ou arbre invalide ; `problems` les liste, un par ligne de message. */
export class CatalogError extends Error {
	constructor(readonly problems: string[]) {
		super(`Invalid catalog:\n${problems.join('\n')}`);
		this.name = 'CatalogError';
	}
}

/**
 * Lit `value` selon `schema`. En cas d'erreur, ajoute à `problems` une ligne par problème, avec
 * le fichier et le champ, et rend `undefined`.
 */
export function parseFile<T>(
	file: string,
	schema: z.ZodType<T>,
	value: unknown,
	problems: string[]
): T | undefined {
	const result = schema.safeParse(value);
	for (const { path, message } of result.error?.issues ?? []) {
		problems.push([file, path.join('.'), message].filter(Boolean).join(' : '));
	}
	return result.data;
}

/**
 * Valide et assemble la banque et l'arbre, ou lève une `CatalogError`. Les liens ne sont
 * contrôlés qu'une fois la forme de tous les fichiers correcte, et les critères qu'une fois les
 * liens corrects.
 *
 * @param exerciseFiles contenu de chaque `exercise.json`, par nom de dossier
 * @param treeFile contenu de `tree.json`
 * @param movementUrls adresse des mouvements, par nom de dossier
 * @param thumbnailFiles contenu de chaque `thumbnail.json`, par nom de dossier
 */
export function buildCatalog(
	exerciseFiles: Record<string, unknown>,
	treeFile: unknown,
	movementUrls: Record<string, string> = {},
	thumbnailFiles: Record<string, unknown> = {}
): Catalog {
	const problems: string[] = [];

	const exercises = new Map<string, Exercise>();
	for (const [id, value] of Object.entries(exerciseFiles)) {
		parseFile(`exercises/${id}`, idSchema, id, problems);
		const data = parseFile(`exercises/${id}/exercise.json`, exerciseSchema, value, problems);
		const thumbnail =
			id in thumbnailFiles
				? parseFile(`exercises/${id}/thumbnail.json`, thumbnailSchema, thumbnailFiles[id], problems)
				: null;
		if (data) {
			const movementUrl = movementUrls[id] ?? null;
			exercises.set(id, { ...data, id, movementUrl, thumbnail: thumbnail ?? null });
		}
	}
	const tree = parseFile('tree.json', treeSchema, treeFile, problems);
	if (!tree || problems.length > 0) throw new CatalogError(problems);

	const steps = new Map(tree.steps.map((step) => [step.id, step]));
	const treeError = (found: string[]) =>
		new CatalogError(found.map((problem) => `tree.json : ${problem}`));
	const linkProblems = [
		...duplicates(tree.steps.map((step) => step.id)).map((id) => `étape en double : ${id}`),
		...tree.steps.flatMap((step) => stepLinkProblems(step, exercises, steps)),
		...findLoops(steps).map((loop) => `boucle : ${loop.join(' → ')}`)
	];
	if (linkProblems.length > 0) throw treeError(linkProblems);

	const risingProblems = tree.steps.flatMap((step) => criterionProblems(step, steps));
	if (risingProblems.length > 0) throw treeError(risingProblems);
	return { exercises, steps };
}

/** Points de départ de l'arbre : les étapes qui n'en demandent aucune autre. */
export function startingSteps({ steps }: Catalog): Step[] {
	return [...steps.values()].filter((step) => step.requires.length === 0);
}

function duplicates(ids: string[]): string[] {
	return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
}

function stepLinkProblems(
	step: Step,
	exercises: Catalog['exercises'],
	steps: Catalog['steps']
): string[] {
	const problems = step.requires
		.filter((id) => !steps.has(id))
		.map((id) => `${step.id} demande une étape inconnue, ${id}`);
	const exercise = exercises.get(step.exercise);
	if (!exercise) problems.push(`${step.id} utilise un exercice inconnu, ${step.exercise}`);
	if (exercise?.retired) problems.push(`${step.id} utilise un exercice retiré, ${step.exercise}`);
	return problems;
}

/**
 * Deux étapes du même exercice, l'une demandant l'autre, directement ou non : le critère doit
 * monter. Sinon, franchir la première franchirait déjà la seconde.
 */
function criterionProblems(step: Step, steps: Catalog['steps']): string[] {
	// Un `Set` parcourt aussi ce qu'on lui ajoute en route : on remonte ainsi tout le chemin.
	const required = new Set(step.requires);
	for (const id of required) for (const next of steps.get(id)?.requires ?? []) required.add(next);
	return [...steps.values()]
		.filter(({ id }) => required.has(id))
		.filter(({ exercise, criterion }) => exercise === step.exercise && criterion >= step.criterion)
		.map(
			({ id, criterion }) =>
				`${step.id} demande ${id}, du même exercice : son critère (${step.criterion}) doit dépasser ${criterion}`
		);
}

/** Boucles de l'arbre, chacune avec son trajet, d'une étape à celle qu'elle demande. */
function findLoops(steps: Catalog['steps']): string[][] {
	const loops: string[][] = [];
	const explored = new Set<string>();
	const explore = (id: string, path: string[]) => {
		const start = path.indexOf(id);
		if (start !== -1) {
			loops.push([...path.slice(start), id]);
			return;
		}
		if (explored.has(id)) return;
		for (const required of steps.get(id)?.requires ?? []) explore(required, [...path, id]);
		explored.add(id);
	};
	for (const id of steps.keys()) explore(id, []);
	return loops;
}
