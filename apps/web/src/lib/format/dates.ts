const today = new Intl.DateTimeFormat('fr-CH', {
	weekday: 'long',
	day: 'numeric',
	month: 'long',
	timeZone: 'Europe/Zurich'
});

// Format suédois : `AAAA-MM-JJ`.
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' });

/** Jour civil de `now` à Zurich, `AAAA-MM-JJ`, comme `calendarDate` sur le serveur. */
export function calendarDay(now = new Date()): string {
	return calendar.format(now);
}

/** Date du jour, en tête de l'accueil : « Mardi 29 décembre ». */
export function formatToday(now: Date): string {
	const text = today.format(now);
	return text.charAt(0).toUpperCase() + text.slice(1);
}

const shortDay = new Intl.DateTimeFormat('fr-CH', {
	day: 'numeric',
	month: 'short',
	timeZone: 'UTC'
});
const shortDayOfYear = new Intl.DateTimeFormat('fr-CH', { dateStyle: 'medium', timeZone: 'UTC' });

/** Jour civil `AAAA-MM-JJ`, abrégé : « 6 déc. », avec l'année si ce n'est pas celle de `today`. */
export function formatShortDay(date: string, today: string): string {
	const format = date.slice(0, 4) === today.slice(0, 4) ? shortDay : shortDayOfYear;
	return format.format(new Date(date));
}

const day = new Intl.DateTimeFormat('fr-CH', { dateStyle: 'long', timeZone: 'UTC' });

/** Jour civil `AAAA-MM-JJ` : « 3 décembre 2026 ». */
export function formatDay(date: string): string {
	return day.format(new Date(date));
}

// `fr-CH` mettrait une virgule après le jour de la semaine.
const fullDay = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' });

/** Jour civil `AAAA-MM-JJ` : « lundi 21 décembre 2026 ». */
export function formatFullDay(date: string): string {
	return fullDay.format(new Date(date));
}

const month = new Intl.DateTimeFormat('fr-CH', { month: 'short', timeZone: 'UTC' });

/** Mois d'un jour civil `AAAA-MM-JJ`, abrégé : « déc. ». */
export function formatMonth(date: string): string {
	return month.format(new Date(date));
}
