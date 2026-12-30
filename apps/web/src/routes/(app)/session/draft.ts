// Brouillon de l'exercice en cours, gardé sur le téléphone : un rechargement, une veille ou une
// coupure de réseau ne perd aucune série. Il porte une copie du dosage, que l'arbre ou un autre
// appareil peut changer entre-temps.
import { calendarDay } from '#lib/format/dates.js';
import type { Feedback, PlannedExercise } from '#lib/server/domain/index.js';

export interface Draft {
	version: typeof VERSION;
	/** Monte à chaque écriture : un onglet en retard se reconnaît et n'écrase rien. */
	revision: number;
	/** Dernière écriture, en millisecondes. */
	touchedAt: number;
	/** Jour à noter, donné par le serveur au début de l'exercice. */
	date: string;
	light: boolean;
	exercise: PlannedExercise;
	/** Se situer, essai au critère, ou séries à l'objectif. */
	kind: 'situate' | 'trial' | 'sets';
	/**
	 * Avant la première série, valeur de la série d'ouverture à confirmer, repos, ou retour après
	 * la dernière série. Une tenue en cours n'est pas gardée.
	 */
	phase: 'ready' | 'check' | 'rest' | 'feedback';
	sets: number[];
	restEndsAt: number | null;
	feedback: Feedback;
	/** Vrai si le serveur a la dernière version. */
	synced: boolean;
}

/** À monter dès que la forme du brouillon change : les anciens sont alors ignorés. */
const VERSION = 1;

/** Durée sans écriture après laquelle l'exercice n'est sûrement plus en cours, en millisecondes. */
const IDLE_AFTER = 60 * 60 * 1000;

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

/** Laissé un autre jour. Une session qui passe minuit garde le sien. */
export function isAbandoned(draft: Draft, today: string, now: number): boolean {
	return draft.date < today && isIdle(draft, now);
}

export function newDraft(
	exercise: PlannedExercise,
	{ date, light, kind }: Pick<Draft, 'date' | 'light' | 'kind'>
): Draft {
	return {
		version: VERSION,
		revision: 0,
		touchedAt: 0,
		date,
		light,
		exercise,
		kind,
		phase: 'ready',
		sets: [],
		restEndsAt: null,
		feedback: 'good',
		synced: false
	};
}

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
			const draft: Draft | null = text ? JSON.parse(text) : null;
			return draft?.version === VERSION ? draft : null;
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
	}

	/** Efface le brouillon de ce résultat, changé ailleurs : la session renverrait ses séries. */
	drop(resultId: string) {
		const ids = this.read()?.exercise.ids;
		if (ids?.sets === resultId || ids?.opening === resultId) this.write(null);
	}
}
