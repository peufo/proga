import * as z from 'zod';
import { AVATARS } from '#lib/server/domain/index.js';

/** Choix de l'avatar des animations. */
export const avatarSchema = z.object({ avatar: z.enum(AVATARS, 'Choisis un avatar.') });
