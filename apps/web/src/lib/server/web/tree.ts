// L'écran Progression : la place de chaque étape dans la grille (doc/story/sport.md, « La grille »),
// calculée et jamais enregistrée, et ce que l'écran affiche. Sans accès à la base.
import type { Catalog, Exercise } from '#lib/server/catalog/catalog.js';
import { DOMAINS, type Domain, type Step } from '#lib/server/catalog/schema.js';
import { pathTo, type Progress, type StepState } from '#lib/server/domain/index.js';

export interface Placement {
	/** Catégories qui ont des étapes, de haut en bas, avec leur nombre de lignes. */
	categories: { domain: Domain; rows: number }[];
	/** Case de chaque étape : colonne à partir de 1, ligne à partir de 0 dans toute la grille. */
	cells: Map<string, { column: number; row: number }>;
}

export interface TreeStep
	extends
		Pick<Exercise, 'name' | 'domain' | 'measure' | 'thumbnail'>,
		Pick<StepState, 'status' | 'best' | 'declaredOn'> {
	id: string;
	exerciseId: string;
	criterion: number;
	requires: string[];
	/** Exercices qui la renforcent sans être obligatoires, par leur nom. */
	reinforcedBy: string[];
	column: number;
	row: number;
	/**
	 * Étape qui franchit celle-ci sans compter sa propre déclaration : elle-même par une série, ou
	 * une étape plus avancée. `null` si rien d'autre ne la franchit.
	 */
	passedBy: string | null;
	/** Étapes d'avant que sa déclaration franchirait aussi. */
	wouldPass: string[];
	/** Étapes d'avant qui ne seraient plus franchies sans sa déclaration. */
	wouldLose: string[];
}

export interface TreeLink {
	from: string;
	to: string;
	/** Vrai s'il reste à parcourir vers l'objectif. */
	ahead: boolean;
}

export interface TreeView {
	categories: Placement['categories'];
	/** Dans l'ordre de lecture : ligne par ligne, puis vers la droite. */
	steps: TreeStep[];
	links: TreeLink[];
	goalId: string | null;
	/** Étape sur laquelle l'écran s'ouvre. */
	focusId: string | null;
}

/**
 * Place les étapes. Une étape va juste à droite de ce qu'elle demande, un point de départ en
 * première colonne. Elle prolonge la ligne d'une étape demandée de sa catégorie ; sinon elle en
 * ouvre une, juste en dessous.
 */
export function placeSteps({ steps, exercises }: Catalog): Placement {
	const domainOf = (step: Step) => {
		const exercise = exercises.get(step.exercise);
		if (!exercise) throw new Error(`Unknown exercise ${step.exercise}`);
		return exercise.domain;
	};

	const columns = new Map<string, number>();
	for (const id of steps.keys()) {
		// `pathTo` rend chaque étape après ses prérequis : leur colonne est déjà connue.
		for (const step of pathTo(steps, id)) {
			const before = step.requires.map((required) => columns.get(required) ?? 0);
			columns.set(step.id, 1 + Math.max(0, ...before));
		}
	}
	const columnOf = ({ id }: Step) => columns.get(id) ?? 1;

	// Longueur de la plus longue suite d'étapes de la même catégorie, à partir de chacune.
	const lengths = new Map<string, number>();
	const byColumn = [...steps.values()].sort((a, b) => columnOf(a) - columnOf(b));
	for (const step of byColumn.toReversed()) {
		const next = byColumn.filter(
			(other) => other.requires.includes(step.id) && domainOf(other) === domainOf(step)
		);
		lengths.set(step.id, 1 + Math.max(0, ...next.map(({ id }) => lengths.get(id) ?? 0)));
	}
	const lengthOf = ({ id }: Step) => lengths.get(id) ?? 0;
	const ordered = byColumn.toSorted(
		(a, b) => columnOf(a) - columnOf(b) || lengthOf(b) - lengthOf(a)
	);

	const cells: Placement['cells'] = new Map();
	const categories: Placement['categories'] = [];
	let firstRow = 0;
	for (const domain of DOMAINS) {
		const rows: Step[][] = [];
		for (const step of ordered.filter((step) => domainOf(step) === domain)) {
			// Lignes des étapes demandées, de la plus à droite à la plus à gauche.
			const before = step.requires
				.flatMap((id) => steps.get(id) ?? [])
				.sort((a, b) => columnOf(b) - columnOf(a))
				.flatMap((required) => rows.filter((row) => row.includes(required)));
			const free = before.find((row) => step.requires.includes(row.at(-1)?.id ?? ''));
			const [closest] = before;
			if (free) free.push(step);
			else if (closest) rows.splice(rows.indexOf(closest) + 1, 0, [step]);
			else rows.push([step]);
		}
		if (rows.length === 0) continue;
		for (const [index, row] of rows.entries()) {
			for (const step of row) {
				cells.set(step.id, { column: columnOf(step), row: firstRow + index });
			}
		}
		categories.push({ domain, rows: rows.length });
		firstRow += rows.length;
	}
	return { categories, cells };
}

/** Ce que l'écran affiche, sans la suite de jours. */
export function treeView(
	{ steps: tree, exercises }: Catalog,
	{ categories, cells }: Placement,
	{ goal, path, states }: Pick<Progress, 'goal' | 'path' | 'states'>
): TreeView {
	const isPassed = ({ id }: Step) => states.get(id)?.status === 'passed';
	const before = (step: Step) => pathTo(tree, step.id).filter((other) => other !== step);

	/** Étape qui franchit `step` sans compter la déclaration de `ignored` : elle-même d'abord. */
	const passerOf = (step: Step, ignored: Step) =>
		[step, ...tree.values()].find((other) => {
			const { best = 0, declaredOn = null } = states.get(other.id) ?? {};
			const passes = best >= other.criterion || (declaredOn !== null && other !== ignored);
			return passes && pathTo(tree, other.id).includes(step);
		});

	const steps = [...tree.values()].map((step): TreeStep => {
		const exercise = exercises.get(step.exercise);
		const cell = cells.get(step.id);
		const state = states.get(step.id);
		if (!exercise || !cell || !state) throw new Error(`Step ${step.id} is not placed`);
		const wouldLose = state.declaredOn
			? before(step).filter((other) => !passerOf(other, step))
			: [];
		return {
			id: step.id,
			exerciseId: exercise.id,
			name: exercise.name,
			domain: exercise.domain,
			measure: exercise.measure,
			thumbnail: exercise.thumbnail,
			criterion: step.criterion,
			requires: step.requires,
			reinforcedBy: (step.reinforcedBy ?? []).flatMap((id) => {
				const other = tree.get(id);
				return other ? (exercises.get(other.exercise)?.name ?? []) : [];
			}),
			...cell,
			status: state.status,
			best: state.best,
			declaredOn: state.declaredOn,
			passedBy: passerOf(step, step)?.id ?? null,
			wouldPass: before(step).flatMap((other) => (isPassed(other) ? [] : [other.id])),
			wouldLose: wouldLose.map(({ id }) => id)
		};
	});
	steps.sort((a, b) => a.row - b.row || a.column - b.column);

	const onPath = new Set(path.map(({ id }) => id));
	const links = steps.flatMap(({ id, requires, status }) =>
		requires.map((from) => ({ from, to: id, ahead: onPath.has(id) && status !== 'passed' }))
	);

	// L'étape en cours la plus à droite du chemin ; de tout l'arbre sans objectif. À égalité, celle
	// de la ligne du haut.
	const [furthest] = steps
		.filter(({ id, status }) => status === 'current' && (!goal || onPath.has(id)))
		.sort((a, b) => b.column - a.column);
	return {
		categories,
		steps,
		links,
		goalId: goal?.id ?? null,
		focusId: furthest?.id ?? goal?.id ?? null
	};
}
