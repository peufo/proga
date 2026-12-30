import { beforeEach, describe, expect, it } from 'vitest';
import { useTestDatabase } from '../../testing/db';
import { createTestUser } from '../../testing/users';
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
