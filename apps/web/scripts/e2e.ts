/**
 * Base jetable des tests e2e Playwright (`E2E_DATABASE_URL`, `proga_e2e_<pid>`, fixée par
 * playwright.config.ts) :
 *
 *   bun scripts/e2e.ts prepare   la (re)crée, applique les migrations et charge la seed du
 *                                bac à sable ; lancé par la commande du serveur de preview,
 *                                avant le build (Playwright démarre le serveur avant
 *                                `globalSetup`)
 *   bun scripts/e2e.ts seed      recharge la seed : lancé autour des specs qui notent des
 *                                résultats, que l'app ne sait pas encore supprimer
 *   bun scripts/e2e.ts empty     la vide (premier lancement, sans aucun compte) : lancé par
 *                                le projet `first-launch`, après tous les autres specs
 *   bun scripts/e2e.ts drop      la supprime (`e2e/global-teardown.ts`)
 *
 * Une base laissée par un lancement interrompu est supprimée par `bun run worktree:prune`.
 */
import {
	createPrismaClient,
	databaseName,
	dropDatabase,
	migrateDatabase,
	recreateDatabase,
	resetDatabase
} from '../src/lib/server/testing/database';
import { e2eDatabasePid } from '../src/lib/server/testing/e2e';
import { seedSandbox } from '../src/lib/server/testing/seed';

const url = process.env.E2E_DATABASE_URL;
if (!url) {
	console.error('✗ E2E_DATABASE_URL non définie (fixée par playwright.config.ts)');
	process.exit(1);
}

async function prepare(url: string) {
	// `recreateDatabase` et `seedSandbox` refusent toute base qui n'est pas jetable.
	await recreateDatabase(url);
	migrateDatabase(url);
	await seed(url);
}

async function seed(url: string) {
	assertRunDatabase(url);
	const db = createPrismaClient(url);
	try {
		await seedSandbox(db);
	} finally {
		await db.$disconnect();
	}
}

/** Plus stricte que les autres garde-fous : seulement la base d'un lancement e2e. */
function assertRunDatabase(url: string) {
	if (e2eDatabasePid(databaseName(url)) === null) {
		throw new Error(`Refusing to empty "${databaseName(url)}": not an e2e run database`);
	}
}

async function empty(url: string) {
	assertRunDatabase(url);
	const db = createPrismaClient(url);
	try {
		await resetDatabase(db);
	} finally {
		await db.$disconnect();
	}
}

switch (process.argv[2]) {
	case 'prepare':
		await prepare(url);
		break;
	case 'seed':
		await seed(url);
		break;
	case 'empty':
		await empty(url);
		break;
	case 'drop':
		await dropDatabase(url);
		break;
	default:
		console.error('Usage: bun scripts/e2e.ts prepare | seed | empty | drop');
		process.exit(1);
}
