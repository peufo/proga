import { page } from 'vitest/browser';
import { createRawSnippet } from 'svelte';
import { assert, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AppShell from '#lib/components/AppShell.svelte';
import { goal, reachedGoal } from '#lib/components/home/fixtures.js';
import { calendarDay } from '#lib/format/dates.js';
import { trainingCalendar } from '#lib/server/domain/progress/streak.js';
import { addDays } from '#lib/server/domain/time.js';
import type { HomeView } from '#lib/server/web/home.js';
import '../layout.css';
import Page from './+page.svelte';
import { newDraft } from './session/draft.js';
import { exercise, plan } from './session/fixtures.js';

// La relecture à l'ouverture, sans serveur.
vi.mock('./home.remote.js', () => ({
	refreshedHome: () => Object.assign(Promise.resolve(shown), { refresh: async () => {} })
}));

const home: HomeView = {
	plan: {
		...plan,
		today: calendarDay(),
		lightReason: 'two-sessions',
		queue: ['Tenue', 'Appui'].map((name) => ({ ...exercise, name, exerciseId: name }))
	},
	streak: {
		days: 19,
		calendar: trainingCalendar(
			[{ date: addDays(calendarDay(), -1), sets: [12] }],
			calendarDay(),
			53
		)
	},
	others: [],
	goals: [goal],
	reached: []
};

const user = { id: 'user', name: 'Compte', email: 'compte@proga.local' };

/** Ce que rend la relecture. */
let shown = home;

function show(view = home) {
	shown = view;
	return render(Page, { data: { home: view, user }, params: {}, form: null });
}

it('shows the goal above the tabs of a small phone, with two exercises on a light session', async () => {
	await page.viewport(375, 667);
	await show();
	await render(AppShell, {
		pathname: '/',
		children: createRawSnippet(() => ({ render: () => '<div></div>' }))
	});

	const goal = page.getByRole('heading', { name: /^Objectif/ });
	await expect.element(goal).toBeVisible();
	await expect.element(page.getByText(/session légère/)).toBeVisible();
	await expect.element(page.getByRole('slider')).toBeInTheDocument();
	const tabs = page.getByRole('navigation').element();
	expect(goal.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
		tabs.getBoundingClientRect().top
	);
});

it('has the name of the app for title', async () => {
	await show();
	await expect.element(page.getByRole('heading', { level: 1 })).toHaveTextContent('Proga');
});

const headings = () =>
	page
		.getByRole('heading', { level: 2 })
		.elements()
		.map(({ textContent }) => textContent);

it('shows the goals to reach, then the history, then the goals reached', async () => {
	await show({ ...home, reached: [reachedGoal] });
	await expect.element(page.getByRole('slider')).toBeInTheDocument();
	expect(headings()).toEqual([
		'Session',
		'Objectif : L\u2011sit (30\u00a0s)',
		'Entraînements',
		'Objectifs atteints'
	]);
});

it('leaves out the sections with nothing to show', async () => {
	await show({
		...home,
		plan: { ...plan, today: calendarDay(), goal: null, goals: { total: 0, open: 0 }, queue: [] },
		streak: { days: 0, calendar: trainingCalendar([], calendarDay(), 53) },
		goals: []
	});
	await expect.element(page.getByRole('link', { name: 'Ajouter un objectif' })).toBeVisible();
	expect(headings()).toEqual(['Prochain objectif']);
});

it('tells the sets of a draft on their own day, not today', async () => {
	const today = calendarDay();
	const date = addDays(today, -2);
	const key = `proga.session.${user.id}`;
	const draft = newDraft(exercise, {
		date,
		sessionId: 'session-1',
		goalId: 'hold-1',
		light: false,
		kind: 'sets'
	});
	localStorage.setItem(key, JSON.stringify({ ...draft, sets: [12], touchedAt: Date.now() }));
	try {
		await show();
		await expect.element(page.getByText('Session commencée')).toBeVisible();
		const touch = (day: string) => page.elementLocator(cellOf(day)).click();

		await touch(date);
		await expect.element(page.getByText(/ : séries pas encore envoyées$/)).toBeVisible();
		await touch(today);
		await expect.element(page.getByText(/ : aucune série$/)).toBeVisible();
	} finally {
		localStorage.removeItem(key);
	}
});

function cellOf(day: string) {
	const cell = document.querySelector(`[data-date="${day}"]`);
	assert.exists(cell);
	return cell;
}
