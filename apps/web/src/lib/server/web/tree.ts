// L'écran Progression : les étapes de l'arbre et où on en est. La page les place et choisit celles
// qu'elle montre (`components/tree/arrange.ts`). Sans accès à la base.
import type { Catalog, Exercise } from '#lib/server/catalog/catalog.js';
import type { Step } from '#lib/server/catalog/schema.js';
import { pathTo, type Progress, type StepState } from '#lib/server/domain/index.js';

export interface TreeStep
	extends
		Pick<Exercise, 'name' | 'domain' | 'measure' | 'thumbnail'>,
		Pick<StepState, 'status' | 'best' | 'progress' | 'declaredOn'> {
	id: string;
	exerciseId: string;
	criterion: number;
	requires: string[];
	/** Exercices qui la renforcent sans être obligatoires, par leur nom. */
	reinforcedBy: string[];
	/** Vrai si elle ne mène à aucune figure : une figure est une étape que d'autres renforcent. */
	reinforcement: boolean;
	/** Sur le chemin d'un objectif, ou parmi ce qui renforce ces chemins. */
	forGoal: 'path' | 'reinforcement' | null;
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
	/** Vrai s'il reste à parcourir vers un objectif. */
	ahead: boolean;
}

export interface TreeView {
	/** Dans l'ordre du fichier. */
	steps: TreeStep[];
	links: TreeLink[];
	/** Dans l'ordre où ils ont été ajoutés. */
	goalIds: string[];
}

/** Ce que l'écran affiche, sans la suite de jours. */
export function treeView(
	{ steps: tree, exercises }: Catalog,
	{ goals, states }: Pick<Progress, 'goals' | 'states'>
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

	/** `steps` et tout ce qu'elles demandent. */
	const withPaths = (steps: Iterable<string>) =>
		new Set([...steps].flatMap((id) => pathTo(tree, id).map((step) => step.id)));
	const figures = withPaths(
		[...tree.values()].flatMap(({ id, reinforcedBy = [] }) => (reinforcedBy.length > 0 ? id : []))
	);
	const paths = goals.flatMap(({ path }) => path);
	const onPath = new Set(paths.map(({ id }) => id));
	const reinforcing = withPaths(paths.flatMap(({ reinforcedBy = [] }) => reinforcedBy));
	const goalPartOf = ({ id }: Step): TreeStep['forGoal'] => {
		if (onPath.has(id)) return 'path';
		return reinforcing.has(id) ? 'reinforcement' : null;
	};

	const steps = [...tree.values()].map((step): TreeStep => {
		const exercise = exercises.get(step.exercise);
		const state = states.get(step.id);
		if (!exercise || !state) throw new Error(`Step ${step.id} has no exercise or state`);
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
			reinforcement: !figures.has(step.id),
			forGoal: goalPartOf(step),
			status: state.status,
			best: state.best,
			progress: state.progress,
			declaredOn: state.declaredOn,
			passedBy: passerOf(step, step)?.id ?? null,
			wouldPass: before(step).flatMap((other) => (isPassed(other) ? [] : [other.id])),
			wouldLose: wouldLose.map(({ id }) => id)
		};
	});

	const links = steps.flatMap(({ id, requires, status }) =>
		requires.map((from) => ({ from, to: id, ahead: onPath.has(id) && status !== 'passed' }))
	);
	return { steps, links, goalIds: goals.map(({ goal }) => goal.id) };
}
