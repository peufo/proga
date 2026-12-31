/**
 * Essai de la mise en ligne : lance `compose.prod.yml` tel quel sur une base vide, et vérifie
 * les migrations, la santé, l'inscription et la conservation des données.
 *
 *   bun run release:check               construit l'image depuis le dossier courant, puis l'essaie
 *   bun run release:check --tag <tag>   essaie `ghcr.io/peufo/proga:<tag>`, déjà présente ici
 *                                       (jamais téléchargée ni supprimée)
 *
 * L'image doit porter le commit courant (`--build-arg BUILD_COMMIT=$(git rev-parse HEAD)`).
 *
 * Chaque essai a son projet Compose (`proga-check-<id>`), ses secrets tirés au hasard et aucun
 * port publié : les requêtes partent du conteneur de l'app. À la fin, même en cas d'échec ou
 * d'interruption, seuls ce projet et l'image construite ici sont supprimés.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../../..', import.meta.url));

const { values: options } = parseArgs({ options: { tag: { type: 'string' } } });

const project = `proga-check-${randomBytes(4).toString('hex')}`;
const secrets = {
	POSTGRES_PASSWORD: randomBytes(32).toString('hex'),
	BETTER_AUTH_SECRET: randomBytes(32).toString('base64')
};
/** À la place du tag `production`, que la CI ne déplace qu'après l'essai. */
const image = `ghcr.io/peufo/proga:${options.tag ?? project}`;

/** Ajouté au fichier versionné : l'image essayée, sans téléchargement, et un réseau à elle. */
const OVERRIDE = `
services:
  proga-app:
    image: ${image}
    pull_policy: never
networks:
  dokploy-network:
    external: false
`;

const interruption = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
	process.on(signal, () => interruption.abort(new Error(`Interrompu (${signal})`)));
}

interface RunOptions {
	/** Variables ajoutées à celles du script. */
	env?: Record<string, string>;
	input?: string;
	/** Montre la sortie au lieu de la renvoyer. */
	show?: boolean;
	/** Va au bout malgré une interruption (nettoyage). */
	uninterrupted?: boolean;
}

/** Lance une commande et renvoie sa sortie standard ; échoue si elle échoue. */
function run(command: string, args: string[], options: RunOptions = {}): Promise<string> {
	const signal = options.uninterrupted ? undefined : interruption.signal;
	signal?.throwIfAborted();
	const output = options.show ? 'inherit' : 'pipe';
	const child = spawn(command, args, {
		cwd: root,
		env: { ...process.env, ...options.env },
		stdio: ['pipe', output, output],
		// Hors du groupe du terminal : Ctrl-C n'atteint que ce script, qui arrête la commande en
		// cours, puis nettoie sans être coupé.
		detached: true,
		signal
	});
	return new Promise((resolve, reject) => {
		let stdout = '';
		let stderr = '';
		child.stdout?.on('data', (chunk) => (stdout += chunk));
		child.stderr?.on('data', (chunk) => (stderr += chunk));
		child.on('error', (error) => {
			// Interrompue, la commande tourne encore : attendre sa fin (`close`) avant de nettoyer.
			if (!signal?.aborted) reject(error);
		});
		child.on('close', (code) => {
			if (signal?.aborted) reject(signal.reason);
			else if (code === 0) resolve(stdout.trim());
			else reject(new Error(`${command} ${args.join(' ')}\n${stderr || stdout}`.trim()));
		});
		child.stdin?.end(options.input);
	});
}

/** `docker compose` sur le projet de l'essai, sans lire aucun `.env`. */
function compose(args: string[], options: Omit<RunOptions, 'input'> = {}) {
	const files = ['--env-file', '/dev/null', '-f', 'compose.prod.yml', '-f', '-'];
	return run('docker', ['compose', '-p', project, ...files, ...args], {
		...options,
		env: { ...secrets, ...options.env },
		input: OVERRIDE
	});
}

/** L'adresse publique, lue dans `compose.prod.yml`. */
async function readOrigin() {
	const config: {
		services: { 'proga-app': { environment: { ORIGIN: string } } };
	} = JSON.parse(await compose(['config', '--format', 'json'], { uninterrupted: true }));
	return config.services['proga-app'].environment.ORIGIN;
}

function assertEqual(actual: unknown, expected: unknown, what: string) {
	const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
	if (a !== e) throw new Error(`${what} : ${a} au lieu de ${e}`);
}

/** Lancé par `node -e` dans le conteneur de l'app ; `fetch` n'y laisserait pas choisir `Host`. */
const REQUEST = `
const [origin, method, path, body] = process.argv.slice(1);
const headers = { host: new URL(origin).host, origin, 'content-type': 'application/json' };
const request = require('node:http').request(
	{ host: '127.0.0.1', port: 3000, method, path, headers },
	async (response) => {
		const chunks = await response.toArray();
		console.log(JSON.stringify({ status: response.statusCode, body: String(Buffer.concat(chunks)) }));
	}
);
request.end(body);
`;

/** Requête à l'app telle que Traefik la transmet : en HTTP, avec le `Host` public. */
async function request(method: string, path: string, body?: object) {
	const args = [origin, method, path, ...(body ? [JSON.stringify(body)] : [])];
	const output = await compose(['exec', '-T', 'proga-app', 'node', '-e', REQUEST, ...args]);
	const response: { status: number; body: string } = JSON.parse(output);
	return response;
}

async function expectHealth(status: number, body: object) {
	const response = await request('GET', '/api/health');
	assertEqual(response, { status, body: JSON.stringify(body) }, 'GET /api/health');
}

/** Démarre la pile et attend que les deux conteneurs soient sains. */
const up = (...args: string[]) =>
	compose(['up', '--detach', '--wait', '--wait-timeout', '180', ...args]);

async function checkRequiredSecrets() {
	for (const name of Object.keys(secrets)) {
		const refusal = await compose(['config', '--quiet'], { env: { [name]: '' } }).then(
			() => null,
			(error: Error) => error.message
		);
		if (!refusal?.includes(`variable ${name} is missing`)) {
			throw new Error(`compose.prod.yml accepte ${name} vide : ${refusal ?? 'aucune erreur'}`);
		}
	}
	console.log('✓ Démarrage refusé si un secret manque');
}

async function check() {
	await checkRequiredSecrets();
	const commit = await run('git', ['rev-parse', 'HEAD']);
	if (!options.tag) {
		const build = ['build', '--build-arg', `BUILD_COMMIT=${commit}`, '--tag', image];
		await run('docker', [...build, '.'], { show: true });
	}

	await up();
	const migrations = readdirSync(join(root, 'apps/web/prisma/migrations'), {
		withFileTypes: true
	}).filter((entry) => entry.isDirectory()).length;
	const applied = await compose([
		...['exec', '-T', 'proga-db', 'psql', '-U', 'proga', '-d', 'proga', '-tAc'],
		'SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL'
	]);
	assertEqual(Number(applied), migrations, 'Migrations appliquées');
	console.log(`✓ Base vide migrée (${applied} migrations)`);

	await expectHealth(200, { status: 'ok', commit });
	console.log(`✓ App saine, au commit ${commit}`);

	const account = { email: 'check@proga.local', password: randomBytes(16).toString('hex') };
	const signUp = await request('POST', '/api/auth/sign-up/email', { name: 'Check', ...account });
	assertEqual(signUp.status, 200, 'Inscription');
	await up('--force-recreate');
	const signIn = await request('POST', '/api/auth/sign-in/email', account);
	assertEqual(signIn.status, 200, 'Connexion après recréation');
	console.log('✓ Compte créé, puis retrouvé après recréation des conteneurs');

	await compose(['stop', 'proga-db']);
	await expectHealth(503, { status: 'database_unavailable', commit });
	await up();
	await expectHealth(200, { status: 'ok', commit });
	console.log('✓ 503 sans la base, puis retour à la normale');
}

async function cleanUp() {
	await compose(['down', '--volumes', '--remove-orphans'], { uninterrupted: true });
	if (options.tag) return;
	const built = await run('docker', ['image', 'ls', '--quiet', image], { uninterrupted: true });
	if (built) await run('docker', ['image', 'rm', image], { uninterrupted: true });
}

// Rien n'existe encore : un fichier invalide arrête le script ici, sans nettoyage à faire.
const origin = await readOrigin();

try {
	await check();
	console.log('✓ Image prête à être publiée');
} catch (error) {
	process.exitCode = 1;
	console.error(`✗ ${error instanceof Error ? error.message : error}`);
	if (!interruption.signal.aborted) {
		// Les secrets de l'essai sont factices : les journaux peuvent s'afficher.
		await compose(['logs', '--tail', '50'], { show: true }).catch(() => {});
	}
} finally {
	try {
		await cleanUp();
	} catch (error) {
		process.exitCode = 1;
		console.error(`✗ Nettoyage incomplet du projet Docker ${project}`, error);
	}
}
