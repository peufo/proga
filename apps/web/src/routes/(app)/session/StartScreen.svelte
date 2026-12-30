<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatValue } from '#lib/format/measures.js';
	import type { PlannedExercise } from '#lib/server/domain/index.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import ActionBar from './ActionBar.svelte';
	import TooHard from './TooHard.svelte';
	import type { SessionRunner } from './runner.svelte.js';
	import { isStarted, MINUTES } from './choices.js';
	import {
		BLOCKS,
		canStartNew,
		durationText,
		exerciseSummary,
		lightText,
		reasonText,
		restText,
		stretchSummary,
		UNREACHABLE,
		zonesText
	} from './text.js';

	// La durée à choisir, et ce qu'elle laisse faire.
	let { runner }: { runner: SessionRunner } = $props();

	const plan = $derived(runner.plan);
	const selection = $derived(runner.selection);
	const figure = $derived(selection.exercises.filter(({ zone }) => zone === null));
	const reinforcement = $derived(selection.exercises.filter(({ zone }) => zone !== null));
	const hasExercises = $derived(selection.exercises.length > 0);
	const isEmpty = $derived(!hasExercises && selection.stretches.length === 0);
	const minutesId = $props.id();
</script>

{#snippet item(exercise: PlannedExercise)}
	{@const light = selection.light && exercise.zone === null}
	<li class="flex flex-col gap-0.5 rounded-2xl bg-surface p-4">
		<h3 class="text-lg font-semibold">{exercise.name}</h3>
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
{/snippet}

{#snippet block(title: string, minutes: number, content: Snippet)}
	<section class="flex flex-col gap-3">
		<div class="flex items-baseline justify-between gap-3">
			<h2 class="font-semibold">{title}</h2>
			<p class="shrink-0 text-sm text-ink-2 tabular-nums">{minutes}&nbsp;min</p>
		</div>
		{@render content()}
	</section>
{/snippet}

<!-- Avant et après les exercices : une ligne chacun, dans un seul panneau. -->
{#snippet lines(items: { name: string; detail: string }[])}
	<ul class="flex flex-col gap-2 rounded-2xl bg-surface p-4">
		{#each items as { name, detail } (name)}
			<li class="flex flex-wrap items-baseline justify-between gap-x-3">
				<span>{name}</span>
				<span class="shrink-0 text-sm text-ink-2 tabular-nums">{detail}</span>
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet warmUpContent()}
	{@render lines(
		selection.warmUp.map(({ name, seconds }) => ({ name, detail: restText(seconds) }))
	)}
{/snippet}
{#snippet figureContent()}
	<ul class="flex flex-col gap-3">
		{#each figure as exercise (exercise.exerciseId)}{@render item(exercise)}{/each}
	</ul>
	{#if selection.balance}
		<p class="text-sm text-ink-2">
			Après tes séries, continue en essais libres et courts, sans les noter. Arrête quand la forme
			se dégrade.
		</p>
	{/if}
{/snippet}
{#snippet reinforcementContent()}
	<ul class="flex flex-col gap-3">
		{#each reinforcement as exercise (exercise.exerciseId)}{@render item(exercise)}{/each}
	</ul>
{/snippet}
{#snippet stretchContent()}
	{@render lines(
		selection.stretches.map((chosen) => ({
			name: chosen.stretch.name,
			detail: stretchSummary(chosen)
		}))
	)}
{/snippet}

<PageHeader title="Session" back={{ href: resolve('/(app)'), label: 'Accueil' }} />

<div class="flex flex-1 flex-col gap-6 pt-5">
	{#if runner.message}<Notice icon="check">{runner.message}</Notice>{/if}
	{#if runner.outdated}
		<Notice tone="warn" title="Session pas à jour">
			{UNREACHABLE} Réessaie pour connaître ta prochaine session.
		</Notice>
	{/if}

	<div class="flex flex-col gap-1">
		<div class="flex items-baseline justify-between gap-3">
			<label for={minutesId} class="font-semibold">Durée</label>
			<output for={minutesId} class="text-lg font-semibold tabular-nums">
				{runner.minutes}&nbsp;min
			</output>
		</div>
		<input
			id={minutesId}
			type="range"
			class="h-11 w-full cursor-pointer accent-accent"
			min={MINUTES.min}
			max={MINUTES.max}
			step={MINUTES.step}
			value={runner.minutes}
			aria-valuetext="{runner.minutes} minutes"
			oninput={(event) => runner.setMinutes(event.currentTarget.valueAsNumber)}
		/>
		{#if plan.lightReason}<p>{lightText(plan.lightReason, selection)}</p>{/if}
		{#if isEmpty}
			<p>Rien de plus à faire à cette durée.</p>
		{:else}
			<p class="font-medium tabular-nums">{durationText(plan, selection)}</p>
		{/if}
	</div>

	{#if hasExercises && selection.warmUp.length > 0}
		{@render block(BLOCKS.warmUp, selection.times.warmUp, warmUpContent)}
	{/if}
	{#if figure.length > 0}
		{@render block(BLOCKS.figure, selection.times.figure, figureContent)}
	{/if}
	{#if reinforcement.length > 0}
		{@render block(
			zonesText(selection) ?? BLOCKS.reinforcement,
			selection.times.reinforcement,
			reinforcementContent
		)}
	{/if}
	{#if selection.stretches.length > 0}
		{@render block(BLOCKS.stretches, selection.times.stretches, stretchContent)}
	{/if}
	<TooHard steps={plan.tooHard} />
</div>

<ActionBar>
	<Button
		variant="primary"
		size="lg"
		block
		loading={runner.starting}
		disabled={isEmpty}
		onclick={() => runner.start()}
	>
		{isStarted(plan) ? 'Continuer' : 'Commencer'}
	</Button>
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
