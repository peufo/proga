import type { Avatar } from '#lib/server/domain/index.js';

/** Nom affiché de chaque avatar. */
export const AVATAR_LABELS: Record<Avatar, string> = {
	stickman: 'Bonhomme',
	classic: 'Mannequin',
	robot: 'Robot',
	ninja: 'Ninja',
	hero: 'Super-héros',
	anatomical: 'Anatomique'
};
