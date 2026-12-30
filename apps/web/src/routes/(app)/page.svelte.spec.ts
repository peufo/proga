import { page } from 'vitest/browser';
import { createRawSnippet } from 'svelte';
import { assert, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AppShell from '#lib/components/AppShell.svelte';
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
	refreshedHome: () => Object.assign(Promise.resolve(home), { refresh: async () => {} })
}));

const home: HomeView = {
	now: new Date(),
	plan: {
		...plan,
		today: calendarDay(),
		lightReason: 'two-sessions',
		queue: ['Tenue', 'Appui'].map((name) => ({ ...exercise, name, exerciseId: name }))
	},
	streak: {
		days: 19,
		last: 'yesterday',
		calendar: trainingCalendar([], calendarDay(), 53)
	},
	others: [],
	goals: [
		{
			id: 'goal',
			name: 'Tenue',
			measure: 'seconds',
			thumbnail: null,
			criterion: 30,
			percent: 0,
			passed: 0,
			total: 2,
			current: [],
			parts: [0, 0]
		}
	]
};

const user = { id: 'user', name: 'Compte', email: 'compte@proga.local' };
const props = { data: { home, user }, params: {}, form: null };

it('shows the goal above the tabs of a small phone, with two exercises on a light session', async () => {
	await page.viewport(375, 667);
	await render(Page, props);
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
		await render(Page, props);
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
