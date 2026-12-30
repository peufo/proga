import * as z from 'zod';

// Format des fichiers de la banque (`exercises/<id>/`), de l'arbre (`tree.json`) et de
// l'échauffement (`warm-up.json`). Une clé inconnue est refusée : elle signale une faute de frappe.

/** Domaines, dans l'ordre des lignes de la grille. */
export const DOMAINS = ['pull', 'core', 'push', 'balance', 'mobility', 'legs'] as const;

/** Zones du corps : une session se concentre sur une seule. */
export const ZONES = ['abs', 'hips', 'push', 'pull', 'legs'] as const;

/**
 * Matériel : barre de traction, cales, poignées de pompes, mur, et support stable pour surélever les
 * mains ou les pieds (chaise, banc, marche).
 */
export const EQUIPMENT = ['bar', 'blocks', 'handles', 'support', 'wall'] as const;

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

/** Champs qui peuvent être estimés, sans source. */
const EXERCISE_ESTIMABLE = ['muscles', 'cues'] as const;
const STEP_ESTIMABLE = ['criterion', 'requires', 'sets', 'rest', 'increment'] as const;

/**
 * Arguments de `refine` : sans source, une fiche ou une étape est entièrement estimée, et cite
 * donc tous les champs de `estimable`.
 */
function sourcedOrEstimated(estimable: readonly string[]) {
	const check = ({ sources, estimated = [] }: { sources: unknown[]; estimated?: string[] }) =>
		sources.length > 0 || estimable.every((field) => estimated.includes(field));
	const refusal = {
		path: ['sources'],
		error: `Sans source, \`estimated\` cite tous ces champs : ${estimable.join(', ')}.`
	};
	return [check, refusal] as const;
}

/** `exercises/<id>/exercise.json`. */
export const exerciseSchema = z
	.strictObject({
		name: text,
		domain: z.enum(DOMAINS),
		secondaryDomains: unique(z.enum(DOMAINS)),
		/** Obligatoire si une étape utilise l'exercice. */
		zone: z.enum(ZONES).optional(),
		measure: z.enum(MEASURES),
		/** Durée conseillée d'une tenue, en secondes. Obligatoire pour un étirement cité par une étape. */
		hold: count.optional(),
		/** Matériel qui convient : un seul de la liste suffit. Absent si rien n'est nécessaire. */
		equipment: unique(z.enum(EQUIPMENT)).min(1).optional(),
		/** Fait d'un côté puis de l'autre : une série couvre les deux et vaut le plus faible. */
		oneSided: z.literal(true).optional(),
		muscles: z.array(text).min(1),
		cues: z.array(text).min(1),
		sources,
		/** Champs estimés, sans source. */
		estimated: unique(z.enum(EXERCISE_ESTIMABLE)).optional(),
		/** Retiré de la banque ; le dossier reste, car des résultats peuvent s'y référer. */
		retired: z.literal(true).optional()
	})
	.refine((exercise) => !exercise.secondaryDomains.includes(exercise.domain), {
		path: ['secondaryDomains'],
		error: 'Le domaine principal ne se répète pas ici.'
	})
	.refine(({ hold, measure }) => hold === undefined || measure === 'seconds', {
		path: ['hold'],
		error: 'Une durée de tenue demande une mesure en secondes.'
	})
	.refine(...sourcedOrEstimated(EXERCISE_ESTIMABLE));

const stepSchema = z
	.strictObject({
		id: idSchema,
		exercise: idSchema,
		/** Valeur d'une seule série qui franchit l'étape, dans la mesure de l'exercice. */
		criterion: count,
		/** Étapes à franchir juste avant ; vide pour un point de départ. */
		requires: unique(idSchema),
		/**
		 * Étapes qui renforcent celle-ci sans être obligatoires : la plus avancée de chaque
		 * progression. Elles ne bloquent rien et ne sont pas acquises avec elle.
		 */
		reinforcedBy: unique(idSchema).optional(),
		/** Exercices d'étirement liés à cette étape. */
		stretches: unique(idSchema).optional(),
		sets: count,
		/** Repos entre deux séries, en secondes. */
		rest: count,
		/** Cran de progression, dans la mesure de l'exercice. */
		increment: count,
		sources,
		/** Champs estimés, sans source. */
		estimated: unique(z.enum(STEP_ESTIMABLE)).optional()
	})
	.refine(...sourcedOrEstimated(STEP_ESTIMABLE));

/** `tree.json`. */
export const treeSchema = z.strictObject({ steps: z.array(stepSchema).min(1) });

const warmUpList = z
	.array(z.strictObject({ exercise: idSchema, /** Les deux côtés compris. */ seconds: count }))
	.refine(
		(items) => new Set(items.map(({ exercise }) => exercise)).size === items.length,
		'Exercice en double dans la liste.'
	);

/** `warm-up.json` : l'échauffement de toutes les sessions, dans l'ordre, sans critère. */
export const warmUpSchema = z.strictObject({
	normal: warmUpList,
	/** Pour une session courte. */
	short: warmUpList
});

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

/**
 * `exercises/<id>/thumbnail.json`, tiré du mouvement par `animation/movements/thumbnail.py` : le
 * bonhomme bâton dans un carré de 100, sans couleur.
 */
export const thumbnailSchema = z.strictObject({
	/** Épaisseur du trait. */
	line: z.number().positive(),
	/** Du fond vers l'avant ; `far` : le bras et la jambe du fond, `block` : une cale. */
	parts: z
		.array(
			z.strictObject({
				tone: z.enum(['near', 'far', 'block']),
				path: z.string().regex(/^M[-\d. L]+Z?$/)
			})
		)
		.min(1),
	/** Centre et rayon. */
	head: vector
});

export type Thumbnail = z.infer<typeof thumbnailSchema>;
export type Domain = (typeof DOMAINS)[number];
export type Equipment = (typeof EQUIPMENT)[number];
export type Zone = (typeof ZONES)[number];
export type WarmUp = z.infer<typeof warmUpSchema>;
export type Measure = (typeof MEASURES)[number];
export type Step = z.infer<typeof stepSchema>;
