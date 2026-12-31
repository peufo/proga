// L'écran Exercices : la banque en liste, la fiche d'un exercice et ses résultats. Sans accès à la
// base.
import type { Catalog, Exercise } from '#lib/server/catalog/catalog.js';
import { DOMAINS, type Domain, type Equipment } from '#lib/server/catalog/schema.js';
import {
	doseStep,
	isTrial,
	type Feedback,
	type Progress,
	type Result,
	type StepState
} from '#lib/server/domain/index.js';

export interface ExerciseGroup {
	domain: Domain;
	exercises: Pick<Exercise, 'id' | 'name' | 'thumbnail'>[];
}

export interface ExerciseView extends Pick<
	Exercise,
	'id' | 'name' | 'measure' | 'muscles' | 'cues' | 'sources' | 'movementUrl'
> {
	/** Le principal d'abord. */
	domains: Domain[];
	oneSided: boolean;
	/** Un seul suffit ; vide si rien n'est nécessaire. */
	equipment: Equipment[];
	estimated: NonNullable<Exercise['estimated']>;
	retired: boolean;
}

/** Une étape de l'arbre, vue de son exercice. */
export interface ExerciseStep extends Pick<StepState, 'status'> {
	criterion: number;
}

export interface ResultView extends Pick<Result, 'id' | 'date' | 'sets'> {
	/** `null` si le résultat a été noté hors d'une session. */
	session: {
		/**
		 * Session finie, dont le retour se corrige ; session légère, essai au critère et session
		 * interrompue n'en ont pas demandé.
		 */
		kind: 'finished' | 'light' | 'trial' | 'interrupted';
		target: number;
		feedback: Feedback | null;
	} | null;
}

const byName = new Intl.Collator('fr').compare;

/** Exercices à montrer, par domaine puis par nom ; ceux qui sont retirés n'y sont pas. */
export function exerciseGroups({ exercises }: Pick<Catalog, 'exercises'>): ExerciseGroup[] {
	const shown = [...exercises.values()].filter(({ retired }) => !retired);
	return DOMAINS.map((domain) => ({
		domain,
		exercises: shown
			.filter((exercise) => exercise.domain === domain)
			.map(({ id, name, thumbnail }) => ({ id, name, thumbnail }))
			.sort((a, b) => byName(a.name, b.name))
	})).filter((group) => group.exercises.length > 0);
}

export function exerciseView(exercise: Exercise): ExerciseView {
	const { id, name, measure, muscles, cues, sources, movementUrl } = exercise;
	return {
		id,
		name,
		measure,
		muscles,
		cues,
		sources,
		movementUrl,
		domains: [exercise.domain, ...exercise.secondaryDomains],
		oneSided: exercise.oneSided ?? false,
		equipment: exercise.equipment ?? [],
		estimated: exercise.estimated ?? [],
		retired: exercise.retired ?? false
	};
}

function stepsOf({ steps }: Pick<Catalog, 'steps'>, exerciseId: string) {
	return [...steps.values()].filter((step) => step.exercise === exerciseId);
}

/** Étapes qui portent sur l'exercice, de la plus facile à la plus dure ; vide hors de l'arbre. */
export function exerciseSteps(
	catalog: Pick<Catalog, 'steps'>,
	exerciseId: string,
	{ states }: Pick<Progress, 'states'>
): ExerciseStep[] {
	return stepsOf(catalog, exerciseId)
		.map(({ id, criterion }) => ({ criterion, status: states.get(id)?.status ?? 'later' }))
		.sort((a, b) => a.criterion - b.criterion);
}

export function resultView(catalog: Pick<Catalog, 'steps'>, result: Result): ResultView {
	const { id, date, sets, session } = result;
	if (!session) return { id, date, sets, session };
	const { target, feedback, light } = session;
	// L'essai vise le critère d'une étape, pas une valeur au-dessus : l'exercice peut en avoir
	// d'autres, déjà franchies.
	const trial = stepsOf(catalog, result.exerciseId).some(
		(step) => step.criterion === target && isTrial(step, result)
	);
	const unfinished = trial ? 'trial' : 'interrupted';
	const kind = light ? 'light' : feedback ? 'finished' : unfinished;
	return { id, date, sets, session: { kind, target, feedback } };
}

/**
 * Vrai si la session partira de la première série notée ici : une étape de l'exercice reste à
 * franchir, et rien ne donne encore d'objectif.
 *
 * @param results ceux de l'exercice, du plus récent au plus ancien
 */
export function setsFirstObjective(
	catalog: Pick<Catalog, 'steps'>,
	exerciseId: string,
	{ states }: Pick<Progress, 'states'>,
	results: readonly Result[],
	today: string
): boolean {
	const step = stepsOf(catalog, exerciseId).find(({ id }) => states.get(id)?.status !== 'passed');
	return (
		step !== undefined &&
		doseStep(step, results.toReversed(), { sessionId: null, today }).objective === null
	);
}
