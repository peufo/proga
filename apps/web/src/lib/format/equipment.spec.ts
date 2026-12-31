import { expect, it } from 'vitest';
import { neededText, withoutText } from './equipment';

it('tells what an exercise needs, one of the list being enough', () => {
	expect(neededText(['bar'])).toBe('barre');
	expect(neededText(['blocks', 'handles'])).toBe('cales ou poignées');
});

it('tells what is missing', () => {
	expect(withoutText(['wall'])).toBe('sans mur');
	expect(withoutText(['blocks', 'handles'])).toBe('sans cales ni poignées');
});
