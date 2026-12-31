import { expect, it } from 'vitest';
import { catalog } from './index';

it('reads the versioned bank and tree', () => {
	expect(catalog.exercises.size).toBeGreaterThan(0);
	expect(catalog.steps.size).toBeGreaterThan(0);
	expect(catalog.exercises.get('l-sit')?.movementUrl).toMatch(/movement.*\.json/);
	expect(catalog.exercises.get('jumping-jacks')?.movementUrl).toBeNull();
	expect(catalog.exercises.get('l-sit')?.thumbnail?.parts.length).toBeGreaterThan(0);
	expect(catalog.exercises.get('jumping-jacks')?.thumbnail).toBeNull();
	expect(catalog.exercises.get('back-to-wall-handstand')?.equipment).toEqual(['wall']);
});
