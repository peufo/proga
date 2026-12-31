// La session : quel objectif, quelles étapes, avec quel dosage. Calculée à chaque lecture, elle tient compte de ce
// qui y est déjà fait. Rien ne la lie à un jour : on peut en faire plusieurs. Le serveur rend toute la
// file ; le téléphone en garde ce que permettent le matériel et la durée choisis.
import type { Catalog, Exercise } from '../../catalog/catalog';
import type { Equipment, Measure, Step, Zone } from '../../catalog/schema';
import {
	bestSets,
	goalPath,
	isOpen,
	pathTo,
	stepStates,
	type GoalPath,
	type Progress
} from '../progress/progress';
import {
	doseStep,
	isIn,
	isOver,
	isTooHard,
	lightReason,
	type Dosage,
	type LightReason,
	type SessionAt
} from './dosage';
import { rankGoals, reinforcementQueue, zoneRotation, type GoalResult } from './reinforcement';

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
	/** Matériel qui convient, un seul suffit ; vide si rien n'est nécessaire. */
	equipment: Equipment[];
	/** Zone renforcée ; `null` pour la figure, les étapes en cours du chemin. */
	zone: Zone | null;
	/** Exercices de la file qu'il remplace, si le matériel n'en permet aucun ; vide sinon. */
	fallbackFor: string[];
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
	/** Comme pour un exercice. */
	equipment: Equipment[];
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
	/** Comme pour un exercice. */
	equipment: Equipment[];
	/** Déjà fait dans la session. */
	done: boolean;
}

/** Étape ratée deux sessions de suite, à 0 : elle reste proposée, en commençant par se situer. */
export interface TooHardStep {
	exerciseId: string;
	name: string;
	/** Exercices des étapes juste avant. */
	previous: string[];
}

/** Étape visée par une session, de quoi l'écrire. */
export interface PlannedGoal {
	id: string;
	name: string;
	measure: Measure;
	criterion: number;
}

export interface SessionPlan {
	/** À noter sur les résultats : il les rattache à cette session. */
	sessionId: string;
	/** Jour civil à noter sur les résultats. */
	today: string;
	/** À noter sur les résultats, comme `sessionId` ; `null` si aucun objectif n'est à franchir. */
	goal: PlannedGoal | null;
	/** Nombre d'objectifs, et de ceux qui restent à franchir. */
	goals: { total: number; open: number };
	/** Matériel disponible par défaut. */
	equipment: readonly Equipment[];
	/** Pourquoi proposer une session légère, ou `null`. */
	lightReason: LightReason | null;
	/**
	 * Tout ce que la session peut contenir, dans l'ordre : la figure, puis le renforcement. À filtrer
	 * selon le matériel, puis à couper à la durée choisie. Un exercice peut y être deux fois.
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

/** Ce qu'une session demande, en plus de son moment. */
type PlanAt = SessionAt & Pick<SessionPlan, 'sessionId' | 'equipment'>;

/** La première étape de chaque exercice. */
function oneByExercise(steps: readonly Step[]): Step[] {
	return steps.filter(
		({ exercise }, index) => steps.findIndex((step) => step.exercise === exercise) === index
	);
}

type PlanFrom = Pick<Progress, 'goals' | 'states' | 'declared'>;

/** @param earlier résultats d'avant la session */
function rankedBefore(
	catalog: Catalog,
	goalIds: Iterable<string>,
	declared: Progress['declared'],
	earlier: readonly GoalResult[]
) {
	const before = stepStates(catalog.steps, bestSets(earlier), declared);
	const open = [...goalIds]
		.flatMap((id) => goalPath(catalog.steps, id, before) ?? [])
		.filter(isOpen);
	const rotation = zoneRotation(catalog, open, earlier);
	return { before, rotation, ranked: rankGoals(catalog, open, rotation, earlier) };
}

/**
 * Les nouvelles sessions qu'on peut préférer à `plan`, une par objectif à franchir ; aucune s'il n'en
 * reste qu'un. Si `plan` a déjà des séries, la suggérée vient en premier ; sinon c'est `plan`.
 */
export function otherSessions(
	catalog: Catalog,
	progress: PlanFrom,
	plan: SessionPlan,
	results: readonly GoalResult[],
	at: PlanAt,
	newId: () => string
): SessionPlan[] {
	const goalIds = progress.goals.map(({ goal }) => goal.id);
	const { ranked } = rankedBefore(catalog, goalIds, progress.declared, results);
	const isUnderWay = plan.done.length > 0;
	const others = isUnderWay && ranked.length > 1 ? ranked : ranked.slice(1);
	return others.map(({ goal }) =>
		planSession(catalog, progress, results, { ...at, goalId: goal.id }, newId)
	);
}

/** Résultats de la figure de leur session, sans ceux du renforcement. */
function ofFigures(
	{ steps }: Catalog,
	goals: readonly GoalPath[],
	results: readonly GoalResult[]
): GoalResult[] {
	const figures = new Map(
		[...new Set(results.map(({ goalId }) => goalId))].map((id) => {
			// Une session d'avant plusieurs objectifs ne dit pas le sien.
			const path = id === null ? goals.flatMap(({ path }) => path) : pathTo(steps, id);
			return [id, new Set(path.map(({ exercise }) => exercise))];
		})
	);
	return results.filter(({ goalId, exerciseId }) => figures.get(goalId)?.has(exerciseId));
}

/**
 * Dit si un exercice fatigue une zone de `figure`. L'équilibre n'en fatigue pas : c'est surtout de la
 * technique, qui se pratique chaque jour.
 */
function sharesZoneWith(
	{ exercises }: Catalog,
	figure: readonly Step[]
): (exerciseId: string) => boolean {
	const zoneOf = (id: string) => {
		const { domain, zone } = exercises.get(id) ?? {};
		return zone && domain !== 'balance' ? zone : null;
	};
	const zones = new Set(figure.map(({ exercise }) => zoneOf(exercise)));
	return (id) => {
		const zone = zoneOf(id);
		return zone !== null && zones.has(zone);
	};
}

/**
 * La session d'un objectif : celui que ses résultats portent déjà, sinon `at.goalId`, sinon le
 * suggéré. Un objectif inconnu ou atteint laisse aussi la place au suggéré.
 *
 * @param results tous les résultats, du plus ancien au plus récent
 */
export function planSession(
	catalog: Catalog,
	{ goals, states, declared }: PlanFrom,
	results: readonly GoalResult[],
	at: PlanAt & { goalId?: string },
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
	// Retiré en route, l'objectif de la session y reste.
	const notedId = own.find(({ goalId }) => goalId !== null)?.goalId;
	const goalIds = new Set(goals.map(({ goal }) => goal.id));
	if (notedId) goalIds.add(notedId);
	const { before, rotation, ranked } = rankedBefore(catalog, goalIds, declared, earlier);
	const target =
		(notedId && goalPath(steps, notedId, before)) ||
		ranked.find(({ goal }) => goal.id === at.goalId) ||
		(ranked[0] ?? null);
	const path = target?.path ?? [];
	const lastWorked = ({ exercise }: Step) =>
		earlier.findLastIndex(({ exerciseId }) => exerciseId === exercise);

	const planned = target?.current ?? [];
	const reinforcement = target
		? reinforcementQueue(catalog, rotation, target, before, earlier)
		: [];
	// Une étape franchie en ouvre d'autres. Celles du même exercice attendent la session suivante.
	const known = new Set(
		[...planned, ...reinforcement.map(({ step }) => step)].map((s) => s.exercise)
	);
	const current = (target && goalPath(steps, target.goal.id, states)?.current) ?? [];
	const opened = oneByExercise(current.filter(({ exercise }) => !known.has(exercise)));
	const expected = oneByExercise(planned).sort((a, b) => lastWorked(a) - lastWorked(b));
	const figure = [...expected, ...opened];

	// Les premières étapes n'ont pas toujours d'étirement : ceux de l'objectif servent alors.
	const ofFigure = expected.flatMap(({ stretches = [] }) => stretches);
	const stretches =
		ofFigure.length > 0 || expected.length === 0 ? ofFigure : target?.goal.stretches;

	const bestInSession = bestSets(own);
	/** Une série qui franchit une étape termine l'exercice pour cette session. */
	const isPassedNow = ({ id, exercise, criterion }: Step) =>
		before.get(id)?.status !== 'passed' && (bestInSession.get(exercise) ?? 0) >= criterion;

	const plan = (
		step: Step,
		zone: Zone | null = null,
		fallbackFor: string[] = []
	): PlannedExercise => {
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
			equipment: exercise.equipment ?? [],
			zone,
			fallbackFor,
			balance: zone === null && exercise.domain === 'balance',
			seconds: secondsOf(exercise, step, doseStep(step, ofEarlier, start)),
			opened: opened.includes(step),
			passed: before.get(step.id)?.status === 'passed',
			done: isPassedNow(step) || isOver(step, ofExercise, at)
		};
	};

	const stretch = (id: string): PlannedStretch => {
		const { name, oneSided = false, cues, hold, equipment = [] } = exerciseOf(id);
		if (!hold) throw new Error(`Stretch ${id} has no hold`);
		return {
			ids: { sets: newId() },
			exerciseId: id,
			name,
			measure: 'seconds',
			oneSided,
			cues,
			hold,
			equipment,
			done: bestInSession.has(id)
		};
	};
	const plannedGoal = ({ id, exercise, criterion }: Step): PlannedGoal => {
		const { name, measure } = exerciseOf(exercise);
		return { id, name, measure, criterion };
	};
	const moves = (list: typeof warmUp.normal) =>
		list.map(({ exercise, seconds }): WarmUpMove => {
			const { name, cues, oneSided = false, equipment = [] } = exerciseOf(exercise);
			return { exerciseId: exercise, name, cues, oneSided, seconds, equipment };
		});

	const isUnderWay = ({ exerciseId, done }: PlannedExercise) =>
		!done && bestInSession.has(exerciseId);

	return {
		sessionId: at.sessionId,
		today: at.today,
		goal: target && plannedGoal(target.goal),
		goals: {
			total: goals.length,
			open: goals.filter(isOpen).length
		},
		equipment: at.equipment,
		// Seule la figure en propose une : avec six exercices, l'un d'eux échoue presque à chaque fois.
		lightReason: lightReason(
			ofFigures(catalog, goals, results),
			start,
			sharesZoneWith(catalog, planned)
		),
		// L'exercice commencé d'abord : une série pour se situer ou un essai en laisse d'autres à faire.
		queue: [
			...figure.map((step) => plan(step)),
			...reinforcement.map(({ step, zone, fallbackFor }) => plan(step, zone, fallbackFor))
		].sort((a, b) => Number(isUnderWay(b)) - Number(isUnderWay(a))),
		warmUp: { normal: moves(warmUp.normal), short: moves(warmUp.short) },
		stretches: [...new Set(stretches)].map(stretch),
		tooHard: figure.flatMap((step) => {
			const ofExercise = results.filter(({ exerciseId }) => exerciseId === step.exercise);
			if (isPassedNow(step) || !isTooHard(ofExercise, at.today)) return [];
			const previous = step.requires.flatMap((id) => steps.get(id) ?? []).map(nameOf);
			return [{ exerciseId: step.exercise, name: nameOf(step), previous }];
		}),
		done: [...Map.groupBy(own, ({ exerciseId }) => exerciseId)].flatMap(([id, noted]) => {
			// Un exercice disparu de la banque n'a plus de nom à afficher.
			const exercise = exercises.get(id);
			if (!exercise) return [];
			const { name, measure } = exercise;
			return [{ name, measure, sets: noted.flatMap(({ sets }) => sets) }];
		}),
		passed: [...new Set([...path, ...reinforcement.map(({ step }) => step)])]
			.filter(isPassedNow)
			.map((step) => {
				const { name, measure } = exerciseOf(step.exercise);
				return { name, measure, criterion: step.criterion };
			})
	};
}
