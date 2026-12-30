import { describe, expect, it } from 'vitest';
import { catalogProblems } from '../testing/catalog';
import { buildCatalog, startingSteps } from './catalog';
import { movementSchema } from './schema';

const exercise = {
	name: 'L-sit',
	domain: 'core',
	secondaryDomains: ['push'],
	zone: 'abs',
	measure: 'seconds',
	muscles: ['abdominaux'],
	cues: ['Bras tendus'],
	sources: [{ title: 'Une page', url: 'https://example.com/l-sit' }]
};

function step(id: string, requires: string[] = [], changes: Record<string, unknown> = {}) {
	return {
		id,
		exercise: 'l-sit',
		criterion: 10,
		requires,
		sets: 4,
		rest: 90,
		increment: 1,
		sources: [],
		estimated: ['criterion', 'requires', 'sets', 'rest', 'increment'],
		...changes
	};
}

/** Problèmes signalés pour ces fichiers ; échoue s'ils sont acceptés. */
function problemsOf(exercises: Record<string, unknown>, steps: unknown[]): string[] {
	return catalogProblems(() => buildCatalog(exercises, { steps }));
}

const exerciseProblems = (changes: Record<string, unknown>) =>
	problemsOf({ 'l-sit': { ...exercise, ...changes } }, [step('a')]);
const stepProblems = (changes: Record<string, unknown>) =>
	problemsOf({ 'l-sit': exercise }, [step('a', [], changes)]);

describe('buildCatalog', () => {
	it('indexes a valid bank and tree by id', () => {
		const catalog = buildCatalog(
			{ 'l-sit': exercise, 'push-up': { ...exercise, retired: true, oneSided: true } },
			{
				steps: [
					step('a'),
					step('b', ['a'], { criterion: 11 }),
					step('c', ['a', 'b'], { criterion: 12 }),
					step('d')
				]
			},
			{ movementUrls: { 'l-sit': '/movement.json' } }
		);

		expect(catalog.exercises.get('l-sit')).toEqual({
			...exercise,
			id: 'l-sit',
			movementUrl: '/movement.json',
			thumbnail: null
		});
		expect(catalog.exercises.get('push-up')).toMatchObject({
			retired: true,
			oneSided: true,
			movementUrl: null
		});
		expect(catalog.steps.get('c')?.requires).toEqual(['a', 'b']);
		expect(startingSteps(catalog).map(({ id }) => id)).toEqual(['a', 'd']);
	});

	it.each([
		['an unknown domain', { domain: 'arms' }, 'domain'],
		['an unknown secondary domain', { secondaryDomains: ['strength'] }, 'secondaryDomains.0'],
		['the main domain repeated', { secondaryDomains: ['core'] }, 'secondaryDomains'],
		['an unknown zone', { zone: 'arms' }, 'zone'],
		['unknown equipment', { equipment: ['trx'] }, 'equipment.0'],
		['an empty equipment list', { equipment: [] }, 'equipment'],
		['a hold counted in repetitions', { measure: 'reps', hold: 30 }, 'hold'],
		['an unknown measure', { measure: 'minutes' }, 'measure'],
		['an empty name', { name: ' ' }, 'name'],
		[
			'a link that is not a web page',
			{ sources: [{ title: 'x', url: 'javascript:alert(1)' }] },
			'sources.0.url'
		],
		['neither source nor estimate', { sources: [] }, 'sources'],
		['no source and an incomplete estimate', { sources: [], estimated: ['cues'] }, 'sources'],
		['an unknown estimated field', { estimated: ['muscle'] }, 'estimated.0'],
		['retired set to false', { retired: false }, 'retired'],
		['one side set to false', { oneSided: false }, 'oneSided']
	])('refuses an exercise with %s', (_, changes, field) => {
		expect(exerciseProblems(changes)).toEqual([
			expect.stringContaining(`exercises/l-sit/exercise.json : ${field} : `)
		]);
	});

	it.each([
		['a decimal criterion', { criterion: 7.5 }, 'criterion'],
		['no set', { sets: 0 }, 'sets'],
		['no increment', { increment: undefined }, 'increment'],
		['a malformed id', { id: 'L sit' }, 'id'],
		['the same required step twice', { requires: ['b', 'b'] }, 'requires'],
		['the same reinforcing step twice', { reinforcedBy: ['b', 'b'] }, 'reinforcedBy'],
		['the same stretch twice', { stretches: ['b', 'b'] }, 'stretches'],
		['neither source nor estimate', { estimated: undefined }, 'sources'],
		[
			'no source and an incomplete estimate',
			{ estimated: ['criterion', 'requires', 'sets', 'rest'] },
			'sources'
		],
		['an unknown estimated field', { estimated: ['reps'] }, 'estimated.0']
	])('refuses a step with %s', (_, changes, field) => {
		expect(stepProblems(changes)).toEqual([
			expect.stringContaining(`tree.json : steps.0.${field} : `)
		]);
	});

	it('refuses unknown keys, in both files', () => {
		expect(exerciseProblems({ muscle: 'x' })).toEqual([expect.stringContaining('muscle')]);
		expect(stepProblems({ optional: true })).toEqual([expect.stringContaining('optional')]);
	});

	it('refuses a malformed folder name', () => {
		expect(problemsOf({ L_sit: exercise }, [step('a')])).toEqual([
			expect.stringContaining('exercises/L_sit : ')
		]);
	});

	it('lists every shape problem at once', () => {
		const problems = problemsOf({ 'l-sit': { ...exercise, name: '' } }, [
			step('a', [], { sets: 0, rest: 0 })
		]);

		expect(problems).toHaveLength(3);
	});

	it('refuses unknown references, a retired exercise and duplicate steps', () => {
		const exercises = { 'l-sit': exercise, old: { ...exercise, retired: true } };

		expect(
			problemsOf(exercises, [
				step('a', ['ghost']),
				step('b', [], { exercise: 'ghost' }),
				step('c', [], { exercise: 'old' }),
				step('b')
			])
		).toEqual([
			'tree.json : étape en double : b',
			'tree.json : a demande une étape inconnue, ghost',
			'tree.json : b utilise un exercice inconnu, ghost',
			'tree.json : c utilise un exercice retiré, old'
		]);
	});

	it('refuses a step whose exercise has no zone', () => {
		expect(exerciseProblems({ zone: undefined })).toEqual([
			'tree.json : a utilise un exercice sans `zone`, l-sit'
		]);
	});

	it('accepts reinforcing steps and stretches', () => {
		const stretch = { ...exercise, zone: undefined, hold: 30 };
		const { steps } = buildCatalog(
			{ 'l-sit': exercise, 'push-up': exercise, stretch },
			{
				steps: [
					step('a', [], { reinforcedBy: ['push'], stretches: ['stretch'] }),
					step('push', [], { exercise: 'push-up' })
				]
			}
		);

		expect(steps.get('a')).toMatchObject({ reinforcedBy: ['push'], stretches: ['stretch'] });
	});

	it('refuses a reinforcing step that is unknown or on the same progression', () => {
		const middle = step('b', ['a'], { criterion: 11, reinforcedBy: ['b', 'ghost'] });

		expect(
			problemsOf({ 'l-sit': exercise }, [
				step('a', [], { reinforcedBy: ['c'] }),
				middle,
				step('c', ['b'], { criterion: 12, reinforcedBy: ['a'] })
			])
		).toEqual([
			'tree.json : a est renforcée par c, qui la demande',
			'tree.json : b est renforcée par elle-même',
			'tree.json : b est renforcée par une étape inconnue, ghost',
			"tree.json : c est renforcée par a, qu'elle demande déjà"
		]);
	});

	it('refuses a stretch that is unknown, retired or without a hold', () => {
		const exercises = {
			'l-sit': exercise,
			old: { ...exercise, hold: 30, retired: true },
			endless: exercise
		};

		expect(
			problemsOf(exercises, [step('a', [], { stretches: ['ghost', 'old', 'endless'] })])
		).toEqual([
			'tree.json : a cite un étirement inconnu, ghost',
			'tree.json : a cite un étirement retiré, old',
			'tree.json : a cite un étirement sans `hold`, endless'
		]);
	});

	it('refuses a step on a stretch', () => {
		expect(problemsOf({ 'l-sit': { ...exercise, hold: 30 } }, [step('a')])).toEqual([
			'tree.json : a utilise un étirement, l-sit'
		]);
	});

	it('refuses a criterion that does not rise along the same exercise', () => {
		const exercises = { 'l-sit': exercise, tuck: exercise };
		const middle = step('b', ['a'], { exercise: 'tuck', criterion: 5 });

		expect(problemsOf(exercises, [step('a'), middle, step('c', ['b'])])).toEqual([
			'tree.json : c demande a, du même exercice : son critère (10) doit dépasser 10'
		]);
		expect(
			buildCatalog(exercises, {
				steps: [step('a'), middle, step('c', ['b'], { criterion: 11 })]
			}).steps.size
		).toBe(3);
	});

	it('refuses loops and shows their path', () => {
		const exercises = { 'l-sit': exercise };

		expect(problemsOf(exercises, [step('a', ['a'])])).toEqual(['tree.json : boucle : a → a']);
		expect(
			problemsOf(exercises, [
				step('start', ['a']),
				step('a', ['b']),
				step('b', ['c']),
				step('c', ['a'])
			])
		).toEqual(['tree.json : boucle : a → b → c → a']);
	});
});

describe('warm-up', () => {
	const exercises = { 'l-sit': exercise, old: { ...exercise, retired: true } };
	const build = (warmUpFile: unknown) =>
		buildCatalog(exercises, { steps: [step('a')] }, { warmUpFile });
	const item = (id: string) => ({ exercise: id, seconds: 60 });

	it('keeps both lists in order', () => {
		const warmUp = { normal: [item('l-sit')], short: [] };

		expect(build(warmUp).warmUp).toEqual(warmUp);
	});

	it('refuses an unknown or retired exercise', () => {
		expect(catalogProblems(() => build({ normal: [item('ghost')], short: [item('old')] }))).toEqual(
			[
				'warm-up.json : normal : exercice inconnu, ghost',
				'warm-up.json : short : exercice retiré, old'
			]
		);
	});

	it.each([
		['a missing list', { normal: [] }, 'short'],
		['the same exercise twice', { normal: [item('l-sit'), item('l-sit')], short: [] }, 'normal'],
		[
			'an exercise without duration',
			{ normal: [{ exercise: 'l-sit' }], short: [] },
			'normal.0.seconds'
		]
	])('refuses %s', (_, warmUp, field) => {
		expect(catalogProblems(() => build(warmUp))).toEqual([
			expect.stringContaining(`warm-up.json : ${field} : `)
		]);
	});
});

describe('movementSchema', () => {
	const movement = {
		name: 'lsit',
		fps: 12,
		bones: ['pelvis', 'lumbar'],
		pelvis: [[0, 0, 0]],
		rotations: [
			[
				[1, 0, 0, 0],
				[1, 0, 0, 0]
			]
		]
	};
	const block = { position: [0.05, 0.25, 0.1], size: [0.3, 0.15, 0.2] };

	it('accepts a movement, with or without blocks', () => {
		expect(movementSchema.safeParse(movement).success).toBe(true);
		expect(movementSchema.safeParse({ ...movement, blocks: [block] }).success).toBe(true);
	});

	it.each([
		['a missing image', { pelvis: [] }],
		['fewer rotations than images', { rotations: [] }],
		['a missing bone rotation', { rotations: [[[1, 0, 0, 0]]] }],
		[
			'an incomplete quaternion',
			{
				rotations: [
					[
						[1, 0, 0, 0],
						[1, 0, 0]
					]
				]
			}
		],
		['a flat block', { blocks: [{ ...block, size: [0.3, 0.15, 0] }] }],
		['a block without position', { blocks: [{ size: block.size }] }]
	])('refuses %s', (_, changes) => {
		expect(movementSchema.safeParse({ ...movement, ...changes }).success).toBe(false);
	});
});
