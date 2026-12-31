import { error } from '@sveltejs/kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlannedExercise, SessionPlan } from '#lib/server/domain/index.js';
import { ChoiceStore } from './choices.js';
import { exercise, memory, plan as bare, stretch, warmUp } from './fixtures.js';
import { DraftStore, pendingDraft, type DraftStorage } from './draft.js';
import { READ_TIMEOUT_MS } from './in-time.js';
import { SessionRunner, SETUP_MS, type SessionResultInput } from './runner.svelte.js';
import type { SaveOutcome } from './session.remote.js';

const TODAY = '2026-12-29';
const NOON = new Date(`${TODAY}T12:00:00Z`);

beforeEach(() => void vi.useFakeTimers({ now: NOON }));
afterEach(() => void vi.useRealTimers());

const objective = (target: number) => ({ target, reason: 'good', change: 1, holdLeft: 0 }) as const;

const situate = { opening: 'situate', count: 2 } as const;
const trial = { opening: 'trial', count: 3 } as const;

let ids = 0;
function planned(changes: Partial<PlannedExercise> = {}): PlannedExercise {
	ids += 1;
	return {
		...exercise,
		ids: { opening: `opening-${ids}`, sets: `sets-${ids}` },
		next: { easy: objective(14), good: objective(13), failure: objective(12) },
		...changes
	};
}

function planOf(exercises: PlannedExercise[], today = TODAY): SessionPlan {
	return { ...bare, sessionId: `session-${today}`, today, queue: exercises };
}

/** Une session légère proposée, à 20 min. */
const lightOf = (exercises: PlannedExercise[]): SessionPlan => ({
	...planOf(exercises),
	lightReason: 'failure'
});

/** Une page ouverte sur `plan` ; `storage` partagé : le même téléphone. */
async function openPage(
	plan: SessionPlan,
	storage = memory(),
	after = planOf([]),
	goalId?: string
) {
	const save = vi.fn<(input: SessionResultInput) => Promise<SaveOutcome>>(async () => ({
		status: 'saved',
		plan: after
	}));
	const reload = vi.fn(async () => after);
	const signal = vi.fn();
	const store = new DraftStore('jonas', () => storage);
	const choices = new ChoiceStore('jonas', () => storage);
	const runner = new SessionRunner({
		plan,
		asked: { goalId },
		store,
		choices,
		save,
		reload,
		signal
	});
	await runner.open();
	return { runner, save, reload, signal, storage };
}

/** Ce que SvelteKit lève quand le serveur répond par une erreur. */
function httpError(status: number): unknown {
	try {
		error(status, 'Refusé');
	} catch (thrown) {
		return thrown;
	}
}

/** Avance l'horloge, avec un seul passage à la fin : la page a pu être cachée entre-temps. */
function pass(runner: SessionRunner, ms: number) {
	vi.setSystemTime(Date.now() + ms);
	runner.tick();
}

/** Une tenue menée à son terme. */
function hold(runner: SessionRunner, seconds: number) {
	runner.go();
	pass(runner, SETUP_MS + seconds * 1000);
}

/** Toutes les séries de l'exercice, puis l'envoi. */
async function holdAll(runner: SessionRunner) {
	for (let set = 0; set < 3; set++) hold(runner, 12);
	await vi.waitFor(() => expect(runner.draft?.synced).toBe(true));
}

describe('sets', () => {
	it('are held for the target, then rested, without touching the screen', async () => {
		const { runner, signal } = await openPage(planOf([planned()]));
		runner.start();
		runner.go();
		pass(runner, SETUP_MS + 11_900);
		expect(runner.work?.stage).toBe('hold');

		pass(runner, 100);
		expect(runner.work).toBe(null);
		expect(runner.draft).toMatchObject({ phase: 'rest', sets: [12] });
		expect(signal).toHaveBeenCalledTimes(1);

		pass(runner, 60_000);
		expect(signal).toHaveBeenCalledTimes(2);
		expect(runner.draft?.phase).toBe('rest');
	});

	it('start their rest at the right time after a while in the background', async () => {
		const { runner, signal } = await openPage(planOf([planned()]));
		runner.start();
		const end = Date.now() + SETUP_MS + 12_000;
		runner.go();
		pass(runner, SETUP_MS + 12_000 + 40_000);

		expect(runner.draft?.restEndsAt).toBe(end + 60_000);
		expect(signal).not.toHaveBeenCalled();
	});

	it('are noted at the time held when dropped, and corrected afterwards', async () => {
		const { runner } = await openPage(planOf([planned()]));
		runner.start();
		runner.go();
		vi.setSystemTime(Date.now() + SETUP_MS + 7900);
		runner.release();
		expect(runner.draft?.sets).toEqual([7]);

		runner.setValue(0, 8);
		expect(runner.draft).toMatchObject({ phase: 'rest', sets: [8] });
	});

	it('are cancelled during the setup', async () => {
		const { runner } = await openPage(planOf([planned()]));
		runner.start();
		runner.go();
		pass(runner, 2000);
		runner.release();
		expect(runner.work).toBe(null);
		expect(runner.draft).toMatchObject({ phase: 'ready', sets: [] });
	});

	it('cover both sides before the rest, and keep the weaker one', async () => {
		const { runner } = await openPage(planOf([planned({ oneSided: true })]));
		runner.start();
		hold(runner, 12);
		expect(runner.work).toEqual({ stage: 'switch', first: 12 });

		runner.go();
		vi.setSystemTime(Date.now() + SETUP_MS + 9000);
		runner.release();
		expect(runner.draft).toMatchObject({ phase: 'rest', sets: [9] });
	});

	it('are one touch in repetitions', async () => {
		const { runner } = await openPage(planOf([planned({ measure: 'reps', oneSided: true })]));
		runner.start();
		runner.finishReps();
		expect(runner.draft).toMatchObject({ phase: 'rest', sets: [12] });
		runner.go();
		expect(runner.work).toEqual({ stage: 'reps' });
		runner.finishReps();
		expect(runner.draft?.sets).toEqual([12, 12]);
	});
});

describe('saving', () => {
	it('happens after the last set, as well dosed', async () => {
		const exercise = planned();
		const { runner, save } = await openPage(planOf([exercise]));
		runner.start();
		await holdAll(runner);

		expect(save).toHaveBeenCalledExactlyOnceWith({
			id: exercise.ids.sets,
			exerciseId: 'hold',
			sessionId: `session-${TODAY}`,
			goalId: 'hold-1',
			date: TODAY,
			sets: [12, 12, 12],
			session: { target: 12, feedback: 'good', light: false }
		});
		await runner.next();
		expect(save).toHaveBeenCalledTimes(1);
		expect(runner).toMatchObject({ draft: null, ended: true });
	});

	it('sends the feedback chosen afterwards, with the same id', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start();
		await holdAll(runner);
		runner.chooseFeedback('easy');
		await runner.next();

		expect(save.mock.calls.map(([{ id, session }]) => [id, session?.feedback])).toEqual([
			[expect.any(String), 'good'],
			[save.mock.calls[0]?.[0].id, 'easy']
		]);
	});

	it.each(['easy', 'failure'] as const)('sends %s at once, without going on', async (feedback) => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start();
		await holdAll(runner);
		runner.chooseFeedback(feedback);
		await vi.waitFor(() => expect(runner.draft?.synced).toBe(true));

		expect(save).toHaveBeenCalledTimes(2);
		expect(save.mock.lastCall?.[0]).toMatchObject({
			sets: [12, 12, 12],
			session: { feedback }
		});
		expect(runner).toMatchObject({ ended: false, draft: { phase: 'feedback', feedback } });
	});

	it('sends the feedback changed while sending, then goes on as asked', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start();
		await holdAll(runner);
		runner.chooseFeedback('easy');
		const next = runner.next();
		runner.chooseFeedback('failure');
		await next;

		expect(save.mock.calls.map(([{ session }]) => session?.feedback)).toEqual([
			'good',
			'easy',
			'failure'
		]);
		expect(runner).toMatchObject({ draft: null, ended: true });
	});

	it('still finishes what was asked before a feedback that fails too', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start();
		await holdAll(runner);
		save.mockRejectedValue(new TypeError('Failed to fetch'));
		runner.chooseFeedback('easy');
		await runner.stop();
		runner.chooseFeedback('failure');
		await vi.waitFor(() => expect(runner.saving).toBe(false));
		expect(runner).toMatchObject({ problem: 'offline', ended: false });

		save.mockResolvedValue({ status: 'saved', plan: planOf([]) });
		await runner.retry();
		expect(save.mock.lastCall?.[0].session?.feedback).toBe('failure');
		expect(runner).toMatchObject({ draft: null, ended: true });
	});

	it('sends the feedback of a draft written before it told what was sent', async () => {
		const storage = memory();
		const exercise = planned();
		const { runner: before } = await openPage(planOf([exercise]), storage);
		before.start();
		await holdAll(before);
		const draft = JSON.parse(storage.getItem('proga.session.jonas') ?? '{}');
		storage.setItem('proga.session.jonas', JSON.stringify({ ...draft, sent: undefined }));

		const { runner, save } = await openPage(planOf([exercise]), storage);
		runner.chooseFeedback('easy');
		await vi.waitFor(() => expect(runner.draft?.synced).toBe(true));
		expect(save.mock.lastCall?.[0].session?.feedback).toBe('easy');
	});

	/** Ce que l'accueil lirait du brouillon. */
	function pendingIn(storage: DraftStorage) {
		const draft = new DraftStore('jonas', () => storage).read();
		return pendingDraft(draft, Date.now())?.action ?? null;
	}

	it('keeps waiting for a set corrected while sending', async () => {
		const { runner, save, storage } = await openPage(planOf([planned()]));
		runner.start();
		save.mockImplementationOnce(async () => {
			save.mockRejectedValue(new TypeError('Failed to fetch'));
			runner.setValue(2, 8);
			return { status: 'saved', plan: planOf([]) };
		});
		for (let set = 0; set < 3; set++) hold(runner, 12);
		await vi.waitFor(() => expect(runner.problem).toBe('offline'));
		expect(runner.draft).toMatchObject({ sets: [12, 12, 8], synced: false });
		expect(pendingIn(storage)).toBe('resume');
	});

	it('tells sets on the server from sets corrected since', async () => {
		const { runner, save, storage } = await openPage(planOf([planned()]));
		runner.start();
		// Un retour choisi pendant l'envoi, puis plus de réseau.
		save.mockImplementationOnce(async () => {
			save.mockRejectedValue(new TypeError('Failed to fetch'));
			runner.chooseFeedback('easy');
			return { status: 'saved', plan: planOf([]) };
		});
		for (let set = 0; set < 3; set++) hold(runner, 12);
		await vi.waitFor(() => expect(runner.problem).toBe('offline'));
		expect(runner.draft).toMatchObject({ synced: false, sent: true });
		expect(pendingIn(storage)).toBeNull();

		runner.setValue(2, 8);
		expect(pendingIn(storage)).toBe('resume');
	});

	it('takes a set below the target as a failure, until it is corrected', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start();
		await holdAll(runner);
		runner.setValue(2, 10);
		await runner.next();
		expect(save.mock.lastCall?.[0].session?.feedback).toBe('failure');
	});

	it('sends again what was corrected while sending', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start();
		await holdAll(runner);
		save.mockImplementationOnce(async () => {
			runner.setValue(0, 11);
			return { status: 'saved', plan: planOf([]) };
		});
		runner.chooseFeedback('easy');
		await runner.next();

		expect(save.mock.lastCall?.[0]).toMatchObject({
			sets: [11, 12, 12],
			session: { feedback: 'failure' }
		});
		expect(runner.ended).toBe(true);
	});

	it('goes on with the same session after midnight, on the new date', async () => {
		const next = planned({ exerciseId: 'other' });
		const after = { ...planOf([next], '2026-12-30'), sessionId: `session-${TODAY}` };
		const { runner } = await openPage(planOf([planned()]), memory(), after);
		runner.start();
		await holdAll(runner);
		await runner.next();
		expect(runner.draft).toMatchObject({
			exercise: next,
			date: '2026-12-30',
			sessionId: `session-${TODAY}`
		});
	});

	it('goes on to the next exercise, with the light session already chosen', async () => {
		const next = planned({ exerciseId: 'other' });
		const { runner, save } = await openPage(lightOf([planned()]), memory(), lightOf([next]));
		runner.start();
		hold(runner, 12);
		await runner.next();

		expect(save.mock.calls[0]?.[0]).toMatchObject({ sets: [12], session: { light: true } });
		expect(runner.draft).toMatchObject({ exercise: next, light: true, phase: 'ready' });
	});
});

describe('opening set', () => {
	it('situates, then rests before the sets of the same exercise', async () => {
		const then = planned({ normal: { opening: null, count: 2 }, objective: objective(8) });
		const first = planned({ normal: situate, objective: null, next: null });
		const { runner, save } = await openPage(planOf([first]), memory(), planOf([then]));
		runner.start();
		runner.go();
		vi.setSystemTime(Date.now() + SETUP_MS + 13_400);
		runner.release();
		expect(runner.draft).toMatchObject({ phase: 'check', sets: [13] });
		const restEndsAt = Date.now() + 60_000;

		runner.setValue(0, 12);
		await runner.next();
		expect(save.mock.lastCall?.[0]).toMatchObject({
			id: first.ids.opening,
			sets: [12],
			session: null
		});
		expect(runner.draft).toMatchObject({ phase: 'rest', kind: 'sets', sets: [], restEndsAt });
	});

	it('asks for the repetitions, without guessing them', async () => {
		const first = planned({ normal: situate, objective: null, next: null, measure: 'reps' });
		const { runner, save } = await openPage(planOf([first]));
		runner.start();
		runner.finishReps();
		expect(runner.draft).toMatchObject({ phase: 'check', sets: [] });
		runner.setValue(0, 7);
		await runner.next();
		expect(save.mock.lastCall?.[0].sets).toEqual([7]);
	});

	it('tries the criterion, without feedback, and announces the step passed', async () => {
		const { runner, save } = await openPage(planOf([planned({ normal: trial })]));
		runner.start();
		hold(runner, 20);
		await runner.next();

		expect(save.mock.lastCall?.[0]).toMatchObject({
			sets: [20],
			session: { target: 20, feedback: null, light: false }
		});
		expect(runner.message).toBe('Étape franchie : Tenue, 20\u00a0s.');
	});

	it('leaves the trial out when refused, and in a light session', async () => {
		const { runner } = await openPage(planOf([planned({ normal: trial })]));
		runner.start();
		runner.refuseTrial();
		expect(runner.draft).toMatchObject({ kind: 'sets', phase: 'ready' });
		await runner.stop();

		const other = await openPage(lightOf([planned({ normal: trial })]));
		other.runner.start();
		expect(other.runner.draft?.kind).toBe('sets');
	});
});

describe('stopping', () => {
	it('notes the sets done, without feedback', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start();
		hold(runner, 12);
		await runner.stop();
		expect(save.mock.lastCall?.[0]).toMatchObject({ sets: [12], session: { feedback: null } });
		expect(runner).toMatchObject({ draft: null, ended: true });
	});

	it('takes the exercise out of the session from the first set', async () => {
		const { runner } = await openPage(planOf([planned()]));
		runner.start();
		expect(runner.stopsExercise).toBe(false);
		hold(runner, 12);
		expect(runner.stopsExercise).toBe(true);
	});

	it.each([
		['a trial', { normal: trial }],
		['a first set', { normal: situate, objective: null, next: null }]
	])('leaves the exercise to do after %s, unless it passes the step', async (_, changes) => {
		const { runner } = await openPage(planOf([planned(changes)]));
		runner.start();
		runner.go();
		pass(runner, SETUP_MS + 19_000);
		runner.release();
		expect(runner.stopsExercise).toBe(false);
		runner.setValue(0, 20);
		expect(runner.stopsExercise).toBe(true);
	});

	it('starts no set while saving', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start();
		hold(runner, 12);
		save.mockImplementationOnce(async () => {
			runner.go();
			return { status: 'saved', plan: planOf([]) };
		});
		await runner.stop();
		expect(runner).toMatchObject({ work: null, draft: null, ended: true });
	});

	it('notes nothing before the first set', async () => {
		const { runner, save, storage } = await openPage(planOf([planned()]));
		runner.start();
		await runner.stop();
		expect(save).not.toHaveBeenCalled();
		expect((await openPage(planOf([planned()]), storage)).runner.draft).toBe(null);
	});
});

describe('draft', () => {
	it('survives a reload in the middle of a rest', async () => {
		const { runner, storage } = await openPage(planOf([planned()]));
		runner.start();
		hold(runner, 12);
		const { restEndsAt } = runner.draft ?? {};
		vi.setSystemTime(Date.now() + 20_000);

		const { runner: reloaded } = await openPage(planOf([planned()]), storage);
		expect(reloaded.draft).toMatchObject({ phase: 'rest', sets: [12], restEndsAt });
		hold(reloaded, 12);
		expect(reloaded.draft?.sets).toEqual([12, 12]);
	});

	it('is sent on opening when the last set could not be', async () => {
		const { runner, save, storage } = await openPage(planOf([planned()]));
		save.mockRejectedValue(new TypeError('Failed to fetch'));
		runner.start();
		for (let set = 0; set < 3; set++) hold(runner, 12);
		await vi.waitFor(() => expect(runner.problem).toBe('offline'));

		const again = await openPage(planOf([planned()]), storage);
		expect(again.save).toHaveBeenCalledOnce();
		expect(again.runner.draft).toMatchObject({ phase: 'feedback', synced: true });
	});

	it('of another day is noted on its day, without feedback, then announced', async () => {
		const { runner, storage } = await openPage(planOf([planned()]));
		runner.start();
		hold(runner, 12);
		hold(runner, 12);
		vi.setSystemTime(new Date('2026-12-30T08:00:00Z'));

		const next = planOf([planned()], '2026-12-30');
		const { runner: reopened, save } = await openPage(next, storage, next);
		expect(save.mock.lastCall?.[0]).toMatchObject({
			date: TODAY,
			sets: [12, 12],
			session: { feedback: null }
		});
		expect(reopened).toMatchObject({ draft: null, closing: false, plan: next });
		expect(reopened.message).toBe('Tes 2 séries du 29 décembre 2026 (Tenue) sont notées.');
	});

	it.each([
		['a trial', { normal: trial }, 20],
		['a first set', { normal: situate, objective: null, next: null }, 25]
	])('of another day waits for its confirmation: %s', async (_, changes, seconds) => {
		const { runner, storage } = await openPage(planOf([planned(changes)]));
		runner.start();
		runner.go();
		pass(runner, SETUP_MS + seconds * 1000);
		runner.release();
		vi.setSystemTime(new Date('2026-12-30T08:00:00Z'));

		const next = planOf([planned()], '2026-12-30');
		const { runner: reopened, save } = await openPage(next, storage, next);
		expect(save).not.toHaveBeenCalled();
		expect(reopened).toMatchObject({ closing: false, draft: { phase: 'check' } });

		reopened.setValue(0, 14);
		await reopened.next();
		expect(save.mock.lastCall?.[0]).toMatchObject({ date: TODAY, sets: [14] });
		expect(reopened).toMatchObject({ draft: null, ended: false });
	});

	it('of another day keeps its feedback when the exercise was over', async () => {
		const { runner, save, storage } = await openPage(planOf([planned()]));
		save.mockRejectedValue(new TypeError('Failed to fetch'));
		runner.start();
		for (let set = 0; set < 3; set++) hold(runner, 12);
		vi.setSystemTime(new Date('2026-12-30T08:00:00Z'));

		const again = await openPage(planOf([], '2026-12-30'), storage);
		expect(again.save.mock.lastCall?.[0].session?.feedback).toBe('good');
	});

	it('goes on past midnight, on the day it started', async () => {
		vi.setSystemTime(new Date('2026-12-29T22:58:00Z'));
		const { runner, storage } = await openPage(planOf([planned()]));
		runner.start();
		hold(runner, 12);
		vi.setSystemTime(new Date('2026-12-29T23:03:00Z'));

		const { runner: reloaded } = await openPage(planOf([planned()], '2026-12-30'), storage);
		expect(reloaded.draft).toMatchObject({ date: TODAY, sets: [12] });
	});

	it('is ignored when unreadable, and kept in memory without storage', async () => {
		const broken = { ...memory(), getItem: () => '{"version":' };
		expect((await openPage(planOf([planned()]), broken)).runner.draft).toBe(null);

		const denied = () => {
			throw new DOMException('denied', 'SecurityError');
		};
		const { runner } = await openPage(planOf([planned()]), {
			getItem: denied,
			setItem: denied,
			removeItem: denied
		});
		runner.start();
		hold(runner, 12);
		expect(runner.draft?.sets).toEqual([12]);
	});

	it('is never overwritten by a tab that is behind', async () => {
		const exercise = planned();
		const { runner: late, storage } = await openPage(planOf([exercise]));
		late.start();
		hold(late, 12);
		const { runner: ahead } = await openPage(planOf([exercise]), storage);
		hold(ahead, 12);

		late.setValue(0, 3);
		expect(late.draft?.sets).toEqual([12, 12]);
		expect((await openPage(planOf([exercise]), storage)).runner.draft?.sets).toEqual([12, 12]);
	});
});

it('stops waiting for yesterday’s draft when another tab has sent it', async () => {
	const { runner, storage } = await openPage(planOf([planned()]));
	runner.start();
	hold(runner, 12);
	vi.setSystemTime(new Date('2026-12-30T08:00:00Z'));

	const next = planOf([planned()], '2026-12-30');
	const save = vi.fn(async (): Promise<SaveOutcome> => {
		new DraftStore('jonas', () => storage).write(null);
		late.adopt();
		return { status: 'saved', plan: next };
	});
	const late: SessionRunner = new SessionRunner({
		plan: next,
		store: new DraftStore('jonas', () => storage),
		choices: new ChoiceStore('jonas', () => storage),
		save,
		reload: async () => next
	});
	await late.open();
	expect(save).toHaveBeenCalledOnce();
	expect(late).toMatchObject({ draft: null, closing: false });
});

describe('a tab that is behind', () => {
	/** Deux onglets ouverts sur le même brouillon, `sets` séries faites. */
	async function twoTabs(sets: number) {
		const exercise = planned();
		const { runner: ahead, storage, save: saveAhead } = await openPage(planOf([exercise]));
		saveAhead.mockRejectedValue(new TypeError('Failed to fetch'));
		ahead.start();
		for (let set = 0; set < sets; set++) hold(ahead, 12);
		await ahead.wake();
		const { runner: late, save } = await openPage(planOf([exercise]), storage);
		await vi.waitFor(() => expect(late.saving).toBe(false));
		save.mockClear();
		return { ahead, late, save, storage, exercise };
	}

	it('does not start over a draft', async () => {
		const exercise = planned();
		const { runner: late, storage } = await openPage(planOf([exercise]));
		const { runner: ahead } = await openPage(planOf([exercise]), storage);
		ahead.start();
		hold(ahead, 12);
		await late.start();
		expect(late.draft?.sets).toEqual([12]);
	});

	it('does not stop a session that went on elsewhere', async () => {
		const { ahead, late, save } = await twoTabs(1);
		hold(ahead, 12);
		await late.stop();
		expect(save).not.toHaveBeenCalled();
		expect(late).toMatchObject({ ended: false, draft: { sets: [12, 12] } });
	});

	it('takes the other draft when coming back', async () => {
		const { ahead, late } = await twoTabs(1);
		hold(ahead, 12);
		await late.wake();
		expect(late.draft?.sets).toEqual([12, 12]);
	});

	it('does not go on without showing what was corrected elsewhere', async () => {
		const { ahead, late, save } = await twoTabs(3);
		save.mockRejectedValue(new TypeError('Failed to fetch'));
		late.chooseFeedback('easy');
		await vi.waitFor(() => expect(late.problem).toBe('offline'));
		save.mockClear();
		ahead.adopt();
		ahead.setValue(0, 10);
		await late.next();
		expect(save).not.toHaveBeenCalled();
		expect(late).toMatchObject({ ended: false, draft: { sets: [10, 12, 12] } });
	});

	it('does not send again what was corrected elsewhere', async () => {
		const { ahead, late, save } = await twoTabs(3);
		save.mockRejectedValue(new TypeError('Failed to fetch'));
		late.chooseFeedback('easy');
		await late.next();
		expect(late.problem).toBe('offline');
		save.mockClear();
		ahead.adopt();
		ahead.setValue(0, 10);

		await late.retry();
		expect(save).not.toHaveBeenCalled();
		expect(late).toMatchObject({ problem: null, draft: { sets: [10, 12, 12] } });
	});
});

describe('warm-up', () => {
	const [jacks, swing] = warmUp.normal;
	if (!jacks || !swing) throw new Error('The warm-up is empty');
	const warm = (): SessionPlan => ({ ...planOf([planned()]), warmUp });
	const moveOf = (runner: SessionRunner) => runner.warmUpMove?.move.name;

	it('chains its movements without a touch, then waits before the first exercise', async () => {
		const { runner, signal, save } = await openPage(warm());
		await runner.start();
		expect(moveOf(runner)).toBe(jacks.name);
		pass(runner, SETUP_MS + jacks.seconds * 1000);
		expect(signal).toHaveBeenCalledTimes(1);
		expect(moveOf(runner)).toBe(swing.name);

		// Le changement de côté, à mi-temps, une seule fois.
		pass(runner, SETUP_MS + swing.seconds * 500);
		pass(runner, 200);
		expect(signal).toHaveBeenCalledTimes(2);
		pass(runner, swing.seconds * 500);
		expect(signal).toHaveBeenCalledTimes(3);
		await vi.waitFor(() => expect(runner.draft?.phase).toBe('ready'));
		expect(runner).toMatchObject({ warmUp: null, work: null });
		expect(save).not.toHaveBeenCalled();
	});

	it('starts the next movement on coming back to a hidden page, without a late signal', async () => {
		const { runner, signal } = await openPage(warm());
		await runner.start();
		pass(runner, 60 * 60_000);
		expect(signal).not.toHaveBeenCalled();
		expect(moveOf(runner)).toBe(swing.name);
		expect(runner.warmUp?.time?.startsAt).toBe(Date.now() + SETUP_MS);
	});

	it('is skipped one movement at a time, or as a whole', async () => {
		const { runner } = await openPage(warm());
		await runner.start();
		await runner.nextMove();
		expect(moveOf(runner)).toBe(swing.name);
		await runner.nextMove();
		expect(runner.draft?.exercise.name).toBe('Tenue');

		const { runner: other } = await openPage(warm());
		await other.start();
		await other.skipWarmUp();
		expect(other.draft?.exercise.name).toBe('Tenue');
	});

	it('goes on at the same movement after a reload, once touched', async () => {
		const { runner, storage } = await openPage(warm());
		await runner.start();
		await runner.nextMove();

		const { runner: again } = await openPage({ ...warm(), sessionId: 'other' }, storage);
		expect(moveOf(again)).toBe(swing.name);
		expect(again.warmUp?.time).toBeNull();
		pass(again, 60_000);
		expect(again.warmUp?.time).toBeNull();
		again.resumeWarmUp();
		expect(again.warmUp?.time?.startsAt).toBe(Date.now() + SETUP_MS);
	});

	it('is not done again after a reload before the first set, nor once started', async () => {
		const { runner, storage } = await openPage(warm());
		await runner.start();
		await runner.skipWarmUp();
		await runner.stop();

		const { runner: again } = await openPage({ ...warm(), sessionId: 'other' }, storage);
		expect(again.screen).toBe('start');
		await again.start();
		expect(again).toMatchObject({ warmUp: null, draft: { phase: 'ready' } });
	});

	it('goes back to the start when left, and on at the same movement', async () => {
		const { runner } = await openPage(warm());
		await runner.start();
		await runner.nextMove();
		runner.leaveWarmUp();
		expect(runner.screen).toBe('start');
		await runner.start();
		expect(moveOf(runner)).toBe(swing.name);
	});

	it('is not cut by a reading when coming back to the page', async () => {
		const { runner, reload } = await openPage(warm());
		await runner.start();
		await runner.wake();
		expect(reload).not.toHaveBeenCalled();
	});

	it('comes back with the next session', async () => {
		const { runner, reload } = await openPage(warm());
		await runner.start();
		await runner.skipWarmUp();
		await holdAll(runner);
		await runner.next();
		reload.mockResolvedValue({ ...warm(), sessionId: 'other' });
		await runner.startNew();
		await runner.start();
		expect(moveOf(runner)).toBe(jacks.name);
	});
});

describe('stretches', () => {
	const done = [{ name: 'Tenue', measure: 'seconds' as const, sets: [12] }];
	/** Un exercice, puis un étirement de trois tenues en 40 min. */
	const plan = (isDone = false): SessionPlan => ({
		...planOf([planned({ done: true })]),
		done,
		stretches: [{ ...stretch, done: isDone }]
	});
	const bothSides = (runner: SessionRunner) => {
		hold(runner, 30);
		hold(runner, 30);
	};

	it('follow the last exercise', async () => {
		const { runner } = await openPage(planOf([planned()]), memory(), plan());
		await runner.start();
		await holdAll(runner);
		await runner.next();
		expect(runner.draft).toMatchObject({ kind: 'stretch', count: 3, phase: 'ready' });
		expect(runner.ended).toBe(false);
	});

	it('are held side by side, then noted without target or question', async () => {
		const { runner, save } = await openPage(plan(), memory(), plan(true));
		await runner.start();
		bothSides(runner);
		expect(runner.draft).toMatchObject({ phase: 'ready', sets: [30], restEndsAt: null });
		bothSides(runner);
		expect(save).not.toHaveBeenCalled();
		bothSides(runner);
		await vi.waitFor(() => expect(runner.screen).toBe('end'));
		expect(save).toHaveBeenCalledTimes(1);
		expect(save.mock.lastCall?.[0]).toEqual({
			id: stretch.ids.sets,
			exerciseId: 'lunge',
			sessionId: `session-${TODAY}`,
			goalId: 'hold-1',
			date: TODAY,
			sets: [30, 30, 30],
			session: null
		});
	});

	it('note the time held when dropped', async () => {
		const { runner } = await openPage(plan());
		await runner.start();
		hold(runner, 30);
		runner.go();
		pass(runner, SETUP_MS + 18_000);
		runner.release();
		expect(runner.draft?.sets).toEqual([18]);
	});

	it('note what is done when stopped', async () => {
		const { runner, save } = await openPage(plan());
		await runner.start();
		bothSides(runner);
		expect(runner.stopsExercise).toBe(true);
		await runner.stop();
		expect(save.mock.lastCall?.[0]).toMatchObject({ sets: [30], session: null });
		expect(runner.ended).toBe(true);
	});

	it('are sent again after a cut, then the session ends', async () => {
		const { runner, save } = await openPage(plan(), memory(), plan(true));
		await runner.start();
		save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
		for (let set = 0; set < 3; set++) bothSides(runner);
		await vi.waitFor(() => expect(runner.problem).toBe('offline'));
		expect(runner.draft?.sets).toEqual([30, 30, 30]);
		await runner.retry();
		expect(runner).toMatchObject({ problem: null, screen: 'end' });
	});

	it('go on after a reload that came before the answer', async () => {
		const storage = memory();
		const { runner, save } = await openPage(plan(), storage);
		await runner.start();
		save.mockImplementation(() => new Promise(() => {}));
		for (let set = 0; set < 3; set++) bothSides(runner);

		const { runner: again, save: saveAgain } = await openPage(plan(), storage, plan(true));
		expect(saveAgain).toHaveBeenCalledTimes(1);
		expect(again.screen).toBe('end');
	});
});

describe('the time chosen', () => {
	const three = () => [
		planned(),
		planned({ exerciseId: 'crunch', zone: 'abs', seconds: { normal: 1200, light: 1200 } }),
		planned({ exerciseId: 'kick', zone: 'hips', seconds: { normal: 1200, light: 1200 } })
	];

	it('changes what is left to do, at once and after a reload', async () => {
		const { runner, storage } = await openPage(planOf(three()));
		const names = (each: SessionRunner) => each.selection.exercises.map((e) => e.exerciseId);
		expect(names(runner)).toEqual(['hold', 'crunch']);
		runner.setMinutes(60);
		expect(names(runner)).toEqual(['hold', 'crunch', 'kick']);

		// Rien n'est noté : la session relue a un autre identifiant.
		const again = { ...planOf(three()), sessionId: 'other' };
		const { runner: reloaded } = await openPage(again, storage);
		expect(reloaded.minutes).toBe(60);
	});

	it('is forgotten by the session after', async () => {
		const { runner, reload } = await openPage(planOf([planned()]));
		runner.setMinutes(60);
		runner.start();
		await holdAll(runner);
		await runner.next();
		expect(runner.minutes).toBe(60);

		reload.mockResolvedValue({ ...planOf([planned()]), sessionId: 'other' });
		await runner.startNew();
		expect(runner.minutes).toBe(40);
	});

	it('stays on the start screen when it leaves nothing to do', async () => {
		const [figure, ...rest] = three();
		if (!figure) throw new Error('No figure');
		const { runner } = await openPage(planOf([{ ...figure, done: true }, ...rest]));
		expect(runner.screen).toBe('start');
		runner.setMinutes(10);
		expect(runner.selection.exercises).toEqual([]);
		expect(runner.screen).toBe('start');
		runner.setMinutes(40);
		expect(runner.selection.exercises).toHaveLength(1);
	});
});

describe('the equipment chosen', () => {
	const queue = () => [
		planned({ exerciseId: 'sit', equipment: ['blocks'] }),
		planned({ exerciseId: 'crunch', zone: 'abs' })
	];
	const left = ({ selection }: SessionRunner) =>
		selection.exercises.map(({ exerciseId }) => exerciseId);

	it('changes what is left to do, at once, after a reload and in the next session', async () => {
		const plan = planOf(queue());
		const { runner, storage } = await openPage(plan);
		expect(left(runner)).toEqual(['sit', 'crunch']);
		runner.setEquipment(['wall']);
		expect(left(runner)).toEqual(['crunch']);
		expect(runner.minutes).toBe(40);

		const next = { ...plan, sessionId: 'session-next' };
		expect(left((await openPage(next, storage)).runner)).toEqual(['crunch']);
	});

	it('is the default one again the next day', async () => {
		const { runner, storage } = await openPage(planOf(queue()));
		runner.setEquipment([]);
		vi.setSystemTime(NOON.getTime() + 24 * 60 * 60_000);
		const tomorrow = await openPage(planOf(queue(), '2026-12-30'), storage);
		expect(left(tomorrow.runner)).toEqual(['sit', 'crunch']);
	});

	it('is to check again before starting on a page left open since yesterday', async () => {
		const { runner } = await openPage(planOf(queue()), memory(), planOf(queue(), '2026-12-30'));
		runner.setEquipment([]);
		vi.setSystemTime(NOON.getTime() + 24 * 60 * 60_000);
		await runner.start();
		expect(runner.screen).toBe('start');
		expect(left(runner)).toEqual(['sit', 'crunch']);
		expect(runner.message).toBe('La session a changé. Vérifie-la, puis commence.');
	});

	it('stays on the start screen when it allows nothing, even after a reload', async () => {
		const plan = planOf([planned({ equipment: ['blocks'] })]);
		const { runner, storage } = await openPage(plan);
		runner.setEquipment([]);
		expect(runner.screen).toBe('start');
		const reloaded = (await openPage(plan, storage)).runner;
		expect(reloaded.screen).toBe('start');
		reloaded.setEquipment(['blocks']);
		expect(left(reloaded)).toEqual(['hold']);
	});
});

describe('reinforcement', () => {
	it('keeps its sets in a light session, and counts as a normal one', async () => {
		const crunch = planned({ exerciseId: 'crunch', zone: 'abs' });
		const { runner, save } = await openPage(lightOf([planned()]), memory(), lightOf([crunch]));
		runner.start();
		hold(runner, 12);
		await runner.next();
		expect(runner.draft).toMatchObject({ exercise: crunch, light: false });
		await holdAll(runner);
		expect(save.mock.lastCall?.[0]).toMatchObject({
			sets: [12, 12, 12],
			session: { light: false }
		});
	});

	it('does not announce again a step already passed', async () => {
		const known = planned({ zone: 'abs', passed: true, criterion: 12 });
		const { runner } = await openPage(planOf([known]));
		runner.start();
		await holdAll(runner);
		await runner.next();
		expect(runner.message).toBeNull();
	});
});

describe('a new session', () => {
	const other = (exercises: PlannedExercise[]) => ({ ...planOf(exercises), sessionId: 'other' });

	it('follows the one just finished', async () => {
		const { runner, reload, save } = await openPage(planOf([planned()]));
		runner.start();
		await holdAll(runner);
		await runner.next();
		expect(runner.screen).toBe('end');

		reload.mockResolvedValue(other([planned()]));
		await runner.startNew();
		expect(reload).toHaveBeenLastCalledWith({ sessionId: 'new' });
		expect(runner).toMatchObject({ screen: 'start', ended: false, starting: false });

		// Rien n'y est encore noté : la relire demande son identifiant.
		await runner.wake();
		expect(reload).toHaveBeenLastCalledWith({ sessionId: 'other' });
		runner.start();
		await holdAll(runner);
		expect(save.mock.lastCall?.[0].sessionId).toBe('other');
		await runner.next();
		await runner.wake();
		expect(reload).toHaveBeenLastCalledWith({});
	});

	it('keeps the one finished without network, and says so', async () => {
		const { runner, reload } = await openPage(planOf([]));
		reload.mockRejectedValue(new TypeError('Failed to fetch'));
		await runner.startNew();
		expect(runner).toMatchObject({ screen: 'end', outdated: true, starting: false });
	});

	it('follows sets left for more than an hour, even on the same day', async () => {
		const { runner, storage } = await openPage(planOf([planned()]));
		runner.start();
		hold(runner, 12);
		vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);

		// L'envoi rend l'ancienne session.
		const plan = planOf([planned()]);
		const store = new DraftStore('jonas', () => storage);
		const save = vi.fn(async (): Promise<SaveOutcome> => ({ status: 'saved', plan }));
		const reload = vi.fn(async () => other([planned()]));
		const reopened = new SessionRunner({
			plan,
			store,
			choices: new ChoiceStore('jonas', () => storage),
			save,
			reload
		});
		await reopened.open();
		expect(save).toHaveBeenCalledOnce();
		expect(reload).toHaveBeenCalledExactlyOnceWith({ sessionId: 'new' });
		expect(reopened).toMatchObject({ draft: null, closing: false, screen: 'start' });
		expect(reopened.plan.sessionId).toBe('other');
	});
});

describe('a goal chosen', () => {
	const goal = { id: 'handstand-3', name: 'Handstand', measure: 'seconds', criterion: 30 } as const;
	const chosen = (exercises: PlannedExercise[]) => ({ ...planOf(exercises), goal });

	it('is asked again until its first result, which carries it', async () => {
		const { runner, reload, save } = await openPage(
			chosen([planned()]),
			memory(),
			chosen([planned()]),
			goal.id
		);
		await runner.wake();
		expect(reload).toHaveBeenLastCalledWith({ goalId: goal.id });
		expect(runner.askedGoalId).toBe(goal.id);

		await runner.start();
		expect(runner.draft?.goalId).toBe(goal.id);
		await holdAll(runner);
		expect(save.mock.lastCall?.[0].goalId).toBe(goal.id);
		expect(runner.askedGoalId).toBeUndefined();
	});

	it('gives way to the suggested one with a new session, even before a set', async () => {
		const done = [{ name: 'Tenue', measure: 'seconds' as const, sets: [12] }];
		const { runner, reload } = await openPage(
			{ ...chosen([planned()]), done },
			memory(),
			planOf([planned()]),
			goal.id
		);
		await runner.startNew();
		expect(reload).toHaveBeenLastCalledWith({ sessionId: 'new' });
		expect(runner.askedGoalId).toBeUndefined();
	});

	it('still waits after the sets of a finished session on another goal', async () => {
		const { runner: before, storage } = await openPage(planOf([planned()]));
		await before.start();
		hold(before, 12);
		vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);

		const old = planOf([]);
		const { runner, reload, save } = await openPage(chosen([planned()]), storage, old, goal.id);
		expect(save.mock.lastCall?.[0].goalId).toBe('hold-1');
		// L'envoi a rendu l'ancienne session : la nouvelle se demande sur l'objectif choisi.
		expect(reload).toHaveBeenCalledExactlyOnceWith({ sessionId: 'new', goalId: goal.id });
		expect(runner.askedGoalId).toBe(goal.id);
	});
});

describe('two requests at once', () => {
	it('send once, and only finish the last one asked', async () => {
		const other = planned({ exerciseId: 'other' });
		const { runner, save } = await openPage(planOf([planned()]), memory(), planOf([other]));
		runner.start();
		await holdAll(runner);
		runner.setValue(0, 13);
		save.mockClear();

		await Promise.all([runner.next(), runner.stop()]);
		expect(save).toHaveBeenCalledOnce();
		// `next` seul aurait commencé l'autre exercice.
		expect(runner).toMatchObject({ draft: null, ended: true });
	});
});

describe('failures', () => {
	it.each([
		['no network', async () => Promise.reject(new TypeError('Failed to fetch')), 'offline'],
		['an expired sign-in', async () => ({ status: 'signed-out' }) as const, 'signed-out'],
		['a definitive refusal', async () => ({ status: 'refused' }) as const, 'refused']
	])('keep the sets after %s', async (_, answer, problem) => {
		const { runner, save, storage } = await openPage(planOf([planned()]));
		save.mockImplementation(answer);
		runner.start();
		for (let set = 0; set < 3; set++) hold(runner, 12);
		await runner.next();

		expect(runner).toMatchObject({ problem, ended: false });
		expect(runner.draft?.sets).toEqual([12, 12, 12]);
		expect(storage.getItem('proga.session.jonas')).not.toBe(null);
	});

	it('tell a request the server cannot read from a cut network', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start();
		hold(runner, 12);
		save.mockRejectedValue(httpError(500));
		await runner.stop();
		expect(runner.problem).toBe('offline');
		save.mockRejectedValue(httpError(400));
		await runner.retry();
		expect(runner.problem).toBe('refused');
	});

	it('finish what was asked once the network is back', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
		runner.start();
		hold(runner, 12);
		await runner.stop();
		expect(runner).toMatchObject({ problem: 'offline', ended: false });

		await runner.retry();
		expect(save).toHaveBeenCalledTimes(2);
		expect(runner).toMatchObject({ problem: null, draft: null, ended: true });
	});

	it('let go of sets the server will never take', async () => {
		const { runner, save, reload } = await openPage(planOf([planned()]));
		save.mockResolvedValue({ status: 'refused' });
		runner.start();
		hold(runner, 12);
		await runner.stop();
		await runner.discard();
		expect(runner).toMatchObject({ draft: null, problem: null });
		expect(reload).toHaveBeenCalledOnce();
	});
});

it('reads the session again after letting go of sets, even with a reading under way', async () => {
	const { runner, save, reload } = await openPage(planOf([planned()]));
	save.mockResolvedValue({ status: 'refused' });
	runner.start();
	hold(runner, 12);
	await runner.stop();
	vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);
	const fresh = planOf([]);
	reload.mockResolvedValue(fresh);
	await Promise.all([runner.wake(), runner.discard()]);
	expect(runner.plan).toEqual(fresh);
});

describe('coming back to the page', () => {
	it('does not wait forever for the network before starting', async () => {
		const plan = planOf([planned()]);
		const { runner, reload } = await openPage(plan);
		reload.mockReturnValue(new Promise(() => {}));
		void runner.wake();
		const starting = runner.start();
		expect(runner.starting).toBe(true);
		await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS);
		await starting;
		expect(runner).toMatchObject({ starting: false, outdated: false, draft: { date: TODAY } });
	});

	it('reads the session of the new day', async () => {
		const tomorrow = planOf([planned()], '2026-12-30');
		const { runner } = await openPage(planOf([]), memory(), tomorrow);
		runner.start();
		expect(runner.ended).toBe(true);
		await runner.wake();
		expect(runner).toMatchObject({ plan: tomorrow, ended: false });
	});

	it('changes nothing in the middle of a rest', async () => {
		const { runner, reload } = await openPage(planOf([planned()]));
		runner.start();
		hold(runner, 12);
		await runner.wake();
		expect(reload).not.toHaveBeenCalled();
	});

	it('closes yesterday’s draft when the tab stayed open overnight', async () => {
		const next = planOf([planned()], '2026-12-30');
		const { runner, save } = await openPage(planOf([planned()]), memory(), next);
		runner.start();
		hold(runner, 12);
		vi.setSystemTime(new Date('2026-12-30T08:00:00Z'));
		await runner.wake();
		expect(save.mock.lastCall?.[0]).toMatchObject({ date: TODAY, sets: [12] });
		expect(runner).toMatchObject({ draft: null, plan: next });
	});

	describe('on a page left open since yesterday', () => {
		const tomorrow = '2026-12-30';
		async function leftOpen(plan = planOf([planned()])) {
			const page = await openPage(plan, memory(), planOf([planned()], tomorrow));
			vi.setSystemTime(new Date(`${tomorrow}T08:00:00Z`));
			return page;
		}

		it('reads the session again before starting', async () => {
			const { runner, reload } = await leftOpen();
			await runner.start();
			expect(reload).toHaveBeenCalledOnce();
			expect(runner.draft?.date).toBe(tomorrow);
		});

		it('starts for the time shown', async () => {
			const { runner } = await openPage(
				planOf([planned()]),
				memory(),
				planOf([planned()], tomorrow)
			);
			runner.setMinutes(60);
			vi.setSystemTime(new Date(`${tomorrow}T13:00:00Z`));
			await runner.start();
			expect(runner).toMatchObject({ minutes: 60, draft: { date: tomorrow } });
		});

		it('waits for the reading under way', async () => {
			const { runner, reload } = await leftOpen();
			const waking = runner.wake();
			const starting = runner.start();
			expect(runner).toMatchObject({ draft: null, starting: true });
			await Promise.all([waking, starting]);
			expect(reload).toHaveBeenCalledOnce();
			expect(runner).toMatchObject({ draft: { date: tomorrow }, starting: false });
		});

		it('reads once when woken twice', async () => {
			const { runner, reload } = await leftOpen();
			await Promise.all([runner.wake(), runner.wake()]);
			expect(reload).toHaveBeenCalledOnce();
		});

		it('says so without network, instead of starting', async () => {
			const { runner, reload } = await leftOpen();
			reload.mockRejectedValue(new TypeError('Failed to fetch'));
			await runner.wake();
			await runner.start();
			expect(runner).toMatchObject({ draft: null, outdated: true, starting: false });

			reload.mockResolvedValue(planOf([planned()], tomorrow));
			await runner.start();
			expect(runner).toMatchObject({ draft: { date: tomorrow }, outdated: false });
		});

		it('asks again when the time proposed has changed', async () => {
			const { runner } = await leftOpen({
				...planOf([planned()]),
				lightReason: 'failure'
			});
			await runner.start();
			expect(runner).toMatchObject({ draft: null, outdated: false });
			expect(runner.message).toBe('La session a changé. Vérifie-la, puis commence.');
		});

		it('starts when only the reason for the same time has changed', async () => {
			const { runner, reload } = await leftOpen({
				...planOf([planned()]),
				lightReason: 'failure'
			});
			const next = planOf([planned()], tomorrow);
			reload.mockResolvedValue({ ...next, lightReason: 'two-sessions' });
			await runner.start();
			expect(runner).toMatchObject({ draft: { date: tomorrow }, message: null });
		});

		it('does not chain the next exercise on yesterday', async () => {
			const { runner, reload } = await openPage(
				planOf([planned()]),
				memory(),
				planOf([planned({ exerciseId: 'other' })])
			);
			reload.mockRejectedValue(new TypeError('Failed to fetch'));
			runner.start();
			await holdAll(runner);
			vi.setSystemTime(new Date(`${tomorrow}T08:00:00Z`));
			await runner.next();
			expect(runner).toMatchObject({ draft: null, ended: false });
		});
	});
});
