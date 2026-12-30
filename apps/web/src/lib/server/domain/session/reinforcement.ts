// Le renforcement (doc/story/sport.md, « Une session ») : la zone de la session, et quels exercices
// dans quel ordre. Calculé d'après les résultats d'avant la session, il ne change pas en route.
import type { Catalog } from '../../catalog/catalog';
import type { Step, Zone } from '../../catalog/schema';
import { pathTo, type StepState } from '../progress/progress';
import type { SessionResult } from './dosage';

export interface ReinforcementStep {
	step: Step;
	/** Zone de la progression, celle de l'étape citée. */
	zone: Zone;
}

interface ZoneWork {
	steps: Step[];
	/** Exercices de ses progressions, hors du chemin : leurs résultats disent quand elle a servi. */
	exercises: Set<string>;
}

/**
 * Tous les exercices de renforcement possibles, la zone de la session d'abord, puis les suivantes de
 * la rotation. Dans une zone, le moins récemment travaillé d'abord.
 *
 * @param current étapes en cours du chemin, dont « renforcé par » donne les progressions
 * @param results résultats d'avant la session, du plus ancien au plus récent
 */
export function reinforcementQueue(
	{ exercises, steps }: Pick<Catalog, 'exercises' | 'steps'>,
	{
		path,
		current,
		states
	}: { path: readonly Step[]; current: readonly Step[]; states: ReadonlyMap<string, StepState> },
	results: readonly SessionResult[]
): ReinforcementStep[] {
	const ofFigure = new Set(current.map(({ exercise }) => exercise));
	const ofPath = new Set(path.map(({ exercise }) => exercise));

	const zones = new Map<Zone, ZoneWork>();
	for (const id of new Set(current.flatMap(({ reinforcedBy = [] }) => reinforcedBy))) {
		const cited = steps.get(id);
		const zone = cited && exercises.get(cited.exercise)?.zone;
		if (!cited || !zone) throw new Error(`Step ${id} has no zone to reinforce`);
		const work = zones.get(zone) ?? { steps: [], exercises: new Set() };
		zones.set(zone, work);

		const progression = pathTo(steps, id);
		for (const { exercise } of progression) if (!ofPath.has(exercise)) work.exercises.add(exercise);
		// Tout franchi, la progression garde sa dernière étape.
		const open = progression.filter((step) => states.get(step.id)?.status === 'current');
		const step = (open.length > 0 ? open : [cited]).find(({ exercise }) => !ofFigure.has(exercise));
		if (step) work.steps.push(step);
	}

	const lastWorked = ({ exercise }: Step) =>
		results.findLastIndex(({ exerciseId }) => exerciseId === exercise);
	const queue = rotate(zones, results).flatMap(([zone, work]) =>
		work.steps
			.toSorted((a, b) => lastWorked(a) - lastWorked(b))
			.map((step): ReinforcementStep => ({ step, zone }))
	);
	// Deux progressions au même exercice n'en donnent qu'un.
	const kept = new Set<string>();
	return queue.filter(({ step: { exercise } }) => {
		const isNew = !kept.has(exercise);
		kept.add(exercise);
		return isNew;
	});
}

/**
 * Zones de la moins à la plus récemment travaillée en session. Pour celles d'une même session, sa
 * zone principale passe en dernier, et celle qui a eu le moins d'exercices en premier.
 */
function rotate(zones: Map<Zone, ZoneWork>, results: readonly SessionResult[]) {
	const inSession = results.filter(({ sessionId }) => sessionId !== null);
	const sessions = [...Map.groupBy(inSession, ({ sessionId }) => sessionId).values()].map(
		(session) => [...new Set(session.map(({ exerciseId }) => exerciseId))]
	);
	const ranked = [...zones].map(([zone, work]) => {
		const own = (exercise: string) => work.exercises.has(exercise);
		const last = sessions.findLastIndex((session) => session.some(own));
		const session = sessions[last] ?? [];
		const first = session.find((id) => [...zones.values()].some((each) => each.exercises.has(id)));
		return {
			entry: [zone, work] as const,
			last,
			main: first !== undefined && own(first) ? 1 : 0,
			count: session.filter(own).length
		};
	});
	return ranked
		.sort((a, b) => a.last - b.last || a.main - b.main || a.count - b.count)
		.map(({ entry }) => entry);
}
