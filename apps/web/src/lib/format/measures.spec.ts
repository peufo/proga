import { expect, it } from 'vitest';
import { formatValue } from './measures';

it('writes a value with its unit, without a line break', () => {
	expect(formatValue(20, 'seconds')).toBe('20\u00a0s');
	expect(formatValue(10, 'reps')).toBe('10\u00a0rép.');
});
