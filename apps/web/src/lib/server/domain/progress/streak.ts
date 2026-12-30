import { addDays, mondayOf } from '../time';

/** Suite de jours : un jour raté ne la casse pas et ne compte pas, deux ratés d'affilée la cassent. */
export interface Streak {
	/** Premier et dernier jours entraînés, `AAAA-MM-JJ`. */
	start: string;
	end: string;
	/** Nombre de jours entraînés. */
	days: number;
}

/** Une suite dont le dernier jour entraîné est `end` tient-elle encore le jour `day` ? */
const holds = (end: string, day: string) => day <= addDays(end, 2);

/**
 * Toutes les suites jusqu'à `today`, de la plus ancienne à la dernière.
 *
 * @param dates jours des résultats (`AAAA-MM-JJ`), dans n'importe quel ordre, répétés ou non
 */
function streaks(dates: Iterable<string>, today: string): Streak[] {
	const found: Streak[] = [];
	const trained = [...new Set(dates)].filter((date) => date <= today).sort();
	for (const date of trained) {
		const last = found.at(-1);
		if (last && holds(last.end, date)) {
			last.end = date;
			last.days += 1;
		} else {
			found.push({ start: date, end: date, days: 1 });
		}
	}
	return found;
}

/** Jours entraînés de la suite en cours, 0 si elle est cassée. `today` n'est raté qu'une fois terminé. */
export function trainingStreak(dates: Iterable<string>, today: string): number {
	const last = streaks(dates, today).at(-1);
	return last && holds(last.end, today) ? last.days : 0;
}

/**
 * Dernier jour entraîné : aujourd'hui, hier, avant-hier (la suite se casse demain sans série
 * aujourd'hui), plus tôt (elle est cassée) ou jamais.
 */
export type LastTrained = 'today' | 'yesterday' | 'two-days-ago' | 'earlier' | 'never';

/** Dernier jour entraîné jusqu'à `today`. */
export function lastTrained(dates: readonly string[], today: string): LastTrained {
	const past = dates.filter((date) => date <= today);
	if (past.length === 0) return 'never';
	if (past.includes(today)) return 'today';
	if (past.includes(addDays(today, -1))) return 'yesterday';
	return past.some((date) => holds(date, today)) ? 'two-days-ago' : 'earlier';
}

export interface TrainingDay {
	date: string;
	/** Nombre de séries notées. */
	sets: number;
	/** Suite qui relie ce jour à d'autres, jour raté toléré compris ; `null` pour un jour isolé. */
	streak: Streak | null;
}

/** Les `weeks` dernières semaines, jour par jour, d'un lundi à `today`. */
export function trainingCalendar(
	results: readonly { date: string; sets: readonly number[] }[],
	today: string,
	weeks: number
): TrainingDay[] {
	const sets = new Map<string, number>();
	for (const result of results) {
		sets.set(result.date, (sets.get(result.date) ?? 0) + result.sets.length);
	}
	const linked = streaks(sets.keys(), today).filter(({ days }) => days > 1);

	const calendar: TrainingDay[] = [];
	const first = addDays(mondayOf(today), -7 * (weeks - 1));
	for (let date = first; date <= today; date = addDays(date, 1)) {
		const streak = linked.find(({ start, end }) => start <= date && date <= end) ?? null;
		calendar.push({ date, sets: sets.get(date) ?? 0, streak });
	}
	return calendar;
}
