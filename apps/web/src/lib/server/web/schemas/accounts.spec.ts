import { describe, expect, it } from 'vitest';
import { authErrorMessages } from '#lib/server/auth-errors.js';
import { fieldErrors } from '#lib/server/testing/schemas.js';
import { loginSchema, registerSchema } from './accounts';

const input = { name: 'Léa', email: 'lea@test.dev', password: 'motdepasse' };

describe('account forms', () => {
	it('requires a name and a password of 8 to 128 characters for a new account', () => {
		expect(fieldErrors(registerSchema, { ...input, name: '  ' })).toEqual({
			name: 'Indique ton nom.'
		});
		expect(fieldErrors(registerSchema, { ...input, password: 'court' })).toEqual({
			password: authErrorMessages.PASSWORD_TOO_SHORT
		});
		expect(fieldErrors(registerSchema, { ...input, password: 'x'.repeat(129) })).toEqual({
			password: authErrorMessages.PASSWORD_TOO_LONG
		});
		expect(fieldErrors(registerSchema, { ...input, password: 'x'.repeat(128) })).toEqual({});
	});

	it('trims the name and address of a new account, and checks the address', () => {
		expect(registerSchema.parse({ ...input, name: ' Léa ', email: ' lea@test.dev ' })).toEqual(
			input
		);
		expect(fieldErrors(registerSchema, { ...input, email: 'lea@' })).toEqual({
			email: authErrorMessages.INVALID_EMAIL
		});
	});

	it('leaves the password of a sign-in to Better Auth, only requiring one', () => {
		expect(fieldErrors(loginSchema, { email: input.email, password: 'court' })).toEqual({});
		expect(fieldErrors(loginSchema, { email: input.email, password: '' })).toEqual({
			password: 'Indique ton mot de passe.'
		});
	});
});
