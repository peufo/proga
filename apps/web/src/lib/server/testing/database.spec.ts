import { describe, expect, it } from 'vitest';
import type { Db } from '../domain/index';
import { assertDisposableDatabase } from './database';
import { seedSandbox } from './seed';

const server = 'postgres://root:secret@localhost:5434';
const worktree = { root: '/repo/.claude/worktrees/t5', mainRoot: '/repo' };

describe('disposable database guard', () => {
	it('accepts the sandbox and test databases in the main checkout', () => {
		expect(() =>
			assertDisposableDatabase(`${server}/proga_sandbox`, { worktree: null })
		).not.toThrow();
		expect(() =>
			assertDisposableDatabase(`${server}/proga_test`, {
				devUrl: `${server}/local`,
				worktree: null
			})
		).not.toThrow();
	});

	it('accepts the worktree variants of the sandbox and test databases anywhere', () => {
		for (const name of ['proga_test_wt_agent_t5', 'proga_sandbox_wt_a1']) {
			expect(() => assertDisposableDatabase(`${server}/${name}`, { worktree })).not.toThrow();
			expect(() => assertDisposableDatabase(`${server}/${name}`, { worktree: null })).not.toThrow();
		}
	});

	it('accepts the database of an e2e run anywhere', () => {
		expect(() => assertDisposableDatabase(`${server}/proga_e2e_4242`, { worktree })).not.toThrow();
		expect(() =>
			assertDisposableDatabase(`${server}/proga_e2e_4242`, { worktree: null })
		).not.toThrow();
	});

	it('refuses the development database, however its URL is written', () => {
		const devUrl = `${server}/proga_sandbox`;
		expect(() => assertDisposableDatabase(devUrl, { devUrl })).toThrow(/development database/);
		expect(() =>
			assertDisposableDatabase('postgresql://other:pw@localhost:5434/proga_sandbox?schema=public', {
				devUrl
			})
		).toThrow(/development database/);
	});

	it('refuses any other database', () => {
		for (const name of [
			'local',
			'postgres',
			'proga',
			'proga_sandbox_old',
			'proga_test_wt_',
			'proga_test_wt_Agent',
			'proga_test_wt_a"; DROP DATABASE local; --',
			`proga_test_wt_${'a'.repeat(41)}`,
			'proga_wt_a',
			'proga_e2e_',
			'proga_e2e_12a',
			'proga_e2e_1; DROP DATABASE local'
		]) {
			expect(() => assertDisposableDatabase(`${server}/${name}`)).toThrow(/Refusing/);
		}
	});

	it('refuses, in a worktree, the databases of the main checkout', () => {
		for (const name of ['proga_test', 'proga_sandbox']) {
			expect(() => assertDisposableDatabase(`${server}/${name}`, { worktree })).toThrow(
				/worktree:setup/
			);
		}
	});

	it('makes the seed refuse a non-disposable database before touching it', async () => {
		const queries: string[] = [];
		const fake = {
			async $queryRaw(sql: TemplateStringsArray) {
				queries.push(sql.join('?'));
				return [{ name: 'local' }];
			},
			async $executeRawUnsafe(sql: string) {
				queries.push(sql);
				return 0;
			}
		} as unknown as Db;

		await expect(seedSandbox(fake)).rejects.toThrow(/Refusing to touch database "local"/);
		expect(queries).toEqual(['SELECT current_database() AS name']);
	});
});
