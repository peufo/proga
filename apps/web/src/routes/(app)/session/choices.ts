// Les choix d'une session, faits sur l'écran de départ, et ce qu'ils gardent de la file du serveur. Ils
// restent sur le téléphone : la liste répond au curseur sans réseau. Le matériel viendra ici (t19).
import type { PlannedExercise, SessionPlan } from '#lib/server/domain/index.js';
import type { DraftStorage } from './draft.js';

/** Durées du curseur, en minutes. */
export const MINUTES = { min: 10, max: 80, step: 10 } as const;
const NORMAL_MINUTES = 40;
/** Durée proposée pour récupérer. Jusqu'à elle, la figure a deux fois moins de séries. */
const LIGHT_MINUTES = 20;

/** Un choix fait pour une session jamais commencée vaut pour la prochaine, pendant une heure. */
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

/** Échauffement et souplesse, en minutes : réservés dans la durée, pas encore guidés. */
export function aroundOf(minutes: number): { warmUp: number; stretches: number } {
	return {
		warmUp: minutes <= 20 ? 3 : 5,
		stretches: minutes <= 10 ? 0 : minutes <= 20 ? 3 : 5
	};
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

export function defaultMinutes({ lightReason }: Pick<SessionPlan, 'lightReason'>): number {
	return lightReason ? LIGHT_MINUTES : NORMAL_MINUTES;
}

/** Vrai si la session en cours a un résultat, même une seule série pour se situer. */
export function isStarted({ done }: Pick<SessionPlan, 'done'>): boolean {
	return done.length > 0;
}

/** La session à la durée choisie. */
export interface Selection {
	/** Vrai si la figure a deux fois moins de séries, pour récupérer. */
	light: boolean;
	/** Ce qui reste à faire, dans l'ordre. */
	exercises: PlannedExercise[];
	/** Zones du renforcement, déjà fait compris, la principale d'abord. */
	zones: NonNullable<PlannedExercise['zone']>[];
	/** Durée estimée de ce qui reste, échauffement et souplesse compris. */
	minutes: number;
	/** Part de l'échauffement, nulle une fois la session commencée, et de la souplesse. */
	warmUp: number;
	stretches: number;
	/** Temps prévu pour la figure d'équilibre, `null` s'il n'y en a pas à faire. */
	balance: number | null;
}

/**
 * Coupe la file à la durée choisie : la figure d'abord, puis le renforcement dans le temps qui reste.
 * Un exercice trop long laisse sa place au suivant. Ce qui est fait compte toujours : la liste de ce
 * qui reste ne bouge donc pas d'un exercice à l'autre.
 */
export function selectionOf(
	plan: Pick<SessionPlan, 'queue' | 'lightReason' | 'done'>,
	minutes: number
): Selection {
	const light = plan.lightReason !== null && minutes <= LIGHT_MINUTES;
	const { warmUp, stretches } = aroundOf(minutes);
	const secondsOf = ({ zone, seconds }: PlannedExercise) =>
		light && zone === null ? seconds.light : seconds.normal;
	const sum = (exercises: PlannedExercise[]) =>
		exercises.reduce((total, exercise) => total + secondsOf(exercise), 0);

	// Une étape ouverte en route s'ajoute, sans rien retirer.
	const expected = plan.queue.filter(({ opened }) => !opened);
	const chosen = new Set(expected.filter(({ done }) => done));
	let left = (minutes - warmUp - stretches) * 60 - sum([...chosen]);
	const fill = (exercises: PlannedExercise[]) => {
		for (const exercise of exercises) {
			if (chosen.has(exercise) || secondsOf(exercise) > left) continue;
			chosen.add(exercise);
			left -= secondsOf(exercise);
		}
	};

	const figure = expected.filter(({ zone }) => zone === null);
	const [first] = figure;
	// Le premier exercice de la figure se fait toujours, même un peu trop long.
	if (first && !chosen.has(first)) {
		chosen.add(first);
		left -= secondsOf(first);
	}
	fill(figure);
	const practiced = figure.filter((exercise) => chosen.has(exercise));
	const balance = practiced.some((exercise) => exercise.balance) ? balanceMinutes(minutes) : null;
	/** Temps d'essais libres, après les séries. */
	const free = balance === null ? 0 : Math.max(0, balance * 60 - sum(practiced));
	left -= free;
	fill(expected.filter(({ zone }) => zone !== null));

	const kept = plan.queue.filter((exercise) => exercise.opened || chosen.has(exercise));
	const exercises = kept.filter(({ done }) => !done);
	const toPractice = exercises.some((exercise) => exercise.balance);
	const before = isStarted(plan) ? 0 : warmUp;
	const work = sum(exercises) + (toPractice ? free : 0);
	return {
		light,
		exercises,
		zones: [...new Set(kept.flatMap(({ zone }) => zone ?? []))],
		minutes: Math.round(work / 60) + before + stretches,
		warmUp: before,
		stretches,
		balance: toPractice ? balance : null
	};
}

interface Choice {
	sessionId: string;
	minutes: number;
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
		value.minutes % MINUTES.step === 0
	);
}

/** Choix de la dernière session d'un compte. Si le navigateur refuse, ils durent le temps de la page. */
export class ChoiceStore {
	readonly #key: string;
	readonly #storage: () => Pick<DraftStorage, 'getItem' | 'setItem'>;

	constructor(userId: string, storage: () => Pick<DraftStorage, 'getItem' | 'setItem'>) {
		this.#key = `proga.choices.${userId}`;
		this.#storage = storage;
	}

	/**
	 * Durée choisie pour la session de `plan`, ou celle par défaut. Tant qu'elle n'a aucun résultat,
	 * chaque lecture lui donne un autre identifiant : un choix récent la suit.
	 */
	minutesFor(plan: SessionPlan): number {
		const choice = this.#read();
		const isWaiting = () =>
			!isStarted(plan) && !choice?.started && Date.now() - (choice?.at ?? 0) < CHOICE_LIFE_MS;
		return choice && (choice.sessionId === plan.sessionId || isWaiting())
			? choice.minutes
			: defaultMinutes(plan);
	}

	write(choice: Omit<Choice, 'at'>) {
		try {
			this.#storage().setItem(this.#key, JSON.stringify({ ...choice, at: Date.now() }));
		} catch {
			// La page garde la durée choisie.
		}
	}

	#read(): Choice | null {
		try {
			const value: unknown = JSON.parse(this.#storage().getItem(this.#key) ?? 'null');
			return isChoice(value) ? value : null;
		} catch {
			return null;
		}
	}
}
