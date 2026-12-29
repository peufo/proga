import type { Feedback } from '../../db/generated/prisma/client';

export type { Feedback };

/** Ce qu'une session ajoute à un résultat. */
export interface ResultSession {
	/** Objectif du jour, par série. */
	target: number;
	/** Retour après la dernière série ; `null` si la session a été interrompue avant. */
	feedback: Feedback | null;
	/** Jour léger. */
	light: boolean;
}

export interface Result {
	id: string;
	/** Peut désigner un exercice retiré ou disparu de la banque. */
	exerciseId: string;
	/** Jour civil, `AAAA-MM-JJ`. */
	date: string;
	/** Valeur de chaque série, dans la mesure de l'exercice. */
	sets: number[];
	/** `null` si le résultat a été noté hors d'une session. */
	session: ResultSession | null;
	createdAt: Date;
}

export interface ResultInput {
	/** Fourni par le client, il rend la création rejouable. */
	id?: string;
	exerciseId: string;
	date: string;
	sets: number[];
	session?: ResultSession;
}

/** L'exercice ne change pas ; sans `session`, celle du résultat reste telle quelle. */
export type ResultChanges = Pick<ResultInput, 'date' | 'sets' | 'session'>;
