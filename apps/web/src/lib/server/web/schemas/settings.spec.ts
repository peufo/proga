import { describe, expect, it } from 'vitest';
import { fieldErrors } from '#lib/server/testing/schemas.js';
import { avatarSchema, equipmentSchema } from './settings';

describe('avatarSchema', () => {
	it('accepts only the avatars of the list', () => {
		expect(fieldErrors(avatarSchema, { avatar: 'robot' })).toEqual({});
		expect(fieldErrors(avatarSchema, { avatar: 'dinosaur' })).toEqual({
			avatar: 'Choisis un avatar.'
		});
		expect(fieldErrors(avatarSchema, {})).toEqual({ avatar: 'Choisis un avatar.' });
	});
});

describe('equipmentSchema', () => {
	it('accepts a part of the list, or nothing when no box is ticked', () => {
		expect(equipmentSchema.parse({ equipment: ['bar', 'wall'] }).equipment).toEqual([
			'bar',
			'wall'
		]);
		expect(equipmentSchema.parse({}).equipment).toEqual([]);
		expect(fieldErrors(equipmentSchema, { equipment: ['bar', 'trx'] })).toEqual({
			equipment: 'Matériel inconnu.'
		});
	});
});
