// Le renforcement (doc/story/sport.md, « Une session ») : la rotation des zones, l'objectif qu'elle
// suggère, et quels exercices dans quel ordre. Calculé d'après les résultats d'avant la session, il
// ne change pas en route.
import type { Catalog } from '../../catalog/catalog';
import type { Step, Zone } from '../../catalog/schema';
import { goalPath, pathTo, type GoalPath, type StepState } from '../progress/progress';
import type { Result } from '../results/types';
import type { SessionResult } from './dosage';

type Bank = Pick<Catalog, 'exercises' | 'steps'>;

/** Avec l'objectif de sa session. */
export type GoalResult = SessionResult & Pick<Result, 'goalId'>;

export interface ReinforcementStep {
	step: Step;
	/** Zone de la progression, celle de l'étape citée. */
	zone: Zone;
}

/** Une zone que les objectifs demandent. */
export interface ZoneWork {
	zone: Zone;
	/** Dernière étape de chaque progression qui la renforce. */
	cited: Step[];
	/** Exercices dont les résultats disent quand elle a servi. */
	exercises: ReadonlySet<string>;
}

/**
 * Ce que demande un objectif : les étapes citées par ses étapes en cours, et leurs zones. Si rien ne
 * les renforce, les zones de ces étapes en cours.
 */
function demandOf(
	{ exercises, steps }: Bank,
	{ current }: GoalPath
): { cited: ReinforcementStep[]; zones: Set<Zone> } {
	const ids = new Set(current.flatMap(({ reinforcedBy = [] }) => reinforcedBy));
	const cited = [...ids].map((id) => {
		const step = steps.get(id);
		const zone = step && exercises.get(step.exercise)?.zone;
		if (!step || !zone) throw new Error(`Step ${id} has no zone to reinforce`);
		return { step, zone };
	});
	const own = current.flatMap(({ exercise }) => exercises.get(exercise)?.zone ?? []);
	return { cited, zones: new Set(cited.length > 0 ? cited.map(({ zone }) => zone) : own) };
}

/**
 * Les zones que demandent les objectifs, de la moins à la plus récemment travaillée en session.
 *
 * @param targets objectifs à franchir, avec leurs étapes en cours avant la session
 * @param results résultats d'avant la session, du plus ancien au plus récent
 */
export function zoneRotation(
	bank: Bank,
	targets: readonly GoalPath[],
	results: readonly SessionResult[]
): ZoneWork[] {
	const { exercises, steps } = bank;
	const byZone = new Map<Zone, { cited: Set<Step>; own: string[] }>();
	const workOf = (zone: Zone) => {
		const work = byZone.get(zone) ?? { cited: new Set(), own: [] };
		byZone.set(zone, work);
		return work;
	};
	for (const target of targets) {
		const { cited, zones } = demandOf(bank, target);
		for (const { step, zone } of cited) workOf(zone).cited.add(step);
		if (cited.length > 0) continue;
		for (const zone of zones) {
			const ofZone = target.path.filter(({ exercise }) => exercises.get(exercise)?.zone === zone);
			workOf(zone).own.push(...ofZone.map(({ exercise }) => exercise));
		}
	}

	const ofPaths = new Set(targets.flatMap(({ path }) => path.map(({ exercise }) => exercise)));
	const works = [...byZone].map(([zone, { cited, own }]): ZoneWork => {
		const all = [...cited].flatMap(({ id }) => pathTo(steps, id).map(({ exercise }) => exercise));
		// La figure ne date pas une zone, sauf si elle en a tous les exercices : la zone resterait
		// toujours la première.
		const apart = all.filter((exercise) => !ofPaths.has(exercise));
		const dating = apart.length > 0 ? apart : all;
		return { zone, cited: [...cited], exercises: new Set([...dating, ...own]) };
	});
	return rotate(works, results);
}

/**
 * Pour les zones d'une même session, sa zone principale passe en dernier, et celle qui a eu le moins
 * d'exercices en premier.
 */
function rotate(zones: readonly ZoneWork[], results: readonly SessionResult[]): ZoneWork[] {
	const inSession = results.filter(({ sessionId }) => sessionId !== null);
	const sessions = [...Map.groupBy(inSession, ({ sessionId }) => sessionId).values()].map(
		(session) => [...new Set(session.map(({ exerciseId }) => exerciseId))]
	);
	const ranked = zones.map((work) => {
		const own = (exercise: string) => work.exercises.has(exercise);
		const last = sessions.findLastIndex((session) => session.some(own));
		const session = sessions[last] ?? [];
		const first = session.find((id) => zones.some((each) => each.exercises.has(id)));
		return {
			work,
			last,
			main: first !== undefined && own(first) ? 1 : 0,
			count: session.filter(own).length
		};
	});
	return ranked
		.sort((a, b) => a.last - b.last || a.main - b.main || a.count - b.count)
		.map(({ work }) => work);
}

/** Rang dans la rotation de la zone principale d'un objectif : la première qu'il demande. */
function mainZone(bank: Bank, rotation: readonly ZoneWork[], target: GoalPath): number {
	const { zones } = demandOf(bank, target);
	return rotation.findIndex(({ zone }) => zones.has(zone));
}

/**
 * Objectifs dans l'ordre où les travailler, le suggéré d'abord : celui dont la zone principale vient
 * en premier dans la rotation, puis celui dont la dernière session est la plus ancienne.
 */
export function rankGoals(
	bank: Bank,
	targets: readonly GoalPath[],
	rotation: readonly ZoneWork[],
	results: readonly GoalResult[]
): GoalPath[] {
	return targets
		.map((target) => ({
			target,
			zone: mainZone(bank, rotation, target),
			last: results.findLastIndex(({ goalId }) => goalId === target.goal.id)
		}))
		.sort((a, b) => a.zone - b.zone || a.last - b.last)
		.map(({ target }) => target);
}

/**
 * Tous les exercices de renforcement possibles : la zone principale de l'objectif d'abord, puis les
 * autres de la rotation. Dans une zone, le moins récemment travaillé d'abord.
 *
 * @param target objectif de la session
 * @param results résultats d'avant la session, du plus ancien au plus récent
 */
export function reinforcementQueue(
	bank: Bank,
	rotation: readonly ZoneWork[],
	target: GoalPath,
	states: ReadonlyMap<string, StepState>,
	results: readonly SessionResult[]
): ReinforcementStep[] {
	const ofFigure = new Set(target.current.map(({ exercise }) => exercise));
	const stepsOf = ({ cited }: ZoneWork) =>
		cited.flatMap((last) => {
			// Tout franchi, la progression garde sa dernière étape.
			const open = goalPath(bank.steps, last.id, states)?.current ?? [];
			const step = (open.length > 0 ? open : [last]).find(
				({ exercise }) => !ofFigure.has(exercise)
			);
			return step ?? [];
		});

	const main = rotation[mainZone(bank, rotation, target)];
	const zones = main ? [main, ...rotation.filter((work) => work !== main)] : rotation;
	const lastWorked = ({ exercise }: Step) =>
		results.findLastIndex(({ exerciseId }) => exerciseId === exercise);
	const queue = zones.flatMap((work) =>
		stepsOf(work)
			.sort((a, b) => lastWorked(a) - lastWorked(b))
			.map((step): ReinforcementStep => ({ step, zone: work.zone }))
	);
	// Deux progressions au même exercice n'en donnent qu'un.
	const kept = new Set<string>();
	return queue.filter(({ step: { exercise } }) => {
		const isNew = !kept.has(exercise);
		kept.add(exercise);
		return isNew;
	});
}
