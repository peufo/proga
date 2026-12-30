import { describe, expect, it } from 'vitest';
import {
	SETUP_SECONDS as SERVER_SETUP_SECONDS,
	type PlannedExercise,
	type SessionPlan
} from '#lib/server/domain/index.js';
import { ChoiceStore, defaultMinutes, selectionOf, SETUP_SECONDS } from './choices';
import { exercise, fold, plan as bare, reinforcement, stretch, warmUp } from './fixtures';

const plan: SessionPlan = { ...bare, warmUp, stretches: [fold, stretch] };

const MINUTE = 60;

/** Exercice de `minutes` minutes ; la moitié en léger. */
const of = (
	exerciseId: string,
	minutes: number,
	changes: Partial<PlannedExercise> = {}
): PlannedExercise => ({
	...exercise,
	exerciseId,
	seconds: { normal: minutes * MINUTE, light: (minutes * MINUTE) / 2 },
	...changes
});
const done = [{ name: 'Tenue', measure: 'seconds' as const, sets: [12] }];
const select = (queue: PlannedExercise[], minutes: number, changes: Partial<SessionPlan> = {}) =>
	selectionOf({ ...plan, queue, ...changes }, minutes);
const names = (...args: Parameters<typeof select>) =>
	select(...args).exercises.map(({ exerciseId }) => exerciseId);

describe('selectionOf', () => {
	const abs = { zone: 'abs' } as const;
	const hips = { zone: 'hips' } as const;
	const queue = [
		of('figure', 5),
		of('crunch', 10, abs),
		of('raise', 12, abs),
		of('kick', 4, hips),
		of('lift', 30, hips)
	];

	it('fills the time left by the figure, one zone after the other', () => {
		// 40 min, dont 10 d'échauffement et de souplesse : il en reste 30.
		expect(select(queue, 40)).toMatchObject({
			minutes: 37,
			times: { warmUp: 5, figure: 5, reinforcement: 22, stretches: 5 }
		});
		expect(names(queue, 40)).toEqual(['figure', 'crunch', 'raise']);
		expect(names(queue, 50)).toEqual(['figure', 'crunch', 'raise', 'kick']);
		expect(select(queue, 80)).toMatchObject({ zones: ['abs', 'hips'], minutes: 71 });
	});

	it('never goes over the time chosen', () => {
		for (let minutes = 10; minutes <= 80; minutes += 10) {
			expect(select(queue, minutes).minutes).toBeLessThanOrEqual(minutes);
		}
	});

	it('gives the time to the figure first', () => {
		expect(names([of('a', 4), of('b', 3), of('crunch', 3, abs)], 10)).toEqual(['a', 'b']);
		// Trop longue, elle se fait quand même.
		expect(names([of('a', 9), of('crunch', 1, abs)], 10)).toEqual(['a']);
	});

	it('is the figure alone without reinforcement', () => {
		expect(names([of('a', 6), of('b', 6), of('c', 6)], 40)).toEqual(['a', 'b', 'c']);
	});

	it.each([10, 20, 40, 80])('keeps what is left after each exercise, in %i min', (minutes) => {
		const all = names(queue, minutes);
		for (const [index] of all.entries()) {
			const ahead = all.slice(0, index + 1);
			const after = queue.map((each) => ({ ...each, done: ahead.includes(each.exerciseId) }));
			expect(names(after, minutes, { done })).toEqual(all.slice(index + 1));
		}
	});

	it('adds a step opened on the way, and takes nothing out for it', () => {
		const [first, ...rest] = queue;
		if (!first) throw new Error('The queue is empty');
		const after = [{ ...first, done: true }, of('next', 9, { opened: true }), ...rest];
		expect(names(after, 40, { done })).toEqual(['next', 'crunch', 'raise']);
	});

	it('counts what is left once started, without the warm-up', () => {
		const after = queue.map((each) => ({ ...each, done: each.exerciseId === 'figure' }));
		expect(select(after, 40, { done })).toMatchObject({
			minutes: 27,
			warmUp: [],
			times: { warmUp: 0, stretches: 5 }
		});
	});

	it.each([
		[10, 7],
		[20, 10],
		[30, 13],
		[40, 15],
		[80, 20]
	])('keeps time to practice a balance figure: %i min, %i for it', (minutes, balance) => {
		const handstand = of('handstand', 5, { balance: true });
		const small = Array.from({ length: 70 }, (_, index) => of(`small-${index}`, 1, abs));
		const selection = select([handstand, ...small], minutes);
		expect(selection.balance).toBe(balance);
		const { times, exercises } = selection;
		expect(exercises.length - 1).toBe(minutes - times.warmUp - times.stretches - balance);
		expect(times.figure).toBe(balance);
		expect(selection.minutes).toBe(minutes);
	});

	it('halves the sets of the figure only, up to 20 min and when there is a reason', () => {
		const light = { lightReason: 'failure' } as const;
		const two = [of('a', 8), of('crunch', 8, abs)];
		expect(select(two, 20, light)).toMatchObject({ light: true, minutes: 18 });
		expect(select(two, 30, light)).toMatchObject({ light: false, minutes: 26 });
		// Une session courte par manque de temps fait progresser comme une autre.
		expect(select(two, 20)).toMatchObject({ light: false, minutes: 14 });
	});
});

describe('warm-up and stretches', () => {
	const chosen = (minutes: number, changes: Partial<SessionPlan> = {}) =>
		select([exercise], minutes, changes).stretches.map(({ stretch, count }) => [
			stretch.exerciseId,
			count
		]);

	it('take their short list up to 20 min', () => {
		expect(select([exercise], 20).warmUp).toBe(warmUp.short);
		expect(select([exercise], 30).warmUp).toBe(warmUp.normal);
	});

	it.each([
		[10, []],
		[20, [1, 1]],
		[40, [2, 2]],
		[80, [2, 2]]
	])('repeat the whole list while it fits, in %i min', (minutes, counts) => {
		expect(chosen(minutes).map(([, count]) => count)).toEqual(counts);
	});

	it('hold a lone stretch four times at most, and leave the time to the reinforcement', () => {
		const lone = { stretches: [fold] };
		expect(chosen(40, lone)).toEqual([['fold', 4]]);
		expect(select([exercise], 40, lone).times.stretches).toBe(3);
		const small = Array.from({ length: 70 }, (_, index) => of(`s-${index}`, 1, { zone: 'abs' }));
		expect(select(small, 40, lone).minutes).toBe(40);
	});

	it('keep the beginning of a list too long to fit once', () => {
		const stretches = ['a', 'b', 'c'].map((exerciseId) => ({ ...stretch, exerciseId }));
		expect(chosen(20, { stretches })).toEqual([
			['a', 1],
			['b', 1]
		]);
	});

	it('leave out the warm-up without any exercise', () => {
		expect(select([], 40)).toMatchObject({ warmUp: [], isEmpty: false, minutes: 5 });
		expect(select([], 10).isEmpty).toBe(true);
	});

	it('keep the same holds once one is done', () => {
		const stretches = [{ ...fold, done: true }, stretch];
		expect(chosen(40, { stretches, done })).toEqual([['lunge', 2]]);
	});
});

it('gets into place for as long as the server counts', () => {
	expect(SETUP_SECONDS).toBe(SERVER_SETUP_SECONDS);
});

it('proposes 40 min, or 20 to recover', () => {
	expect(defaultMinutes(plan)).toBe(40);
	expect(defaultMinutes({ lightReason: 'two-sessions' })).toBe(20);
});

describe('ChoiceStore', () => {
	function storeOf(text: string | null = null) {
		let value = text;
		return new ChoiceStore('jonas', () => ({
			getItem: () => value,
			setItem: (_, next) => void (value = next)
		}));
	}
	const other: SessionPlan = { ...plan, sessionId: 'session-2' };

	it('keeps the time chosen for the session', () => {
		const store = storeOf();
		store.write({ sessionId: plan.sessionId, minutes: 60, started: true });
		expect(store.choicesFor({ ...plan, done }).minutes).toBe(60);
		expect(store.choicesFor(other).minutes).toBe(40);
	});

	it('follows a session not started yet, for an hour', () => {
		const store = storeOf();
		store.write({ sessionId: plan.sessionId, minutes: 60, started: false });
		expect(store.choicesFor(other).minutes).toBe(60);
		expect(store.choicesFor({ ...other, done }).minutes).toBe(40);
		const old = { sessionId: plan.sessionId, minutes: 60, started: false };
		const at = Date.now() - 61 * 60_000;
		expect(storeOf(JSON.stringify({ ...old, at })).choicesFor(other).minutes).toBe(40);
	});

	it('remembers the warm-up of a session not started yet, not of the one after', () => {
		const store = storeOf();
		expect(store.choicesFor(plan).warmUp).toBeUndefined();
		const choice = { sessionId: plan.sessionId, minutes: 40, started: false };
		store.write({ ...choice, warmUp: 1 });
		expect(store.choicesFor(other).warmUp).toBe(1);
		store.write({ ...choice, warmUp: 'done', started: true });
		expect(store.choicesFor(plan).warmUp).toBe('done');
		expect(store.choicesFor(other).warmUp).toBeUndefined();
	});

	it('ignores what it cannot read, and a browser that refuses', () => {
		const choice = { sessionId: plan.sessionId, started: true, at: Date.now() };
		for (const text of [
			'{',
			'3',
			JSON.stringify({ ...choice, minutes: 45 }),
			JSON.stringify(choice)
		]) {
			expect(storeOf(text).choicesFor(plan).minutes).toBe(40);
		}
		const denied = new ChoiceStore('jonas', () => {
			throw new DOMException('denied', 'SecurityError');
		});
		denied.write({ sessionId: plan.sessionId, minutes: 60, started: true });
		expect(denied.choicesFor(plan).minutes).toBe(40);
	});
});

it('names a reinforcement by its zone', () => {
	expect(select([exercise, reinforcement], 40).zones).toEqual(['abs']);
});
