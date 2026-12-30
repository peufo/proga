<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '#lib/ui/Button.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import CheckScreen from './CheckScreen.svelte';
	import EndScreen from './EndScreen.svelte';
	import FeedbackScreen from './FeedbackScreen.svelte';
	import RestScreen from './RestScreen.svelte';
	import SaveProblem from './SaveProblem.svelte';
	import Screen from './Screen.svelte';
	import StartScreen from './StartScreen.svelte';
	import WorkScreen from './WorkScreen.svelte';
	import { beep, keepScreenOn, releaseSound, unlockSound } from './device.js';
	import { DraftStore } from './draft.js';
	import { SessionRunner } from './runner.svelte.js';
	import { readPlan, saveResult } from './session.remote.js';
	import { stopText } from './text.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	async function reload() {
		const plan = readPlan();
		await plan.refresh();
		return plan;
	}

	// Le runner garde l'état de la session ; les données de la page ne servent qu'au départ.
	// svelte-ignore state_referenced_locally
	const runner = new SessionRunner({
		plan: data.plan,
		store: new DraftStore(data.user.id, () => localStorage),
		save: saveResult,
		reload,
		signal: beep
	});

	const draft = $derived(runner.draft);
	const inSession = $derived(draft !== null && !runner.closing);
	let confirming = $state(false);

	/** Après un changement d'écran, temps pendant lequel un toucher visait encore celui d'avant. */
	const SETTLE_MS = 800;
	const screen = $derived(runner.screen);
	let shown: string | null = null;
	let changedAt = -Infinity;

	$effect(() => {
		// À l'ouverture de la page, il n'y a pas d'écran d'avant.
		if (shown !== null) changedAt = performance.now();
		shown = screen;
	});

	onMount(() => void runner.open());

	$effect(() => {
		if (!inSession) return;
		const timer = setInterval(() => runner.tick(), 200);
		const release = keepScreenOn();
		return () => {
			clearInterval(timer);
			release();
			releaseSound();
		};
	});

	/** Avant tout bouton : autorise le son, et écarte un toucher destiné à l'écran d'avant. */
	function onclickcapture(event: MouseEvent) {
		if (inSession) unlockSound();
		if (performance.now() - changedAt >= SETTLE_MS) return;
		event.preventDefault();
		event.stopPropagation();
	}

	function onstorage({ key }: StorageEvent) {
		if (key === runner.storageKey) void runner.wake();
	}

	function askToStop() {
		// Rien en cours : pas de question.
		if (draft?.phase === 'ready' && !runner.work) void runner.stop();
		else confirming = true;
	}

	function stop() {
		confirming = false;
		void runner.stop();
	}
</script>

<svelte:head><title>Session · Proga</title></svelte:head>
<svelte:window {onstorage} />
<svelte:document
	{onclickcapture}
	onvisibilitychange={() => {
		if (document.visibilityState === 'visible') void runner.wake();
	}}
/>

<div class="flex min-h-dvh flex-col px-4">
	{#if inSession && draft}
		<div class="flex h-14 shrink-0 items-center justify-end">
			<Button variant="ghost" size="md" class="-mr-3.5" onclick={askToStop}>
				{draft.phase === 'ready' && !runner.work ? 'Terminer' : 'Arrêter'}
			</Button>
		</div>
		{#if runner.work || draft.phase === 'ready'}
			<WorkScreen {runner} {draft} />
		{:else if draft.phase === 'check'}
			<CheckScreen {runner} {draft} />
		{:else if draft.phase === 'rest'}
			<RestScreen {runner} {draft} />
		{:else}
			<FeedbackScreen {runner} {draft} />
		{/if}
	{:else if runner.closing}
		<div class="flex flex-1 flex-col pt-14">
			<Screen title="Ta dernière session">
				{#if runner.problem}
					<SaveProblem {runner} />
				{:else}
					<p class="text-ink-2">Enregistrement de tes dernières séries…</p>
				{/if}
			</Screen>
		</div>
	{:else if runner.opened}
		{#if screen === 'end'}
			<EndScreen {runner} />
		{:else}
			<StartScreen {runner} />
		{/if}
	{/if}
</div>

<Sheet
	bind:open={confirming}
	title="Arrêter ici ?"
	description={stopText(draft?.sets.length ?? 0, runner.stopsForToday)}
>
	{#snippet actions()}
		<Button size="lg" onclick={() => (confirming = false)}>Continuer</Button>
		<Button size="lg" variant="primary" onclick={stop}>Arrêter</Button>
	{/snippet}
</Sheet>
