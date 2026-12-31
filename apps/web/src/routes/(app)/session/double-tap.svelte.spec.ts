import { page } from 'vitest/browser';
import { afterEach, assert, beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { calendarDay } from '#lib/format/dates.js';
import { EQUIPMENT } from '#lib/server/catalog/schema.js';
import type { PlannedExercise, SessionPlan } from '#lib/server/domain/index.js';
import '../../layout.css';
import Page from './+page.svelte';
import { exercise, plan, stretch, warmUp } from './fixtures.js';
import type { SaveOutcome } from './session.remote.js';

// Le bouton d'un écran prend la place de celui d'avant : un double toucher ne doit atteindre que le
// premier. Chaque bouton qui change d'écran y passe, touché deux fois au même endroit.

const server = vi.hoisted(() => ({
	/** Réponses aux envois, dans l'ordre ; la dernière se répète. */
	answers: [] as (SaveOutcome | 'offline')[]
}));

vi.mock('./session.remote.js', () => ({
	saveResult: async () => {
		await new Promise((resolve) => setTimeout(resolve, 80));
		const answer = server.answers.length > 1 ? server.answers.shift() : server.answers[0];
		if (answer === 'offline') throw new TypeError('Failed to fetch');
		return answer;
	},
	readPlan: () => Object.assign(Promise.resolve(planOf([])), { refresh: async () => {} })
}));

const planOf = (exercises: PlannedExercise[], reason: 'failure' | null = null): SessionPlan => ({
	...plan,
	today: calendarDay(new Date()),
	lightReason: reason,
	queue: exercises
});

const hold = exercise;
const reps: PlannedExercise = { ...exercise, measure: 'reps' };
const once = { opening: null, count: 1 } as const;
const situate = { objective: null, normal: { opening: 'situate', count: 2 } } as const;
const trial = { normal: { opening: 'trial', count: 3 } } as const;
/** L'exercice d'après, en répétitions : son premier bouton note une série. */
const following = { ...reps, exerciseId: 'other', ids: { opening: 'opening-2', sets: 'sets-2' } };

/** Une feuille se ferme aussitôt : son animation suit l'heure réelle, pas celle du test. */
const still = document.createElement('style');
still.textContent = '* { transition: none !important }';

beforeEach(async () => {
	vi.useFakeTimers();
	localStorage.clear();
	await page.viewport(375, 667);
	document.head.append(still);
});
afterEach(() => void vi.useRealTimers());

const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** Boutons et liens de la feuille ouverte, sinon de la page. */
const controls = () => {
	const root = document.querySelector('dialog[open]') ?? document;
	return [...root.querySelectorAll<HTMLElement>('button, a')];
};
const nameOf = (control: HTMLElement) => control.ariaLabel ?? control.innerText.trim();

/** Milieu du bouton visible `name`. */
function placeOf(name: string): [number, number] {
	const button = controls().find((each) => nameOf(each) === name && each.checkVisibility());
	assert.exists(button, `No button "${name}" among: ${controls().map(nameOf).join(', ')}`);
	const { x, y, width, height } = button.getBoundingClientRect();
	return [x + width / 2, y + height / 2];
}

/** Touche ce qui se trouve à cet endroit de l'écran. */
function touch(x: number, y: number) {
	document.elementFromPoint(x, y)?.closest<HTMLElement>('button, a')?.click();
}

/** Ce qui est affiché, et le brouillon gardé sur le téléphone. */
const state = () => ({
	buttons: controls().map(nameOf),
	draft: localStorage.getItem('proga.session.jonas')
});

async function openPage(planned: SessionPlan, answers: typeof server.answers) {
	server.answers = answers;
	const user = { id: 'jonas', name: 'Jonas', email: 'jonas@proga.local' };
	const data = { plan: planned, asked: {}, allEquipment: EQUIPMENT, user };
	await render(Page, { data, params: {}, form: null });
	await pass(0);
}

interface Case {
	/** Échauffement ou étirements, absents sinon. */
	around?: Partial<SessionPlan>;
	first: PlannedExercise;
	/** Session légère proposée. */
	proposed?: boolean;
	/** Plan rendu par chaque envoi. */
	then?: PlannedExercise[];
	/** Envois qui échouent d'abord. */
	failures?: (SaveOutcome | 'offline')[];
	/** Pour arriver au bouton : boutons touchés, et attentes en millisecondes. */
	path?: (string | number)[];
	button: string;
	/** Bouton de l'écran suivant. */
	shows: string;
}

/** Mise en place, puis neuf secondes de tenue. */
const HELD = 14_000;
const refused: SaveOutcome = { status: 'refused' };

const cases: Case[] = [
	{ first: reps, button: 'Commencer', shows: 'Série faite' },
	{ first: hold, button: 'Commencer', shows: 'Démarrer' },
	{ first: reps, proposed: true, button: 'Commencer', shows: 'Série faite' },
	{
		first: { ...reps, ...trial },
		path: ['Commencer'],
		button: 'Faire mes séries',
		shows: 'Série faite'
	},
	{
		first: { ...hold, ...trial },
		path: ['Commencer'],
		button: 'Faire mes séries',
		shows: 'Démarrer'
	},
	{
		first: { ...hold, ...trial },
		path: ['Commencer'],
		button: 'Tenter 20\u00a0s',
		shows: 'Annuler'
	},
	{ first: hold, path: ['Commencer'], button: 'Démarrer', shows: 'Annuler' },
	{ first: hold, path: ['Commencer', 'Démarrer'], button: 'Annuler', shows: 'Démarrer' },
	{
		first: hold,
		path: ['Commencer', 'Démarrer', HELD],
		button: 'J’ai lâché',
		shows: 'Série suivante'
	},
	{
		first: { ...hold, oneSided: true },
		path: ['Commencer', 'Démarrer', HELD],
		button: 'J’ai lâché',
		shows: 'Démarrer l’autre côté'
	},
	{
		first: { ...hold, oneSided: true },
		path: ['Commencer', 'Démarrer', HELD, 'J’ai lâché'],
		button: 'Démarrer l’autre côté',
		shows: 'Annuler'
	},
	{
		first: { ...hold, ...situate },
		path: ['Commencer', 'Démarrer', HELD],
		button: 'J’ai fini',
		shows: 'Continuer'
	},
	{
		first: { ...hold, ...situate },
		then: [{ ...hold, normal: { opening: null, count: 2 } }],
		path: ['Commencer', 'Démarrer', HELD, 'J’ai fini'],
		button: 'Continuer',
		shows: 'Série suivante'
	},
	{ first: reps, path: ['Commencer'], button: 'Série faite', shows: 'Série suivante' },
	{
		first: reps,
		path: ['Commencer', 'Série faite'],
		button: 'Série suivante',
		shows: 'Série faite'
	},
	{
		first: hold,
		path: ['Commencer', 'Démarrer', HELD, 'J’ai lâché'],
		button: 'Série suivante',
		shows: 'Annuler'
	},
	{
		first: { ...reps, normal: once },
		path: ['Commencer'],
		button: 'Série faite',
		shows: 'Suivant'
	},
	{
		first: { ...reps, normal: once },
		then: [following],
		path: ['Commencer', 'Série faite'],
		button: 'Suivant',
		shows: 'Série faite'
	},
	{
		first: { ...reps, normal: once },
		path: ['Commencer', 'Série faite'],
		button: 'Suivant',
		shows: 'Accueil'
	},
	{
		first: { ...reps, normal: once },
		failures: ['offline'],
		path: ['Commencer', 'Série faite'],
		button: 'Réessayer',
		shows: 'Suivant'
	},
	{
		first: { ...reps, normal: once },
		failures: [refused],
		path: ['Commencer', 'Série faite'],
		button: 'Abandonner ces séries',
		shows: 'Accueil'
	},
	{ first: hold, path: ['Commencer'], button: 'Terminer', shows: 'Accueil' },
	{ first: reps, around: { warmUp }, button: 'Commencer', shows: 'Mouvement suivant' },
	{
		first: reps,
		around: { warmUp },
		path: ['Commencer'],
		button: 'Mouvement suivant',
		shows: 'Passer l’échauffement'
	},
	{
		first: reps,
		around: { warmUp },
		path: ['Commencer'],
		button: 'Passer l’échauffement',
		shows: 'Série faite'
	},
	{
		first: reps,
		around: { warmUp },
		path: ['Commencer'],
		button: 'Arrêter',
		shows: 'Commencer'
	},
	{
		first: { ...reps, normal: once },
		around: { stretches: [stretch] },
		path: ['Commencer', 'Série faite'],
		button: 'Suivant',
		shows: 'Démarrer'
	},
	{
		first: { ...reps, done: true },
		around: { stretches: [stretch] },
		path: ['Commencer', 'Démarrer', HELD],
		button: 'J’ai lâché',
		shows: 'Démarrer l’autre côté'
	},
	{
		first: reps,
		path: ['Commencer', 'Série faite', 'Arrêter'],
		button: 'Arrêter',
		shows: 'Accueil'
	}
];

it.each(
	cases.map(
		(each) =>
			[`${each.path?.join(', ') ?? 'start'} › ${each.button} › ${each.shows}`, each] as const
	)
)(
	'one screen at a time: %s',
	async (_, { first, around, proposed, then = [], failures = [], path = [], button, shows }) => {
		const saved: SaveOutcome = { status: 'saved', plan: { ...planOf(then), ...around } };
		const planned = { ...planOf([first], proposed ? 'failure' : null), ...around };
		await openPage(planned, [...failures, saved]);
		for (const step of path) {
			if (typeof step === 'number') await pass(step);
			else {
				touch(...placeOf(step));
				await pass(1000);
			}
		}

		const place = placeOf(button);
		touch(...place);
		await pass(250);
		const after = state();
		expect(after.buttons).toContain(shows);
		touch(...place);
		await pass(250);
		expect(state()).toEqual(after);
	}
);

it('takes a second touch as meant once the screen has settled', async () => {
	await openPage(planOf([hold]), []);
	touch(...placeOf('Commencer'));
	await pass(800);
	touch(...placeOf('Démarrer'));
	await pass(799);
	touch(...placeOf('Annuler'));
	await pass(0);
	expect(state().buttons).toContain('Annuler');
	await pass(1);
	touch(...placeOf('Annuler'));
	await pass(0);
	expect(state().buttons).toContain('Démarrer');
});

it('takes a feedback chosen as soon as the sets are sent again', async () => {
	const saved: SaveOutcome = { status: 'saved', plan: planOf([]) };
	await openPage(planOf([{ ...reps, normal: once }]), ['offline', saved]);
	for (const name of ['Commencer', 'Série faite']) {
		touch(...placeOf(name));
		await pass(1000);
	}
	touch(...placeOf('Réessayer'));
	await pass(100);
	expect(state().buttons).toContain('Suivant');
	document.querySelector<HTMLElement>('input[type=radio][value=easy]')?.click();
	await pass(0);
	expect(JSON.parse(state().draft ?? '{}').feedback).toBe('easy');
});

it('takes every touch that stays on the same screen, and the one that follows', async () => {
	await openPage(planOf([reps]), []);
	touch(...placeOf('Commencer'));
	await pass(1000);
	touch(...placeOf('Série faite'));
	await pass(1000);
	const more = placeOf('Série 1 : plus');
	for (let taps = 0; taps < 3; taps++) {
		touch(...more);
		await pass(50);
	}
	expect(JSON.parse(state().draft ?? '{}').sets).toEqual([15]);
	touch(...placeOf('Série suivante'));
	await pass(0);
	expect(state().buttons).toContain('Série faite');
});
