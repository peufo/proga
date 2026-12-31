import { beforeEach, describe, expect, it } from 'vitest';
import { EQUIPMENT } from '../../catalog/schema';
import { useTestDatabase } from '../../testing/db';
import { testCatalog } from '../../testing/test-catalog';
import { createTestUser } from '../../testing/users';
import { createProgressService } from '../progress/progress.service';
import { createResultsService } from '../results/results.service';
import { createSettingsService } from './settings.service';

const db = useTestDatabase();
const settings = createSettingsService(db);

let owner: string;
beforeEach(async () => {
	owner = await createTestUser(db);
});

describe('avatarOf', () => {
	it('is the stickman until another avatar is chosen', async () => {
		expect(await settings.avatarOf(owner)).toBe('stickman');
	});

	it('follows the last choice', async () => {
		await settings.chooseAvatar(owner, 'robot');
		await settings.chooseAvatar(owner, 'ninja');

		expect(await settings.avatarOf(owner)).toBe('ninja');
	});

	it('falls back to the stickman once the chosen avatar is gone', async () => {
		await db.settings.create({ data: { ownerId: owner, avatar: 'dinosaur' } });

		expect(await settings.avatarOf(owner)).toBe('stickman');
	});
});

describe('equipmentOf', () => {
	it('is everything until something is taken out', async () => {
		expect(await settings.equipmentOf(owner)).toEqual(EQUIPMENT);
		await settings.chooseAvatar(owner, 'robot');
		expect(await settings.equipmentOf(owner)).toEqual(EQUIPMENT);
	});

	it('follows the last choice, even nothing at all', async () => {
		await settings.chooseEquipment(owner, ['wall', 'bar']);
		expect(await settings.equipmentOf(owner)).toEqual(['bar', 'wall']);
		await settings.chooseEquipment(owner, []);
		expect(await settings.equipmentOf(owner)).toEqual([]);
	});

	it('ignores an equipment gone from the bank', async () => {
		await db.settings.create({ data: { ownerId: owner, missingEquipment: ['trx', 'bar'] } });
		expect(await settings.equipmentOf(owner)).toEqual(['blocks', 'handles', 'support', 'wall']);
	});

	it('leaves the avatar as it is, chosen or not', async () => {
		await settings.chooseEquipment(owner, ['bar']);
		expect(await settings.avatarOf(owner)).toBe('stickman');
		await settings.chooseAvatar(owner, 'robot');
		await settings.chooseEquipment(owner, ['wall']);
		expect(await settings.avatarOf(owner)).toBe('robot');
	});

	it('changes no result and no step passed', async () => {
		const results = createResultsService(db, testCatalog);
		const progress = createProgressService(db, testCatalog);
		await progress.addGoal(owner, 'hold-2');
		await progress.declareStep(owner, 'balance');
		await results.create(owner, { exerciseId: 'hang', date: '2026-12-29', sets: [10] });
		const read = async () => [await results.list(owner), await progress.overview(owner)];

		const before = await read();
		await settings.chooseEquipment(owner, []);
		expect(await read()).toEqual(before);
	});
});
