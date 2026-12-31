// Brouillon de l'exercice en cours, gardé sur le téléphone : un rechargement, une veille ou une
// coupure de réseau ne perd aucune série. Il porte une copie du dosage, que l'arbre ou un autre
// appareil peut changer entre-temps.
import { calendarDay } from '#lib/format/dates.js';
import type { Feedback, PlannedExercise, PlannedStretch } from '#lib/server/domain/index.js';

interface BaseDraft {
	version: typeof VERSION;
	/** Monte à chaque écriture : un onglet en retard se reconnaît et n'écrase rien. */
	revision: number;
	/** Dernière écriture, en millisecondes. */
	touchedAt: number;
	/** Jour à noter, donné par le serveur au début de l'exercice. */
	date: string;
	/** Session dont l'exercice fait partie, donnée par le serveur. */
	sessionId: string;
	/** Étape visée par cette session, donnée avec elle. */
	goalId: string | null;
	/**
	 * Avant la première série, valeur de la série d'ouverture à confirmer, repos, ou retour après
	 * la dernière série. Une tenue en cours n'est pas gardée. Un étirement n'a ni ouverture ni repos.
	 */
	phase: 'ready' | 'check' | 'rest' | 'feedback';
	sets: number[];
	restEndsAt: number | null;
	/** Vrai si le serveur a la dernière version. */
	synced: boolean;
	/** Vrai si le serveur a ces séries, même si le retour a changé depuis ; absent sinon. */
	sent?: boolean;
}

export interface ExerciseDraft extends BaseDraft {
	/** Se situer, essai au critère, ou séries à l'objectif. */
	kind: 'situate' | 'trial' | 'sets';
	exercise: PlannedExercise;
	light: boolean;
	feedback: Feedback;
}

export interface StretchDraft extends BaseDraft {
	kind: 'stretch';
	exercise: PlannedStretch;
	/** Tenues à faire. */
	count: number;
}

export type Draft = ExerciseDraft | StretchDraft;

/** À monter dès que la forme du brouillon change : les anciens sont alors ignorés. */
const VERSION = 5;

/**
 * Durée sans écriture après laquelle la session est finie, en millisecondes : celle du serveur
 * (`SESSION_IDLE_MS`).
 */
export const IDLE_AFTER = 60 * 60 * 1000;

export type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Le même brouillon, dans la même version ? */
export function isSame(a: Draft | null, b: Draft | null): boolean {
	return a?.revision === b?.revision && a?.exercise.ids.sets === b?.exercise.ids.sets;
}

export function isIdle(draft: Draft, now: number): boolean {
	return now - draft.touchedAt > IDLE_AFTER;
}

/**
 * Vrai si `today`, lu sur le serveur, n'est plus le jour en cours d'après ce téléphone. Sert à
 * savoir quand relire : la date notée vient toujours du serveur.
 */
export function isPast(today: string, now: number): boolean {
	return today < calendarDay(new Date(now));
}

/**
 * D'une session finie, donc à noter sans attendre. Une série d'ouverture à confirmer peut franchir
 * une étape : elle attend la réponse, même le lendemain.
 */
export function isToClose(draft: Draft, now: number): boolean {
	const toConfirm = draft.phase === 'check' && draft.sets.length > 0;
	return isIdle(draft, now) && !toConfirm;
}

export interface PendingDraft {
	draft: Draft;
	/** À reprendre, ou d'une session finie et à enregistrer. */
	action: 'resume' | 'save';
}

/**
 * Ce que l'accueil doit dire du brouillon. `null` si le serveur a déjà les séries, ou s'il n'y a
 * rien à garder : son état suffit alors.
 */
export function pendingDraft(draft: Draft | null, now: number): PendingDraft | null {
	if (!draft || draft.synced || draft.sent) return null;
	if (!isToClose(draft, now)) return { draft, action: 'resume' };
	return draft.sets.length > 0 ? { draft, action: 'save' } : null;
}

type Session = Pick<BaseDraft, 'date' | 'sessionId' | 'goalId'>;

const blank = ({ date, sessionId, goalId }: Session): BaseDraft => ({
	version: VERSION,
	revision: 0,
	touchedAt: 0,
	date,
	sessionId,
	goalId,
	phase: 'ready',
	sets: [],
	restEndsAt: null,
	synced: false
});

export function newDraft(
	exercise: PlannedExercise,
	{ light, kind, ...session }: Session & Pick<ExerciseDraft, 'light' | 'kind'>
): ExerciseDraft {
	return { ...blank(session), exercise, light, kind, feedback: 'good' };
}

export function newStretchDraft(
	exercise: PlannedStretch,
	{ count, ...session }: Session & Pick<StretchDraft, 'count'>
): StretchDraft {
	return { ...blank(session), exercise, count, kind: 'stretch' };
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

/** Vrai si `value` a la forme d'un brouillon : ce qui est écrit sur le téléphone a pu s'abîmer. */
function isDraft(value: unknown): value is Draft {
	if (!isRecord(value) || value.version !== VERSION) return false;
	const { exercise, kind, count, sets, date, sessionId, goalId, touchedAt } = value;
	const isWhole = (exercise: Record<string, unknown>) =>
		kind === 'stretch'
			? typeof count === 'number' && typeof exercise.hold === 'number'
			: isRecord(exercise.normal) && isRecord(exercise.light);
	return (
		isRecord(exercise) &&
		typeof exercise.name === 'string' &&
		isRecord(exercise.ids) &&
		isWhole(exercise) &&
		Array.isArray(sets) &&
		sets.every((set) => typeof set === 'number') &&
		typeof sessionId === 'string' &&
		(goalId === null || typeof goalId === 'string') &&
		typeof date === 'string' &&
		!Number.isNaN(Date.parse(date)) &&
		typeof touchedAt === 'number'
	);
}

/**
 * `change` à chaque écriture dans cet onglet, où l'événement `storage` n'arrive pas : un envoi peut
 * finir après que l'on a quitté la session.
 */
export const draftChanges = new EventTarget();

/** Lecture et écriture du brouillon d'un compte ; en mémoire si le navigateur refuse. */
export class DraftStore {
	readonly key: string;
	readonly #storage: () => DraftStorage;
	#memory: string | null = null;
	#failed = false;

	/** @param storage lu à chaque accès : un navigateur peut le refuser, le serveur n'en a pas */
	constructor(userId: string, storage: () => DraftStorage) {
		this.key = `proga.session.${userId}`;
		this.#storage = storage;
	}

	read(): Draft | null {
		try {
			const text = this.#failed ? this.#memory : this.#storage().getItem(this.key);
			const draft: unknown = text ? JSON.parse(text) : null;
			return isDraft(draft) ? draft : null;
		} catch {
			return null;
		}
	}

	write(draft: Draft | null) {
		this.#memory = draft && JSON.stringify(draft);
		try {
			if (this.#memory === null) this.#storage().removeItem(this.key);
			else this.#storage().setItem(this.key, this.#memory);
			this.#failed = false;
		} catch {
			this.#failed = true;
		}
		draftChanges.dispatchEvent(new Event('change'));
	}

	/** Efface le brouillon de ce résultat, changé ailleurs : la session renverrait ses séries. */
	drop(resultId: string) {
		const ids = this.read()?.exercise.ids ?? {};
		if (Object.values(ids).includes(resultId)) this.write(null);
	}
}
