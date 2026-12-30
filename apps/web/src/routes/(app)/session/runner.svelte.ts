// Déroulé de la session sur le téléphone. Le serveur dit quoi faire (`SessionPlan`) ; le runner
// enchaîne les séries, garde le brouillon et envoie chaque exercice dès sa dernière série.
import { isHttpError } from '@sveltejs/kit';
import type { Feedback, PlannedExercise, Result, SessionPlan } from '#lib/server/domain/index.js';
import { VALUE_MAX } from '#lib/format/measures.js';
import {
	isIdle,
	isPast,
	isSame,
	isToClose,
	newDraft,
	type Draft,
	type DraftStore
} from './draft.js';
import { ChoiceStore, defaultMinutes, isStarted, selectionOf } from './choices.js';
import { inTime } from './in-time.js';
import type { SaveOutcome } from './session.remote.js';
import { closedDraftText, passedText } from './text.js';

/** Temps pour se mettre en place avant une tenue, en millisecondes. */
export const SETUP_MS = 5000;
/** Demande une nouvelle session au serveur. */
const NEW_SESSION = 'new';
/** Au-delà, un signal sonore arriverait trop tard pour être utile. */
const SIGNAL_LATE_MS = 1500;

/** Série en cours ; perdue si la page se recharge. */
export type Work =
	/** Tenue : mise en place jusqu'à `startsAt`, puis jusqu'à `endsAt` ou au toucher. */
	| { stage: 'hold'; startsAt: number; endsAt: number | null; first: number | null }
	/** Premier côté fait. */
	| { stage: 'switch'; first: number }
	/** Répétitions, après un repos. */
	| { stage: 'reps' };

/** Pourquoi le dernier envoi a échoué. */
export type Problem = 'offline' | 'signed-out' | 'refused';

export type SessionResultInput = Omit<Result, 'createdAt' | 'sessionId'> & { sessionId: string };

interface Options {
	plan: SessionPlan;
	store: DraftStore;
	choices: ChoiceStore;
	save: (input: SessionResultInput) => Promise<SaveOutcome>;
	/** Vrai si le plan est celui d'une nouvelle session demandée : le serveur ne la connaît pas. */
	isNew?: boolean;
	/** Relit la session en cours ou la prochaine ; sinon celle demandée, ou une nouvelle (`new`). */
	reload: (asked?: string) => Promise<SessionPlan>;
	/** Fin d'une tenue ou d'un repos, à l'heure. */
	signal?: () => void;
}

/** Nombre de séries à l'objectif. */
export function setCount({ exercise, light }: Draft): number {
	return exercise[light ? 'light' : 'normal'].count;
}

/** Ce que vise la série : le critère pour un essai, rien pour se situer. */
export function targetOf({ exercise, kind }: Draft): number | null {
	if (kind === 'situate') return null;
	return kind === 'trial' ? exercise.criterion : (exercise.objective?.target ?? null);
}

/** Une série sous l'objectif : l'exercice est un échec, quel que soit le retour. */
export function isMissed(draft: Draft): boolean {
	const target = targetOf(draft) ?? 0;
	return draft.sets.some((value) => value < target);
}

/** Une série au critère franchit l'étape, même si une autre est ratée. Une seule fois. */
export function isPassed({ sets, exercise }: Draft): boolean {
	return !exercise.passed && sets.some((value) => value >= exercise.criterion);
}

/** Retour retenu. */
export function feedbackOf(draft: Draft): Feedback {
	return isMissed(draft) ? 'failure' : draft.feedback;
}

/** Résultat à enregistrer, ou `null` sans aucune série. */
export function resultOf(draft: Draft): SessionResultInput | null {
	const { exercise, date, sessionId, sets, kind, phase, light } = draft;
	if (sets.length === 0) return null;
	const target = targetOf(draft);
	const { ids, exerciseId } = exercise;
	return {
		id: kind === 'sets' ? ids.sets : ids.opening,
		exerciseId,
		sessionId,
		date,
		sets,
		// Sans retour : un essai au critère, ou un exercice interrompu.
		session:
			target === null
				? null
				: {
						target,
						feedback: phase === 'feedback' ? feedbackOf(draft) : null,
						light: kind === 'sets' && light
					}
	};
}

export class SessionRunner {
	plan: SessionPlan;
	/** Durée choisie. */
	minutes: number;
	draft: Draft | null = $state.raw(null);
	work: Work | null = $state.raw(null);
	now = $state(Date.now());
	problem: Problem | null = $state(null);
	saving = $state(false);
	/** « Suivant » demandé, en attente de l'envoi. */
	advancing = $state(false);
	/** Arrêtée, ou plus rien à faire après un exercice. */
	ended = $state(false);
	/** Annonce en tête de l'écran suivant : étape franchie, brouillon d'une autre session noté. */
	message: string | null = $state(null);
	/** Le brouillon a été relu : avant, on ne sait pas quoi afficher. */
	opened = $state(false);
	/** Brouillon d'une session finie, en cours d'envoi. */
	closing = $state(false);
	/** Départ ou nouvelle session demandés, en attente du serveur. */
	starting = $state(false);
	/** La session n'a pas pu être relue : on ne démarre pas sur une ancienne. */
	outdated = $state(false);

	readonly #store: DraftStore;
	readonly #choices: ChoiceStore;
	readonly #save: Options['save'];
	readonly #reload: Options['reload'];
	readonly #signal: () => void;
	#sending: Promise<boolean> | null = null;
	#reading: Promise<boolean> | null = null;
	/** Nouvelle session demandée, tant que le serveur n'en a aucun résultat. */
	#asked: string | undefined;
	/** Le brouillon est d'une session finie : rien ne s'enchaîne après lui. */
	#late = false;
	/** Le curseur a bougé : on reste au départ, même s'il ne laisse rien à faire. */
	#adjusting = $state(false);
	/** Ce que « Réessayer » doit terminer. */
	#afterSave: () => void | Promise<void> = () => {};

	constructor({ plan, isNew = false, store, choices, save, reload, signal = () => {} }: Options) {
		this.plan = $state.raw(plan);
		// Les choix gardés se lisent à l'ouverture : le serveur ne les a pas.
		this.minutes = $state(defaultMinutes(plan));
		if (isNew) this.#asked = plan.sessionId;
		this.#store = store;
		this.#choices = choices;
		this.#save = save;
		this.#reload = reload;
		this.#signal = signal;
	}

	/** La session à la durée choisie. */
	readonly selection = $derived.by(() => selectionOf(this.plan, this.minutes));

	setMinutes(minutes: number) {
		this.minutes = minutes;
		this.#adjusting = true;
		this.#keepChoices();
	}

	#keepChoices(started = isStarted(this.plan)) {
		const { plan, minutes } = this;
		this.#choices.write({ sessionId: plan.sessionId, minutes, started });
	}

	/** Clé du brouillon, pour suivre les autres onglets. */
	get storageKey(): string {
		return this.#store.key;
	}

	/** Reprend le brouillon laissé sur ce téléphone, ou l'envoie si sa session est finie. */
	async open(): Promise<void> {
		this.minutes = this.#choices.minutesFor(this.plan);
		this.draft = this.#store.read();
		this.opened = true;
		const { draft } = this;
		if (!draft) return;
		this.#late = isIdle(draft, Date.now());
		if (isToClose(draft, Date.now())) {
			this.closing = true;
			await this.#send(async () => {
				if (draft.sets.length > 0) this.message = closedDraftText(draft);
				if (this.#write(null)) await this.#renew(draft);
				this.closing = false;
			});
		} else if (draft.phase === 'feedback' && !draft.synced) {
			await this.#send();
		}
	}

	/** Retour sur la page : l'heure, le jour ou un autre onglet ont pu avancer. */
	async wake(): Promise<void> {
		this.tick();
		this.adopt();
		if (this.saving || this.closing || this.work) return;
		const { draft } = this;
		if (draft && !isIdle(draft, Date.now())) return;
		if ((await this.#read()) && draft) await this.open();
	}

	/** Relit le plan, une seule fois à la fois. Rend `false` s'il n'a pas pu être remplacé. */
	#read(): Promise<boolean> {
		this.#reading ??= this.#readOnce().finally(() => (this.#reading = null));
		return this.#reading;
	}

	async #readOnce(): Promise<boolean> {
		const { draft } = this;
		try {
			const plan = await inTime(this.#reload(this.#asked));
			// Une série a pu commencer pendant la lecture.
			if (this.draft !== draft || this.saving) return false;
			this.#take(plan);
			return true;
		} catch {
			// Sans réseau, on garde ce qui est affiché.
			return false;
		}
	}

	/** Après une session finie, passe à la suivante si l'envoi a rendu l'ancienne. */
	async #renew({ sessionId }: Draft) {
		if (this.plan.sessionId !== sessionId) return;
		await this.#readNew();
	}

	/** Demande une nouvelle session : relue, l'ancienne passerait pour la session en cours. */
	async #readNew(): Promise<boolean> {
		// Une lecture déjà commencée rendrait l'ancienne.
		await this.#reading;
		const asked = this.#asked;
		this.#asked = NEW_SESSION;
		const ready = await this.#read();
		this.#asked = ready ? this.plan.sessionId : asked;
		this.outdated = !ready;
		return ready;
	}

	#take(plan: SessionPlan) {
		const isOther = plan.sessionId !== this.plan.sessionId;
		this.plan = plan;
		if (isOther) {
			this.ended = false;
			this.#adjusting = false;
			this.minutes = this.#choices.minutesFor(plan);
		}
		this.outdated = false;
	}

	/** Vrai si le plan est celui d'un jour passé. */
	#isStale(): boolean {
		return isPast(this.plan.today, Date.now());
	}

	/** Vrai si `draft` est de la session du plan, et qu'elle dure encore. */
	#isCurrent(draft: Draft): boolean {
		return draft.sessionId === this.plan.sessionId && !this.#late;
	}

	/** Prend la version d'un autre onglet, s'il a écrit depuis. */
	adopt(): boolean {
		const stored = this.#store.read();
		if (isSame(stored, this.draft)) return false;
		this.work = null;
		this.problem = null;
		this.closing = false;
		this.draft = stored;
		return true;
	}

	/** Écran affiché ; `undefined` avant la lecture du brouillon. */
	get screen(): string | undefined {
		const { draft, work } = this;
		if (!this.opened) return undefined;
		if (this.closing) return 'closing';
		if (!draft) return this.ended || this.#isEmpty ? 'end' : 'start';
		return work?.stage ?? `${draft.phase} ${draft.kind}`;
	}

	/** Plus rien à faire à la durée choisie. */
	get #isEmpty(): boolean {
		return this.selection.exercises.length === 0 && !this.#adjusting;
	}

	/** Avance l'heure, et termine une tenue ou signale la fin d'un repos. */
	tick(now = Date.now()) {
		const previous = this.now;
		this.now = now;
		const { work, draft } = this;
		if (work?.stage === 'hold' && work.endsAt !== null && now >= work.endsAt) {
			if (now - work.endsAt < SIGNAL_LATE_MS) this.#signal();
			this.#finishHold((work.endsAt - work.startsAt) / 1000, work.endsAt);
			return;
		}
		const restEndsAt = !work && draft?.phase === 'rest' ? draft.restEndsAt : null;
		if (restEndsAt !== null && previous < restEndsAt && now >= restEndsAt) {
			if (now - restEndsAt < SIGNAL_LATE_MS) this.#signal();
		}
	}

	/** Commence le premier exercice, sur un plan à jour. */
	async start() {
		if (this.adopt() || this.starting) return;
		if (this.#reading || this.#isStale()) {
			const { lightReason } = this.plan;
			const { minutes } = this;
			this.starting = true;
			await this.#reading;
			const ready = !this.#isStale() || (await this.#read());
			this.starting = false;
			// Un autre onglet a pu commencer entre-temps.
			if (this.adopt() || this.draft) return;
			this.outdated = !ready;
			if (!ready) return;
			// La durée proposée n'est plus la même : à revoir avant de commencer.
			if (this.plan.lightReason !== lightReason) {
				this.message = 'La session a changé. Vérifie sa durée, puis commence.';
				return;
			}
			// Un choix trop ancien n'a pas suivi : on commence ce qui était affiché.
			this.minutes = minutes;
		}
		this.message = null;
		const [exercise] = this.selection.exercises;
		if (exercise) this.#begin(exercise);
		else this.ended = true;
	}

	/** Commence une nouvelle session, même si celle-ci n'est pas finie. */
	async startNew() {
		if (this.adopt() || this.draft || this.starting) return;
		this.starting = true;
		if (await this.#readNew()) this.message = null;
		this.starting = false;
	}

	refuseTrial() {
		this.#write({ kind: 'sets' });
	}

	/** Lance une série : mise en place puis tenue, ou répétitions. */
	go() {
		const { draft } = this;
		// Pendant l'envoi d'un arrêt, rien ne repart.
		if (!draft || this.saving) return;
		this.message = null;
		if (draft.exercise.measure === 'reps') {
			this.work = { stage: 'reps' };
			return;
		}
		const first = this.work?.stage === 'switch' ? this.work.first : null;
		const target = targetOf(draft);
		this.now = Date.now();
		const startsAt = this.now + SETUP_MS;
		const endsAt = target === null ? null : startsAt + target * 1000;
		this.work = { stage: 'hold', startsAt, endsAt, first };
	}

	/** Arrête la tenue au temps tenu ; pendant la mise en place, l'annule. */
	release() {
		const { work } = this;
		if (work?.stage !== 'hold') return;
		const now = Date.now();
		if (now < work.startsAt) {
			this.work = work.first === null ? null : { stage: 'switch', first: work.first };
			return;
		}
		this.#finishHold(Math.min(VALUE_MAX, Math.floor((now - work.startsAt) / 1000)), now);
	}

	/** Répétitions faites : l'objectif, à corriger pendant le repos. */
	finishReps() {
		if (this.draft) this.#finishSet(targetOf(this.draft), Date.now());
	}

	setValue(index: number, value: number) {
		const { draft } = this;
		if (!draft) return;
		const sets = [...draft.sets];
		sets[index] = value;
		this.#write({ sets, synced: false, sent: false });
	}

	/** Envoyé aussitôt si le serveur a déjà les séries : on peut fermer sans passer par « Suivant ». */
	chooseFeedback(feedback: Feedback) {
		const { draft } = this;
		if (!draft) return;
		const sent = draft.synced || draft.sent;
		if (!this.#write({ feedback, synced: false, sent })) return;
		// Un envoi en cours recommence de lui-même, et garde ce qu'il doit faire ensuite.
		if (sent && !this.saving) void this.#sendFeedback();
	}

	/** Un nouvel échec laisse à « Réessayer » ce qu'il devait déjà terminer. */
	async #sendFeedback() {
		const done = () => {};
		const asked = this.problem ? this.#afterSave : done;
		await this.#send(done);
		if (this.problem && this.#afterSave === done) this.#afterSave = asked;
	}

	/** Série d'ouverture confirmée, ou exercice terminé : la suite, ou la fin. */
	async next() {
		if (this.adopt()) return;
		if (this.draft && isIdle(this.draft, Date.now())) this.#late = true;
		this.advancing = true;
		await this.#send(() => this.#advance());
		this.advancing = false;
	}

	/** Vrai si arrêter maintenant retire l'exercice de la session. */
	get stopsExercise(): boolean {
		const { draft } = this;
		if (!draft || draft.sets.length === 0) return false;
		// Une série d'ouverture seule laisse les autres à faire, sauf si elle franchit l'étape.
		if (draft.kind !== 'sets' && !isPassed(draft)) return false;
		return !this.#late;
	}

	/** Note ce qui est fait et termine la session. */
	async stop() {
		this.work = null;
		if (this.adopt()) return;
		await this.#send(() => this.#leave());
	}

	async retry() {
		if (this.adopt()) return;
		await this.#send(this.#afterSave);
	}

	/** Abandonne des séries que le serveur refuse définitivement. */
	async discard() {
		this.#write(null);
		this.problem = null;
		this.closing = false;
		// Une lecture commencée avant l'abandon ne sera pas prise.
		await this.#reading;
		await this.#read();
	}

	#begin(exercise: PlannedExercise, restEndsAt: number | null = null) {
		// Le renforcement garde ses séries dans une session légère, et y progresse.
		const light = this.selection.light && exercise.zone === null;
		const kind = exercise[light ? 'light' : 'normal'].opening ?? 'sets';
		const draft = newDraft(exercise, {
			date: this.plan.today,
			sessionId: this.plan.sessionId,
			light,
			kind
		});
		this.#late = false;
		this.#adjusting = false;
		this.#keepChoices();
		// Après la série d'ouverture, on se repose avant les autres.
		this.#replace(restEndsAt === null ? draft : { ...draft, phase: 'rest', restEndsAt });
	}

	async #advance() {
		const { draft } = this;
		if (this.adopt() || !draft) return;
		const [exercise] = this.selection.exercises;
		if (isPassed(draft)) this.message = passedText(draft.exercise);
		if (!exercise || !this.#isCurrent(draft)) {
			await this.#leave();
			return;
		}
		const goesOn = exercise.exerciseId === draft.exercise.exerciseId;
		this.#begin(exercise, goesOn ? draft.restEndsAt : null);
	}

	/** Quitte l'exercice, déjà noté. Après une session finie, la suivante attend au départ. */
	async #leave() {
		const { draft } = this;
		if (!draft || !this.#write(null)) return;
		this.ended = this.#isCurrent(draft);
		if (this.ended) return;
		if (draft.sets.length > 0) this.message ??= closedDraftText(draft);
		await this.#renew(draft);
	}

	#finishHold(value: number, at: number) {
		const { work, draft } = this;
		if (work?.stage !== 'hold' || !draft) return;
		if (draft.exercise.oneSided && work.first === null) {
			this.work = { stage: 'switch', first: value };
		} else {
			this.#finishSet(Math.min(work.first ?? value, value), at);
		}
	}

	#finishSet(value: number | null, at: number) {
		this.work = null;
		const { draft } = this;
		if (!draft) return;
		const restEndsAt = at + draft.exercise.rest * 1000;
		if (draft.kind !== 'sets') {
			this.#write({ phase: 'check', sets: value === null ? [] : [value], restEndsAt });
			return;
		}
		const sets = value === null ? draft.sets : [...draft.sets, value];
		if (sets.length < setCount(draft)) this.#write({ phase: 'rest', sets, restEndsAt });
		else if (this.#write({ phase: 'feedback', sets, restEndsAt: null })) void this.#send();
	}

	/**
	 * Modifie le brouillon, ou l'efface. Si un autre onglet a écrit entre-temps, prend sa version
	 * et rend `false`.
	 */
	#write(changes: Partial<Draft> | null): boolean {
		if (this.adopt() || !this.draft) return false;
		this.#replace(changes && { ...this.draft, ...changes, revision: this.draft.revision + 1 });
		return true;
	}

	#replace(draft: Draft | null) {
		this.draft = draft && { ...draft, touchedAt: Date.now() };
		this.#store.write(this.draft);
	}

	/** Envoie le brouillon s'il le faut, puis `done`. En cas d'échec, `retry` reprend ici. */
	async #send(done: () => void | Promise<void> = () => {}): Promise<void> {
		this.#afterSave = done;
		const id = this.draft?.exercise.ids.sets;
		// Une correction a pu suivre l'envoi : on recommence avec elle.
		for (;;) {
			const { draft } = this;
			const result = draft && !draft.synced ? resultOf(draft) : null;
			if (!draft || !result) break;
			this.#sending ??= this.#flush(draft, result).finally(() => (this.#sending = null));
			const sent = await this.#sending;
			// Un autre onglet a pu passer à un autre exercice.
			if (!sent || this.draft?.exercise.ids.sets !== id) return;
		}
		// Une autre demande a pu remplacer celle-ci.
		if (this.#afterSave === done) await done();
	}

	async #flush(draft: Draft, result: SessionResultInput): Promise<boolean> {
		this.saving = true;
		try {
			const outcome = await this.#save(result);
			if (outcome.status !== 'saved') {
				this.problem = outcome.status;
				return false;
			}
			this.problem = null;
			// Enregistrée, la session se retrouve sans la demander.
			this.#asked = undefined;
			this.#take(outcome.plan);
			this.#keepChoices(true);
			// Pendant l'envoi, le retour a pu changer ; des séries corrigées, elles, restent à envoyer.
			if (this.draft === draft) this.#write({ synced: true, sent: true });
			else if (this.draft?.sets === draft.sets) this.#write({ sent: true });
			return true;
		} catch (error) {
			// 400 : le serveur ne comprend pas cet envoi, le refaire n'y changera rien.
			this.problem = isHttpError(error, 400) ? 'refused' : 'offline';
			return false;
		} finally {
			this.saving = false;
		}
	}
}
