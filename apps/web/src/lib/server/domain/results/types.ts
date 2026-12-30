import type { Feedback } from '../../db/generated/prisma/client';

export type { Feedback };

/** Ce qu'une session ajoute à un résultat. */
export interface ResultSession {
	/** Objectif, par série. */
	target: number;
	/** Retour après la dernière série ; `null` si la session a été interrompue avant. */
	feedback: Feedback | null;
	/** Session légère. */
	light: boolean;
}

export interface Result {
	id: string;
	/** Peut désigner un exercice retiré ou disparu de la banque. */
	exerciseId: string;
	/** Commun aux résultats d'une même session ; `null` pour une saisie sur la fiche. */
	sessionId: string | null;
	/** Étape visée par la session ; `null` pour une saisie sur la fiche. */
	goalId: string | null;
	/** Jour civil, `AAAA-MM-JJ`. */
	date: string;
	/** Valeur de chaque série, dans la mesure de l'exercice. */
	sets: number[];
	/** `null` hors session, et pour la série qui sert à se situer. */
	session: ResultSession | null;
	createdAt: Date;
}

export interface ResultInput {
	/** Fourni par le client, il rend la création rejouable. */
	id?: string;
	exerciseId: string;
	/** Ne change plus après la création, `goalId` non plus. */
	sessionId?: string;
	goalId?: string | null;
	date: string;
	sets: number[];
	session?: ResultSession;
}

/** L'exercice ne change pas ; sans `session`, celle du résultat reste telle quelle. */
export type ResultChanges = Pick<ResultInput, 'date' | 'sets' | 'session'>;
