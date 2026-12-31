import { describe, expect, it } from 'vitest';
import { catalog } from '#lib/server/catalog/index.js';
import { EQUIPMENT, type Equipment } from '#lib/server/catalog/schema.js';
import {
	addDays,
	planSession,
	progressOf,
	type GoalResult,
	type PlannedExercise,
	type SessionPlan,
	type SessionResult
} from '#lib/server/domain/index.js';
import { defaultMinutes, isFeasible, selectionOf, type Selection } from './choices';

// Des semaines de sessions sur le vrai arbre, avec un athlète simulé qui progresse et rate parfois.
// Cela montre la rotation et le remplissage, pas la physiologie.

interface Trained {
	plan: SessionPlan;
	selection: Selection;
	minutes: number;
}

/** S'entraîne `days` jours. Sans `minutes`, la durée proposée. */
function train({
	days,
	perDay = 1,
	minutes,
	goalIds = ['l-sit-3'],
	equipment = EQUIPMENT
}: {
	days: number;
	perDay?: number;
	minutes?: number;
	goalIds?: string[];
	equipment?: readonly Equipment[];
}) {
	const results: GoalResult[] = [];
	const trained: Trained[] = [];
	let seed = 7919;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	for (let index = 0; index < days * perDay; index++) {
		const day = Math.floor(index / perDay);
		const at = { sessionId: `session-${index}`, today: addDays('2026-01-01', day), equipment };
		const read = () => {
			const read = { goalIds, results, declared: new Map() };
			const progress = progressOf(catalog.steps, read, at.today);
			return planSession(catalog, progress, results, at, () => 'id');
		};
		const plan = read();
		const chosen = minutes ?? defaultMinutes(plan);
		trained.push({
			plan,
			selection: selectionOf(plan, { minutes: chosen, equipment }),
			minutes: chosen
		});

		for (;;) {
			const { exercises, light } = selectionOf(read(), { minutes: chosen, equipment });
			const [exercise] = exercises;
			if (!exercise) break;
			const goalId = plan.goal?.id ?? null;
			const isLight = light && exercise.zone === null;
			results.push({ ...practice(exercise, isLight, { ...at, day, random }), goalId });
		}
	}
	return trained;
}

/** Une série pour se situer, un essai, ou les séries. */
function practice(
	{ exerciseId, criterion, objective, ...dosage }: PlannedExercise,
	light: boolean,
	{
		sessionId,
		today,
		day,
		random
	}: { sessionId: string; today: string; day: number; random: () => number }
): SessionResult {
	const best = criterion * (0.4 + (0.02 * day) / 7);
	const held = (rank: number) => Math.floor(best * (1 - 0.08 * rank) * (0.85 + 0.3 * random()));
	const noted = { exerciseId, sessionId, date: today };
	const { opening, count } = dosage[light ? 'light' : 'normal'];
	if (!objective) return { ...noted, sets: [Math.max(1, held(0))], session: null };
	if (opening === 'trial') {
		const sets = [Math.min(criterion, held(0))];
		return { ...noted, sets, session: { target: criterion, feedback: null, light: false } };
	}
	const { target } = objective;
	const sets = Array.from({ length: count }, (_, rank) => Math.min(target, held(rank)));
	const feedback = target / best <= 0.65 ? 'easy' : 'good';
	return { ...noted, sets, session: { target, feedback, light } };
}

const zoneOf = ({ selection }: Trained) => selection.zones[0];

/** Plus longue suite de sessions à la même valeur. */
const longestRun = (values: unknown[]) => {
	let longest = 0;
	let run = 0;
	for (const [index, value] of values.entries()) {
		run = index > 0 && value === values[index - 1] ? run + 1 : 1;
		longest = Math.max(longest, run);
	}
	return longest;
};

describe.each([1, 3])('six weeks, %i sessions a day', (perDay) => {
	const trained = train({ days: 42, perDay });

	it('turns around the zones, never the same one twice in a row', () => {
		const zones = trained.map(zoneOf);
		expect(new Set(zones)).toEqual(new Set(['abs', 'hips', 'push']));
		expect(longestRun(zones)).toBe(1);
		// Une zone qui complète une session a servi : elle est moins souvent la principale.
		for (const zone of new Set(zones)) {
			const worked = trained.filter(({ selection }) => zone && selection.zones.includes(zone));
			expect(worked.length / trained.length).toBeGreaterThan(0.3);
		}
	});

	it('proposes a light session about one time in two at most', () => {
		const light = trained.filter(({ selection }) => selection.light).length / trained.length;
		expect(light).toBeGreaterThan(0.2);
		expect(light).toBeLessThan(0.55);
	});

	it('uses the time chosen, and never goes over', () => {
		for (const { selection, minutes } of trained) {
			expect(selection.minutes).toBeLessThanOrEqual(minutes);
			expect(selection.minutes).toBeGreaterThan(minutes - 6);
			expect(selection.warmUp).toHaveLength(4);
			expect(selection.stretches.length).toBeGreaterThan(0);
		}
	});
});

it.each([10, 80])('names an exercise once in %i min, the figure first', (minutes) => {
	for (const { selection } of train({ days: 21, minutes })) {
		const ids = selection.exercises.map(({ exerciseId }) => exerciseId);
		expect(new Set(ids).size).toBe(ids.length);
		expect(selection.exercises[0]?.zone).toBeNull();
	}
});

describe('two goals, always the suggested one', () => {
	const goalIds = ['l-sit-3', 'handstand-3'];
	const goalOf = ({ plan }: Trained) => plan.goal?.id;
	it.each([
		{ minutes: 20, perDay: 1 },
		{ minutes: 20, perDay: 3 },
		{ minutes: 40, perDay: 1 },
		{ minutes: 40, perDay: 3 }
	])('share the sessions of $minutes min, $perDay a day', ({ minutes, perDay }) => {
		const trained = train({ days: 42, perDay, minutes, goalIds });
		expect(longestRun(trained.map(zoneOf))).toBe(1);
		for (const id of goalIds) {
			const share = trained.filter((each) => goalOf(each) === id).length / trained.length;
			expect(share).toBeGreaterThan(0.3);
		}
	});

	// Sans place pour du renforcement, la zone n'est pas datée : la même peut revenir.
	it.each([1, 3])('come back soon in sessions of 10 min, %i a day', (perDay) => {
		const trained = train({ days: 42, perDay, minutes: 10, goalIds });
		const both = (each: Trained) => `${goalOf(each)} ${zoneOf(each)}`;
		expect(longestRun(trained.map(both))).toBeLessThanOrEqual(2);
		expect(longestRun(trained.map(goalOf))).toBeLessThanOrEqual(4);
	});
});

/** Toutes les façons d'avoir ou non chaque matériel. */
const combinations = EQUIPMENT.reduce<Equipment[][]>(
	(lists, each) => lists.flatMap((list) => [list, [...list, each]]),
	[[]]
);

describe.each(combinations.map((equipment) => ({ equipment })))(
	'three weeks with $equipment only',
	({ equipment }) => {
		const trained = train({
			days: 21,
			goalIds: ['l-sit-3', 'handstand-3'],
			equipment
		});

		it('never proposes what it does not allow, and still fills the time', () => {
			for (const { selection, minutes } of trained) {
				const { exercises, warmUp, stretches } = selection;
				const all = [...exercises, ...warmUp, ...stretches.map(({ stretch }) => stretch)];
				expect(all.filter((each) => !isFeasible(each.equipment, equipment))).toEqual([]);
				expect(exercises.length).toBeGreaterThan(0);
				expect(selection.minutes).toBeLessThanOrEqual(minutes);
			}
		});
	}
);
