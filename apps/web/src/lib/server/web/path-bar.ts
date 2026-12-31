// La barre d'un chemin : une case par étape. Celles qui se suivent sont côte à côte, celles qui sont
// parallèles sont empilées. Calculée d'après les liens, jamais enregistrée.
import type { Step } from '#lib/server/catalog/schema.js';
import type { StepState } from '#lib/server/domain/index.js';

/** Une case de la barre. Colonnes et voies partent de 1, comme dans une grille CSS. */
export interface PathPart {
	id: string;
	/** Première colonne, et celle qui suit la dernière. */
	from: number;
	to: number;
	lane: number;
	/** Part remplie, de 0 à 1. */
	progress: number;
	/** Touche le palier d'avant, ou d'après, du même exercice. */
	joinsPrevious: boolean;
	joinsNext: boolean;
}

/**
 * Place chaque étape de `path`, qui donne chacune après ses prérequis et l'objectif en dernier. Une
 * étape commence juste après ce qu'elle demande et va jusqu'à ce qui la demande : une branche courte
 * s'allonge au lieu de laisser un trou.
 */
export function pathBar(path: readonly Step[], states: ReadonlyMap<string, StepState>): PathPart[] {
	const starts = new Map<string, number>();
	for (const { id, requires } of path) {
		starts.set(id, 1 + Math.max(0, ...requires.map((required) => starts.get(required) ?? 0)));
	}
	const startOf = ({ id }: Step) => starts.get(id) ?? 1;
	const spans = path.map((step) => {
		const from = startOf(step);
		const next = path.filter(({ requires }) => requires.includes(step.id)).map(startOf);
		return { step, from, to: next.length ? Math.min(...next) : from + 1 };
	});

	const placed = new Map<string, { exercise: string; part: PathPart }>();
	/** Colonne où chaque voie se libère. */
	const ends = new Map<number, number>();
	// Dans une même colonne, les étapes suivies de près d'abord : la plus longue suite reste en haut.
	for (const { step, from, to } of spans.toSorted((a, b) => a.from - b.from || a.to - b.to)) {
		const { id, exercise } = step;
		const required = step.requires.flatMap((other) => placed.get(other) ?? []);
		// La voie d'une étape demandée, sinon la première libre, sinon une nouvelle.
		const own = required.map(({ part }) => part.lane).toSorted((a, b) => a - b);
		const lane =
			[...own, ...ends.keys()].find((each) => (ends.get(each) ?? 0) <= from) ?? ends.size + 1;
		ends.set(lane, to);

		const previous = required.find(
			(tier) => tier.exercise === exercise && tier.part.lane === lane && tier.part.to === from
		);
		if (previous) previous.part.joinsNext = true;
		const progress = states.get(id)?.progress ?? 0;
		const joinsPrevious = previous !== undefined;
		placed.set(id, {
			exercise,
			part: { id, from, to, lane, progress, joinsPrevious, joinsNext: false }
		});
	}
	return [...placed.values()].map(({ part }) => part);
}
