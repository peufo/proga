import { EQUIPMENT } from '#lib/server/catalog/schema.js';
import { AVATARS } from '#lib/server/domain/index.js';
import { ownerOf } from '#lib/server/web/guards.js';
import { settings } from '#lib/server/web/services.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const owner = ownerOf(event);
	const [avatar, equipment] = await Promise.all([
		settings.avatarOf(owner),
		settings.equipmentOf(owner)
	]);
	return { avatars: AVATARS, avatar, allEquipment: EQUIPMENT, equipment };
};
