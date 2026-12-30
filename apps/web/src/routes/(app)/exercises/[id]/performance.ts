// Échelles du graphique des performances : ce qui se place, où, et quels repères l'entourent.
import { formatMonth, formatShortDay } from '#lib/format/dates.js';
import type { ExerciseStep, ResultView } from '#lib/server/web/exercises.js';

const DAY = 24 * 60 * 60 * 1000;
/** Durée la plus courte de l'axe : un seul résultat ne l'écrase pas. */
const MIN_DAYS = 6;
/** Au-delà, l'axe porte des mois, et plus des jours. */
const DAYS_AXIS_MAX = 62;

export interface DayPoint {
	date: string;
	/** Meilleure série du jour. */
	best: number;
	/** Vrai si tout le jour était léger : plus bas exprès, il ne compte pas dans la ligne. */
	light: boolean;
	/** Dans l'ordre où ils ont été notés. */
	results: ResultView[];
}

/** Un point par jour noté, du plus ancien au plus récent. */
export function dayPoints(results: readonly ResultView[]): DayPoint[] {
	const days = Map.groupBy(results.toReversed(), ({ date }) => date);
	return [...days]
		.map(([date, results]) => ({
			date,
			best: Math.max(...results.flatMap(({ sets }) => sets)),
			light: results.every(({ session }) => session?.kind === 'light'),
			results
		}))
		.sort((a, b) => a.date.localeCompare(b.date));
}

/** Étape visée par l'exercice : la première pas franchie, sinon la dernière. */
export function targetStep(steps: readonly ExerciseStep[]): ExerciseStep | undefined {
	return steps.find(({ status }) => status !== 'passed') ?? steps.at(-1);
}

/** Cibles à tracer : la dernière franchie et la suivante. */
export function targetLines(steps: readonly ExerciseStep[]): ExerciseStep[] {
	const passed = steps.findLast(({ status }) => status === 'passed');
	const next = steps.find(({ status }) => status !== 'passed');
	return [passed, next].filter((step) => step !== undefined);
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY;
const shift = (date: string, days: number) =>
	new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

export interface Period {
	label: string;
	/** `null` : depuis le premier résultat. */
	days: number | null;
}

/** Périodes au choix ; aucune tant que tout tient dans la plus courte. */
export function periodsOf(first: string, today: string): Period[] {
	const age = daysBetween(first, today);
	const shorter = [
		{ label: '1 mois', days: 31 },
		{ label: '3 mois', days: 92 }
	].filter(({ days }) => age > days);
	return shorter.length > 0 ? [...shorter, { label: 'Tout', days: null }] : [];
}

export interface TimeScale {
	from: string;
	/** Place d'un jour, en pour cent de la largeur. */
	x: (date: string) => number;
	ticks: { x: number; label: string; align: 'start' | 'center' | 'end' }[];
}

/** Du premier résultat, ou du début de la période, jusqu'à aujourd'hui. */
export function timeScale(first: string, today: string, days: number | null): TimeScale {
	const start = days === null ? first : [first, shift(today, -days)].sort().at(-1);
	const latest = shift(today, -MIN_DAYS);
	const from = start && start < latest ? start : latest;
	const span = daysBetween(from, today);
	const x = (date: string) => (100 * daysBetween(from, date)) / span;

	if (span > DAYS_AXIS_MAX) return { from, x, ticks: monthTicks(from, today, x) };
	const middle = shift(from, Math.round(span / 2));
	return {
		from,
		x,
		ticks: [
			{ x: 0, label: formatShortDay(from, today), align: 'start' },
			{ x: x(middle), label: formatShortDay(middle, today), align: 'center' },
			{ x: 100, label: 'aujourd’hui', align: 'end' }
		]
	};
}

/** Débuts de mois, cinq au plus ; janvier porte l'année. */
function monthTicks(from: string, today: string, x: TimeScale['x']): TimeScale['ticks'] {
	const months = daysBetween(from, today) / 30;
	const step = [1, 2, 3, 6].find((n) => months / n <= 5) ?? 12 * Math.ceil(months / 60);
	const ticks: TimeScale['ticks'] = [];
	const year = Number(from.slice(0, 4));
	for (let month = 0; ; month += 1) {
		const date = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
		if (date > today) return ticks;
		if (date < from || month % step !== 0) continue;
		const label = month % 12 === 0 ? date.slice(0, 4) : formatMonth(date);
		ticks.push({ x: x(date), label, align: 'center' });
	}
}

export interface ValueScale {
	/** Place d'une valeur, en pour cent depuis le haut. */
	y: (value: number) => number;
	ticks: number[];
}

/** De 0 à un peu plus que la plus grande valeur, où se loge le nom de sa ligne. */
export function valueScale(values: readonly number[]): ValueScale {
	const top = Math.max(1, ...values) * 1.14;
	const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => top / n < 5) ?? 1000;
	return {
		y: (value) => 100 - (100 * value) / top,
		ticks: Array.from({ length: Math.floor(top / step) + 1 }, (_, index) => index * step)
	};
}
