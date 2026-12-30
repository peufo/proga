import { expect, it } from 'vitest';
import { formatSets, formatValue } from './measures';

it('writes a value with its unit, without a line break', () => {
	expect(formatValue(20, 'seconds')).toBe('20\u00a0s');
	expect(formatValue(10, 'reps')).toBe('10\u00a0rép.');
});

it('writes the sets of a result', () => {
	expect(formatSets([12, 0], 'seconds')).toBe('12\u00a0s · 0\u00a0s');
});
