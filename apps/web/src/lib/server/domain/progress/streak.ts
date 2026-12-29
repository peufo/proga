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
