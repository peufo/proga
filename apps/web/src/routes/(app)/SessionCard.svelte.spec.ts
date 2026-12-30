import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { SessionPlan } from '#lib/server/domain/index.js';
import '../layout.css';
import { newDraft, type PendingDraft } from './session/draft.js';
import { exercise, plan as session, reinforcement } from './session/fixtures.js';
import SessionCard from './SessionCard.svelte';

const plan: SessionPlan = { ...session, today: '2026-12-30' };

function pending(action: PendingDraft['action'], date: string): PendingDraft {
	const draft = newDraft(exercise, { date, sessionId: 'session-1', light: false, kind: 'sets' });
	return { action, draft: { ...draft, sets: [12, 12] } };
}

const show = (props: {
	plan?: SessionPlan;
	minutes?: number;
	pending?: PendingDraft;
	notice?: string;
	onretry?: () => void;
}) =>
	render(SessionCard, {
		plan,
		minutes: 40,
		pending: null,
		notice: null,
		reading: false,
		onretry: () => {},
		...props
	});

const title = (name: string) => page.getByRole('heading', { name, exact: true });
const link = (name: string) => page.getByRole('link', { name, exact: true });

describe('SessionCard', () => {
	it('opens the session with what it holds', async () => {
		const three = ['Tenue', 'Appui', 'Suspension'].map((name) => ({
			...exercise,
			name,
			exerciseId: name
		}));
		await show({ plan: { ...plan, queue: three } });
		await expect.element(title('Session')).toBeVisible();
		expect(page.getByText('3 × 12 s · repos 1 min').elements()).toHaveLength(3);
		await expect.element(link('Ouvrir la session')).toHaveAttribute('href', '/session');
	});

	it('shows the time, the zone and what the time chosen leaves', async () => {
		const kick = { ...reinforcement, exerciseId: 'kick', name: 'Battement' };
		const full = { ...plan, queue: [exercise, reinforcement, kick] };
		const { rerender } = await show({ plan: full });
		await expect.element(page.getByText('Environ 13 min')).toBeVisible();
		await expect.element(page.getByText('Renforcement : abdos')).toBeVisible();
		await expect.element(page.getByText(/Crunch.*Battement/)).toBeVisible();

		await rerender({ plan: full, minutes: 20 });
		await expect.element(page.getByText('Battement')).not.toBeInTheDocument();
	});

	it('tells a light session, up to 20 min', async () => {
		const light: SessionPlan = { ...plan, lightReason: 'failure' };
		const { rerender } = await show({ plan: light, minutes: 20 });
		await expect.element(page.getByText(/session légère/)).toBeVisible();
		await expect.element(page.getByText('1 × 12 s')).toBeVisible();

		await rerender({ plan: light, minutes: 40 });
		await expect.element(page.getByText('3 × 12 s · repos 1 min')).toBeVisible();
	});

	it('shows what was done, and offers another session', async () => {
		await show({
			plan: {
				...plan,
				queue: [],
				done: [{ name: 'Tenue', measure: 'seconds', sets: [20, 12] }],
				passed: [{ name: 'Tenue', measure: 'seconds', criterion: 20 }]
			}
		});
		await expect.element(title('Session terminée')).toBeVisible();
		await expect.element(page.getByText('20 s · 12 s')).toBeVisible();
		await expect.element(page.getByText('Franchi dans cette session : Tenue, 20 s.')).toBeVisible();
		await expect.element(link('Nouvelle session')).toHaveAttribute('href', '/session?new');
	});

	it.each([
		['missing', 'Choisis d’abord une étape à viser', 'Choisir un objectif'],
		['passed', 'Objectif atteint', 'Voir la progression']
	] as const)('leads to the tree with a goal %s', async (goal, name, action) => {
		await show({ plan: { ...plan, goal, queue: [] } });
		await expect.element(title(name)).toBeVisible();
		await expect.element(link(action)).toHaveAttribute('href', '/tree');
	});

	it('resumes a session, with its day when it is another one', async () => {
		const { rerender } = await show({ pending: pending('resume', plan.today) });
		await expect.element(title('Session commencée')).toBeVisible();
		await expect.element(link('Reprendre')).toHaveAttribute('href', '/session');
		expect(page.getByText(/^Commencée le/).query()).toBeNull();

		await rerender({ pending: pending('resume', '2026-12-29') });
		await expect.element(page.getByText('Commencée le 29 décembre 2026.')).toBeVisible();
	});

	it('offers another session beside the one stopped', async () => {
		const done = [{ name: 'Appui', measure: 'seconds' as const, sets: [12] }];
		await show({ plan: { ...plan, done } });
		await expect.element(link('Continuer la session')).toHaveAttribute('href', '/session');
		await expect.element(link('Nouvelle session')).toBeVisible();
	});

	it('announces the sets of another day to save', async () => {
		await show({ pending: pending('save', '2026-12-28') });
		await expect.element(title('Séries à enregistrer')).toBeVisible();
		await expect.element(page.getByText(/^Tes 2 séries du 28 décembre 2026/)).toBeVisible();
		await expect.element(link('Ouvrir la session')).toBeVisible();
	});

	it('only offers to try again when the day could not be read', async () => {
		const onretry = vi.fn();
		await show({ notice: 'Pas à jour.', pending: pending('resume', plan.today), onretry });
		await expect.element(page.getByText('Pas à jour.')).toBeVisible();
		await page.getByRole('button', { name: 'Réessayer' }).click();
		expect(onretry).toHaveBeenCalledOnce();
		expect(page.getByRole('link').query()).toBeNull();
	});

	it('offers nothing while the new day is being read', async () => {
		await show({ notice: 'Mise à jour…', onretry: undefined });
		await expect.element(page.getByText('Mise à jour…')).toBeVisible();
		expect(page.getByRole('button').query()).toBeNull();
		expect(page.getByRole('link').query()).toBeNull();
	});
});
