<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import GoalProgress from '#lib/components/home/GoalProgress.svelte';
	import ReachedGoals from '#lib/components/home/ReachedGoals.svelte';
	import StreakDays from '#lib/components/home/StreakDays.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatToday } from '#lib/format/dates.js';
	import type { SessionPlan } from '#lib/server/domain/index.js';
	import type { HomeView } from '#lib/server/web/home.js';
	import IconLink from '#lib/ui/IconLink.svelte';
	import type { PageProps } from './$types';
	import { refreshedHome } from './home.remote.js';
	import { ChoiceStore, defaultMinutes } from './session/choices.js';
	import {
		draftChanges,
		DraftStore,
		isPast,
		pendingDraft,
		type PendingDraft
	} from './session/draft.js';
	import { inTime } from './session/in-time.js';
	import { UNREACHABLE } from './session/text.js';
	import SessionCard from './SessionCard.svelte';

	let { data }: PageProps = $props();

	/** Relu au retour sur la page. */
	let home = $derived<HomeView>(data.home);
	const trained = $derived(home.streak.calendar.some(({ sets }) => sets > 0));

	/** Le brouillon de la session, lu seulement : la page Session l'écrit et l'envoie. */
	let pending = $state.raw<PendingDraft | null>(null);
	/** Durées choisies sur ce téléphone, lues avec le brouillon. */
	let chosen = $state.raw<ChoiceStore | null>(null);
	const minutesOf = (plan: SessionPlan) => chosen?.choicesFor(plan).minutes ?? defaultMinutes(plan);
	/** Le jour a changé : l'accueil d'hier attend d'être relu, ou n'a pas pu l'être. */
	let stale = $state<'waiting' | 'failed' | null>(null);
	const notice = $derived(
		stale && (stale === 'waiting' ? 'Mise à jour…' : `Pas à jour. ${UNREACHABLE}`)
	);
	let reading = $state(false);
	/** Relecture demandée pendant une autre. */
	let again = false;

	const isOver = () => isPast(home.plan.today, Date.now());

	function readDraft() {
		const draft = new DraftStore(data.user.id, () => localStorage).read();
		pending = pendingDraft(draft, Date.now());
		chosen = new ChoiceStore(data.user.id, () => localStorage);
	}

	async function read(): Promise<HomeView> {
		const query = refreshedHome();
		await query.refresh();
		return query;
	}

	/**
	 * Relit l'accueil : une session a pu finir ailleurs, ou le jour changer. Un échec garde ce qui
	 * est affiché, là où `refreshAll` remplacerait la page.
	 */
	function wake() {
		if (isOver()) stale ??= 'waiting';
		return reread();
	}

	async function reread() {
		readDraft();
		again = reading;
		if (reading) return;
		reading = true;
		try {
			home = await inTime(read());
			stale = null;
			readDraft();
		} catch {
			stale = isOver() ? 'failed' : null;
		} finally {
			reading = false;
		}
		if (again) void wake();
	}

	// À l'ouverture aussi : la page a pu être préchargée avant la fin de la session.
	onMount(() => {
		void wake();
		draftChanges.addEventListener('change', wake);
		return () => draftChanges.removeEventListener('change', wake);
	});
</script>

<svelte:head><title>Aujourd’hui · Proga</title></svelte:head>
<!-- Minuit a pu passer sans que l’écran s’éteigne. Sans attente affichée : elle retirerait le bouton
     sous le doigt. -->
<svelte:window
	ononline={wake}
	onpointerdown={() => {
		if (!stale && isOver()) void reread();
	}}
/>
<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'visible') void wake();
	}}
/>

<div class="flex flex-col gap-6 px-4 pb-10">
	<div class="flex flex-col gap-3">
		<PageHeader title="Aujourd’hui">
			{#snippet actions()}
				<IconLink href={resolve('settings')} icon="settings" label="Réglages et compte" />
			{/snippet}
			<p class="text-sm text-ink-2">{formatToday(stale ? new Date() : home.now)}</p>
		</PageHeader>
		<SessionCard
			plan={home.plan}
			others={home.others}
			{minutesOf}
			{pending}
			{notice}
			{reading}
			onretry={stale === 'failed' ? wake : undefined}
		/>
	</div>

	{#each home.goals as goal (goal.id)}<GoalProgress {goal} />{/each}
	{#if trained}
		<StreakDays
			streak={home.streak}
			unsent={pending?.draft.sets.length ? pending.draft.date : null}
			{notice}
		/>
	{/if}
	{#if home.reached.length > 0}<ReachedGoals goals={home.reached} />{/if}
</div>
