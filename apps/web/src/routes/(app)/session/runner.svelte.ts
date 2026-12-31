// Déroulé de la session sur le téléphone. Le serveur dit quoi faire (`SessionPlan`) ; le runner
// enchaîne les séries, garde le brouillon et envoie chaque exercice dès sa dernière série.
import { isHttpError } from '@sveltejs/kit';
import type { Equipment } from '#lib/server/catalog/schema.js';
import type {
	AskedSession,
	Feedback,
	PlannedExercise,
	Result,
	SessionPlan,
	WarmUpMove
} from '#lib/server/domain/index.js';
import { VALUE_MAX } from '#lib/format/measures.js';
import {
	isIdle,
	isPast,
	isSame,
	isToClose,
	newDraft,
	newStretchDraft,
	type Draft,
	type DraftStore,
	type ExerciseDraft
} from './draft.js';
import {
	ChoiceStore,
	defaultChoices,
	defaultMinutes,
	isStarted,
	selectionOf,
	SETUP_SECONDS,
	type ChosenStretch,
	type WarmUpProgress
} from './choices.js';
import { inTime } from './in-time.js';
import type { SaveOutcome } from './session.remote.js';
import { closedDraftText, passedText } from './text.js';

/** Temps pour se mettre en place avant une tenue, en millisecondes. */
export const SETUP_MS = SETUP_SECONDS * 1000;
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

/** Échauffement en cours. Les mouvements s'enchaînent seuls. */
export interface WarmUp {
	index: number;
	/** `null` après un rechargement : il attend un toucher, sans quoi le son serait refusé. */
	time: { startsAt: number; endsAt: number } | null;
}

/** Pourquoi le dernier envoi a échoué. */
export type Problem = 'offline' | 'signed-out' | 'refused';

export type SessionResultInput = Omit<Result, 'createdAt' | 'sessionId'> & { sessionId: string };

interface Options {
	plan: SessionPlan;
	store: DraftStore;
	choices: ChoiceStore;
	save: (input: SessionResultInput) => Promise<SaveOutcome>;
	/** Nouvelle session et objectif demandés, que porte déjà `plan`. */
	asked?: AskedSession;
	/** Relit la session en cours ou la prochaine ; sinon celle demandée. */
	reload: (asked: AskedSession) => Promise<SessionPlan>;
	/** Fin d'une tenue ou d'un repos, à l'heure. */
	signal?: () => void;
}

/** Nombre de séries à l'objectif. */
export function setCount(draft: Draft): number {
	if (draft.kind === 'stretch') return draft.count;
	return draft.exercise[draft.light ? 'light' : 'normal'].count;
}

/** Ce que vise la série : le critère pour un essai, rien pour se situer. */
export function targetOf(draft: Draft): number | null {
	if (draft.kind === 'stretch') return draft.exercise.hold;
	const { exercise, kind } = draft;
	if (kind === 'situate') return null;
	return kind === 'trial' ? exercise.criterion : (exercise.objective?.target ?? null);
}

/** Une série sous l'objectif : l'exercice est un échec, quel que soit le retour. */
export function isMissed(draft: ExerciseDraft): boolean {
	const target = targetOf(draft) ?? 0;
	return draft.sets.some((value) => value < target);
}

/** Une série au critère franchit l'étape, même si une autre est ratée. Une seule fois. */
export function isPassed({ sets, exercise }: ExerciseDraft): boolean {
	return !exercise.passed && sets.some((value) => value >= exercise.criterion);
}

/** Retour retenu. */
export function feedbackOf(draft: ExerciseDraft): Feedback {
	return isMissed(draft) ? 'failure' : draft.feedback;
}

/** Résultat à enregistrer, ou `null` sans aucune série. */
export function resultOf(draft: Draft): SessionResultInput | null {
	const { date, sessionId, goalId, sets } = draft;
	if (sets.length === 0) return null;
	if (draft.kind === 'stretch') {
		const { ids, exerciseId } = draft.exercise;
		return { id: ids.sets, exerciseId, sessionId, goalId, date, sets, session: null };
	}
	const { exercise, kind, phase, light } = draft;
	const target = targetOf(draft);
	const { ids, exerciseId } = exercise;
	return {
		id: kind === 'sets' ? ids.sets : ids.opening,
		exerciseId,
		sessionId,
		goalId,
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

/** Mi-temps d'un mouvement : l'autre côté. */
export const halfOf = ({ startsAt, endsAt }: { startsAt: number; endsAt: number }) =>
	(startsAt + endsAt) / 2;

export class SessionRunner {
	plan: SessionPlan;
	/** Durée choisie. */
	minutes: number;
	/** Matériel disponible pour cette session. */
	equipment: readonly Equipment[];
	draft: Draft | null = $state.raw(null);
	work: Work | null = $state.raw(null);
	warmUp: WarmUp | null = $state.raw(null);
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
	/** Nouvelle session et objectif demandés, tant que le serveur n'en a aucun résultat. */
	#asked: AskedSession;
	/** Le brouillon est d'une session finie : rien ne s'enchaîne après lui. */
	#late = false;
	/** Un choix a changé : on reste au départ, même s'il ne laisse rien à faire. */
	#adjusting = $state(false);
	#warmUpProgress: WarmUpProgress;
	/** Ce que « Réessayer » doit terminer. */
	#afterSave: () => void | Promise<void> = () => {};

	constructor({ plan, asked = {}, store, choices, save, reload, signal = () => {} }: Options) {
		this.plan = $state.raw(plan);
		// Les choix gardés se lisent à l'ouverture : le serveur ne les a pas.
		const { minutes, equipment } = defaultChoices(plan);
		this.minutes = $state(minutes);
		this.equipment = $state.raw(equipment);
		this.#asked = $state.raw(asked);
		this.#store = store;
		this.#choices = choices;
		this.#save = save;
		this.#reload = reload;
		this.#signal = signal;
	}

	/** La session, avec les choix faits. */
	readonly selection = $derived.by(() => selectionOf(this.plan, this));

	setMinutes(minutes: number) {
		this.minutes = minutes;
		this.#adjusting = true;
		this.#keepChoices();
	}

	/** Ajuste le matériel du jour. Le réglage par défaut ne change pas. */
	setEquipment(equipment: readonly Equipment[]) {
		this.equipment = equipment;
		this.#adjusting = true;
		this.#choices.writeEquipment(this.plan, equipment);
	}

	#keepChoices(started = isStarted(this.plan)) {
		const { plan, minutes } = this;
		const warmUp = this.#warmUpProgress;
		this.#choices.write({ sessionId: plan.sessionId, minutes, started, warmUp });
	}

	/** Objectif choisi pour cette session, tant qu'elle n'a aucun résultat. */
	get askedGoalId(): string | undefined {
		return this.#asked.goalId;
	}

	/** Clé du brouillon, pour suivre les autres onglets. */
	get storageKey(): string {
		return this.#store.key;
	}

	/** Reprend le brouillon laissé sur ce téléphone, ou l'envoie si sa session est finie. */
	async open(): Promise<void> {
		this.#readChoices();
		this.draft = this.#store.read();
		this.opened = true;
		const { draft } = this;
		if (!draft) {
			const index = this.#warmUpProgress;
			if (typeof index === 'number' && this.selection.warmUp[index])
				this.warmUp = { index, time: null };
			return;
		}
		this.#late = isIdle(draft, Date.now());
		if (isToClose(draft, Date.now())) {
			this.closing = true;
			await this.#send(async () => {
				if (draft.sets.length > 0) this.message = closedDraftText(draft);
				if (this.#write(null)) await this.#renew(draft);
				this.closing = false;
			});
		} else if (draft.phase === 'feedback' && draft.kind === 'stretch') {
			// Rien à y répondre : la suite.
			await this.next();
		} else if (draft.phase === 'feedback' && !draft.synced) {
			await this.#send();
		}
	}

	/** Retour sur la page : l'heure, le jour ou un autre onglet ont pu avancer. */
	async wake(): Promise<void> {
		this.tick();
		this.adopt();
		if (this.saving || this.closing || this.work || this.warmUp) return;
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
		await this.#readNew(this.#asked.goalId);
	}

	/** Demande une nouvelle session : relue, l'ancienne passerait pour la session en cours. */
	async #readNew(goalId?: string): Promise<boolean> {
		// Une lecture déjà commencée rendrait l'ancienne.
		await this.#reading;
		const asked = this.#asked;
		this.#asked = { sessionId: NEW_SESSION, goalId };
		const ready = await this.#read();
		this.#asked = ready ? { sessionId: this.plan.sessionId, goalId } : asked;
		this.outdated = !ready;
		return ready;
	}

	#take(plan: SessionPlan) {
		const isOther = plan.sessionId !== this.plan.sessionId;
		this.plan = plan;
		if (isOther) {
			this.ended = false;
			this.#adjusting = false;
			this.#readChoices();
		}
		this.outdated = false;
	}

	#readChoices() {
		const { minutes, equipment, warmUp } = this.#choices.choicesFor(this.plan);
		this.minutes = minutes;
		this.equipment = equipment;
		this.#warmUpProgress = warmUp;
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
		this.warmUp = null;
		this.problem = null;
		this.closing = false;
		this.draft = stored;
		return true;
	}

	/** Écran affiché ; `undefined` avant la lecture du brouillon. */
	get screen(): string | undefined {
		const { draft, work, warmUp } = this;
		if (!this.opened) return undefined;
		if (this.closing) return 'closing';
		if (warmUp) return `warm-up ${warmUp.index} ${warmUp.time ? 'on' : 'paused'}`;
		if (!draft) return this.ended || this.#isOver ? 'end' : 'start';
		return work?.stage ?? `${draft.phase} ${draft.kind} ${draft.exercise.exerciseId}`;
	}

	/** Plus rien à faire, et rien à y changer. */
	get #isOver(): boolean {
		return this.selection.isOver && !this.#adjusting;
	}

	/** Le mouvement en cours, et si c'est le dernier. */
	get warmUpMove(): { move: WarmUpMove; isLast: boolean } | null {
		const move = this.warmUp && this.selection.warmUp[this.warmUp.index];
		return move ? { move, isLast: move === this.selection.warmUp.at(-1) } : null;
	}

	/** Avance l'heure, et termine une tenue ou signale la fin d'un repos. */
	tick(now = Date.now()) {
		const previous = this.now;
		this.now = now;
		const { work, draft } = this;
		this.#tickWarmUp(previous, now);
		if (work?.stage === 'hold' && work.endsAt !== null && now >= work.endsAt) {
			this.#signalAt(work.endsAt, now);
			this.#finishHold((work.endsAt - work.startsAt) / 1000, work.endsAt);
			return;
		}
		const restEndsAt = !work && draft?.phase === 'rest' ? draft.restEndsAt : null;
		if (restEndsAt !== null && previous < restEndsAt && now >= restEndsAt) {
			this.#signalAt(restEndsAt, now);
		}
	}

	/** Signale `at`, sauf s'il est passé depuis trop longtemps. */
	#signalAt(at: number, now: number) {
		if (now - at < SIGNAL_LATE_MS) this.#signal();
	}

	/** Au changement de côté et à la fin, un signal ; puis le mouvement suivant. */
	#tickWarmUp(previous: number, now: number) {
		const time = this.warmUp?.time;
		if (!time) return;
		const half = halfOf(time);
		if (now >= time.endsAt) {
			this.#signalAt(time.endsAt, now);
			void this.nextMove();
		} else if (this.warmUpMove?.move.oneSided && previous < half && now >= half) {
			this.#signalAt(half, now);
		}
	}

	/** Lance un mouvement. Rend `false` s'il n'y en a plus. */
	#startMove(index: number): boolean {
		const move = this.selection.warmUp[index];
		if (!move) return false;
		this.now = Date.now();
		const startsAt = this.now + SETUP_MS;
		this.warmUp = { index, time: { startsAt, endsAt: startsAt + move.seconds * 1000 } };
		this.#warmUpProgress = index;
		this.#keepChoices();
		return true;
	}

	/** Reprend l'échauffement au mouvement où la page a été rechargée. */
	resumeWarmUp() {
		if (this.warmUp && !this.adopt()) this.#startMove(this.warmUp.index);
	}

	/** Mouvement suivant ; après le dernier, la session. */
	async nextMove() {
		if (!this.warmUp || this.adopt()) return;
		if (!this.#startMove(this.warmUp.index + 1)) await this.skipWarmUp();
	}

	/** Termine l'échauffement, fait ou passé. */
	async skipWarmUp() {
		if (!this.warmUp) return;
		this.warmUp = null;
		this.#warmUpProgress = 'done';
		this.#keepChoices();
		await this.start();
	}

	/** Revient au départ. « Commencer » y reprendra l'échauffement au même mouvement. */
	leaveWarmUp() {
		this.warmUp = null;
	}

	/** Commence l'échauffement, ou ce qui reste à faire, sur un plan à jour. */
	async start() {
		if (this.adopt() || this.starting) return;
		if (this.#reading || this.#isStale()) {
			const proposed = defaultMinutes(this.plan);
			const { minutes, equipment } = this;
			this.starting = true;
			await this.#reading;
			const ready = !this.#isStale() || (await this.#read());
			this.starting = false;
			// Un autre onglet a pu commencer entre-temps.
			if (this.adopt() || this.draft) return;
			this.outdated = !ready;
			if (!ready) return;
			// La durée proposée ou le matériel ne sont plus les mêmes : à revoir avant de commencer.
			const isOther = equipment.join() !== this.equipment.join();
			if (isOther || defaultMinutes(this.plan) !== proposed) {
				this.message = 'La session a changé. Vérifie-la, puis commence.';
				return;
			}
			// Un choix trop ancien n'a pas suivi : on commence ce qui était affiché.
			this.minutes = minutes;
		}
		this.message = null;
		const progress = this.#warmUpProgress ?? 0;
		if (progress !== 'done' && this.#startMove(progress)) return;
		if (!this.#beginNext()) this.ended = true;
	}

	/** Commence une nouvelle session, même si celle-ci n'est pas finie. */
	async startNew() {
		if (this.adopt() || this.draft || this.starting) return;
		this.starting = true;
		if (await this.#readNew()) this.message = null;
		this.starting = false;
	}

	refuseTrial() {
		const { draft } = this;
		if (draft?.kind === 'trial') this.#write({ ...draft, kind: 'sets' });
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
		this.#write({ ...draft, sets, synced: false, sent: false });
	}

	/** Envoyé aussitôt si le serveur a déjà les séries : on peut fermer sans passer par « Suivant ». */
	chooseFeedback(feedback: Feedback) {
		const { draft } = this;
		if (!draft || draft.kind === 'stretch') return;
		const sent = draft.synced || draft.sent;
		if (!this.#write({ ...draft, feedback, synced: false, sent })) return;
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
		const isOpening = draft.kind === 'situate' || draft.kind === 'trial';
		if (isOpening && !isPassed(draft)) return false;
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

	/** Le prochain exercice, puis les étirements. Rend `false` s'il ne reste rien. */
	#beginNext(): boolean {
		const [exercise] = this.selection.exercises;
		const [stretch] = this.selection.stretches;
		if (exercise) this.#begin(exercise);
		else if (stretch) this.#beginStretch(stretch);
		return exercise !== undefined || stretch !== undefined;
	}

	/** Ce que le brouillon garde du plan. */
	get #session() {
		const { today: date, sessionId, goal } = this.plan;
		return { date, sessionId, goalId: goal?.id ?? null };
	}

	#beginStretch({ stretch, count }: ChosenStretch) {
		this.#replaceWithNew(newStretchDraft(stretch, { ...this.#session, count }));
	}

	#begin(exercise: PlannedExercise, restEndsAt: number | null = null) {
		// Le renforcement garde ses séries dans une session légère, et y progresse.
		const light = this.selection.light && exercise.zone === null;
		const kind = exercise[light ? 'light' : 'normal'].opening ?? 'sets';
		const draft = newDraft(exercise, { ...this.#session, light, kind });
		// Après la série d'ouverture, on se repose avant les autres.
		this.#replaceWithNew(restEndsAt === null ? draft : { ...draft, phase: 'rest', restEndsAt });
	}

	#replaceWithNew(draft: Draft) {
		this.#late = false;
		this.#adjusting = false;
		this.#warmUpProgress = 'done';
		this.#keepChoices();
		this.#replace(draft);
	}

	async #advance() {
		const { draft } = this;
		if (this.adopt() || !draft) return;
		if (draft.kind !== 'stretch' && isPassed(draft)) this.message = passedText(draft.exercise);
		const [exercise] = this.selection.exercises;
		if (this.#isCurrent(draft)) {
			if (exercise?.exerciseId === draft.exercise.exerciseId) {
				this.#begin(exercise, draft.restEndsAt);
				return;
			}
			if (this.#beginNext()) return;
		}
		await this.#leave();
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
		const sets = value === null ? draft.sets : [...draft.sets, value];
		const isLast = sets.length >= setCount(draft);
		if (draft.kind === 'stretch') {
			const kept = this.#write({ ...draft, phase: isLast ? 'feedback' : 'ready', sets });
			if (kept && isLast) void this.next();
			return;
		}
		const restEndsAt = at + draft.exercise.rest * 1000;
		if (draft.kind !== 'sets') {
			this.#write({ ...draft, phase: 'check', sets, restEndsAt });
		} else if (!isLast) {
			this.#write({ ...draft, phase: 'rest', sets, restEndsAt });
		} else if (this.#write({ ...draft, phase: 'feedback', sets, restEndsAt: null })) {
			void this.#send();
		}
	}

	/**
	 * Remplace le brouillon par sa version suivante, ou l'efface. Si un autre onglet a écrit entre-temps, prend sa version
	 * et rend `false`.
	 */
	#write(draft: Draft | null): boolean {
		if (this.adopt() || !this.draft) return false;
		this.#replace(draft && { ...draft, revision: this.draft.revision + 1 });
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
			// Enregistrée, la session se retrouve sans la demander. Un objectif choisi attend encore si
			// ces séries étaient d'une session finie, sur un autre.
			const { goalId } = this.#asked;
			this.#asked = this.#late && goalId !== draft.goalId ? { goalId } : {};
			this.#take(outcome.plan);
			this.#keepChoices(true);
			// Pendant l'envoi, le retour a pu changer ; des séries corrigées, elles, restent à envoyer.
			if (this.draft === draft) this.#write({ ...draft, synced: true, sent: true });
			else if (this.draft?.sets === draft.sets) this.#write({ ...this.draft, sent: true });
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
