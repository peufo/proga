import { EQUIPMENT, type Equipment } from '../../catalog/schema';
import type { Db } from '../db';
import { AVATARS, DEFAULT_AVATAR, type Avatar } from './avatars';

export type SettingsService = ReturnType<typeof createSettingsService>;

/** Réglages du compte. */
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
		},

		/** Matériel disponible par défaut ; tout, sans choix. */
		async equipmentOf(ownerId: string): Promise<Equipment[]> {
			const row = await db.settings.findUnique({
				where: { ownerId },
				select: { missingEquipment: true }
			});
			return EQUIPMENT.filter((each) => !row?.missingEquipment.includes(each));
		},

		async chooseEquipment(ownerId: string, available: readonly Equipment[]): Promise<void> {
			const missingEquipment = EQUIPMENT.filter((each) => !available.includes(each));
			await db.settings.upsert({
				where: { ownerId },
				create: { ownerId, missingEquipment },
				update: { missingEquipment }
			});
		}
	};
}
