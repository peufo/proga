// Jeu de données du bac à sable (`bun run sandbox:reset`) et des tests e2e : un compte connu, trois
// semaines de résultats et un objectif.
import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import tree from '../../../../../../tree.json';
import { addDays, calendarDate, toDateColumn, type Db, type Feedback } from '../domain/index';
import { assertDisposableName, resetDatabase } from './database';
import { SANDBOX_ACCOUNT } from './sandbox-account';

export { SANDBOX_ACCOUNT };

interface SeedResult {
	daysAgo: number;
	exerciseId: string;
	sets: number[];
	target?: number;
	feedback?: Feedback;
	light?: boolean;
}

/**
 * Trois semaines finissant hier, sans résultat il y a 5 et 12 jours (jours tolérés). Les deux points
 * de départ du chemin du L-sit atteignent leur critère, puis le L-sit groupé est en cours. La
 * première série d'un exercice sert à se situer ; elle et les pompes sont notées hors session. Un
 * essai au critère n'a pas de retour.
 */
const RESULTS: SeedResult[] = [
	{ daysAgo: 21, exerciseId: 'foot-supported-l-sit', sets: [18] },
	{ daysAgo: 21, exerciseId: 'seated-leg-lift', sets: [6] },
	{
		daysAgo: 20,
		exerciseId: 'foot-supported-l-sit',
		sets: [12, 12, 12],
		target: 12,
		feedback: 'easy'
	},
	{ daysAgo: 20, exerciseId: 'seated-leg-lift', sets: [4, 4, 4], target: 4, feedback: 'easy' },
	{ daysAgo: 19, exerciseId: 'push-up', sets: [12, 10, 8] },
	{
		daysAgo: 18,
		exerciseId: 'foot-supported-l-sit',
		sets: [16, 16, 16],
		target: 16,
		feedback: 'easy'
	},
	{ daysAgo: 18, exerciseId: 'seated-leg-lift', sets: [6, 6, 6], target: 6, feedback: 'good' },
	{ daysAgo: 17, exerciseId: 'push-up', sets: [12, 12, 10] },
	{
		daysAgo: 16,
		exerciseId: 'foot-supported-l-sit',
		sets: [20, 20, 20],
		target: 20,
		feedback: 'good'
	},
	{ daysAgo: 16, exerciseId: 'seated-leg-lift', sets: [7, 7, 5], target: 7, feedback: 'failure' },
	{
		daysAgo: 15,
		exerciseId: 'foot-supported-l-sit',
		sets: [22],
		target: 22,
		feedback: 'good',
		light: true
	},
	{
		daysAgo: 15,
		exerciseId: 'seated-leg-lift',
		sets: [6],
		target: 6,
		feedback: 'good',
		light: true
	},
	{ daysAgo: 14, exerciseId: 'push-up', sets: [15, 12, 10] },
	{ daysAgo: 13, exerciseId: 'foot-supported-l-sit', sets: [30], target: 30 },
	{ daysAgo: 13, exerciseId: 'seated-leg-lift', sets: [6, 6, 6], target: 6, feedback: 'easy' },
	{ daysAgo: 11, exerciseId: 'tuck-l-sit', sets: [9] },
	{ daysAgo: 11, exerciseId: 'seated-leg-lift', sets: [8, 8, 8], target: 8, feedback: 'good' },
	{ daysAgo: 10, exerciseId: 'tuck-l-sit', sets: [6, 6, 6], target: 6, feedback: 'easy' },
	{ daysAgo: 10, exerciseId: 'seated-leg-lift', sets: [9, 9, 9], target: 9, feedback: 'good' },
	{ daysAgo: 9, exerciseId: 'push-up', sets: [15, 15, 12] },
	{ daysAgo: 8, exerciseId: 'seated-leg-lift', sets: [10], target: 10 },
	{ daysAgo: 8, exerciseId: 'tuck-l-sit', sets: [8, 8, 8], target: 8, feedback: 'easy' },
	{ daysAgo: 7, exerciseId: 'push-up', sets: [16, 14, 12] },
	{ daysAgo: 6, exerciseId: 'tuck-l-sit', sets: [10, 10, 8], target: 10, feedback: 'failure' },
	{ daysAgo: 4, exerciseId: 'tuck-l-sit', sets: [9], target: 9, feedback: 'good', light: true },
	{ daysAgo: 3, exerciseId: 'push-up', sets: [18, 15, 12] },
	{ daysAgo: 3, exerciseId: 'push-up', sets: [10, 10] },
	{ daysAgo: 2, exerciseId: 'tuck-l-sit', sets: [9, 9, 9], target: 9, feedback: 'easy' },
	{ daysAgo: 1, exerciseId: 'tuck-l-sit', sets: [11, 11, 11], target: 11, feedback: 'good' }
];

/** Objectif : l'étape du L-sit au critère le plus haut. */
function goalStepId(): string {
	const [goal] = tree.steps
		.filter((step) => step.exercise === 'l-sit')
		.sort((a, b) => b.criterion - a.criterion);
	if (!goal) throw new Error('The seed needs an L-sit step in tree.json');
	return goal.id;
}

/**
 * Vide la base désignée par `db` (jetable seulement), puis y crée le compte du bac à sable, ses
 * résultats, datés par rapport à `now`, et son objectif.
 */
export async function seedSandbox(db: Db, now = new Date()): Promise<{ userId: string }> {
	const [current] = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
	if (!current) throw new Error('Could not read the current database name');
	assertDisposableName(current.name);
	await resetDatabase(db);

	const { name, email, password } = SANDBOX_ACCOUNT;
	const user = await db.user.create({ data: { name, email, emailVerified: true } });
	await db.account.create({
		data: {
			accountId: user.id,
			providerId: 'credential',
			userId: user.id,
			password: await hashPassword(password)
		}
	});

	const today = calendarDate(now);
	/** Une session par jour. */
	const sessionIds = new Map(RESULTS.map(({ daysAgo }) => [daysAgo, randomUUID()]));
	await db.result.createMany({
		data: RESULTS.map(({ daysAgo, ...result }) => ({
			...result,
			ownerId: user.id,
			sessionId: result.target === undefined ? null : sessionIds.get(daysAgo),
			date: toDateColumn(addDays(today, -daysAgo))
		}))
	});
	await db.goal.create({ data: { ownerId: user.id, stepId: goalStepId() } });
	return { userId: user.id };
}
