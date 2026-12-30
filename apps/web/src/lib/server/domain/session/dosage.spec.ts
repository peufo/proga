import { describe, expect, it } from 'vitest';
import type { Step } from '../../catalog/schema';
import type { Feedback } from '../results/types';
import { addDays } from '../time';
import { doseStep, isOver, lightDayReason, isTooHard, type SessionResult } from './dosage';

const TODAY = '2026-12-29';

const step: Step = {
	id: 'hold-1',
	exercise: 'hold',
	criterion: 20,
	difficulty: 3,
	requires: [],
	sets: 3,
	rest: 60,
	increment: 1,
	sources: []
};

const ago = (days: number) => addDays(TODAY, -days);
const result = (days: number, sets: number[], session: SessionResult['session'] = null) => ({
	exerciseId: 'hold',
	date: ago(days),
	sets,
	session
});
/** Session normale de trois séries à l'objectif. */
const done = (days: number, target: number, feedback: Feedback = 'good', sets = 3) =>
	result(days, Array<number>(sets).fill(target), { target, feedback, light: false });
const light = (days: number, target: number, feedback: Feedback = 'good') =>
	result(days, [target], { target, feedback, light: true });
const interrupted = (days: number, target: number, ...sets: number[]) =>
	result(days, sets, { target, feedback: null, light: false });
const trial = (days: number, value: number) => interrupted(days, step.criterion, value);

const dose = (...results: SessionResult[]) => doseStep(step, results, TODAY);

describe('first objective', () => {
	it('asks to situate oneself without any result', () => {
		expect(dose()).toEqual({
			objective: null,
			normal: { opening: 'situate', count: 2 },
			light: { opening: 'situate', count: 1 },
			next: null
		});
	});

	it.each([
		[13, 8],
		[9, 6],
		[1, 1],
		[0, 1],
		[45, 20]
	])('is two thirds of a first set of %i: %i', (value, target) => {
		expect(dose(result(0, [value])).objective).toMatchObject({ target, reason: 'first' });
	});

	it('counts the set of the day as the first one', () => {
		expect(dose(result(0, [13]))).toMatchObject({
			normal: { opening: null, count: 2 },
			light: { count: 1 }
		});
		expect(dose(result(1, [13]))).toMatchObject({
			normal: { opening: null, count: 3 },
			light: { count: 1 }
		});
	});

	it('starts from the first set of the latest entry of the exercise sheet', () => {
		const { objective } = dose(result(5, [18]), result(2, [9, 15]), result(2, [12, 6]));
		expect(objective?.target).toBe(8);
	});

	it('ignores the exercise sheet once a session counts', () => {
		expect(dose(done(3, 6), result(1, [18])).objective?.target).toBe(7);
	});
});

describe('objective after a session', () => {
	it.each([
		['easy', 2],
		['good', 1],
		['failure', 0]
	] as const)('changes after "%s" by %i', (feedback, change) => {
		expect(dose(done(1, 6, feedback)).objective).toMatchObject({
			target: 6 + change,
			reason: feedback,
			change
		});
	});

	it('takes a set below the target as a failure, whatever the feedback', () => {
		const session = { target: 6, feedback: 'easy' as const, light: false };
		expect(dose(result(1, [6, 6, 5], session)).objective).toMatchObject({
			target: 6,
			reason: 'failure'
		});
	});

	it('uses the increment of the step', () => {
		const wide = { ...step, increment: 2 };
		expect(doseStep(wide, [done(1, 6, 'easy')], TODAY).objective?.target).toBe(10);
	});

	it('never goes above the criterion', () => {
		expect(dose(done(1, 19, 'easy')).objective).toMatchObject({ target: 20, change: 1 });
	});

	it('is not changed by a light day, an interrupted session or a trial', () => {
		const { objective } = dose(
			done(4, 14),
			light(3, 15, 'failure'),
			interrupted(2, 15, 15, 9),
			trial(1, 16)
		);
		expect(objective).toMatchObject({ target: 15, reason: 'good' });
	});
});

describe('objective after two failures in a row', () => {
	const fail = (days: number, target: number) => done(days, target, 'failure');

	it('goes down by one increment', () => {
		expect(dose(fail(2, 8), fail(1, 8)).objective).toEqual({
			target: 7,
			reason: 'lowered',
			change: -1,
			holdLeft: 3
		});
	});

	it('counts neither a light day nor a success in between', () => {
		expect(dose(fail(3, 8), light(2, 8), fail(1, 8)).objective?.target).toBe(7);
		expect(dose(fail(3, 8), done(2, 7), fail(1, 8)).objective?.target).toBe(8);
	});

	it('stays there for three successful sessions, then goes up', () => {
		const lowered = [fail(9, 8), fail(8, 8)];
		const held = { target: 7, reason: 'hold' };
		expect(dose(...lowered, done(7, 7)).objective).toMatchObject({ ...held, holdLeft: 2 });
		expect(dose(...lowered, done(7, 7), done(6, 7)).objective).toMatchObject({
			...held,
			holdLeft: 1
		});
		expect(dose(...lowered, done(7, 7), done(6, 7), done(5, 7)).objective).toMatchObject({
			target: 8,
			reason: 'good'
		});
	});

	it('goes up at once after "easy"', () => {
		expect(dose(fail(3, 8), fail(2, 8), done(1, 7, 'easy')).objective).toMatchObject({
			target: 9,
			reason: 'easy',
			holdLeft: 0
		});
	});

	it('goes down again only after two failures at the lower objective', () => {
		const lowered = [fail(9, 8), fail(8, 8)];
		expect(dose(...lowered, fail(7, 7)).objective?.target).toBe(7);
		expect(dose(...lowered, fail(7, 7), fail(6, 7)).objective).toMatchObject({
			target: 6,
			holdLeft: 3
		});
	});

	it('keeps the count of successes through a single failure', () => {
		const { objective } = dose(fail(9, 8), fail(8, 8), done(7, 7), fail(6, 7), done(5, 7));
		expect(objective).toMatchObject({ target: 7, reason: 'hold', holdLeft: 1 });
	});

	it('never goes below 1', () => {
		expect(dose(fail(3, 1), fail(2, 1), fail(1, 1)).objective).toMatchObject({
			target: 1,
			reason: 'failure'
		});
	});
});

describe('next objective', () => {
	it('forgets the wait after a drop when the tree has moved the objective', () => {
		const dropped = [done(4, 10, 'failure'), done(3, 10, 'failure')];
		expect(dose(...dropped, done(2, 9)).objective).toMatchObject({ target: 9, reason: 'hold' });
		expect(dose(...dropped, done(2, 12)).objective).toMatchObject({ target: 13, reason: 'good' });
	});

	it('is the one the rule gives after each feedback', () => {
		expect(dose(done(1, 7)).next).toMatchObject({
			easy: { target: 10 },
			good: { target: 9 },
			failure: { target: 8, reason: 'failure' }
		});
	});

	it('announces the drop after a second failure', () => {
		expect(dose(done(1, 8, 'failure')).next?.failure).toMatchObject({
			target: 7,
			reason: 'lowered'
		});
	});
});

describe('trial at the criterion', () => {
	it.each([
		[12, null],
		[13, 'trial'],
		[18, 'trial'],
		[19, null]
	])('follows a session at %i with: %s', (target, opening) => {
		// L'objectif du jour vaut un cran de plus : de 14, les deux tiers de 20, à 19.
		const { normal, light } = dose(done(1, target));
		expect(normal).toEqual({ opening, count: 3 });
		expect(light.opening).toBe(null);
	});

	it('comes back after seven days', () => {
		expect(dose(done(7, 14), trial(6, 15), done(6, 15)).normal.opening).toBe(null);
		expect(dose(done(8, 14), trial(7, 15), done(7, 15)).normal.opening).toBe('trial');
	});

	it('takes the place of the first set, once missed', () => {
		expect(dose(done(1, 14), trial(0, 16))).toMatchObject({
			objective: { target: 15 },
			normal: { opening: null, count: 2 },
			light: { opening: null, count: 1 }
		});
	});

	it.each([
		['a trial', trial(0, 16), false],
		['a first set', result(0, [13]), false],
		['a session', done(0, 15), true],
		['an interrupted session', interrupted(0, 15, 15), true],
		['two sets at the criterion', interrupted(0, 20, 20, 12), true]
	])('leaves the sets of the day to do, or not, after %s', (_, today, over) => {
		expect(isOver(step, [done(1, 14), today], TODAY)).toBe(over);
	});

	it('is not an interrupted light day at the criterion', () => {
		const interruptedLight = (days: number) =>
			result(days, [15], { target: 20, feedback: null, light: true });
		expect(isOver(step, [done(1, 14), interruptedLight(0)], TODAY)).toBe(true);
		expect(dose(interruptedLight(2), done(1, 14)).normal.opening).toBe('trial');
	});

	it('does not exist once the objective is the criterion', () => {
		expect(isOver(step, [done(1, 19), trial(0, 16)], TODAY)).toBe(true);
	});
});

describe('starting again', () => {
	it('situates oneself again after 14 days without the exercise', () => {
		expect(dose(done(13, 12)).normal.opening).toBe(null);
		expect(dose(done(14, 12))).toMatchObject({ normal: { opening: 'situate' }, objective: null });
	});

	it('forgets what came before the break', () => {
		expect(dose(done(20, 18), result(0, [12])).objective).toMatchObject({
			target: 8,
			reason: 'first'
		});
	});

	const zeros = (days: number) => ({ ...done(days, 1, 'failure'), sets: [0, 0] });

	it.each([
		['one day at 0', [zeros(1)], false],
		['two days at 0', [zeros(3), zeros(1)], true],
		['three days at 0', [zeros(3), zeros(2), result(1, [0])], true],
		['a set held on the last day', [zeros(3), { ...zeros(1), sets: [0, 1] }], false],
		['a set held the same day as a 0', [result(2, [5]), zeros(2), zeros(1)], false]
	])('situates oneself again after two days at 0: %s', (_, results, tooHard) => {
		expect(isTooHard(results, TODAY)).toBe(tooHard);
		expect(dose(done(4, 8), ...results).objective === null).toBe(tooHard);
	});

	it('forgets the days at 0 after a long break', () => {
		expect(isTooHard([zeros(16), zeros(14)], TODAY)).toBe(false);
	});

	it('starts from the first set held after two days at 0', () => {
		const results = [done(5, 8), zeros(4), zeros(3), result(1, [6])];
		expect(isTooHard(results, TODAY)).toBe(false);
		expect(dose(...results).objective).toMatchObject({ target: 4, reason: 'first' });
	});

	it('goes on today with the set held after two days at 0', () => {
		expect(dose(zeros(2), zeros(1), result(0, [6]))).toMatchObject({
			objective: { target: 4, reason: 'first' },
			normal: { opening: null, count: 2 }
		});
	});
});

describe('lightDayReason', () => {
	const reason = (...results: SessionResult[]) => lightDayReason(results, TODAY);

	it('is a failure the day before', () => {
		expect(reason(done(1, 6, 'failure'))).toBe('failure');
		expect(reason(done(2, 6, 'failure'))).toBe(null);
	});

	it('is two normal days in a row, whatever the exercise', () => {
		expect(reason(done(2, 6), { ...done(1, 6), exerciseId: 'hang' })).toBe('two-days');
		expect(reason(done(1, 6))).toBe(null);
		expect(reason(done(3, 6), done(1, 6))).toBe(null);
	});

	it('ignores light days, their failures and entries of the exercise sheet', () => {
		expect(reason(done(2, 6), light(1, 6, 'failure'))).toBe(null);
		expect(reason(done(2, 6), result(1, [6]))).toBe(null);
	});

	it('does not take a missed trial for a failure', () => {
		expect(reason(trial(1, 3))).toBe(null);
	});
});
