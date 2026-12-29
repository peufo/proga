import { describe, expect, it } from 'vitest';
import { testCatalog } from '../../testing/test-catalog';
import { bestSets, pathTo, progressCurve, stepStates, type DatedSets } from './progress';

const { steps } = testCatalog;
const none = new Map<string, string>();
const declared = (...ids: string[]) => new Map(ids.map((id) => [id, '2026-12-01']));

const result = (date: string, exerciseId: string, ...sets: number[]): DatedSets => ({
	date,
	exerciseId,
	sets
});

/** État de chaque étape pour ces meilleures séries. */
function statuses(best: Record<string, number>, acquired = none) {
	const states = stepStates(steps, new Map(Object.entries(best)), acquired);
	return Object.fromEntries([...states].map(([id, { status }]) => [id, status]));
}

describe('pathTo', () => {
	it('gives the step and all it requires, each after its requirements', () => {
		expect(pathTo(steps, 'figure').map(({ id }) => id)).toEqual([
			'hang',
			'hold-1',
			'hold-2',
			'balance',
			'figure'
		]);
	});

	it('is the step alone for a starting step, and empty for an unknown one', () => {
		expect(pathTo(steps, 'stretch').map(({ id }) => id)).toEqual(['stretch']);
		expect(pathTo(steps, 'ghost')).toEqual([]);
	});
});

describe('bestSets', () => {
	it('keeps the best set of each exercise, whatever the day', () => {
		const best = bestSets([
			result('2026-12-02', 'hold', 4, 9, 0),
			result('2026-12-02', 'hold', 7),
			result('2026-12-01', 'hang', 0)
		]);
		expect([...best]).toEqual([
			['hold', 9],
			['hang', 0]
		]);
	});
});

describe('stepStates', () => {
	it('starts with the starting steps in progress', () => {
		expect(statuses({})).toEqual({
			figure: 'later',
			hang: 'current',
			'hold-1': 'later',
			'hold-2': 'later',
			balance: 'current',
			stretch: 'current'
		});
	});

	it('passes a step with one set at the criterion, not below', () => {
		expect(statuses({ hang: 9 })).toMatchObject({ hang: 'current', 'hold-1': 'later' });
		expect(statuses({ hang: 10 })).toMatchObject({ hang: 'passed', 'hold-1': 'current' });
	});

	it('passes everything a passed step requires, but not what follows', () => {
		expect(statuses({ hold: 12 })).toMatchObject({
			hang: 'passed',
			'hold-1': 'passed',
			'hold-2': 'current',
			figure: 'later'
		});
		expect(statuses({ figure: 5 })).toMatchObject({
			hang: 'passed',
			'hold-1': 'passed',
			'hold-2': 'passed',
			balance: 'passed',
			figure: 'passed',
			stretch: 'current'
		});
	});

	it('waits for every requirement of a step', () => {
		expect(statuses({ hold: 20 }).figure).toBe('later');
		expect(statuses({ hold: 20, balance: 30 }).figure).toBe('current');
	});

	it('passes a declared step and what it requires', () => {
		expect(statuses({}, declared('hold-1'))).toMatchObject({
			hang: 'passed',
			'hold-1': 'passed',
			'hold-2': 'current'
		});
	});

	it('ignores an unknown declared step and an unknown exercise', () => {
		expect(statuses({ ghost: 99 }, declared('ghost'))).toEqual(statuses({}));
	});

	it('gives the best set, the progress and the declaration of each step', () => {
		const states = stepStates(steps, new Map([['hold', 15]]), declared('balance'));

		expect(states.get('hold-1')).toMatchObject({ best: 15, progress: 1, declaredOn: null });
		expect(states.get('hold-2')).toMatchObject({ best: 15, progress: 0.75 });
		expect(states.get('hang')).toMatchObject({ best: 0, progress: 1 });
		expect(states.get('balance')).toMatchObject({ progress: 1, declaredOn: '2026-12-01' });
	});
});

describe('progressCurve', () => {
	const today = '2026-12-29';
	const curve = (goal: string, results: DatedSets[], acquired = none) =>
		progressCurve(steps, pathTo(steps, goal), results, acquired, today);

	it('starts the week before the first gain and repeats a week without result', () => {
		expect(
			curve('hold-1', [
				result('2026-12-22', 'hang', 10),
				// Dimanche, dernier jour de la semaine du 7.
				result('2026-12-13', 'hang', 2, 5)
			])
		).toEqual([
			{ week: '2026-11-30', value: 0 },
			{ week: '2026-12-07', value: 0.5 },
			{ week: '2026-12-14', value: 0.5 },
			{ week: '2026-12-21', value: 1 },
			{ week: '2026-12-28', value: 1 }
		]);
	});

	it('never goes down, even with weaker sets later', () => {
		const values = curve('figure', [
			result('2026-12-01', 'hold', 12),
			result('2026-12-08', 'hold', 3),
			result('2026-12-15', 'balance', 15),
			result('2026-12-29', 'hang', 0)
		]).map(({ value }) => value);

		expect(values).toEqual([0, 2.6, 2.6, 3.1, 3.1, 3.1]);
	});

	it('counts a declared step, and what it requires, from the start', () => {
		const [start] = curve('hold-2', [result(today, 'hold', 10)], declared('hold-1'));
		expect(start).toEqual({ week: '2026-12-21', value: 2 });
	});

	it('leaves out the time before the first gain on the path', () => {
		expect(
			curve('hold-1', [
				result('2026-06-01', 'stretch', 60),
				result('2026-07-01', 'hang', 0),
				result('2026-12-22', 'hang', 5)
			])
		).toEqual([
			{ week: '2026-12-14', value: 0 },
			{ week: '2026-12-21', value: 0.5 },
			{ week: '2026-12-28', value: 0.5 }
		]);
	});

	it('gains from a result outside the path when it passes a step of the path', () => {
		expect(curve('hang', [result(today, 'figure', 5)])).toEqual([
			{ week: '2026-12-21', value: 0 },
			{ week: '2026-12-28', value: 1 }
		]);
	});

	it('is empty without any gain: no result, nothing on the path, or all declared', () => {
		expect(curve('hang', [], declared('hang'))).toEqual([]);
		expect(curve('hang', [result(today, 'stretch', 60), result(today, 'ghost', 9)])).toEqual([]);
		expect(curve('hang', [result(today, 'hang', 10)], declared('hang'))).toEqual([]);
	});

	it('is empty without a goal', () => {
		expect(curve('ghost', [result(today, 'hang', 10)])).toEqual([]);
	});
});
