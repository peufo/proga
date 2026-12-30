/** Avatars des animations, dans l'ordre d'affichage. Tous partagent le même squelette. */
export const AVATARS = ['stickman', 'classic', 'robot', 'ninja', 'hero', 'anatomical'] as const;

export type Avatar = (typeof AVATARS)[number];

export const DEFAULT_AVATAR: Avatar = 'stickman';
