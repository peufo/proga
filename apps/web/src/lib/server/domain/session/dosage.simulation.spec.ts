import { describe, expect, it } from 'vitest';
import tree from '../../../../../../../tree.json';
import type { Step } from '../../catalog/schema';
import { addDays } from '../time';
import { doseStep, lightReason, type SessionResult } from './dosage';

// La règle face à un athlète simulé, qui s'entraîne chaque jour. Chaque série lui coûte 8 % de ce
// qu'il tient reposé. Cela prouve la logique de la règle, pas la physiologie.

const steps = tree.steps as Step[];
const tuck = stepOf('tuck-l-sit-1');
const exercises = import.meta.glob<{ domain: string }>(
	'../../../../../../../exercises/*/exercise.json',
	{ eager: true, import: 'default' }
);
/** L'équilibre n'a pas besoin d'un jour entre deux séances dures. */
const isBalance = ({ exercise }: Step) =>
	Object.entries(exercises).some(
		([path, { domain }]) => path.endsWith(`/${exercise}/exercise.json`) && domain === 'balance'
	);
const FIRST_DAY = '2026-01-01';

function stepOf(id: string): Step {
	const step = steps.find((candidate) => candidate.id === id);
	if (!step) throw new Error(`Unknown step ${id}`);
	return step;
}

interface Athlete {
	/** Ce qu'il tient reposé, au mieux, `day` jours après le début. */
	best: (day: number) => number;
	acceptsLight?: boolean;
	acceptsTrial?: boolean;
	/** Jours sans entraînement. */
	rests?: (day: number) => boolean;
}

interface Session {
	day: number;
	target: number;
	light: boolean;
	failed: boolean;
	situated: boolean;
}

/** S'entraîne jusqu'à franchir l'étape, ou `days` jours. */
function train(step: Step, athlete: Athlete, days: number) {
	const { best, acceptsLight = true, acceptsTrial = true, rests = () => false } = athlete;
	const results: SessionResult[] = [];
	const sessions: Session[] = [];
	for (let day = 0; day < days; day++) {
		if (rests(day)) continue;
		const date = addDays(FIRST_DAY, day);
		/** Une session par jour. */
		const at = { sessionId: date, today: date };
		const held = (rank: number, wanted = Infinity) =>
			Math.min(wanted, Math.max(0, Math.floor(best(day) * (1 - 0.08 * rank))));
		const note = (sets: number[], session: SessionResult['session']) => {
			results.push({ exerciseId: step.exercise, sessionId: date, date, sets, session });
			return sets.some((value) => value >= step.criterion);
		};
		// Une seule étape, donc une seule zone.
		const light = acceptsLight && lightReason(results, at, () => !isBalance(step)) !== null;

		const { opening } = doseStep(step, results, at)[light ? 'light' : 'normal'];
		if (opening === 'situate' && note([held(0)], null)) return { passedOn: day, sessions };
		if (opening === 'trial' && acceptsTrial) {
			const target = step.criterion;
			const session = { target, feedback: null, light: false };
			if (note([held(0, target)], session)) return { passedOn: day, sessions };
		}

		const { objective, ...dosage } = doseStep(step, results, at);
		if (!objective) throw new Error('No objective after the opening set');
		const { target } = objective;
		const { count } = light ? dosage.light : dosage.normal;
		const values = Array.from({ length: count }, (_, rank) => held(rank, target));
		const failed = values.some((value) => value < target);
		const effort = target / (best(day) * (1 - 0.08 * (count - 1)));
		const feedback = failed ? 'failure' : effort <= 0.65 ? 'easy' : 'good';
		sessions.push({ day, target, light, failed, situated: opening === 'situate' });
		if (note(values, { target, feedback, light })) return { passedOn: day, sessions };
	}
	return { passedOn: null, sessions };
}

/** Part des sessions normales en échec. */
function failureShare(sessions: Session[]): number {
	const normal = sessions.filter(({ light }) => !light);
	return normal.filter(({ failed }) => failed).length / normal.length;
}

describe('the rule, followed day after day', () => {
	it.each(steps.map((step) => [step.id, step] as const))(
		'passes %s at most 8 days after being able to',
		(_, step) => {
			for (const start of [0.1, 0.3, 0.5, 0.7, 0.9]) {
				for (const perWeek of [0.03, 0.06, 0.1]) {
					for (const acceptsLight of [true, false]) {
						const best = (day: number) => step.criterion * (start + (perWeek * day) / 7);
						const able = Math.ceil(((1 - start) / perWeek) * 7 - 1e-9);

						const { passedOn, sessions } = train(step, { best, acceptsLight }, able + 9);

						expect(passedOn, `from ${start}, ${perWeek} per week`).not.toBeNull();
						for (const { target } of sessions) {
							expect(target).toBeGreaterThanOrEqual(1);
							expect(target).toBeLessThanOrEqual(step.criterion);
						}
					}
				}
			}
		}
	);

	it('passes with trials only, when the criterion is all the athlete can hold', () => {
		const best = (day: number) => Math.min(tuck.criterion, 13 + (2 * day) / 7);

		expect(train(tuck, { best }, 60).passedOn).not.toBeNull();
		expect(train(tuck, { best, acceptsTrial: false }, 300).passedOn).toBeNull();
	});

	it.each([
		['on a plateau', 0, 0.26],
		['gaining 1 s per week', 1, 0.28],
		['gaining 2 s per week', 2, 0.28]
	])('fails one normal session in five to four, %s', (_, perWeek, limit) => {
		for (const start of [8, 10, 13, 15]) {
			// Juste sous le critère : l'étape n'est jamais franchie, la règle tourne sans fin.
			const best = (day: number) => Math.min(tuck.criterion - 0.5, start + (perWeek * day) / 7);

			const { passedOn, sessions } = train(tuck, { best }, 120);

			expect(passedOn).toBeNull();
			expect(failureShare(sessions)).toBeGreaterThanOrEqual(0.2);
			expect(failureShare(sessions)).toBeLessThanOrEqual(limit);
		}
	});

	it('starts again lower after a long break, without failing right away', () => {
		// Il tenait 16 s, il en tient 11 au retour.
		const best = (day: number) => (day < 45 ? 16 : 11 + (day - 45) / 7);
		const rests = (day: number) => day >= 20 && day < 45;

		const { sessions } = train(tuck, { best, rests }, 60);

		const before = sessions.findLast(({ day }) => day < 20);
		const after = sessions.filter(({ day }) => day >= 45);
		expect(before?.target).toBeGreaterThanOrEqual(12);
		expect(after[0]).toMatchObject({ day: 45, target: 7, situated: true });
		expect(after.slice(0, 4).some(({ failed }) => failed)).toBe(false);
	});
});
