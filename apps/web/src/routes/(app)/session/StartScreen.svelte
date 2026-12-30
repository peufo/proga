<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatValue } from '#lib/format/measures.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import ActionBar from './ActionBar.svelte';
	import TooHard from './TooHard.svelte';
	import type { SessionRunner } from './runner.svelte.js';
	import {
		canStartNew,
		exerciseSummary,
		isStarted,
		lightSession,
		lightReasonText,
		reasonText,
		UNREACHABLE
	} from './text.js';

	// Ce qui attend, et le choix d'une session légère si elle est proposée.
	let { runner }: { runner: SessionRunner } = $props();

	const plan = $derived(runner.plan);
	const { proposed, light } = $derived(lightSession(plan));
	const { reason } = $derived(plan.light);
</script>

<PageHeader title="Session" back={{ href: resolve('/(app)'), label: 'Accueil' }} />

<div class="flex flex-1 flex-col gap-6 pt-5">
	{#if runner.message}<Notice icon="check">{runner.message}</Notice>{/if}
	{#if runner.outdated}
		<Notice tone="warn" title="Session pas à jour">
			{UNREACHABLE} Réessaie pour connaître ta prochaine session.
		</Notice>
	{/if}
	{#if proposed && reason}<p>{lightReasonText[reason]}</p>{/if}

	<ul class="flex flex-col gap-3">
		{#each plan.exercises as exercise (exercise.exerciseId)}
			<li class="flex flex-col gap-0.5 rounded-2xl bg-surface p-4">
				<h2 class="text-lg font-semibold">{exercise.name}</h2>
				<p class="tabular-nums">{exerciseSummary(exercise, light)}</p>
				{#if exercise.objective}
					<p class="text-sm text-ink-2">{reasonText(exercise.objective, exercise.measure)}</p>
				{/if}
				{#if exercise[light ? 'light' : 'normal'].opening === 'trial'}
					<p class="text-sm text-ink-2">
						Essai à {formatValue(exercise.criterion, exercise.measure)} proposé pour commencer.
					</p>
				{/if}
			</li>
		{/each}
	</ul>
	<TooHard steps={plan.tooHard} />
</div>

<ActionBar>
	{#if proposed}
		<Button
			variant="primary"
			size="lg"
			block
			loading={runner.starting}
			onclick={() => runner.start(true)}
		>
			Commencer en léger
		</Button>
		<Button
			variant="ghost"
			size="lg"
			block
			loading={runner.starting}
			onclick={() => runner.start(false)}
		>
			Session normale
		</Button>
	{:else}
		<Button
			variant="primary"
			size="lg"
			block
			loading={runner.starting}
			onclick={() => runner.start(light)}
		>
			{isStarted(plan) ? 'Continuer' : 'Commencer'}
		</Button>
	{/if}
	{#if canStartNew(plan)}
		<Button
			variant="ghost"
			size="lg"
			block
			disabled={runner.starting}
			onclick={() => runner.startNew()}
		>
			Nouvelle session
		</Button>
	{/if}
</ActionBar>
