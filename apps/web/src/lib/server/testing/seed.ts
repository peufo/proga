// Jeu de données du bac à sable (`bun run sandbox:reset`) et des tests e2e : un compte connu, trois
// semaines de résultats et un objectif.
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
 * Trois semaines finissant hier, sans résultat il y a 5 et 12 jours (jours tolérés). La première
 * série de chaque exercice sert à se situer ; les pompes sont notées hors session.
 */
const RESULTS: SeedResult[] = [
	{ daysAgo: 21, exerciseId: 'tuck-l-sit', sets: [5] },
	{ daysAgo: 20, exerciseId: 'tuck-l-sit', sets: [4, 4, 4, 4], target: 4, feedback: 'easy' },
	{ daysAgo: 19, exerciseId: 'push-up', sets: [12, 10, 8] },
	{ daysAgo: 18, exerciseId: 'tuck-l-sit', sets: [6, 6, 6, 6], target: 6, feedback: 'good' },
	{ daysAgo: 17, exerciseId: 'push-up', sets: [12, 12, 10] },
	{ daysAgo: 16, exerciseId: 'tuck-l-sit', sets: [7, 7, 7, 5], target: 7, feedback: 'failure' },
	{ daysAgo: 15, exerciseId: 'tuck-l-sit', sets: [7, 7], target: 7, feedback: 'good', light: true },
	{ daysAgo: 14, exerciseId: 'push-up', sets: [15, 12, 10] },
	{ daysAgo: 13, exerciseId: 'tuck-l-sit', sets: [8, 8, 8, 8], target: 8, feedback: 'good' },
	{ daysAgo: 11, exerciseId: 'push-up', sets: [15, 15, 12] },
	{ daysAgo: 10, exerciseId: 'tuck-l-sit', sets: [9, 9, 9, 9], target: 9, feedback: 'good' },
	{ daysAgo: 9, exerciseId: 'l-sit', sets: [4] },
	{ daysAgo: 8, exerciseId: 'l-sit', sets: [3, 3, 3, 3], target: 3, feedback: 'easy' },
	{ daysAgo: 7, exerciseId: 'push-up', sets: [16, 14, 12] },
	{ daysAgo: 6, exerciseId: 'l-sit', sets: [5, 5, 5, 3], target: 5, feedback: 'failure' },
	{ daysAgo: 4, exerciseId: 'l-sit', sets: [5, 5], target: 5, feedback: 'good', light: true },
	{ daysAgo: 3, exerciseId: 'push-up', sets: [18, 15, 12] },
	{ daysAgo: 3, exerciseId: 'push-up', sets: [10, 10] },
	{ daysAgo: 2, exerciseId: 'l-sit', sets: [6, 6, 6, 6], target: 6, feedback: 'good' },
	{ daysAgo: 1, exerciseId: 'l-sit', sets: [7, 7, 7, 7], target: 7, feedback: 'good' }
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
	await db.result.createMany({
		data: RESULTS.map(({ daysAgo, ...result }) => ({
			...result,
			ownerId: user.id,
			date: toDateColumn(addDays(today, -daysAgo))
		}))
	});
	await db.goal.create({ data: { ownerId: user.id, stepId: goalStepId() } });
	return { userId: user.id };
}
