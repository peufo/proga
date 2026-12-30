import type { Db } from '../db';
import { AVATARS, DEFAULT_AVATAR, type Avatar } from './avatars';

export type SettingsService = ReturnType<typeof createSettingsService>;

/** Préférences d'affichage du compte. */
export function createSettingsService(db: Db) {
	return {
		/** Avatar choisi ; celui par défaut sans choix, ou si l'avatar choisi a été retiré. */
		async avatarOf(ownerId: string): Promise<Avatar> {
			const row = await db.settings.findUnique({ where: { ownerId }, select: { avatar: true } });
			return AVATARS.find((avatar) => avatar === row?.avatar) ?? DEFAULT_AVATAR;
		},

		async chooseAvatar(ownerId: string, avatar: Avatar): Promise<void> {
			await db.settings.upsert({
				where: { ownerId },
				create: { ownerId, avatar },
				update: { avatar }
			});
		}
	};
}
