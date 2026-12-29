import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import pushup from '../../../../../../exercises/push-up/movement.json';
import ExerciseAnimation from './ExerciseAnimation.svelte';

describe('ExerciseAnimation', () => {
	it('plays on its own, then pauses and resumes', async () => {
		await render(ExerciseAnimation, { movement: pushup, label: 'Pompe' });

		await expect.element(page.getByRole('img', { name: 'Animation : Pompe' })).toBeVisible();
		await page.getByRole('button', { name: 'Pause' }).click();
		await page.getByRole('button', { name: 'Lire' }).click();
		await expect.element(page.getByRole('button', { name: 'Pause' })).toBeVisible();
	});

	it('explains a movement that cannot be played', async () => {
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
		await render(ExerciseAnimation, {
			movement: { ...pushup, bones: ['tail'] },
			label: 'Pompe'
		});

		await expect.element(page.getByText('L’animation n’a pas pu s’afficher')).toBeVisible();
		expect(logged).toHaveBeenCalledOnce();
		logged.mockRestore();
	});
});
