import * as z from 'zod';
import { idSchema } from '#lib/server/catalog/schema.js';

/** Action sur une étape de l'arbre ; `id` vient de l'instance du formulaire (`.for(id)`). */
export const stepSchema = z.object({ id: idSchema });
