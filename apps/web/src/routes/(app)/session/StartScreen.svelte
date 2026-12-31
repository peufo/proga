<script lang="ts">
	import { resolve } from '$app/paths';
	import EquipmentChoice from '#lib/components/form/EquipmentChoice.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { withoutText } from '#lib/format/equipment.js';
	import { formatValue } from '#lib/format/measures.js';
	import type { Equipment } from '#lib/server/catalog/schema.js';
	import type { PlannedExercise } from '#lib/server/domain/index.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import ActionBar from './ActionBar.svelte';
	import Block from './Block.svelte';
	import TooHard from './TooHard.svelte';
	import type { SessionRunner } from './runner.svelte.js';
	import { isStarted, MINUTES } from './choices.js';
	import {
		BLOCKS,
		canStartNew,
		exerciseSummary,
		goalText,
		LIGHT_LABEL,
		reasonText,
		restText,
		stretchSummary,
		UNREACHABLE,
		zonesText
	} from './text.js';

	// La durée et le matériel à choisir, et ce qu'ils laissent faire.
	type Props = { runner: SessionRunner; allEquipment: readonly Equipment[] };

	let { runner, allEquipment }: Props = $props();

	const plan = $derived(runner.plan);
	const selection = $derived(runner.selection);
	const goal = $derived(goalText(plan));
	const { figure, reinforcement, blocked } = $derived(selection);
	const minutesId = $props.id();
	const equipmentId = `${minutesId}-equipment`;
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

{#snippet list(exercises: PlannedExercise[])}
	<ul class="flex flex-col gap-3">
		{#each exercises as exercise (exercise.exerciseId)}{@render item(exercise)}{/each}
	</ul>
{/snippet}

<PageHeader title="Session" back={{ href: resolve('/(app)'), label: 'Accueil' }}>
	{#if goal}<p class="text-ink-2">Objectif&nbsp;: {goal}</p>{/if}
</PageHeader>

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
			<p class="flex items-baseline gap-2">
				{#if selection.light}<span class="text-sm text-ink-2">{LIGHT_LABEL}</span>{/if}
				<output for={minutesId} class="text-lg font-semibold tabular-nums">
					{runner.minutes}&nbsp;min
				</output>
			</p>
		</div>
		<input
			id={minutesId}
			type="range"
			class="h-11 w-full cursor-pointer accent-accent"
			min={MINUTES.min}
			max={MINUTES.max}
			step={MINUTES.step}
			value={runner.minutes}
			aria-valuetext="{runner.minutes} minutes{selection.light ? `, ${LIGHT_LABEL}` : ''}"
			oninput={(event) => runner.setMinutes(event.currentTarget.valueAsNumber)}
		/>
	</div>

	<div class="flex flex-col gap-2">
		<p id={equipmentId} class="font-semibold">Matériel</p>
		<EquipmentChoice
			options={allEquipment}
			available={runner.equipment}
			onchange={(equipment) => runner.setEquipment(equipment)}
			labelledby={equipmentId}
		/>
	</div>

	{#if selection.isEmpty}<p>Rien de plus à faire avec ces choix.</p>{/if}

	{#if selection.warmUp.length > 0}
		<Block title={BLOCKS.warmUp} minutes={selection.times.warmUp}>
			{@render lines(
				selection.warmUp.map(({ name, seconds }) => ({ name, detail: restText(seconds) }))
			)}
		</Block>
	{/if}
	{#if blocked.length > 0}
		<Block title={BLOCKS.figure}>
			{@render lines(
				blocked.map(({ name, equipment }) => ({ name, detail: withoutText(equipment) }))
			)}
		</Block>
	{/if}
	{#if figure.length > 0}
		<Block title={BLOCKS.figure} minutes={selection.times.figure}>
			{@render list(figure)}
			{#if selection.balance}
				<p class="text-sm text-ink-2">
					Après tes séries, continue en essais libres et courts, sans les noter. Arrête quand la
					forme se dégrade.
				</p>
			{/if}
		</Block>
	{/if}
	{#if reinforcement.length > 0}
		<Block
			title={zonesText(selection) ?? BLOCKS.reinforcement}
			minutes={selection.times.reinforcement}
		>
			{@render list(reinforcement)}
		</Block>
	{/if}
	{#if selection.stretches.length > 0}
		<Block title={BLOCKS.stretches} minutes={selection.times.stretches}>
			{@render lines(
				selection.stretches.map((chosen) => ({
					name: chosen.stretch.name,
					detail: stretchSummary(chosen)
				}))
			)}
		</Block>
	{/if}
	<TooHard steps={selection.tooHard} />
</div>

<ActionBar>
	<Button
		variant="primary"
		size="lg"
		block
		loading={runner.starting}
		disabled={selection.isEmpty}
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
