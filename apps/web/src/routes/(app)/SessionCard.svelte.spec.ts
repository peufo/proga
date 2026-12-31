import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { SessionPlan } from '#lib/server/domain/index.js';
import '../layout.css';
import type { Choices } from './session/choices.js';
import { newDraft, type PendingDraft } from './session/draft.js';
import { exercise, plan as session, reinforcement } from './session/fixtures.js';
import SessionCard from './SessionCard.svelte';

const plan: SessionPlan = { ...session, today: '2026-12-30' };

function pending(action: PendingDraft['action'], date: string): PendingDraft {
	const draft = newDraft(exercise, {
		date,
		sessionId: 'session-1',
		goalId: 'hold-1',
		light: false,
		kind: 'sets'
	});
	return { action, draft: { ...draft, sets: [12, 12] } };
}

/** Les choix d'une session de `minutes`, avec tout le matériel ou `equipment`. */
const during =
	(minutes: number, equipment = session.equipment) =>
	(): Choices => ({ minutes, equipment });

const show = (props: {
	plan?: SessionPlan;
	others?: SessionPlan[];
	choicesOf?: () => Choices;
	pending?: PendingDraft;
	notice?: string;
	onretry?: () => void;
}) =>
	render(SessionCard, {
		plan,
		choicesOf: during(40),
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

		await rerender({ plan: full, choicesOf: during(20) });
		await expect.element(page.getByText('Battement')).not.toBeInTheDocument();
	});

	it('tells a light session, up to 20 min', async () => {
		const light: SessionPlan = { ...plan, lightReason: 'failure' };
		const { rerender } = await show({ plan: light, choicesOf: during(20) });
		await expect.element(page.getByText(/session légère/)).toBeVisible();
		await expect.element(page.getByText('1 × 12 s')).toBeVisible();

		await rerender({ plan: light, choicesOf: during(40) });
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

	it('only offers to add a goal once all are passed', async () => {
		await show({
			plan: {
				...plan,
				goal: null,
				goals: { total: 1, open: 0 },
				queue: [],
				done: [{ name: 'Tenue', measure: 'seconds', sets: [20] }],
				passed: [{ name: 'Tenue', measure: 'seconds', criterion: 20 }]
			}
		});
		await expect.element(link('Ajouter un objectif')).toHaveAttribute('href', '/tree');
		await expect.element(title('Prochain objectif')).toBeVisible();
		expect(page.getByText(/Tenue/).query()).toBeNull();
	});

	it('says what the figure lacks, and still opens when nothing is possible', async () => {
		const sit = { ...exercise, equipment: ['blocks' as const, 'handles' as const] };
		const { rerender } = await show({
			plan: { ...plan, queue: [sit, reinforcement] },
			choicesOf: during(40, [])
		});
		await expect.element(page.getByText('sans cales ni poignées')).toBeVisible();
		await expect.element(page.getByText('Environ 5 min')).toBeVisible();
		await expect.element(page.getByText('Crunch')).toBeVisible();

		await rerender({ plan: { ...plan, queue: [sit] }, choicesOf: during(40, []) });
		await expect.element(page.getByText('sans cales ni poignées')).toBeVisible();
		expect(page.getByText(/^Environ/).query()).toBeNull();
		await expect.element(link('Ouvrir la session')).toHaveAttribute('href', '/session');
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

describe('sessions to choose', () => {
	const goals = { total: 2, open: 2 };
	const several: SessionPlan = { ...plan, goals };
	const other: SessionPlan = {
		...several,
		goal: { id: 'handstand-3', name: 'Handstand', measure: 'seconds', criterion: 30 },
		queue: [{ ...exercise, name: 'Position piquée' }, reinforcement]
	};
	const choice = (name: RegExp) => page.getByRole('link', { name });
	const done = [{ name: 'Tenue', measure: 'seconds' as const, sets: [12] }];

	it('come under the suggested one', async () => {
		await show({ plan: several, others: [other] });
		await expect.element(title('Session suggérée')).toBeVisible();
		await expect.element(page.getByText('Tenue (20\u00a0s)')).toBeVisible();
		await expect.element(title('Autres sessions')).toBeVisible();
		const handstand = choice(/^Handstand \(30\ss\) 8\smin · abdos · Position piquée$/);
		await expect.element(handstand).toHaveAttribute('href', '/session?goal=handstand-3');
		const [first, second] = page.getByRole('link').elements();
		expect(first?.textContent.trim()).toBe('Ouvrir la session');
		expect(second?.textContent).toMatch(/Handstand/);
	});

	it('are all new ones during a session, the suggested one marked', async () => {
		await show({ plan: { ...several, done }, others: [other, several] });
		await expect.element(title('Session')).toBeVisible();
		await expect.element(link('Continuer la session')).toHaveAttribute('href', '/session');
		await expect.element(title('Nouvelle session')).toBeVisible();
		expect(link('Nouvelle session').query()).toBeNull();
		await expect
			.element(choice(/^Handstand \(30\ss\) Suggérée/))
			.toHaveAttribute('href', '/session?new&goal=handstand-3');
		await expect.element(choice(/^Tenue \(20\ss\) 3\smin/)).toBeVisible();
	});

	it('follow a session that is over', async () => {
		await show({ plan: { ...several, queue: [], done }, others: [other, several] });
		await expect.element(title('Session terminée')).toBeVisible();
		await expect.element(choice(/^Handstand/)).toBeVisible();
		expect(link('Nouvelle session').query()).toBeNull();
	});

	it('are hidden by sets not sent yet, or while the day is being read', async () => {
		const { rerender } = await show({
			plan: several,
			others: [other],
			pending: pending('resume', plan.today)
		});
		await expect.element(link('Reprendre')).toBeVisible();
		expect(choice(/Handstand/).query()).toBeNull();
		await rerender({ pending: null, notice: 'Mise à jour…' });
		await expect.element(page.getByText('Mise à jour…')).toBeVisible();
		expect(choice(/Handstand/).query()).toBeNull();
	});

	it('suggest the first whose figure is possible, the others last', async () => {
		const wall = { ...exercise, equipment: ['wall' as const] };
		const blocked: SessionPlan = { ...several, queue: [wall, reinforcement] };
		const { rerender } = await show({
			plan: blocked,
			others: [other],
			choicesOf: during(40, ['bar'])
		});
		await expect.element(title('Session suggérée')).toBeVisible();
		await expect.element(page.getByText('Position piquée')).toBeVisible();
		// Sans l'objectif, la page Session prendrait la suggérée du serveur.
		await expect
			.element(link('Ouvrir la session'))
			.toHaveAttribute('href', '/session?goal=handstand-3');
		await expect
			.element(choice(/^Tenue \(20\ss\) 5\smin · abdos · sans mur$/))
			.toHaveAttribute('href', '/session?goal=hold-1');

		// Avec le mur, l'ordre du serveur.
		await rerender({ plan: blocked, others: [other], choicesOf: during(40) });
		await expect.element(link('Ouvrir la session')).toHaveAttribute('href', '/session');
		await expect.element(choice(/^Handstand/)).toBeVisible();

		// En cours, la session reste en haut.
		await rerender({
			plan: { ...blocked, done },
			others: [blocked, other],
			choicesOf: during(40, [])
		});
		await expect.element(link('Continuer la session')).toHaveAttribute('href', '/session');
		await expect.element(choice(/^Handstand \(30\ss\) Suggérée/)).toBeVisible();
	});

	it('change nothing with a single goal', async () => {
		await show({});
		await expect.element(title('Session')).toBeVisible();
		expect(page.getByText('Tenue (20\u00a0s)').query()).toBeNull();
		expect(title('Autres sessions').query()).toBeNull();
	});

	it('keep a long line within the width of a phone', async () => {
		await page.viewport(375, 667);
		const name = 'Étirement de l’avant de la hanche contre un mur';
		const long = { ...other, goal: other.goal && { ...other.goal, name } };
		await show({ plan: several, others: [{ ...long, queue: [{ ...exercise, name }] }] });
		await expect.element(choice(/^Étirement/)).toBeVisible();
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
	});
});
