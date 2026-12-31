// Les choix d'une session, faits sur l'écran de départ, et ce qu'ils gardent de la file du serveur. Ils
// restent sur le téléphone : la liste répond au curseur et au matériel sans réseau.
import { calendarDay } from '#lib/format/dates.js';
import type { Equipment } from '#lib/server/catalog/schema.js';
import type {
	PlannedExercise,
	PlannedStretch,
	SessionPlan,
	TooHardStep,
	WarmUpMove
} from '#lib/server/domain/index.js';
import { isRecord, type DraftStorage } from './draft.js';

/** Durées du curseur, en minutes. */
export const MINUTES = { min: 10, max: 80, step: 10 } as const;
const NORMAL_MINUTES = 40;
/** Durée proposée pour récupérer. Jusqu'à elle, la figure a deux fois moins de séries. */
const LIGHT_MINUTES = 20;

/** Exercices de la figure par session, au plus. */
const FIGURE_MAX = 3;

/** Une durée choisie pour une session jamais commencée vaut pour la prochaine, pendant une heure. */
const CHOICE_LIFE_MS = 60 * 60 * 1000;

/**
 * Temps de figure d'équilibre, en minutes : elle se pratique au-delà des séries. Entre deux durées,
 * en proportion.
 */
const BALANCE_MINUTES = [
	[10, 7],
	[20, 10],
	[40, 15],
	[80, 20]
] as const;

/** Jusqu'à cette durée, l'échauffement prend sa liste courte. */
const SHORT_MINUTES = 20;
/** Mise en place avant une tenue ou un mouvement d'échauffement, en secondes : celle du serveur. */
export const SETUP_SECONDS = 5;
/** Pour changer d'étirement ou se replacer entre deux tenues. */
const STRETCH_CHANGE_SECONDS = 10;
/** Tenues d'un même étirement par session, au plus. */
const HOLDS_MAX = 4;

/** Temps de la souplesse au plus, en minutes. */
function stretchMinutes(minutes: number): number {
	if (minutes <= 10) return 0;
	return minutes <= SHORT_MINUTES ? 3 : 5;
}

/** Un étirement et ses tenues. */
export interface ChosenStretch {
	stretch: PlannedStretch;
	count: number;
}

const holdSeconds = ({ hold, oneSided }: PlannedStretch) =>
	(hold + SETUP_SECONDS) * (oneSided ? 2 : 1) + STRETCH_CHANGE_SECONDS;

const stretchSeconds = (chosen: readonly ChosenStretch[]) =>
	chosen.reduce((total, { stretch, count }) => total + count * holdSeconds(stretch), 0);

/** La liste entière, autant de fois qu'elle tient ; si elle ne tient pas une fois, son début. */
function chooseStretches(stretches: readonly PlannedStretch[], seconds: number): ChosenStretch[] {
	const once = (list: readonly PlannedStretch[]) =>
		list.reduce((total, stretch) => total + holdSeconds(stretch), 0);
	const count = Math.min(HOLDS_MAX, Math.floor(seconds / once(stretches)));
	if (count > 0) return stretches.map((stretch) => ({ stretch, count }));
	let kept = stretches;
	while (once(kept) > seconds) kept = kept.slice(0, -1);
	return kept.map((stretch) => ({ stretch, count: 1 }));
}

function balanceMinutes(minutes: number): number {
	let [low, lowTime]: readonly [number, number] = BALANCE_MINUTES[0];
	for (const [high, time] of BALANCE_MINUTES) {
		if (minutes <= high) {
			const share = high === low ? 0 : (minutes - low) / (high - low);
			return Math.round(lowTime + share * (time - lowTime));
		}
		[low, lowTime] = [high, time];
	}
	return lowTime;
}

/** Ce que l'écran de départ fait choisir. */
export interface Choices {
	/** Durée, en minutes. */
	minutes: number;
	/** Matériel disponible. */
	equipment: readonly Equipment[];
}

export function defaultMinutes({ lightReason }: Pick<SessionPlan, 'lightReason'>): number {
	return lightReason ? LIGHT_MINUTES : NORMAL_MINUTES;
}

export function defaultChoices(plan: SessionPlan): Choices {
	return { minutes: defaultMinutes(plan), equipment: plan.equipment };
}

/** Vrai si `available` suffit : rien n'est nécessaire, ou l'un de `needed` est là. */
export function isFeasible(needed: readonly Equipment[], available: readonly Equipment[]): boolean {
	return needed.length === 0 || needed.some((each) => available.includes(each));
}

/**
 * Ce que le matériel permet dans la file, chaque exercice une seule fois : de chaque progression,
 * l'étape la plus avancée ; de la figure, trois exercices. Ce qui est fait y reste toujours.
 */
export function possibleQueue(
	queue: readonly PlannedExercise[],
	equipment: Choices['equipment']
): PlannedExercise[] {
	const possible = new Set(
		queue
			.filter((exercise) => exercise.done || isFeasible(exercise.equipment, equipment))
			.map(({ exerciseId }) => exerciseId)
	);
	let places = FIGURE_MAX - queue.filter(({ zone, done }) => zone === null && done).length;
	const kept = new Map<string, PlannedExercise>();
	for (const exercise of queue) {
		const { exerciseId, zone, done, fallbackFor } = exercise;
		if (!possible.has(exerciseId) || kept.has(exerciseId)) continue;
		if (!done) {
			if (fallbackFor.some((id) => possible.has(id))) continue;
			if (zone === null && places-- <= 0) continue;
		}
		kept.set(exerciseId, exercise);
	}
	return [...kept.values()];
}

/** Vrai si la session en cours a un résultat, même une seule série pour se situer. */
export function isStarted({ done }: Pick<SessionPlan, 'done'>): boolean {
	return done.length > 0;
}

/** La session, avec les choix faits. */
export interface Selection {
	/** Vrai si la figure a deux fois moins de séries, pour récupérer. */
	light: boolean;
	/** Ce qui reste à faire, dans l'ordre : la figure, puis le renforcement. */
	exercises: PlannedExercise[];
	figure: PlannedExercise[];
	reinforcement: PlannedExercise[];
	/** Exercices de la figure, si le matériel n'en permet aucun ; vide sinon. */
	blocked: PlannedExercise[];
	/** Zones du renforcement, déjà fait compris, la principale d'abord. */
	zones: NonNullable<PlannedExercise['zone']>[];
	/** Plus rien à faire avec ces choix. */
	isEmpty: boolean;
	/** Vide, et la session est finie : elle ne l'est pas si le matériel empêche de la commencer. */
	isOver: boolean;
	/** Durée estimée de ce qui reste, échauffement et souplesse compris. */
	minutes: number;
	/** Mouvements d'échauffement ; aucun une fois la session commencée, ni sans exercice. */
	warmUp: WarmUpMove[];
	/** Étirements qui restent à faire, à la fin. */
	stretches: ChosenStretch[];
	/** Minutes de chaque bloc, dans ce qui reste. */
	times: Record<'warmUp' | 'figure' | 'reinforcement' | 'stretches', number>;
	/** Temps prévu pour la figure d'équilibre, `null` s'il n'y en a pas à faire. */
	balance: number | null;
	/** Exercices de la figure trop durs pour l'instant. */
	tooHard: TooHardStep[];
}

/**
 * Garde de la file ce que le matériel permet, puis la coupe à la durée choisie : la figure d'abord,
 * puis le renforcement dans le temps qui reste.
 * Un exercice trop long laisse sa place au suivant. Ce qui est fait compte toujours : la liste de ce
 * qui reste ne bouge donc pas d'un exercice à l'autre.
 */
export function selectionOf(
	plan: Pick<SessionPlan, 'queue' | 'lightReason' | 'done' | 'warmUp' | 'stretches' | 'tooHard'>,
	{ minutes, equipment }: Choices
): Selection {
	const queue = possibleQueue(plan.queue, equipment);
	const ofFigure = queue.filter(({ zone }) => zone === null);
	const blocked = ofFigure.length > 0 ? [] : plan.queue.filter(({ zone }) => zone === null);
	const light = plan.lightReason !== null && minutes <= LIGHT_MINUTES && blocked.length === 0;
	const moves = plan.warmUp[minutes <= SHORT_MINUTES ? 'short' : 'normal'].filter((move) =>
		isFeasible(move.equipment, equipment)
	);
	const warmUpSeconds = moves.reduce((total, { seconds }) => total + seconds + SETUP_SECONDS, 0);
	const stretches = chooseStretches(
		plan.stretches.filter((stretch) => stretch.done || isFeasible(stretch.equipment, equipment)),
		stretchMinutes(minutes) * 60
	);
	// À la minute : la mise en place des mouvements ne retire pas un exercice.
	const around = Math.round(warmUpSeconds / 60) + Math.ceil(stretchSeconds(stretches) / 60);
	const secondsOf = ({ zone, seconds }: PlannedExercise) =>
		light && zone === null ? seconds.light : seconds.normal;
	const sum = (exercises: PlannedExercise[]) =>
		exercises.reduce((total, exercise) => total + secondsOf(exercise), 0);

	// Une étape ouverte en route s'ajoute, sans rien retirer.
	const expected = queue.filter(({ opened }) => !opened);
	const chosen = new Set(expected.filter(({ done }) => done));
	let left = (minutes - around) * 60 - sum([...chosen]);
	const fill = (exercises: PlannedExercise[]) => {
		for (const exercise of exercises) {
			if (chosen.has(exercise) || secondsOf(exercise) > left) continue;
			chosen.add(exercise);
			left -= secondsOf(exercise);
		}
	};

	const planned = expected.filter(({ zone }) => zone === null);
	const [first] = planned;
	// Le premier exercice de la figure se fait toujours, même un peu trop long.
	if (first && !chosen.has(first)) {
		chosen.add(first);
		left -= secondsOf(first);
	}
	fill(planned);
	const practiced = planned.filter((exercise) => chosen.has(exercise));
	const balance = practiced.some((exercise) => exercise.balance) ? balanceMinutes(minutes) : null;
	/** Temps d'essais libres, après les séries. */
	const free = balance === null ? 0 : Math.max(0, balance * 60 - sum(practiced));
	left -= free;
	fill(expected.filter(({ zone }) => zone !== null));

	const kept = queue.filter((exercise) => exercise.opened || chosen.has(exercise));
	const exercises = kept.filter(({ done }) => !done);
	const toPractice = exercises.some((exercise) => exercise.balance);
	const figure = exercises.filter(({ zone }) => zone === null);
	const reinforcement = exercises.filter(({ zone }) => zone !== null);
	const warmUp = isStarted(plan) || exercises.length === 0 ? [] : moves;
	const stretchesLeft = stretches.filter(({ stretch }) => !stretch.done);
	const figureSeconds = sum(figure) + (toPractice ? free : 0);
	const reinforcementSeconds = sum(reinforcement);
	const inMinutes = (seconds: number) => Math.round(seconds / 60);
	const before = warmUp.length > 0 ? inMinutes(warmUpSeconds) : 0;
	const after = Math.ceil(stretchSeconds(stretchesLeft) / 60);
	const isEmpty = exercises.length === 0 && stretchesLeft.length === 0;
	return {
		light,
		exercises,
		figure,
		reinforcement,
		blocked,
		isEmpty,
		isOver: isEmpty && (isStarted(plan) || blocked.length === 0),
		zones: [...new Set(kept.flatMap(({ zone }) => zone ?? []))],
		minutes: inMinutes(figureSeconds + reinforcementSeconds) + before + after,
		warmUp,
		stretches: stretchesLeft,
		times: {
			warmUp: before,
			figure: inMinutes(figureSeconds),
			reinforcement: inMinutes(reinforcementSeconds),
			stretches: after
		},
		balance: toPractice ? balance : null,
		tooHard: plan.tooHard.filter((step) =>
			ofFigure.some(({ exerciseId }) => exerciseId === step.exerciseId)
		)
	};
}

/**
 * Sessions à choisir, celles dont le matériel permet la figure d'abord ; sinon l'ordre ne change pas. La
 * première est la suggérée : elle fait avancer vers son objectif.
 */
export function rankByEquipment(
	plans: readonly SessionPlan[],
	choicesOf: (plan: SessionPlan) => Choices
): SessionPlan[] {
	const isBlocked = (plan: SessionPlan) => selectionOf(plan, choicesOf(plan)).blocked.length > 0;
	const groups = Map.groupBy(plans, isBlocked);
	return [...(groups.get(false) ?? []), ...(groups.get(true) ?? [])];
}

/** Mouvement d'échauffement en cours, ou `done` ; absent tant qu'il n'a pas commencé. */
export type WarmUpProgress = number | 'done' | undefined;

interface Choice {
	sessionId: string;
	minutes: number;
	warmUp?: WarmUpProgress;
	/** Vrai dès que la session a un résultat. */
	started: boolean;
	/** Dernière écriture, en millisecondes. */
	at: number;
}

function isChoice(value: unknown): value is Choice {
	return (
		typeof value === 'object' &&
		value !== null &&
		'sessionId' in value &&
		typeof value.sessionId === 'string' &&
		'started' in value &&
		typeof value.started === 'boolean' &&
		'at' in value &&
		typeof value.at === 'number' &&
		'minutes' in value &&
		typeof value.minutes === 'number' &&
		value.minutes >= MINUTES.min &&
		value.minutes <= MINUTES.max &&
		value.minutes % MINUTES.step === 0 &&
		(!('warmUp' in value) || value.warmUp === 'done' || typeof value.warmUp === 'number')
	);
}

/** Matériel ajusté sur l'écran de départ : il vaut pour toutes les sessions du jour. */
interface EquipmentChoice {
	/** Jour civil de l'ajustement, à Zurich. */
	day: string;
	/** Session commencée avec lui : il y vaut encore après minuit. */
	sessionId: string;
	equipment: readonly Equipment[];
}

function isEquipmentChoice(value: unknown): value is EquipmentChoice {
	return (
		isRecord(value) &&
		typeof value.day === 'string' &&
		typeof value.sessionId === 'string' &&
		Array.isArray(value.equipment) &&
		value.equipment.every((each) => typeof each === 'string')
	);
}

/**
 * Choix de la dernière session d'un compte, et matériel du jour. Si le navigateur refuse, ils durent le
 * temps de la page.
 */
export class ChoiceStore {
	readonly #key: string;
	readonly #equipmentKey: string;
	readonly #storage: () => Pick<DraftStorage, 'getItem' | 'setItem'>;

	constructor(userId: string, storage: () => Pick<DraftStorage, 'getItem' | 'setItem'>) {
		this.#key = `proga.choices.${userId}`;
		this.#equipmentKey = `proga.equipment.${userId}`;
		this.#storage = storage;
	}

	/**
	 * Choix faits pour la session de `plan`, ou ceux par défaut, et où en est son échauffement.
	 * Tant qu'elle n'a aucun résultat, chaque lecture lui donne un autre identifiant : une durée
	 * récente la suit.
	 */
	choicesFor(plan: SessionPlan): Choices & Pick<Choice, 'warmUp'> {
		const choice = this.#read(this.#key, isChoice);
		const isWaiting = () =>
			!isStarted(plan) && !choice?.started && Date.now() - (choice?.at ?? 0) < CHOICE_LIFE_MS;
		const kept = choice && (choice.sessionId === plan.sessionId || isWaiting()) ? choice : null;
		return {
			minutes: kept?.minutes ?? defaultMinutes(plan),
			equipment: this.#adjusted(plan.sessionId)?.equipment ?? plan.equipment,
			warmUp: kept?.warmUp
		};
	}

	/** Le matériel du jour suit la session : elle le garde après minuit. */
	write(choice: Omit<Choice, 'at'>) {
		this.#write(this.#key, { ...choice, at: Date.now() });
		const { sessionId } = choice;
		const adjusted = this.#adjusted(sessionId);
		if (adjusted) this.#write(this.#equipmentKey, { ...adjusted, sessionId });
	}

	/** Ajuste le matériel pour aujourd'hui, sans toucher au réglage du compte. */
	writeEquipment({ sessionId }: Pick<SessionPlan, 'sessionId'>, equipment: readonly Equipment[]) {
		const adjusted: EquipmentChoice = { day: calendarDay(), sessionId, equipment };
		this.#write(this.#equipmentKey, adjusted);
	}

	/** L'ajustement du jour, ou celui avec lequel `sessionId` a commencé. */
	#adjusted(sessionId: string): EquipmentChoice | null {
		const adjusted = this.#read(this.#equipmentKey, isEquipmentChoice);
		const applies = adjusted?.day === calendarDay() || adjusted?.sessionId === sessionId;
		return applies ? adjusted : null;
	}

	#write(key: string, value: Choice | EquipmentChoice) {
		try {
			this.#storage().setItem(key, JSON.stringify(value));
		} catch {
			// La page garde les choix faits.
		}
	}

	#read<T>(key: string, isValid: (value: unknown) => value is T): T | null {
		try {
			const value: unknown = JSON.parse(this.#storage().getItem(key) ?? 'null');
			return isValid(value) ? value : null;
		} catch {
			return null;
		}
	}
}
