import * as z from 'zod';
import { idSchema } from '#lib/server/catalog/schema.js';
import {
	calendarDate,
	NEW_SESSION,
	RESULT_DATE_MIN,
	SET_VALUE_MAX,
	SET_VALUE_MIN,
	SETS_MAX,
	TARGET_MAX,
	TARGET_MIN
} from '#lib/server/domain/index.js';

// Saisie d'un résultat, sur la fiche d'un exercice et pendant une session.

const date = z.iso
	.date('Indique une date.')
	.refine((day) => day >= RESULT_DATE_MIN, 'Cette date est trop ancienne.')
	// « Aujourd'hui » se lit à chaque validation : le serveur tourne plusieurs jours.
	.refine((day) => day <= calendarDate(new Date()), 'La date ne peut pas être dans le futur.');

const setValue = z
	.int('Indique un nombre entier, 0 pour une série ratée.')
	.min(SET_VALUE_MIN, 'Indique un nombre entier, 0 pour une série ratée.')
	.max(SET_VALUE_MAX, `${SET_VALUE_MAX} au plus par série.`);

const sets = z
	.array(setValue, 'Note au moins une série.')
	.min(1, 'Note au moins une série.')
	.max(SETS_MAX, `${SETS_MAX} séries au plus.`);

/** Date et séries, à la création comme à la correction. */
export const resultSchema = z.object({ date, sets });

/** Objectif, par série. */
export const targetSchema = z
	.int('Indique un objectif entier.')
	.min(TARGET_MIN, `L'objectif est d'au moins ${TARGET_MIN}.`)
	.max(TARGET_MAX, `L'objectif est de ${TARGET_MAX} au plus.`);

const feedback = z.enum(['easy', 'good', 'failure']);

/** Ce qu'une session enregistre. L'`id`, donné avec le plan, rend l'envoi rejouable. */
export const sessionResultSchema = resultSchema.extend({
	id: z.uuid(),
	exerciseId: idSchema,
	/** Donné avec le plan, comme l'`id`. */
	sessionId: z.uuid(),
	/** Étape visée, donnée avec le plan aussi. */
	goalId: idSchema.nullable(),
	/** `null` pour la série qui sert à se situer. */
	session: z
		.object({
			target: targetSchema,
			/** `null` pour un exercice incomplet et pour un essai au critère. */
			feedback: feedback.nullable(),
			light: z.boolean()
		})
		.nullable()
});

/** Session à relire : une nouvelle ou celle qui n'a pas encore de résultat, et l'objectif choisi. */
export const askedSessionSchema = z.object({
	sessionId: z.union([z.literal(NEW_SESSION), z.uuid()]).optional(),
	goalId: idSchema.optional()
});

/** `?goal=` de la page Session ; une adresse abîmée ne choisit rien. */
export const chosenGoalSchema = idSchema.optional().catch(undefined);

/**
 * Saisie ou correction sur la fiche d'un exercice. L'`id` est choisi à l'ouverture de la feuille :
 * un envoi perdu puis refait ne note rien en double.
 */
export const exerciseResultSchema = resultSchema.extend({
	id: z.uuid(),
	exerciseId: idSchema,
	/** À la correction d'une session finie : son objectif, inchangé, et son retour. */
	session: z.object({ target: targetSchema, feedback }).optional()
});

/** Résultat à supprimer ; `id` vient de l'instance du formulaire (`.for(id)`). */
export const removedResultSchema = z.object({ id: z.uuid(), exerciseId: idSchema });
