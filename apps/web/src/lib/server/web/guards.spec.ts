import { isRedirect } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { ownerOf, type GuardEvent } from './guards';

const eventOf = (path = '/', userId?: string): GuardEvent => ({
	locals: (userId ? { user: { id: userId } } : {}) as unknown as App.Locals,
	url: new URL(path, 'http://proga.test')
});

/** Adresse de la redirection levée par la garde. */
function redirectOf(event: GuardEvent) {
	try {
		ownerOf(event);
	} catch (thrown) {
		return isRedirect(thrown) && thrown.location;
	}
}

describe('owner guard', () => {
	it('sends a visitor without session to the login page', () => {
		expect(redirectOf(eventOf())).toBe('/login');
	});

	it('keeps the requested page for after the login', () => {
		expect(redirectOf(eventOf('/settings?q=a'))).toBe('/login?redirectTo=%2Fsettings%3Fq%3Da');
	});

	it('drops form action parameters from the requested page', () => {
		expect(redirectOf(eventOf('/?/save'))).toBe('/login');
	});

	it('returns the id of the signed-in user', () => {
		expect(ownerOf(eventOf('/', 'u1'))).toBe('u1');
	});
});
