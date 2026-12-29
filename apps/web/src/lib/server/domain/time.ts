/** Fuseau de référence pour « aujourd'hui ». */
export const TIME_ZONE = 'Europe/Zurich';

/** Un formateur par fuseau, créé une fois : en construire un coûte cher. */
const formats = new Map<string, Intl.DateTimeFormat>();

function formatIn(timeZone: string): Intl.DateTimeFormat {
	let format = formats.get(timeZone);
	if (!format) {
		format = new Intl.DateTimeFormat('en-US', {
			timeZone,
			hourCycle: 'h23',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		});
		formats.set(timeZone, format);
	}
	return format;
}

function localParts(date: Date, timeZone: string) {
	const parts = formatIn(timeZone).formatToParts(date);
	const get = (type: string) => {
		const part = parts.find((p) => p.type === type);
		if (!part) throw new Error(`Intl.DateTimeFormat gave no ${type} for ${timeZone}`);
		return Number(part.value);
	};
	return {
		year: get('year'),
		month: get('month'),
		day: get('day'),
		hour: get('hour'),
		minute: get('minute'),
		second: get('second')
	};
}

/** Décalage du fuseau par rapport à UTC à cet instant, en millisecondes. */
function offsetMs(date: Date, timeZone: string): number {
	const p = localParts(date, timeZone);
	const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
	return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * Minuit (heure locale) qui commence le jour civil de `now`, décalé de `days` jours :
 * `startOfDay(now, 1)` est la fin du jour en cours.
 */
export function startOfDay(now: Date, days = 0, timeZone = TIME_ZONE): Date {
	const { year, month, day } = localParts(now, timeZone);
	const midnightAsUtc = Date.UTC(year, month - 1, day + days);
	return new Date(midnightAsUtc - offsetMs(new Date(midnightAsUtc), timeZone));
}

/** Minuit (heure locale) qui suit `now` : la fin du jour civil en cours. */
export function startOfNextDay(now: Date, timeZone = TIME_ZONE): Date {
	return startOfDay(now, 1, timeZone);
}

/** Jour civil de `date` dans le fuseau, au format `AAAA-MM-JJ`. */
export function calendarDate(date: Date, timeZone = TIME_ZONE): string {
	const { year, month, day } = localParts(date, timeZone);
	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Jour de la semaine d'une date `AAAA-MM-JJ`, du lundi (0) au dimanche (6). */
export function weekdayOf(date: string): number {
	return (toDateColumn(date).getUTCDay() + 6) % 7;
}

/** Date `AAAA-MM-JJ` décalée de `days` jours. */
export function addDays(date: string, days: number): string {
	const shifted = toDateColumn(date);
	shifted.setUTCDate(shifted.getUTCDate() + days);
	return fromDateColumn(shifted);
}

/** Lundi de la semaine d'une date `AAAA-MM-JJ`. */
export function mondayOf(date: string): string {
	return addDays(date, -weekdayOf(date));
}

/** Valeur d'une colonne `DATE` pour Prisma, qui représente un jour civil par son minuit UTC. */
export function toDateColumn(date: string): Date {
	return new Date(`${date}T00:00:00Z`);
}

/** Jour civil `AAAA-MM-JJ` d'une colonne `DATE` lue par Prisma. */
export function fromDateColumn(column: Date): string {
	return column.toISOString().slice(0, 10);
}
