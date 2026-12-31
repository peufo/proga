// L'accueil : la session, celles qu'on peut choisir à la place, l'avancement vers chaque objectif et
// la suite de jours. Sans accès à la base.
import type { Catalog, Exercise } from '#lib/server/catalog/catalog.js';
import type { Step } from '#lib/server/catalog/schema.js';
import {
	isOpen,
	pathProgress,
	type GoalPath,
	type Progress,
	type SessionPlan,
	type TrainingDay
} from '#lib/server/domain/index.js';
import { pathBar, type PathPart } from './path-bar.js';

/** Une étape, de quoi l'écrire et l'illustrer. */
export interface HomeStep extends Pick<Exercise, 'name' | 'measure' | 'thumbnail'> {
	id: string;
	criterion: number;
}

export interface HomeGoal extends HomeStep {
	/** Part du chemin parcourue, de 0 à 100 ; 100 seulement quand tout est franchi. */
	percent: number;
	/** Étapes franchies du chemin, et leur nombre. */
	passed: number;
	total: number;
	/** Étapes en cours, avec leur meilleure série et leur avancement, de 0 à 1. */
	current: (HomeStep & { exerciseId: string; best: number; progress: number })[];
	/** Cases de la barre, une par étape du chemin. */
	parts: PathPart[];
}

export interface HomeStreak {
	days: number;
	calendar: TrainingDay[];
}

export interface HomeView {
	plan: SessionPlan;
	/** Les nouvelles sessions qu'on peut lui préférer, voir `otherSessions`. */
	others: SessionPlan[];
	streak: HomeStreak;
	/** Objectifs à atteindre, dans l'ordre où ils ont été ajoutés. */
	goals: HomeGoal[];
	/** Objectifs atteints, dans le même ordre. */
	reached: HomeGoal[];
}

export function homeView(
	{ exercises }: Pick<Catalog, 'exercises'>,
	{
		progress: { goals, states, streak, calendar },
		plan,
		others
	}: { progress: Progress; plan: SessionPlan; others: SessionPlan[] }
): HomeView {
	const view = ({ id, exercise, criterion }: Step): HomeStep => {
		const found = exercises.get(exercise);
		if (!found) throw new Error(`Exercise ${exercise} is missing from the bank`);
		const { name, measure, thumbnail } = found;
		return { id, criterion, name, measure, thumbnail };
	};
	const goalView = ({ goal, path, current }: GoalPath): HomeGoal => ({
		...view(goal),
		// Arrondie vers le bas.
		percent: Math.floor((pathProgress(path, states) / path.length) * 100),
		passed: path.filter(({ id }) => states.get(id)?.status === 'passed').length,
		total: path.length,
		current: current.map((step) => ({
			...view(step),
			exerciseId: step.exercise,
			best: states.get(step.id)?.best ?? 0,
			progress: states.get(step.id)?.progress ?? 0
		})),
		parts: pathBar(path, states)
	});

	return {
		plan,
		others,
		streak: { days: streak, calendar },
		goals: goals.filter(isOpen).map(goalView),
		reached: goals.filter((goal) => !isOpen(goal)).map(goalView)
	};
}
