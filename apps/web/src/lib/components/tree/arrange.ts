// Ce que la grille affiche : les étapes retenues par les options, chacune à sa place.
import type { TreeLink, TreeStep, TreeView } from '#lib/server/web/tree.js';
import { placeSteps, type Place } from './placement';

export interface ViewOptions {
	/** Montre aussi les étapes qui ne mènent à aucune figure. */
	reinforcement: boolean;
	/** Ne montre que les chemins des objectifs et, avec `reinforcement`, ce qui les renforce. */
	goalOnly: boolean;
}

export const DEFAULT_OPTIONS: ViewOptions = { reinforcement: true, goalOnly: false };

export type PlacedStep = TreeStep & Place;

export interface ArrangedTree {
	/** Dans l'ordre de lecture : ligne par ligne, puis vers la droite. */
	steps: PlacedStep[];
	links: TreeLink[];
	goalIds: string[];
	/** Étape sur laquelle la grille s'ouvre. */
	focusId: string | null;
}

export function arrange(
	{ steps, links, goalIds }: TreeView,
	{ reinforcement, goalOnly }: ViewOptions
): ArrangedTree {
	const hasGoal = goalIds.length > 0;
	const isShown = (step: TreeStep) => {
		if (step.forGoal === 'path') return true;
		if (goalOnly && hasGoal) return reinforcement && step.forGoal !== null;
		return reinforcement || !step.reinforcement;
	};
	const shown = steps.filter(isShown);
	const places = placeSteps(shown);
	const placed = shown
		.flatMap((step): PlacedStep[] => {
			const place = places.get(step.id);
			return place ? [{ ...step, ...place }] : [];
		})
		.sort((a, b) => a.row - b.row || a.column - b.column);

	// L'étape en cours la plus avancée des chemins ; de tout l'arbre sans objectif. À égalité, celle de
	// la ligne du haut.
	const [furthest] = placed
		.filter(({ status, forGoal }) => status === 'current' && (!hasGoal || forGoal === 'path'))
		.sort((a, b) => b.depth - a.depth);
	return {
		steps: placed,
		links: links.filter(({ from, to }) => places.has(from) && places.has(to)),
		goalIds,
		focusId: furthest?.id ?? goalIds[0] ?? null
	};
}

function isOptions(value: unknown): value is ViewOptions {
	return (
		typeof value === 'object' &&
		value !== null &&
		'reinforcement' in value &&
		typeof value.reinforcement === 'boolean' &&
		'goalOnly' in value &&
		typeof value.goalOnly === 'boolean'
	);
}

/** Options d'un compte, gardées sur le téléphone. Si le navigateur refuse, elles durent le temps de la page. */
export class OptionsStore {
	readonly #key: string;
	readonly #storage: () => Pick<Storage, 'getItem' | 'setItem'>;

	constructor(userId: string, storage: () => Pick<Storage, 'getItem' | 'setItem'>) {
		this.#key = `proga.tree.${userId}`;
		this.#storage = storage;
	}

	read(): ViewOptions {
		try {
			const value: unknown = JSON.parse(this.#storage().getItem(this.#key) ?? 'null');
			return isOptions(value) ? value : DEFAULT_OPTIONS;
		} catch {
			return DEFAULT_OPTIONS;
		}
	}

	write(options: ViewOptions) {
		try {
			this.#storage().setItem(this.#key, JSON.stringify(options));
		} catch {
			// La page garde les options choisies.
		}
	}
}
