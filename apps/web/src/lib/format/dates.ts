const today = new Intl.DateTimeFormat('fr-CH', {
	weekday: 'long',
	day: 'numeric',
	month: 'long',
	timeZone: 'Europe/Zurich'
});

/** Date du jour, en tête de l'accueil : « Mardi 29 décembre ». */
export function formatToday(now: Date): string {
	const text = today.format(now);
	return text.charAt(0).toUpperCase() + text.slice(1);
}

const day = new Intl.DateTimeFormat('fr-CH', { dateStyle: 'long', timeZone: 'UTC' });

/** Jour civil `AAAA-MM-JJ` : « 3 décembre 2026 ». */
export function formatDay(date: string): string {
	return day.format(new Date(date));
}
