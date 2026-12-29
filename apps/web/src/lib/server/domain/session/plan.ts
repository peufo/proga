// La session du jour : quelles étapes, avec quel dosage. Calculée à chaque lecture, elle tient
// compte de ce qui est déjà fait aujourd'hui.
import type { Catalog } from '../../catalog/catalog';
import type { Measure, Step } from '../../catalog/schema';
import { bestSets, stepStates } from '../progress/progress';
import type { Progress } from '../progress/progress.service';
import {
	doseStep,
	isOver,
	lightDayReason,
	tooHardUntil,
	type Dosage,
	type LightDayReason,
	type SessionResult
} from './dosage';

/** Exercices par jour, au plus. */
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

/** Étape mise de côté après deux jours à 0. */
export interface TooHardStep {
	name: string;
	/** Exercices des étapes juste avant. */
	previous: string[];
	/** Jour où elle revient dans la session, `AAAA-MM-JJ`. */
	until: string;
}

export interface SessionPlan {
	/** Jour civil à noter sur les résultats. */
	today: string;
	/** Sans objectif, ou objectif franchi : rien à proposer. */
	goal: 'missing' | 'passed' | 'open';
	light: {
		/** Pourquoi proposer un jour léger, ou `null`. */
		reason: LightDayReason | null;
		/** Choix déjà fait aujourd'hui, ou `null` avant la première série enregistrée. */
		chosen: boolean | null;
	};
	/** Ce qui reste à faire, dans l'ordre. */
	exercises: PlannedExercise[];
	tooHard: TooHardStep[];
	/** Séries notées aujourd'hui, par exercice. */
	done: { name: string; measure: Measure; sets: number[] }[];
	/** Étapes du chemin dont le critère est atteint aujourd'hui. */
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
	today: string,
	newId: () => string
): SessionPlan {
	const exerciseOf = (id: string) => {
		const exercise = exercises.get(id);
		if (!exercise) throw new Error(`Exercise ${id} is missing from the bank`);
		return exercise;
	};
	const nameOf = (step: Step) => exerciseOf(step.exercise).name;
	const todays = results.filter(({ date }) => date === today);
	const doneToday = Map.groupBy(todays, ({ exerciseId }) => exerciseId);

	// Une série qui franchit une étape termine l'exercice pour aujourd'hui, même si l'étape
	// suivante porte sur lui.
	const before = stepStates(steps, bestSets(results.filter(({ date }) => date < today)), declared);
	const bestToday = bestSets(todays);
	const passed = path.filter(
		({ id, exercise, criterion }) =>
			before.get(id)?.status !== 'passed' && (bestToday.get(exercise) ?? 0) >= criterion
	);
	const passedExercises = new Set(passed.map(({ exercise }) => exercise));

	const tooHard: TooHardStep[] = [];
	const candidates: { step: Step; results: SessionResult[]; lastDay: string }[] = [];
	for (const step of current) {
		if (passedExercises.has(step.exercise)) continue;
		if (candidates.some(({ step: { exercise } }) => exercise === step.exercise)) continue;
		const own = results.filter(({ exerciseId }) => exerciseId === step.exercise);
		if (isOver(step, own, today)) continue;
		const until = tooHardUntil(own, today);
		if (until) {
			const previous = step.requires.flatMap((id) => steps.get(id) ?? []).map(nameOf);
			tooHard.push({ name: nameOf(step), previous, until });
		} else {
			candidates.push({ step, results: own, lastDay: own.at(-1)?.date ?? '' });
		}
	}
	// L'exercice commencé aujourd'hui d'abord, puis le moins récemment travaillé.
	const started = ({ lastDay }: { lastDay: string }) => (lastDay === today ? 0 : 1);
	candidates.sort((a, b) => started(a) - started(b) || a.lastDay.localeCompare(b.lastDay));
	const finished = [...doneToday].filter(
		([id, own]) =>
			(passedExercises.has(id) || own.some(({ session }) => session)) &&
			!candidates.some(({ step }) => step.exercise === id)
	);

	return {
		today,
		goal: !goal ? 'missing' : states.get(goal.id)?.status === 'passed' ? 'passed' : 'open',
		light: {
			reason: lightDayReason(results, today),
			chosen: todays.findLast(({ session }) => session)?.session?.light ?? null
		},
		exercises: candidates
			.slice(0, Math.max(0, EXERCISES_MAX - finished.length))
			.map(({ step, results: own }) => {
				const { name, measure, oneSided = false, cues } = exerciseOf(step.exercise);
				return {
					...doseStep(step, own, today),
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
		done: [...doneToday].flatMap(([id, own]) => {
			// Un exercice disparu de la banque n'a plus de nom à afficher.
			const exercise = exercises.get(id);
			if (!exercise) return [];
			const { name, measure } = exercise;
			return [{ name, measure, sets: own.flatMap(({ sets }) => sets) }];
		}),
		passed: passed.map((step) => {
			const { name, measure } = exerciseOf(step.exercise);
			return { name, measure, criterion: step.criterion };
		})
	};
}
