import { describe, expect, it } from 'vitest';
import { loginUrl, safeRedirectTo } from './redirect-to';

describe('redirect after login', () => {
	it('accepts internal relative paths, with their query', () => {
		expect(safeRedirectTo('/history')).toBe('/history');
		expect(safeRedirectTo('/sessions?q=%C3%A9cole')).toBe('/sessions?q=%C3%A9cole');
		expect(safeRedirectTo('/sessions/0199a0a0-0000-7000-8000-000000000000/edit')).toBe(
			'/sessions/0199a0a0-0000-7000-8000-000000000000/edit'
		);
	});

	it('refuses anything that could leave the site', () => {
		for (const value of [
			null,
			'',
			'history',
			'//evil.example',
			'/\\evil.example',
			'/\t/evil.example',
			'https://evil.example/sessions',
			'javascript:alert(1)',
			' /history'
		]) {
			expect(safeRedirectTo(value)).toBeNull();
		}
	});

	const page = (path: string) => new URL(path, 'http://proga.test');

	it('builds the login URL, without a parameter for the home page', () => {
		expect(loginUrl(page('/history?ahead=1'))).toBe('/login?redirectTo=%2Fhistory%3Fahead%3D1');
		expect(loginUrl(page('/'))).toBe('/login');
	});

	it('drops form action parameters from the page to return to', () => {
		expect(loginUrl(page('/?/save'))).toBe('/login');
		expect(loginUrl(page('/history?ahead=1&/remote=x1y2/answer'))).toBe(
			'/login?redirectTo=%2Fhistory%3Fahead%3D1'
		);
		expect(loginUrl(page('/history?ahead=1&/answer'))).toBe(
			'/login?redirectTo=%2Fhistory%3Fahead%3D1'
		);
	});
});
