import { describe, expect, it } from 'vitest';
import { stepScore } from './labels';

describe('stepScore', () => {
	const step = { best: 11, criterion: 20, measure: 'seconds', status: 'current' } as const;

	it('gives the best set over the target, with its unit', () => {
		expect(stepScore(step)).toBe('11/20\u00a0s');
		expect(stepScore({ ...step, best: 0, measure: 'reps', status: 'later' })).toBe(
			'0/20\u00a0rép.'
		);
		expect(stepScore({ ...step, best: 30, status: 'passed' })).toBe('30/20\u00a0s');
		expect(stepScore(step, ' sur ')).toBe('11 sur 20\u00a0s');
	});

	it('gives only the target of a step passed without reaching it', () => {
		expect(stepScore({ ...step, status: 'passed' })).toBe('20\u00a0s');
	});
});
