<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PlannedExercise } from '#lib/server/domain/index.js';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatValue } from '#lib/format/measures.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import ActionBar from './ActionBar.svelte';
	import TooHard from './TooHard.svelte';
	import type { SessionRunner } from './runner.svelte.js';
	import { dose, lightReasonText, reasonText, restText } from './text.js';

	// Ce qui attend aujourd'hui, et le choix d'un jour léger s'il est proposé.
	let { runner }: { runner: SessionRunner } = $props();

	const plan = $derived(runner.plan);
	const { chosen, reason } = $derived(plan.light);
	const proposed = $derived(chosen === null && reason !== null);
	const light = $derived(chosen ?? proposed);

	const daySets = (exercise: PlannedExercise) => exercise[light ? 'light' : 'normal'];

	function summary(exercise: PlannedExercise): string {
		const { objective, measure, rest } = exercise;
		const { count } = daySets(exercise);
		if (!objective) return `Une série pour te situer, puis ${count} à l’objectif`;
		const text = dose(count, objective.target, measure);
		return count > 1 ? `${text} · repos ${restText(rest)}` : text;
	}
</script>

<PageHeader title="Session du jour" back={{ href: resolve('/(app)'), label: 'Accueil' }} />

<div class="flex flex-1 flex-col gap-6 pt-5">
	{#if runner.message}<Notice icon="check">{runner.message}</Notice>{/if}
	{#if runner.outdated}
		<Notice tone="warn" title="Session du jour pas à jour">
			Pas de réseau, ou le serveur ne répond pas. Réessaie pour connaître la session d’aujourd’hui.
		</Notice>
	{/if}
	{#if proposed && reason}<p>{lightReasonText[reason]}</p>{/if}

	<ul class="flex flex-col gap-3">
		{#each plan.exercises as exercise (exercise.exerciseId)}
			<li class="flex flex-col gap-0.5 rounded-2xl bg-surface p-4">
				<h2 class="text-lg font-semibold">{exercise.name}</h2>
				<p class="tabular-nums">{summary(exercise)}</p>
				{#if exercise.objective}
					<p class="text-sm text-ink-2">{reasonText(exercise.objective, exercise.measure)}</p>
				{/if}
				{#if daySets(exercise).opening === 'trial'}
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
			{plan.done.length > 0 ? 'Continuer' : 'Commencer'}
		</Button>
	{/if}
</ActionBar>
