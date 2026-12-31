import { describe, expect, it } from 'vitest';
import { testCatalog } from '../../testing/test-catalog';
import { bestSets, pathTo, stepStates, type DatedSets } from './progress';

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

	it('fills one tier of an exercise at a time', () => {
		const tiers = (best: number, acquired = none) => {
			const states = stepStates(steps, new Map([['hold', best]]), acquired);
			return ['hold-1', 'hold-2'].map((id) => states.get(id)?.progress);
		};
		expect(tiers(5)).toEqual([0.5, 0]);
		expect(tiers(12)).toEqual([1, 0.6]);
		expect(tiers(5, declared('hold-1'))).toEqual([1, 0.25]);
	});
});
