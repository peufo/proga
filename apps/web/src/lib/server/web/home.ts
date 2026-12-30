// L'accueil : la session du jour, la suite de jours et l'avancement vers l'objectif. Sans accès à
// la base.
import type { Catalog, Exercise } from '#lib/server/catalog/catalog.js';
import type { Step } from '#lib/server/catalog/schema.js';
import {
	addDays,
	calendarDate,
	pathProgress,
	type LastTrained,
	type Progress,
	type SessionPlan,
	type TrainingDay
} from '#lib/server/domain/index.js';

/** Une étape, de quoi l'écrire. */
export interface HomeStep extends Pick<Exercise, 'name' | 'measure'> {
	id: string;
	criterion: number;
}

export interface HomeGoal extends HomeStep {
	/** Part du chemin parcourue, de 0 à 100 ; 100 seulement quand tout est franchi. */
	percent: number;
	/** Étapes franchies du chemin, et leur nombre. */
	passed: number;
	total: number;
	/** Étapes en cours, avec leur meilleure série. */
	current: (HomeStep & { best: number })[];
	/** Un point par semaine, à son dernier jour connu ; vide sans aucun gain. */
	curve: { date: string; percent: number }[];
}

export interface HomeStreak {
	days: number;
	last: LastTrained;
	calendar: TrainingDay[];
}

export interface HomeView {
	now: Date;
	plan: SessionPlan;
	streak: HomeStreak;
	goal: HomeGoal | null;
}

export function homeView(
	{ exercises }: Pick<Catalog, 'exercises'>,
	{ progress, plan }: { progress: Progress; plan: SessionPlan },
	now: Date
): HomeView {
	const { goal, path, current, states, curve, streak, lastTrained, calendar } = progress;
	const today = calendarDate(now);

	const view = ({ id, exercise, criterion }: Step): HomeStep => {
		const found = exercises.get(exercise);
		if (!found) throw new Error(`Exercise ${exercise} is missing from the bank`);
		return { id, criterion, name: found.name, measure: found.measure };
	};
	/** Arrondie vers le bas. */
	const percentOf = (value: number) => Math.floor((value / path.length) * 100);

	return {
		now,
		plan,
		streak: { days: streak, last: lastTrained, calendar },
		goal: goal && {
			...view(goal),
			percent: percentOf(pathProgress(path, states)),
			passed: path.filter(({ id }) => states.get(id)?.status === 'passed').length,
			total: path.length,
			current: current.map((step) => ({ ...view(step), best: states.get(step.id)?.best ?? 0 })),
			curve: curve.map(({ week, value }) => {
				const sunday = addDays(week, 6);
				return { date: sunday < today ? sunday : today, percent: percentOf(value) };
			})
		}
	};
}
