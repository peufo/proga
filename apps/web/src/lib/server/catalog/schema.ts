import * as z from 'zod';

// Format des fichiers de la banque (`exercises/<id>/`) et de l'arbre (`tree.json`). Une clé
// inconnue est refusée : elle signale une faute de frappe.

/** Domaines, dans l'ordre des lignes de la grille. */
export const DOMAINS = ['pull', 'core', 'push', 'balance', 'mobility', 'legs'] as const;

/** Unité des valeurs d'un exercice. */
export const MEASURES = ['seconds', 'reps'] as const;

/** Identifiant d'un exercice (nom de son dossier) ou d'une étape. */
export const idSchema = z
	.string()
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Identifiant attendu en minuscules, avec des tirets.');

const text = z.string().trim().min(1);
const count = z.int().positive();

const sources = z.array(
	z.strictObject({ title: text, url: z.url({ protocol: /^https?$/, error: 'Lien invalide.' }) })
);

function unique<T extends z.ZodType>(item: T) {
	return z
		.array(item)
		.refine((items) => new Set(items).size === items.length, 'Valeur en double dans la liste.');
}

/** Sans source, une fiche ou une étape dit au moins ce qui est estimé. */
function isSourced(value: { sources: unknown[]; estimated?: unknown[] }) {
	return value.sources.length > 0 || Boolean(value.estimated?.length);
}
const unsourced = { path: ['sources'], error: 'Sans source, indique les champs dans `estimated`.' };

/** `exercises/<id>/exercise.json`. */
export const exerciseSchema = z
	.strictObject({
		name: text,
		domain: z.enum(DOMAINS),
		secondaryDomains: unique(z.enum(DOMAINS)),
		measure: z.enum(MEASURES),
		muscles: z.array(text).min(1),
		cues: z.array(text).min(1),
		sources,
		/** Champs estimés, sans source. */
		estimated: unique(z.enum(['muscles', 'cues'])).optional(),
		/** Retiré de la banque ; le dossier reste, car des résultats peuvent s'y référer. */
		retired: z.literal(true).optional()
	})
	.refine((exercise) => !exercise.secondaryDomains.includes(exercise.domain), {
		path: ['secondaryDomains'],
		error: 'Le domaine principal ne se répète pas ici.'
	})
	.refine(isSourced, unsourced);

const stepSchema = z
	.strictObject({
		id: idSchema,
		exercise: idSchema,
		/** Valeur d'une seule série qui franchit l'étape, dans la mesure de l'exercice. */
		criterion: count,
		difficulty: z.int().min(1).max(10),
		/** Étapes à franchir juste avant ; vide pour un point de départ. */
		requires: unique(idSchema),
		sets: count,
		/** Repos entre deux séries, en secondes. */
		rest: count,
		/** Cran de progression, dans la mesure de l'exercice. */
		increment: count,
		sources,
		/** Champs estimés, sans source. */
		estimated: unique(
			z.enum(['criterion', 'difficulty', 'requires', 'sets', 'rest', 'increment'])
		).optional()
	})
	.refine(isSourced, unsourced);

/** `tree.json`. */
export const treeSchema = z.strictObject({ steps: z.array(stepSchema).min(1) });

const vector = z.tuple([z.number(), z.number(), z.number()]);
const quaternion = z.tuple([z.number(), z.number(), z.number(), z.number()]);

/**
 * `exercises/<id>/movement.json`, écrit par `animation/movements/export.py`. Seule la forme est
 * vérifiée ici ; l'anatomie l'est par `animation/movements/check.py`.
 */
export const movementSchema = z
	.strictObject({
		/** Nom du mouvement dans `animation/poses.py`, pas l'identifiant de l'exercice. */
		name: text,
		fps: count,
		bones: unique(text).min(1),
		/** Une position du bassin par image. */
		pelvis: z.array(vector).min(1),
		/** Par image, un quaternion (w, x, y, z) par os. */
		rotations: z.array(z.array(quaternion)),
		/** Cales sous les mains : centre et taille, en mètres, Z vers le haut. */
		blocks: z
			.array(
				z.strictObject({
					position: vector,
					size: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()])
				})
			)
			.min(1)
			.optional()
	})
	.refine((movement) => movement.rotations.length === movement.pelvis.length, {
		path: ['rotations'],
		error: 'Il faut autant d’images que dans `pelvis`.'
	})
	.refine((movement) => movement.rotations.every((f) => f.length === movement.bones.length), {
		path: ['rotations'],
		error: 'Il faut une rotation par os à chaque image.'
	});

export type Domain = (typeof DOMAINS)[number];
export type Measure = (typeof MEASURES)[number];
export type Step = z.infer<typeof stepSchema>;
