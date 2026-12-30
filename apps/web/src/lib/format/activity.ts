// Le calendrier des jours entraînés : ses semaines, ses nuances et ses textes.
import type { TrainingDay } from '#lib/server/domain/index.js';
import { formatFullDay, formatMonth } from './dates.js';

export interface ActivityWeek {
	/** Du lundi au dimanche ; `null` pour un jour à venir. */
	days: (TrainingDay | null)[];
	/** Mois à écrire au-dessus : celui qui commence dans la semaine. */
	month: string | null;
}

/** Range en semaines des jours consécutifs, dont le premier est un lundi. */
export function activityWeeks(days: readonly TrainingDay[]): ActivityWeek[] {
	return Array.from({ length: Math.ceil(days.length / 7) }, (_, index) => {
		const week = days.slice(7 * index, 7 * index + 7);
		const first = week.find(({ date }) => date.endsWith('-01'));
		return {
			days: Array.from({ length: 7 }, (_, day) => week[day] ?? null),
			month: first ? formatMonth(first.date) : null
		};
	});
}

/** Nuance d'un jour : rien, une session légère, un exercice, ou plus. */
export function activityLevel(sets: number): 0 | 1 | 2 | 3 {
	if (sets === 0) return 0;
	if (sets < 3) return 1;
	return sets < 6 ? 2 : 3;
}

/** « lundi 21 décembre 2026 : 3 séries, suite de 19 jours ». `unsent` : des séries à envoyer. */
export function describeDay({ date, sets, streak }: TrainingDay, unsent: boolean): string {
	return `${formatFullDay(date)} : ${dayText(sets, streak, unsent)}`;
}

function dayText(sets: number, streak: TrainingDay['streak'], unsent: boolean): string {
	if (sets === 0) {
		if (unsent) return 'séries pas encore envoyées';
		return streak ? 'jour toléré dans la suite' : 'aucune série';
	}
	const count = `${sets} ${sets > 1 ? 'séries' : 'série'}${unsent ? ' et d’autres à envoyer' : ''}`;
	return streak ? `${count}, suite de ${streak.days} jours` : count;
}
