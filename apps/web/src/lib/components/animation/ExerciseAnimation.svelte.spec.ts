import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import pushup from '../../../../../../exercises/push-up/movement.json';
import ExerciseAnimation from './ExerciseAnimation.svelte';

const urlOf = (movement: unknown) => URL.createObjectURL(new Blob([JSON.stringify(movement)]));
const label = 'Pompe';
const avatar = 'stickman';

describe('ExerciseAnimation', () => {
	afterEach(() => void vi.restoreAllMocks());

	it('plays on its own, then pauses and resumes', async () => {
		await render(ExerciseAnimation, { movementUrl: urlOf(pushup), avatar, label });

		await expect.element(page.getByRole('img', { name: 'Animation : Pompe' })).toBeVisible();
		await page.getByRole('button', { name: 'Pause' }).click();
		await page.getByRole('button', { name: 'Lire' }).click();
		await expect.element(page.getByRole('button', { name: 'Pause' })).toBeVisible();
	});

	it('stops drawing while it is scrolled out of the screen', async () => {
		await render(ExerciseAnimation, { movementUrl: urlOf(pushup), avatar, label });
		await expect.element(page.getByRole('button', { name: 'Pause' })).toBeVisible();
		const draw = vi.spyOn(WebGL2RenderingContext.prototype, 'drawElements');
		const drawsIn = async (ms: number) => {
			draw.mockClear();
			await new Promise((done) => setTimeout(done, ms));
			return draw.mock.calls.length;
		};
		expect(await drawsIn(300)).toBeGreaterThan(0);

		document.body.style.paddingTop = '300vh';
		try {
			await expect.poll(() => drawsIn(200)).toBe(0);
			await expect.element(page.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
		} finally {
			document.body.style.paddingTop = '';
		}
		await expect.poll(() => drawsIn(200)).toBeGreaterThan(0);
	});

	it.each([
		['made for another skeleton', () => urlOf({ ...pushup, bones: ['tail'] })],
		['that is missing', () => '/missing/movement.json']
	])('explains a movement %s', async (_, movementUrl) => {
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
		await render(ExerciseAnimation, { movementUrl: movementUrl(), avatar, label });

		await expect.element(page.getByText('L’animation n’a pas pu s’afficher')).toBeVisible();
		expect(logged).toHaveBeenCalledOnce();
	});

	it('downloads nothing on a device without WebGL', async () => {
		vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
		const fetched = vi.spyOn(globalThis, 'fetch');
		await render(ExerciseAnimation, { movementUrl: urlOf(pushup), avatar, label });

		await expect.element(page.getByText('Animation indisponible sur cet appareil.')).toBeVisible();
		expect(fetched).not.toHaveBeenCalled();
	});
});
