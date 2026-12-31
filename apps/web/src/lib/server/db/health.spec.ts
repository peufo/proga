import { createServer, type Socket } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../testing/database';
import { useTestDatabase } from '../testing/db';
import { isDatabaseUp } from './health';

const db = useTestDatabase({ reset: false });

describe('isDatabaseUp', () => {
	const cleanups: (() => unknown)[] = [];
	afterEach(async () => {
		for (const cleanup of cleanups.splice(0)) await cleanup();
	});

	/** Client branché sur un faux serveur, qui traite chaque connexion avec `onConnection`. */
	async function clientOf(onConnection: (socket: Socket) => void) {
		const server = createServer(onConnection);
		await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
		const address = server.address();
		if (!address || typeof address === 'string') throw new Error('No TCP address');
		const client = createPrismaClient(`postgres://nobody@127.0.0.1:${address.port}/none`);
		cleanups.push(
			() => server.close(),
			() => client.$disconnect()
		);
		return client;
	}

	it('is true when the database answers', async () => {
		expect(await isDatabaseUp(db)).toBe(true);
	});

	it('is false when the connection fails', async () => {
		const client = await clientOf((socket) => socket.destroy());
		expect(await isDatabaseUp(client)).toBe(false);
	});

	it('is false when the database never answers', async () => {
		const sockets: Socket[] = [];
		const client = await clientOf((socket) => sockets.push(socket));
		cleanups.unshift(() => sockets.forEach((socket) => socket.destroy()));
		expect(await isDatabaseUp(client, 100)).toBe(false);
	});
});
