<script lang="ts">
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
		aroundText,
		canStartNew,
		durationText,
		exerciseSummary,
		lightText,
		reasonText,
		UNREACHABLE,
		zonesText
	} from './text.js';

	// La durée à choisir, et ce qu'elle laisse faire.
	let { runner }: { runner: SessionRunner } = $props();

	const plan = $derived(runner.plan);
	const selection = $derived(runner.selection);
	const around = $derived(aroundText(selection));
	const FIGURE = 'Figure';
	const blocks = $derived([
		{ title: FIGURE, exercises: selection.exercises.filter(({ zone }) => zone === null) },
		{
			title: zonesText(selection) ?? 'Renforcement',
			exercises: selection.exercises.filter(({ zone }) => zone !== null)
		}
	]);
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
		{#if selection.exercises.length > 0}
			<p class="font-medium tabular-nums">{durationText(plan, selection)}</p>
			{#if around}<p class="text-sm text-ink-2 tabular-nums">{around}</p>{/if}
		{:else}
			<p>Rien de plus à faire à cette durée.</p>
		{/if}
	</div>

	{#each blocks as { title, exercises } (title)}
		{#if exercises.length > 0}
			<section class="flex flex-col gap-3">
				<h2 class="font-semibold">{title}</h2>
				<ul class="flex flex-col gap-3">
					{#each exercises as exercise (exercise.exerciseId)}{@render item(exercise)}{/each}
				</ul>
				{#if title === FIGURE && selection.balance}
					<p class="text-sm text-ink-2">
						Compte {selection.balance}&nbsp;min en tout&nbsp;: après tes séries, continue en essais
						libres et courts, sans les noter. Arrête quand la forme se dégrade.
					</p>
				{/if}
			</section>
		{/if}
	{/each}
	<TooHard steps={plan.tooHard} />
</div>

<ActionBar>
	<Button
		variant="primary"
		size="lg"
		block
		loading={runner.starting}
		disabled={selection.exercises.length === 0}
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
