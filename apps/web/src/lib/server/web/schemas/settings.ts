import * as z from 'zod';
import { EQUIPMENT } from '#lib/server/catalog/schema.js';
import { AVATARS } from '#lib/server/domain/index.js';

/** Choix de l'avatar des animations. */
export const avatarSchema = z.object({ avatar: z.enum(AVATARS, 'Choisis un avatar.') });

/** Matériel disponible par défaut ; aucun champ n'arrive s'il n'y en a pas. */
export const equipmentSchema = z.object({
	equipment: z.array(z.enum(EQUIPMENT, 'Matériel inconnu.')).default([])
});
