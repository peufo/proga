import * as z from 'zod';
import {
	calendarDate,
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

/** Objectif du jour, par série. */
export const targetSchema = z
	.int('Indique un objectif entier.')
	.min(TARGET_MIN, `L'objectif est d'au moins ${TARGET_MIN}.`)
	.max(TARGET_MAX, `L'objectif est de ${TARGET_MAX} au plus.`);
