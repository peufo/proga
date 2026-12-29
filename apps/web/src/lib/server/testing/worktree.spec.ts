import { parse } from 'dotenv';
import { describe, expect, it } from 'vitest';
import {
	appPorts,
	assertAppPorts,
	pickDevPort,
	setEnvValues,
	withDatabase,
	worktreeDatabaseName,
	worktreeSlug
} from './worktree';

const worktree = { root: '/repo/.claude/worktrees/t5', mainRoot: '/repo' };

describe('worktree isolation', () => {
	it('derives the sandbox and preview ports from ORIGIN, defaulting to the main ones', () => {
		expect(appPorts(undefined)).toEqual({ dev: 5473, sandbox: 5474, preview: 4473 });
		expect(appPorts('http://localhost:5473')).toEqual({ dev: 5473, sandbox: 5474, preview: 4473 });
		expect(appPorts('http://localhost:5483')).toEqual({ dev: 5483, sandbox: 5484, preview: 4483 });
	});

	it('keeps the ports of the main checkout out of reach of worktrees', () => {
		for (const origin of [undefined, 'http://localhost:5473', 'http://localhost:5474']) {
			expect(() => assertAppPorts(origin, worktree)).toThrow(/worktree:setup/);
			expect(() => assertAppPorts(origin, null)).not.toThrow();
		}
		expect(assertAppPorts('http://localhost:5493', worktree).dev).toBe(5493);
	});

	it('gives each worktree a dev port no other worktree uses', () => {
		expect(pickDevPort(undefined, [5473])).toBe(5483);
		expect(pickDevPort(5473, [5483, 5493])).toBe(5503);
		expect(pickDevPort(5493, [5483])).toBe(5493);
		expect(pickDevPort(5493, [5493])).toBe(5483);
		expect(pickDevPort(5187, [])).toBe(5483);
		const all = Array.from({ length: 20 }, (_, i) => 5483 + 10 * i);
		expect(() => pickDevPort(undefined, all)).toThrow(/No free port/);
	});

	it('names the databases after the worktree folder', () => {
		const slug = worktreeSlug('/repo/.claude/worktrees/agent-t5-API.choix--arbre/');
		expect(slug).toBe('agent_t5_api_choix_arbre');
		expect(worktreeDatabaseName('test', slug)).toBe('proga_test_wt_agent_t5_api_choix_arbre');
		expect(worktreeSlug(`/w/${'x'.repeat(60)}`)).toHaveLength(40);
		expect(() => worktreeSlug('/w/---')).toThrow();
		expect(
			withDatabase('postgres://u:p@localhost:5434/proga_test?schema=public', 'proga_test_wt_a')
		).toBe('postgres://u:p@localhost:5434/proga_test_wt_a?schema=public');
	});

	it('rewrites only the given keys of a .env file', () => {
		const content = '# comment\nORIGIN="http://localhost:5473"\nSECRET="s=1"\n';
		const result = setEnvValues(content, {
			ORIGIN: 'http://localhost:5483',
			DATABASE_URL_TEST: 'postgres://h/proga_test_wt_a'
		});
		expect(result).toBe(
			'# comment\nORIGIN="http://localhost:5483"\nSECRET="s=1"\nDATABASE_URL_TEST="postgres://h/proga_test_wt_a"\n'
		);
		expect(parse(result)).toEqual({
			ORIGIN: 'http://localhost:5483',
			SECRET: 's=1',
			DATABASE_URL_TEST: 'postgres://h/proga_test_wt_a'
		});
	});
});
