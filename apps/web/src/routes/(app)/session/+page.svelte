<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { AskedSession } from '#lib/server/domain/index.js';
	import Button from '#lib/ui/Button.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import CheckScreen from './CheckScreen.svelte';
	import EndScreen from './EndScreen.svelte';
	import FeedbackScreen from './FeedbackScreen.svelte';
	import RestScreen from './RestScreen.svelte';
	import SaveProblem from './SaveProblem.svelte';
	import Screen from './Screen.svelte';
	import StartScreen from './StartScreen.svelte';
	import StretchScreen from './StretchScreen.svelte';
	import WarmUpScreen from './WarmUpScreen.svelte';
	import WorkScreen from './WorkScreen.svelte';
	import { beep, keepScreenOn, releaseSound, unlockSound } from './device.js';
	import { ChoiceStore } from './choices.js';
	import { DraftStore } from './draft.js';
	import { ignoreLateTouches } from './late-touches.svelte.js';
	import { SessionRunner } from './runner.svelte.js';
	import { readPlan, saveResult } from './session.remote.js';
	import { BLOCKS, blockOf, stopText } from './text.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	async function reload(asked: AskedSession) {
		const plan = readPlan(asked);
		await plan.refresh();
		return plan;
	}

	// Le runner garde l'état de la session ; les données de la page ne servent qu'au départ.
	// svelte-ignore state_referenced_locally
	const runner = new SessionRunner({
		plan: data.plan,
		asked: data.asked,
		store: new DraftStore(data.user.id, () => localStorage),
		choices: new ChoiceStore(data.user.id, () => localStorage),
		save: saveResult,
		reload,
		signal: beep
	});

	const draft = $derived(runner.draft);
	const warmingUp = $derived(runner.warmUp !== null);
	const inSession = $derived((draft !== null || warmingUp) && !runner.closing);
	let confirming = $state(false);

	const ignoreLateTouch = ignoreLateTouches(() => runner.screen);

	onMount(() => void runner.open());
	// Recharger la page reprendra la session au lieu d'en demander encore une nouvelle. Avant sa
	// première série, seule l'adresse garde l'objectif choisi.
	const address = $derived(
		runner.askedGoalId ? resolve(`session?goal=${runner.askedGoalId}`) : resolve('session')
	);
	let navigated = $state(false);
	afterNavigate(() => (navigated = true));
	$effect(() => {
		if (navigated) replaceState(address, {});
	});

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
		// « Commencer » lance l'échauffement, qui sonne sans autre toucher.
		if (inSession || runner.screen === 'start') unlockSound();
		ignoreLateTouch(event);
	}

	function onstorage({ key }: StorageEvent) {
		if (key === runner.storageKey) void runner.wake();
	}

	function askToStop() {
		// Rien en cours, ou rien à noter : pas de question.
		if (warmingUp) runner.leaveWarmUp();
		else if (draft?.phase === 'ready' && !runner.work) void runner.stop();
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
	{#if inSession}
		<div class="flex h-14 shrink-0 items-center justify-between">
			<p class="text-sm font-medium text-ink-2">
				{draft ? blockOf(draft) : BLOCKS.warmUp}
			</p>
			<Button variant="ghost" size="md" class="-mr-3.5" onclick={askToStop}>
				{draft?.phase === 'ready' && !runner.work ? 'Terminer' : 'Arrêter'}
			</Button>
		</div>
		{#if !draft}
			<WarmUpScreen {runner} />
		{:else if draft.kind === 'stretch'}
			<StretchScreen {runner} {draft} />
		{:else if runner.work || draft.phase === 'ready'}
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
		{#if runner.screen === 'end'}
			<EndScreen {runner} />
		{:else}
			<StartScreen {runner} allEquipment={data.allEquipment} />
		{/if}
	{/if}
</div>

<Sheet
	bind:open={confirming}
	title="Arrêter ici ?"
	description={stopText(draft?.sets.length ?? 0, runner.stopsExercise)}
>
	{#snippet actions()}
		<Button size="lg" onclick={() => (confirming = false)}>Continuer</Button>
		<Button size="lg" variant="primary" onclick={stop}>Arrêter</Button>
	{/snippet}
</Sheet>
