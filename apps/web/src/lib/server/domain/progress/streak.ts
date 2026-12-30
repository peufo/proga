import { addDays } from '../time';

/**
 * Suite de jours : nombre de jours entraînés jusqu'à `today`. Un jour raté ne la casse pas et ne
 * compte pas ; deux jours ratés d'affilée la cassent. `today` n'est raté qu'une fois terminé.
 *
 * @param dates jours des résultats (`AAAA-MM-JJ`), dans n'importe quel ordre, répétés ou non
 */
export function trainingStreak(dates: Iterable<string>, today: string): number {
	const trained = new Set(dates);
	let count = 0;
	let missed = 0;
	for (let day = today; missed < 2; day = addDays(day, -1)) {
		if (trained.has(day)) {
			count += 1;
			missed = 0;
		} else if (day !== today) {
			missed += 1;
		}
	}
	return count;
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
	return past.includes(addDays(today, -2)) ? 'two-days-ago' : 'earlier';
}

export interface TrainingDay {
	date: string;
	trained: boolean;
}

/** Les `count` derniers jours, du plus ancien à `today`. */
export function recentDays(dates: Iterable<string>, today: string, count: number): TrainingDay[] {
	const trained = new Set(dates);
	return Array.from({ length: count }, (_, index) => {
		const date = addDays(today, index - count + 1);
		return { date, trained: trained.has(date) };
	});
}
