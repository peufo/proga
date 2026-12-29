import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlannedExercise, SessionPlan } from '#lib/server/domain/index.js';
import { DraftStore, type DraftStorage } from './draft.js';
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
		ids: { opening: `opening-${ids}`, sets: `sets-${ids}` },
		exerciseId: 'hold',
		name: 'Tenue',
		measure: 'seconds',
		oneSided: false,
		cues: [],
		criterion: 20,
		rest: 60,
		objective: objective(12),
		normal: { opening: null, count: 3 },
		light: { opening: null, count: 1 },
		next: { easy: objective(14), good: objective(13), failure: objective(12) },
		...changes
	};
}

function planOf(exercises: PlannedExercise[], today = TODAY): SessionPlan {
	return {
		today,
		goal: 'open',
		light: { reason: null, chosen: null },
		exercises,
		tooHard: [],
		done: [],
		passed: []
	};
}

function memory(): DraftStorage {
	const items = new Map<string, string>();
	return {
		getItem: (key) => items.get(key) ?? null,
		setItem: (key, value) => void items.set(key, value),
		removeItem: (key) => void items.delete(key)
	};
}

/** Une page ouverte sur `plan` ; `storage` partagé : le même téléphone. */
async function openPage(plan: SessionPlan, storage = memory(), after = planOf([])) {
	const save = vi.fn<(input: SessionResultInput) => Promise<SaveOutcome>>(async () => ({
		status: 'saved',
		plan: after
	}));
	const reload = vi.fn(async () => after);
	const signal = vi.fn();
	const store = new DraftStore('jonas', () => storage);
	const runner = new SessionRunner({ plan, store, save, reload, signal });
	await runner.open();
	return { runner, save, reload, signal, storage };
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
		runner.start(false);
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
		runner.start(false);
		const end = Date.now() + SETUP_MS + 12_000;
		runner.go();
		pass(runner, SETUP_MS + 12_000 + 40_000);

		expect(runner.draft?.restEndsAt).toBe(end + 60_000);
		expect(signal).not.toHaveBeenCalled();
	});

	it('are noted at the time held when dropped, and corrected afterwards', async () => {
		const { runner } = await openPage(planOf([planned()]));
		runner.start(false);
		runner.go();
		vi.setSystemTime(Date.now() + SETUP_MS + 7900);
		runner.release();
		expect(runner.draft?.sets).toEqual([7]);

		runner.setValue(0, 8);
		expect(runner.draft).toMatchObject({ phase: 'rest', sets: [8] });
	});

	it('ignore for a moment a touch aimed at the set that just ended', async () => {
		const { runner } = await openPage(planOf([planned()]));
		runner.start(false);
		hold(runner, 12);
		expect(runner.isSettling()).toBe(true);
		pass(runner, 800);
		expect(runner.isSettling()).toBe(false);
	});

	it('are cancelled during the setup', async () => {
		const { runner } = await openPage(planOf([planned()]));
		runner.start(false);
		runner.go();
		pass(runner, 2000);
		runner.release();
		expect(runner.work).toBe(null);
		expect(runner.draft).toMatchObject({ phase: 'ready', sets: [] });
	});

	it('cover both sides before the rest, and keep the weaker one', async () => {
		const { runner } = await openPage(planOf([planned({ oneSided: true })]));
		runner.start(false);
		hold(runner, 12);
		expect(runner.work).toEqual({ stage: 'switch', first: 12 });

		runner.go();
		vi.setSystemTime(Date.now() + SETUP_MS + 9000);
		runner.release();
		expect(runner.draft).toMatchObject({ phase: 'rest', sets: [9] });
	});

	it('are one touch in repetitions', async () => {
		const { runner } = await openPage(planOf([planned({ measure: 'reps', oneSided: true })]));
		runner.start(false);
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
		runner.start(false);
		await holdAll(runner);

		expect(save).toHaveBeenCalledExactlyOnceWith({
			id: exercise.ids.sets,
			exerciseId: 'hold',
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
		runner.start(false);
		await holdAll(runner);
		runner.chooseFeedback('easy');
		await runner.next();

		expect(save.mock.calls.map(([{ id, session }]) => [id, session?.feedback])).toEqual([
			[expect.any(String), 'good'],
			[save.mock.calls[0]?.[0].id, 'easy']
		]);
	});

	it('takes a set below the target as a failure, until it is corrected', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start(false);
		await holdAll(runner);
		runner.setValue(2, 10);
		await runner.next();
		expect(save.mock.lastCall?.[0].session?.feedback).toBe('failure');
	});

	it('sends again what was corrected while sending', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start(false);
		await holdAll(runner);
		runner.chooseFeedback('easy');
		save.mockImplementationOnce(async () => {
			runner.setValue(0, 11);
			return { status: 'saved', plan: planOf([]) };
		});
		await runner.next();

		expect(save.mock.lastCall?.[0]).toMatchObject({
			sets: [11, 12, 12],
			session: { feedback: 'failure' }
		});
		expect(runner.ended).toBe(true);
	});

	it('starts nothing new after midnight, when the plan is that of the next day', async () => {
		const exercise = planned();
		const tomorrow = planOf([planned()], '2026-12-30');
		const { runner } = await openPage(planOf([exercise]), memory(), tomorrow);
		runner.start(false);
		await holdAll(runner);
		await runner.next();
		expect(runner).toMatchObject({ draft: null, ended: false, plan: tomorrow });
		expect(runner.message).toBe('Tes 3 séries du 29 décembre 2026 (Tenue) sont notées.');
	});

	it('goes on to the next exercise, with the light day already chosen', async () => {
		const next = planned({ exerciseId: 'other' });
		const { runner, save } = await openPage(planOf([planned()]), memory(), planOf([next]));
		runner.start(true);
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
		runner.start(false);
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
		runner.start(false);
		runner.finishReps();
		expect(runner.draft).toMatchObject({ phase: 'check', sets: [] });
		runner.setValue(0, 7);
		await runner.next();
		expect(save.mock.lastCall?.[0].sets).toEqual([7]);
	});

	it('tries the criterion, without feedback, and announces the step passed', async () => {
		const { runner, save } = await openPage(planOf([planned({ normal: trial })]));
		runner.start(false);
		hold(runner, 20);
		await runner.next();

		expect(save.mock.lastCall?.[0]).toMatchObject({
			sets: [20],
			session: { target: 20, feedback: null, light: false }
		});
		expect(runner.message).toBe('Étape franchie : Tenue, 20 s.');
	});

	it('leaves the trial out when refused, and on a light day', async () => {
		const { runner } = await openPage(planOf([planned({ normal: trial })]));
		runner.start(false);
		runner.refuseTrial();
		expect(runner.draft).toMatchObject({ kind: 'sets', phase: 'ready' });
		await runner.stop();

		const other = await openPage(planOf([planned({ normal: trial })]));
		other.runner.start(true);
		expect(other.runner.draft?.kind).toBe('sets');
	});
});

describe('stopping', () => {
	it('notes the sets done, without feedback', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start(false);
		hold(runner, 12);
		await runner.stop();
		expect(save.mock.lastCall?.[0]).toMatchObject({ sets: [12], session: { feedback: null } });
		expect(runner).toMatchObject({ draft: null, ended: true });
	});

	it('starts no set while saving', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		runner.start(false);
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
		runner.start(false);
		await runner.stop();
		expect(save).not.toHaveBeenCalled();
		expect((await openPage(planOf([planned()]), storage)).runner.draft).toBe(null);
	});
});

describe('draft', () => {
	it('survives a reload in the middle of a rest', async () => {
		const { runner, storage } = await openPage(planOf([planned()]));
		runner.start(false);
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
		runner.start(false);
		for (let set = 0; set < 3; set++) hold(runner, 12);
		await vi.waitFor(() => expect(runner.problem).toBe('offline'));

		const again = await openPage(planOf([planned()]), storage);
		expect(again.save).toHaveBeenCalledOnce();
		expect(again.runner.draft).toMatchObject({ phase: 'feedback', synced: true });
	});

	it('of another day is noted on its day, without feedback, then announced', async () => {
		const { runner, storage } = await openPage(planOf([planned()]));
		runner.start(false);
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

	it('of another day keeps its feedback when the exercise was over', async () => {
		const { runner, save, storage } = await openPage(planOf([planned()]));
		save.mockRejectedValue(new TypeError('Failed to fetch'));
		runner.start(false);
		for (let set = 0; set < 3; set++) hold(runner, 12);
		vi.setSystemTime(new Date('2026-12-30T08:00:00Z'));

		const again = await openPage(planOf([], '2026-12-30'), storage);
		expect(again.save.mock.lastCall?.[0].session?.feedback).toBe('good');
	});

	it('goes on past midnight, on the day it started', async () => {
		vi.setSystemTime(new Date('2026-12-29T22:58:00Z'));
		const { runner, storage } = await openPage(planOf([planned()]));
		runner.start(false);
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
		runner.start(false);
		hold(runner, 12);
		expect(runner.draft?.sets).toEqual([12]);
	});

	it('is never overwritten by a tab that is behind', async () => {
		const exercise = planned();
		const { runner: late, storage } = await openPage(planOf([exercise]));
		late.start(false);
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
	runner.start(false);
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
		save,
		reload: async () => next
	});
	await late.open();
	expect(save).toHaveBeenCalledOnce();
	expect(late).toMatchObject({ draft: null, closing: false });
});

describe('failures', () => {
	it.each([
		['no network', async () => Promise.reject(new TypeError('Failed to fetch')), 'offline'],
		['an expired sign-in', async () => ({ status: 'signed-out' }) as const, 'signed-out'],
		['a definitive refusal', async () => ({ status: 'refused' }) as const, 'refused']
	])('keep the sets after %s', async (_, answer, problem) => {
		const { runner, save, storage } = await openPage(planOf([planned()]));
		save.mockImplementation(answer);
		runner.start(false);
		for (let set = 0; set < 3; set++) hold(runner, 12);
		await runner.next();

		expect(runner).toMatchObject({ problem, ended: false });
		expect(runner.draft?.sets).toEqual([12, 12, 12]);
		expect(storage.getItem('proga.session.jonas')).not.toBe(null);
	});

	it('finish what was asked once the network is back', async () => {
		const { runner, save } = await openPage(planOf([planned()]));
		save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
		runner.start(false);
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
		runner.start(false);
		hold(runner, 12);
		await runner.stop();
		await runner.discard();
		expect(runner).toMatchObject({ draft: null, problem: null });
		expect(reload).toHaveBeenCalledOnce();
	});
});

describe('coming back to the page', () => {
	it('reads the session of the new day', async () => {
		const tomorrow = planOf([planned()], '2026-12-30');
		const { runner } = await openPage(planOf([]), memory(), tomorrow);
		runner.start(false);
		expect(runner.ended).toBe(true);
		await runner.wake();
		expect(runner).toMatchObject({ plan: tomorrow, ended: false });
	});

	it('changes nothing in the middle of a rest', async () => {
		const { runner, reload } = await openPage(planOf([planned()]));
		runner.start(false);
		hold(runner, 12);
		await runner.wake();
		expect(reload).not.toHaveBeenCalled();
	});

	it('closes yesterday’s draft when the tab stayed open overnight', async () => {
		const next = planOf([planned()], '2026-12-30');
		const { runner, save } = await openPage(planOf([planned()]), memory(), next);
		runner.start(false);
		hold(runner, 12);
		vi.setSystemTime(new Date('2026-12-30T08:00:00Z'));
		await runner.wake();
		expect(save.mock.lastCall?.[0]).toMatchObject({ date: TODAY, sets: [12] });
		expect(runner).toMatchObject({ draft: null, plan: next });
	});
});
