/**
 * Mise en ligne : demande à Dokploy, par son API, de relancer le service, puis attend que le site
 * réponde avec le bon commit. Lancé par la CI (`publish.yml`, `rollback.yml`), qui a d'abord
 * déplacé le tag `production` vers l'image de ce commit.
 *
 *   node apps/web/scripts/deploy.ts --site https://proga.poj.ch --commit <sha>
 *
 * `DOKPLOY_URL`, `DOKPLOY_API_KEY` et `DOKPLOY_COMPOSE_ID` viennent de l'environnement.
 *
 * Les journaux de la CI sont publics, et les réponses de Dokploy peuvent contenir des secrets : ce
 * script n'affiche jamais un corps de réponse, ni le message d'une erreur qu'il n'a pas écrite. Il
 * n'envoie pas `freshVolumes`, qui efface la base.
 */
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';

/** Durées en secondes. Les défauts sont ceux de la CI ; les tests les raccourcissent. */
const { values: options } = parseArgs({
	options: {
		site: { type: 'string', default: '' },
		commit: { type: 'string', default: '' },
		'deploy-timeout': { type: 'string', default: '600' },
		'health-timeout': { type: 'string', default: '180' },
		interval: { type: 'string', default: '5' }
	}
});

const REQUEST_TIMEOUT = 30_000;

/** Échec dont le message, écrit ici, peut s'afficher. */
class DeployError extends Error {}

/** Échec peut-être passager : l'attente continue. */
class TransientError extends DeployError {}

function readVariable(name: string): string {
	const value = process.env[name]?.trim();
	if (!value) throw new DeployError(`Variable ${name} manquante`);
	return value;
}

/** La clé d'API part dans un en-tête : jamais en clair, sauf vers cette machine (tests). */
function readDokployUrl(): string {
	const value = readVariable('DOKPLOY_URL');
	const url = URL.canParse(value) ? new URL(value) : null;
	if (url?.protocol !== 'https:' && url?.hostname !== '127.0.0.1') {
		throw new DeployError('DOKPLOY_URL doit être une adresse https://');
	}
	return url.origin;
}

interface Dokploy {
	url: string;
	apiKey: string;
	composeId: string;
}

function readDokploy(): Dokploy {
	return {
		url: readDokployUrl(),
		apiKey: readVariable('DOKPLOY_API_KEY'),
		composeId: readVariable('DOKPLOY_COMPOSE_ID')
	};
}

async function request(url: URL, init: RequestInit = {}): Promise<Response> {
	try {
		// Une redirection emporterait la clé d'API vers une autre adresse.
		const signal = AbortSignal.timeout(REQUEST_TIMEOUT);
		return await fetch(url, { ...init, redirect: 'manual', signal });
	} catch (error) {
		// Le message peut contenir l'adresse ou un en-tête : seul le code est repris.
		const cause = error instanceof Error ? error.cause : null;
		const code = cause instanceof Error && 'code' in cause ? cause.code : 'aucune réponse';
		throw new TransientError(`injoignable (${code})`);
	}
}

async function readJson(response: Response): Promise<unknown> {
	try {
		return await response.json();
	} catch {
		throw new TransientError('réponse illisible');
	}
}

/** Appelle une procédure de Dokploy. La réponse n'est rendue que pour être lue, jamais affichée. */
async function callDokploy(
	dokploy: Dokploy,
	procedure: string,
	{ body, query }: { body?: object; query?: Record<string, string> }
): Promise<Response> {
	const url = new URL(`/api/${procedure}?${new URLSearchParams(query)}`, dokploy.url);
	const response = await request(url, {
		method: body ? 'POST' : 'GET',
		headers: { 'x-api-key': dokploy.apiKey, 'content-type': 'application/json' },
		body: body && JSON.stringify(body)
	});
	if (response.ok) return response;
	const { status } = response;
	if (status === 401 || status === 403) {
		throw new DeployError(`clé d'API refusée, ou sans les droits nécessaires (HTTP ${status})`);
	}
	if (status === 429 || status >= 500) throw new TransientError(`HTTP ${status}`);
	throw new DeployError(`HTTP ${status}`);
}

/** Exécute une étape, et la nomme si elle échoue. */
async function step<T>(name: string, action: () => Promise<T>): Promise<T> {
	try {
		return await action();
	} catch (error) {
		if (error instanceof DeployError) throw new DeployError(`${name} : ${error.message}`);
		throw error;
	}
}

/** Répète `attempt` jusqu'à ce qu'il rende `null` ; sinon il rend ce qui est encore attendu. */
async function waitFor(timeout: string, attempt: () => Promise<string | null>): Promise<void> {
	const deadline = Date.now() + Number(timeout) * 1000;
	for (;;) {
		const pending = await attempt().catch((error) => {
			if (error instanceof TransientError) return error.message;
			throw error;
		});
		if (pending === null) return;
		if (Date.now() >= deadline) {
			throw new DeployError(`délai de ${timeout} s dépassé (dernier état : ${pending})`);
		}
		await delay(Number(options.interval) * 1000);
	}
}

/** L'état de la mise en ligne qui porte `title`, et d'aucune autre. */
async function readDeployment(dokploy: Dokploy, title: string): Promise<string | null> {
	const response = await callDokploy(dokploy, 'deployment.allByCompose', {
		query: { composeId: dokploy.composeId }
	});
	const deployments = await readJson(response);
	if (!Array.isArray(deployments)) throw new TransientError('réponse inattendue');
	const deployment = deployments.find((candidate) => candidate?.title === title);
	switch (deployment?.status) {
		case 'done':
			return null;
		case 'running':
			return 'en cours';
		case 'error':
			throw new DeployError('échec, détail dans Dokploy (Deployments)');
		case 'cancelled':
			throw new DeployError('annulée, détail dans Dokploy (Deployments)');
		default:
			return "en file d'attente";
	}
}

async function readHealth(): Promise<string | null> {
	const response = await request(new URL('/api/health', options.site));
	if (!response.ok) return `HTTP ${response.status}`;
	const health = await readJson(response);
	const commit = health && typeof health === 'object' && 'commit' in health && health.commit;
	return commit === options.commit ? null : 'un autre commit répond';
}

async function deploy() {
	if (!URL.canParse(options.site)) throw new DeployError("--site attend l'adresse du site");
	if (!/^[0-9a-f]{40}$/.test(options.commit)) {
		throw new DeployError('--commit attend un sha complet');
	}
	const dokploy = readDokploy();
	const { composeId } = dokploy;

	// Propre à cet essai : une mise en ligne précédente du même commit a un autre titre.
	const { GITHUB_RUN_ID = 'local', GITHUB_RUN_ATTEMPT = Date.now() } = process.env;
	const title = `${options.commit.slice(0, 7)} run ${GITHUB_RUN_ID}.${GITHUB_RUN_ATTEMPT}`;
	await step('Demande de mise en ligne', () =>
		callDokploy(dokploy, 'compose.deploy', { body: { composeId, title } })
	);
	console.log(`✓ Mise en ligne demandée (${title})`);

	await step('Mise en ligne', () =>
		waitFor(options['deploy-timeout'], () => readDeployment(dokploy, title))
	);
	console.log('✓ Conteneurs démarrés par Dokploy');

	await step(`Réponse de ${options.site}`, () => waitFor(options['health-timeout'], readHealth));
	console.log(`✓ ${options.site} répond au commit ${options.commit}`);
}

try {
	await deploy();
} catch (error) {
	process.exitCode = 1;
	console.error(
		error instanceof DeployError
			? `✗ ${error.message}`
			: `✗ Erreur inattendue (${error instanceof Error ? error.name : typeof error})`
	);
}
