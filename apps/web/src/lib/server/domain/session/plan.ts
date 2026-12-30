// La session : quelles étapes, avec quel dosage. Calculée à chaque lecture, elle tient compte de ce
// qui y est déjà fait. Rien ne la lie à un jour : on peut en faire plusieurs. Le serveur rend toute la
// file ; le téléphone la coupe à la durée choisie.
import type { Catalog, Exercise } from '../../catalog/catalog';
import type { Measure, Step, Zone } from '../../catalog/schema';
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
import { reinforcementQueue } from './reinforcement';

/** Exercices de la figure par session, au plus. */
const FIGURE_MAX = 3;

/** Mise en place avant chaque tenue, en secondes. */
export const SETUP_SECONDS = 5;
/** Durée estimée d'une répétition. */
const REP_SECONDS = 3;
/** Pour passer à l'exercice suivant. */
const CHANGE_SECONDS = 30;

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
	/** Zone renforcée ; `null` pour la figure, les étapes en cours du chemin. */
	zone: Zone | null;
	/** Figure d'équilibre : elle demande plus de temps que ses séries. */
	balance: boolean;
	/** Durée estimée avec les repos, en secondes. Fixée avant la session, elle n'y change pas. */
	seconds: { normal: number; light: number };
	/** Étape de la figure ouverte pendant la session : elle s'ajoute à ce qui était prévu. */
	opened: boolean;
	/** Étape déjà franchie avant la session : le renforcement garde la dernière. */
	passed: boolean;
	/** Déjà fait dans la session. */
	done: boolean;
}

/** Mouvement d'échauffement : ni critère, ni résultat. */
export interface WarmUpMove {
	exerciseId: string;
	name: string;
	cues: string[];
	/** Fait d'un côté, puis de l'autre à mi-temps. */
	oneSided: boolean;
	/** Durée, les deux côtés compris. */
	seconds: number;
}

/** Étirement de la figure, noté sans objectif ni retour. */
export interface PlannedStretch {
	/** Identifiant du résultat à créer, comme pour un exercice. */
	ids: { sets: string };
	exerciseId: string;
	name: string;
	measure: 'seconds';
	oneSided: boolean;
	cues: string[];
	/** Durée d'une tenue, en secondes. */
	hold: number;
	/** Déjà fait dans la session. */
	done: boolean;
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
	/** Sans objectif, ou objectif franchi : rien de nouveau à proposer. */
	goal: 'missing' | 'passed' | 'open';
	/** Pourquoi proposer une session légère, ou `null`. */
	lightReason: LightReason | null;
	/**
	 * Tout ce que la session peut contenir, dans l'ordre : la figure, puis le renforcement. À couper
	 * selon la durée choisie.
	 */
	queue: PlannedExercise[];
	/** Avant la figure : la liste normale, et celle d'une session courte. */
	warmUp: { normal: WarmUpMove[]; short: WarmUpMove[] };
	/** Après tout le reste. Fixés avant la session, comme la file. */
	stretches: PlannedStretch[];
	tooHard: TooHardStep[];
	/** Séries notées dans la session, par exercice. */
	done: { name: string; measure: Measure; sets: number[] }[];
	/** Étapes dont le critère est atteint dans la session. */
	passed: { name: string; measure: Measure; criterion: number }[];
}

/** Durée estimée des séries, repos et changement d'exercice compris. */
function secondsOf(
	{ measure, oneSided }: Exercise,
	{ criterion, rest }: Step,
	{ objective, normal, light }: Dosage
): PlannedExercise['seconds'] {
	const target = objective?.target ?? Math.ceil((criterion * 2) / 3);
	const side = measure === 'seconds' ? target + SETUP_SECONDS : target * REP_SECONDS;
	const total = ({ opening, count }: Dosage['normal']) => {
		// Un essai prend la place d'une série.
		const sets = opening === 'situate' ? count + 1 : count;
		return sets * side * (oneSided ? 2 : 1) + (sets - 1) * rest + CHANGE_SECONDS;
	};
	return { normal: total(normal), light: total(light) };
}

/** La première étape de chaque exercice. */
function oneByExercise(steps: readonly Step[]): Step[] {
	return steps.filter(
		({ exercise }, index) => steps.findIndex((step) => step.exercise === exercise) === index
	);
}

/** @param results tous les résultats, du plus ancien au plus récent */
export function planSession(
	catalog: Catalog,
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
	const { exercises, steps, warmUp } = catalog;
	const exerciseOf = (id: string) => {
		const exercise = exercises.get(id);
		if (!exercise) throw new Error(`Exercise ${id} is missing from the bank`);
		return exercise;
	};
	const nameOf = (step: Step) => exerciseOf(step.exercise).name;

	// La file se calcule sur ce qui précède la session, au jour où elle commence : ce qu'on y note ne
	// la change pas, minuit non plus.
	const own = results.filter((result) => isIn(result, at));
	const earlier = results.filter((result) => !isIn(result, at));
	const start = { ...at, today: own[0]?.date ?? at.today };
	const before = stepStates(steps, bestSets(earlier), declared);
	const lastWorked = ({ exercise }: Step) =>
		earlier.findLastIndex(({ exerciseId }) => exerciseId === exercise);

	const planned = path.filter(({ id }) => before.get(id)?.status === 'current');
	const reinforcement = reinforcementQueue(
		catalog,
		{ path, current: planned, states: before },
		earlier
	);
	// Une étape franchie en ouvre d'autres. Celles du même exercice attendent la session suivante.
	const known = new Set(
		[...planned, ...reinforcement.map(({ step }) => step)].map((s) => s.exercise)
	);
	const opened = oneByExercise(current.filter(({ exercise }) => !known.has(exercise)));
	const expected = oneByExercise(planned)
		.sort((a, b) => lastWorked(a) - lastWorked(b))
		.slice(0, FIGURE_MAX);
	const figure = [...expected, ...opened].slice(0, FIGURE_MAX);

	// Les premières étapes n'ont pas toujours d'étirement : ceux de l'objectif servent alors.
	const ofFigure = expected.flatMap(({ stretches = [] }) => stretches);
	const stretches = ofFigure.length > 0 || expected.length === 0 ? ofFigure : goal?.stretches;

	const bestInSession = bestSets(own);
	/** Une série qui franchit une étape termine l'exercice pour cette session. */
	const isPassedNow = ({ id, exercise, criterion }: Step) =>
		before.get(id)?.status !== 'passed' && (bestInSession.get(exercise) ?? 0) >= criterion;

	const plan = (step: Step, zone: Zone | null): PlannedExercise => {
		const exercise = exerciseOf(step.exercise);
		const ofExercise = results.filter(({ exerciseId }) => exerciseId === step.exercise);
		const ofEarlier = ofExercise.filter((result) => !isIn(result, at));
		return {
			...doseStep(step, ofExercise, at),
			ids: { opening: newId(), sets: newId() },
			exerciseId: step.exercise,
			name: exercise.name,
			measure: exercise.measure,
			oneSided: exercise.oneSided ?? false,
			cues: exercise.cues,
			criterion: step.criterion,
			rest: step.rest,
			zone,
			balance: zone === null && exercise.domain === 'balance',
			seconds: secondsOf(exercise, step, doseStep(step, ofEarlier, start)),
			opened: opened.includes(step),
			passed: before.get(step.id)?.status === 'passed',
			done: isPassedNow(step) || isOver(step, ofExercise, at)
		};
	};

	const stretch = (id: string): PlannedStretch => {
		const { name, oneSided = false, cues, hold } = exerciseOf(id);
		if (!hold) throw new Error(`Stretch ${id} has no hold`);
		return {
			ids: { sets: newId() },
			exerciseId: id,
			name,
			measure: 'seconds',
			oneSided,
			cues,
			hold,
			done: bestInSession.has(id)
		};
	};
	const moves = (list: typeof warmUp.normal) =>
		list.map(({ exercise, seconds }): WarmUpMove => {
			const { name, cues, oneSided = false } = exerciseOf(exercise);
			return { exerciseId: exercise, name, cues, oneSided, seconds };
		});

	const isUnderWay = ({ exerciseId, done }: PlannedExercise) =>
		!done && bestInSession.has(exerciseId);

	// Seule la figure propose une session légère : avec six exercices, l'un d'eux échoue presque
	// à chaque fois.
	const ofPath = new Set(path.map(({ exercise }) => exercise));
	const onPath = results.filter(({ exerciseId }) => ofPath.has(exerciseId));
	const others = reinforcement.map(({ step }) => step).filter((step) => !path.includes(step));

	return {
		sessionId: at.sessionId,
		today: at.today,
		goal: !goal ? 'missing' : states.get(goal.id)?.status === 'passed' ? 'passed' : 'open',
		lightReason: lightReason(onPath, start),
		// L'exercice commencé d'abord : une série pour se situer ou un essai en laisse d'autres à faire.
		queue: [
			...figure.map((step) => plan(step, null)),
			...reinforcement.map(({ step, zone }) => plan(step, zone))
		].sort((a, b) => Number(isUnderWay(b)) - Number(isUnderWay(a))),
		warmUp: { normal: moves(warmUp.normal), short: moves(warmUp.short) },
		stretches: [...new Set(stretches)].map(stretch),
		tooHard: figure.flatMap((step) => {
			const ofExercise = results.filter(({ exerciseId }) => exerciseId === step.exercise);
			if (isPassedNow(step) || !isTooHard(ofExercise, at.today)) return [];
			const previous = step.requires.flatMap((id) => steps.get(id) ?? []).map(nameOf);
			return [{ name: nameOf(step), previous }];
		}),
		done: [...Map.groupBy(own, ({ exerciseId }) => exerciseId)].flatMap(([id, noted]) => {
			// Un exercice disparu de la banque n'a plus de nom à afficher.
			const exercise = exercises.get(id);
			if (!exercise) return [];
			const { name, measure } = exercise;
			return [{ name, measure, sets: noted.flatMap(({ sets }) => sets) }];
		}),
		passed: [...path, ...others].filter(isPassedNow).map((step) => {
			const { name, measure } = exerciseOf(step.exercise);
			return { name, measure, criterion: step.criterion };
		})
	};
}
