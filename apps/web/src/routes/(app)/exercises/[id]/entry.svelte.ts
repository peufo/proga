import type { Feedback } from '#lib/server/domain/index.js';
import type { ResultView } from '#lib/server/web/exercises.js';

/** UUID v4. `crypto.randomUUID` n'existe pas hors HTTPS, donc pas sur un téléphone en dev. */
function newId(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	const [version = 0, variant = 0] = [bytes[6], bytes[8]];
	bytes[6] = (version & 0x0f) | 0x40;
	bytes[8] = (variant & 0x3f) | 0x80;
	const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
	return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

/**
 * Saisie d'un nouveau résultat, ou correction de `result`. La page la garde tant qu'elle n'est ni
 * enregistrée ni abandonnée : son `id` ne change pas, et un envoi refait ne note rien en double.
 */
export class Entry {
	readonly id: string;
	readonly result: ResultView | null;
	#openedOn: string;
	date: string = $state('');
	/** `null` : série pas encore remplie. */
	sets: (number | null)[] = $state.raw([null]);
	feedback: Feedback = $state('good');
	/** La feuille demande de confirmer la suppression. */
	removing = $state(false);
	/** Vrai dès le premier envoi : même sans réponse, il a pu être enregistré. */
	sent = false;
	/** Dernier envoi échoué, si la feuille ne le dit pas déjà. */
	failure: { title: string; message: string } | null = $state.raw(null);

	constructor(result: ResultView | null, today: string) {
		this.id = result?.id ?? newId();
		this.result = result;
		this.#openedOn = today;
		this.date = result?.date ?? today;
		if (!result) return;
		this.sets = result.sets;
		this.feedback = result.session?.feedback ?? 'good';
	}

	/** Session dont le retour se corrige, ou `null`. */
	get session() {
		const session = this.result?.session;
		return session?.kind === 'finished' ? session : null;
	}

	/** Un essai au critère est une série seule. */
	get isTrial(): boolean {
		return this.result?.session?.kind === 'trial';
	}

	/** Une série sous l'objectif vaut un échec, comme pendant la session. */
	get missed(): boolean {
		const target = this.session?.target ?? 0;
		return this.sets.some((value) => value !== null && value < target);
	}

	/** Vrai si la saisie diffère de ce que montrait la feuille à son ouverture. */
	get #isChanged(): boolean {
		const { result, sets } = this;
		if (!result) return this.date !== this.#openedOn || sets.some((value) => value !== null);
		return (
			this.date !== result.date ||
			this.feedback !== (result.session?.feedback ?? 'good') ||
			sets.length !== result.sets.length ||
			sets.some((value, index) => value !== result.sets[index])
		);
	}

	/** Vrai si fermer la feuille perdrait quelque chose. */
	get isWorthKeeping(): boolean {
		return this.failure !== null || this.#isChanged;
	}

	/** Vrai si quitter la fiche perdrait des séries : une suppression ratée n'en perd aucune. */
	get isUnsaved(): boolean {
		return this.#isChanged || (this.failure !== null && !this.removing);
	}

	/** Le jour a changé : une saisie encore vierge passe à `today`, une autre garde sa date. */
	moveTo(today: string) {
		if (this.result || this.isWorthKeeping) return;
		this.#openedOn = today;
		this.date = today;
	}

	setValue(index: number, value: number | null) {
		this.sets = this.sets.with(index, value);
	}

	/** Recopie la dernière série : « 3 × 8 » se note en tapant 8 une fois. */
	addSet() {
		this.sets = [...this.sets, this.sets.at(-1) ?? null];
	}

	removeLastSet() {
		this.sets = this.sets.slice(0, -1);
	}
}
