// La session : quelles étapes, avec quel dosage. Calculée à chaque lecture, elle tient compte de ce
// qui y est déjà fait. Rien ne la lie à un jour : on peut en faire plusieurs.
import type { Catalog } from '../../catalog/catalog';
import type { Measure, Step } from '../../catalog/schema';
import { bestSets, stepStates, type Progress } from '../progress/progress';
import {
	doseStep,
	isIn,
	isOver,
	isTooHard,
	lightReason,
	type Dosage,
	type LightReason,
	type SessionAt,
	type SessionResult
} from './dosage';

/** Exercices par session, au plus. */
const EXERCISES_MAX = 3;

export interface PlannedExercise extends Dosage {
	/**
	 * Identifiants des résultats à créer, série d'ouverture à part. Ils rendent l'envoi rejouable,
	 * et viennent d'ici car un navigateur n'en fabrique pas hors HTTPS.
	 */
	ids: { opening: string; sets: string };
	exerciseId: string;
	name: string;
	measure: Measure;
	oneSided: boolean;
	cues: string[];
	criterion: number;
	/** Repos après chaque série, en secondes. */
	rest: number;
}

/** Étape ratée deux sessions de suite, à 0 : elle reste proposée, en commençant par se situer. */
export interface TooHardStep {
	name: string;
	/** Exercices des étapes juste avant. */
	previous: string[];
}

export interface SessionPlan {
	/** À noter sur les résultats : il les rattache à cette session. */
	sessionId: string;
	/** Jour civil à noter sur les résultats. */
	today: string;
	/** Sans objectif, ou objectif franchi : rien à proposer. */
	goal: 'missing' | 'passed' | 'open';
	light: {
		/** Pourquoi proposer une session légère, ou `null`. */
		reason: LightReason | null;
		/** Choix déjà fait pour cette session, ou `null` avant la première série enregistrée. */
		chosen: boolean | null;
	};
	/** Ce qui reste à faire, dans l'ordre. */
	exercises: PlannedExercise[];
	tooHard: TooHardStep[];
	/** Séries notées dans la session, par exercice. */
	done: { name: string; measure: Measure; sets: number[] }[];
	/** Étapes du chemin dont le critère est atteint dans la session. */
	passed: { name: string; measure: Measure; criterion: number }[];
}

/** @param results tous les résultats, du plus ancien au plus récent */
export function planSession(
	{ exercises, steps }: Catalog,
	{
		goal,
		path,
		current,
		states,
		declared
	}: Pick<Progress, 'goal' | 'path' | 'current' | 'states' | 'declared'>,
	results: readonly SessionResult[],
	at: SessionAt & { sessionId: string },
	newId: () => string
): SessionPlan {
	const exerciseOf = (id: string) => {
		const exercise = exercises.get(id);
		if (!exercise) throw new Error(`Exercise ${id} is missing from the bank`);
		return exercise;
	};
	const nameOf = (step: Step) => exerciseOf(step.exercise).name;
	const own = results.filter((result) => isIn(result, at));
	const doneInSession = Map.groupBy(own, ({ exerciseId }) => exerciseId);

	// Une série qui franchit une étape termine l'exercice pour cette session, même si l'étape
	// suivante porte sur lui.
	const earlier = results.filter((result) => !isIn(result, at));
	const before = stepStates(steps, bestSets(earlier), declared);
	const bestInSession = bestSets(own);
	const passed = path.filter(
		({ id, exercise, criterion }) =>
			before.get(id)?.status !== 'passed' && (bestInSession.get(exercise) ?? 0) >= criterion
	);
	const passedExercises = new Set(passed.map(({ exercise }) => exercise));

	const tooHard: TooHardStep[] = [];
	const candidates: { step: Step; results: SessionResult[]; rank: number }[] = [];
	for (const step of current) {
		if (passedExercises.has(step.exercise)) continue;
		if (candidates.some(({ step: { exercise } }) => exercise === step.exercise)) continue;
		const ofExercise = results.filter(({ exerciseId }) => exerciseId === step.exercise);
		if (isTooHard(ofExercise, at.today)) {
			const previous = step.requires.flatMap((id) => steps.get(id) ?? []).map(nameOf);
			tooHard.push({ name: nameOf(step), previous });
		}
		if (isOver(step, ofExercise, at)) continue;
		const last = results.findLastIndex(({ exerciseId }) => exerciseId === step.exercise);
		const rank = doneInSession.has(step.exercise) ? -Infinity : last;
		candidates.push({ step, results: ofExercise, rank });
	}
	// L'exercice commencé dans la session d'abord, puis le moins récemment travaillé.
	candidates.sort((a, b) => (a.rank === b.rank ? 0 : a.rank - b.rank));
	const finished = [...doneInSession].filter(
		([id, noted]) =>
			(passedExercises.has(id) || noted.some(({ session }) => session)) &&
			!candidates.some(({ step }) => step.exercise === id)
	);

	return {
		sessionId: at.sessionId,
		today: at.today,
		goal: !goal ? 'missing' : states.get(goal.id)?.status === 'passed' ? 'passed' : 'open',
		light: {
			reason: lightReason(results, at),
			chosen: own.findLast(({ session }) => session)?.session?.light ?? null
		},
		exercises: candidates
			.slice(0, Math.max(0, EXERCISES_MAX - finished.length))
			.map(({ step, results: ofExercise }) => {
				const { name, measure, oneSided = false, cues } = exerciseOf(step.exercise);
				return {
					...doseStep(step, ofExercise, at),
					ids: { opening: newId(), sets: newId() },
					exerciseId: step.exercise,
					name,
					measure,
					oneSided,
					cues,
					criterion: step.criterion,
					rest: step.rest
				};
			}),
		tooHard,
		done: [...doneInSession].flatMap(([id, noted]) => {
			// Un exercice disparu de la banque n'a plus de nom à afficher.
			const exercise = exercises.get(id);
			if (!exercise) return [];
			const { name, measure } = exercise;
			return [{ name, measure, sets: noted.flatMap(({ sets }) => sets) }];
		}),
		passed: passed.map((step) => {
			const { name, measure } = exerciseOf(step.exercise);
			return { name, measure, criterion: step.criterion };
		})
	};
}
