import { spawn } from 'node:child_process';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('./deploy.ts', import.meta.url));

const API_KEY = 'api-key-that-must-stay-secret';
const APP_SECRET = 'app-secret-returned-by-dokploy';
const COMPOSE_ID = 'compose-id-that-must-stay-secret';
const COMMIT = 'a'.repeat(40);
const OLD_COMMIT = 'b'.repeat(40);

interface Call {
	procedure: string;
	body: Record<string, unknown>;
}

/** Faux Dokploy et faux site, sur un même serveur. */
interface Fake {
	calls: Call[];
	/** États successifs de la mise en ligne demandée ; le dernier se répète. */
	statuses: (string | null)[];
	/** Commits successifs annoncés par le site (`null` : 503) ; le dernier se répète. */
	commits: (string | null)[];
	/** Réponse imposée à une procédure, à la place de la normale. */
	override?: (procedure: string, response: ServerResponse) => boolean;
}

let fake: Fake;
let url: string;
let server: ReturnType<typeof createServer>;

/** Le suivant de la liste, dont le dernier élément reste. */
const next = <T>(values: T[]) => (values.length > 1 ? values.shift() : values[0]);

function reply(response: ServerResponse, status: number, body: unknown) {
	response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
}

async function handle(request: IncomingMessage, response: ServerResponse) {
	const { pathname, searchParams } = new URL(request.url ?? '/', url);
	const procedure = pathname.replace('/api/', '');
	if (procedure === 'health') {
		const commit = next(fake.commits);
		return reply(response, commit ? 200 : 503, { status: commit ? 'ok' : 'down', commit });
	}

	const text = Buffer.concat(await request.toArray()).toString();
	const body = request.method === 'POST' ? JSON.parse(text) : Object.fromEntries(searchParams);
	fake.calls.push({ procedure, body });
	if (fake.override?.(procedure, response)) return;
	if (request.headers['x-api-key'] !== API_KEY) return reply(response, 401, { env: APP_SECRET });
	if (body.composeId !== COMPOSE_ID) return reply(response, 404, { env: APP_SECRET });

	switch (`${request.method} ${procedure}`) {
		case 'POST compose.deploy':
			return reply(response, 200, { success: true, message: 'Deployment queued', env: APP_SECRET });
		case 'GET deployment.allByCompose': {
			const status = next(fake.statuses);
			const title = fake.calls.find((call) => call.procedure === 'compose.deploy')?.body.title;
			return reply(response, 200, [
				...(status ? [{ title, status, errorMessage: APP_SECRET }] : []),
				// Mises en ligne précédentes, dont une du même commit.
				{ title: `${COMMIT.slice(0, 7)} run 41.1`, status: 'done' },
				{ title: 'Manual deployment', status: 'error', errorMessage: APP_SECRET }
			]);
		}
		default:
			return reply(response, 404, {});
	}
}

beforeEach(async () => {
	fake = { calls: [], statuses: ['running', 'done'], commits: [COMMIT] };
	server = createServer((request, response) => void handle(request, response));
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
	server.closeAllConnections();
	await new Promise((resolve) => server.close(resolve));
});

/** Lance le vrai script, et vérifie à chaque fois que sa sortie ne contient aucun secret. */
async function deploy(env: Record<string, string | undefined> = {}, args: string[] = []) {
	const options = ['--site', url, '--commit', COMMIT];
	const durations = ['--deploy-timeout', '1', '--health-timeout', '1', '--interval', '0.05'];
	const child = spawn(process.execPath, [script, ...options, ...durations, ...args], {
		env: {
			PATH: process.env.PATH,
			DOKPLOY_URL: url,
			DOKPLOY_API_KEY: API_KEY,
			DOKPLOY_COMPOSE_ID: COMPOSE_ID,
			GITHUB_RUN_ID: '42',
			GITHUB_RUN_ATTEMPT: '1',
			...env
		}
	});
	let output = '';
	child.stdout.on('data', (chunk) => (output += chunk));
	child.stderr.on('data', (chunk) => (output += chunk));
	const code = await new Promise((resolve) => child.on('close', resolve));
	for (const secret of [API_KEY, APP_SECRET, COMPOSE_ID]) expect(output).not.toContain(secret);
	return { code, output };
}

/** Pour les attentes qui vont jusqu'au bout de leur délai. */
const SHORT = ['--deploy-timeout', '0.2', '--health-timeout', '0.2'];

const procedures = () => fake.calls.map((call) => call.procedure);

describe('deploy script', () => {
	it('asks for a deployment, then waits for the new commit', async () => {
		fake.statuses = [null, 'running', 'done'];
		fake.commits = [OLD_COMMIT, null, COMMIT];
		const { code, output } = await deploy();
		expect(output).toContain(`répond au commit ${COMMIT}`);
		expect(code).toBe(0);

		expect(fake.calls[0]).toEqual({
			procedure: 'compose.deploy',
			body: { composeId: COMPOSE_ID, title: `${COMMIT.slice(0, 7)} run 42.1` }
		});
		// Rien d'autre qu'une demande et des lectures : le service n'est jamais modifié.
		expect(new Set(procedures())).toEqual(new Set(['compose.deploy', 'deployment.allByCompose']));
	});

	it.each(['error', 'cancelled'])('fails when the deployment ends as %s', async (status) => {
		fake.statuses = ['running', status];
		const { code, output } = await deploy();
		expect(code).toBe(1);
		expect(output).toContain('détail dans Dokploy');
	});

	it('does not take a previous deployment for its own', async () => {
		fake.statuses = [null];
		const { code, output } = await deploy({}, SHORT);
		expect(code).toBe(1);
		expect(output).toContain("dernier état : en file d'attente");
	});

	it('fails when the deployment never ends', async () => {
		fake.statuses = ['running'];
		const { code, output } = await deploy({}, SHORT);
		expect(code).toBe(1);
		expect(output).toContain('délai de 0.2 s dépassé (dernier état : en cours)');
	});

	it.each([
		[OLD_COMMIT, 'un autre commit répond'],
		[null, 'HTTP 503']
	])('fails when the site stays on %s', async (commit, state) => {
		fake.commits = [commit];
		const { code, output } = await deploy({}, SHORT);
		expect(code).toBe(1);
		expect(output).toContain(state);
	});

	it('stops at the first refusal of the key', async () => {
		const { code, output } = await deploy({ DOKPLOY_API_KEY: 'revoked-key' });
		expect(code).toBe(1);
		expect(output).toContain("clé d'API refusée");
		expect(output).not.toContain('revoked-key');
		expect(procedures()).toEqual(['compose.deploy']);
	});

	it('does not wait when the request is rejected', async () => {
		fake.override = (_, response) => {
			reply(response, 400, { message: APP_SECRET });
			return true;
		};
		const { code, output } = await deploy();
		expect(code).toBe(1);
		expect(output).toContain('Demande de mise en ligne : HTTP 400');
		expect(procedures()).toEqual(['compose.deploy']);
	});

	it('rides out a passing failure while waiting', async () => {
		let failures = 2;
		fake.override = (procedure, response) => {
			if (procedure !== 'deployment.allByCompose' || failures-- <= 0) return false;
			response.writeHead(502).end('<html>');
			return true;
		};
		expect((await deploy()).code).toBe(0);
	});

	it('does not follow a redirection with the key', async () => {
		fake.override = (procedure, response) => {
			if (procedure !== 'compose.deploy') return false;
			response.writeHead(308, { location: `${url}/api/elsewhere` }).end();
			return true;
		};
		expect((await deploy()).code).toBe(1);
		expect(procedures()).toEqual(['compose.deploy']);
	});

	it('hides the reason of an impossible request', async () => {
		const { code, output } = await deploy({ DOKPLOY_API_KEY: `${API_KEY}\n${API_KEY}` });
		expect(code).toBe(1);
		expect(output).toContain('injoignable');
		expect(fake.calls).toEqual([]);
	});

	it.each([
		['DOKPLOY_API_KEY', undefined, 'DOKPLOY_API_KEY manquante'],
		['DOKPLOY_URL', 'http://dokploy.example', 'https://'],
		['DOKPLOY_URL', 'dokploy.example', 'https://']
	])('refuses %s = %s', async (name, value, message) => {
		const { code, output } = await deploy({ [name]: value });
		expect(code).toBe(1);
		expect(output).toContain(message);
	});

	it.each([
		['--commit', 'main'],
		['--site', 'proga']
	])('refuses %s %s', async (option, value) => {
		const { code, output } = await deploy({}, [option, value]);
		expect(code).toBe(1);
		expect(output).toContain(option);
		expect(fake.calls).toEqual([]);
	});
});
