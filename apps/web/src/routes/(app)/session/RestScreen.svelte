<script lang="ts">
	import { formatValue } from '#lib/format/measures.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import BigNumber from './BigNumber.svelte';
	import SaveProblem from './SaveProblem.svelte';
	import Screen from './Screen.svelte';
	import ValueStepper from '#lib/components/form/ValueStepper.svelte';
	import type { ExerciseDraft } from './draft.js';
	import { setCount, targetOf, type SessionRunner } from './runner.svelte.js';
	import { clock, secondsUntil } from './text.js';

	// Repos entre deux séries, et correction de celle qui vient de finir.
	let { runner, draft }: { runner: SessionRunner; draft: ExerciseDraft } = $props();

	const { exercise, sets } = $derived(draft);
	const left = $derived(secondsUntil(draft.restEndsAt ?? 0, runner.now));
	const last = $derived(sets.at(-1));
	const next = $derived(
		`Ensuite : série ${sets.length + 1} sur ${setCount(draft)}, ${formatValue(targetOf(draft) ?? 0, exercise.measure)}`
	);
</script>

<Screen title={left > 0 ? 'Repos' : 'C’est reparti quand tu veux'} subtitle={exercise.name}>
	{#if runner.message}<Notice icon="check">{runner.message}</Notice>{/if}
	<BigNumber value={clock(left)} label={next} tone={left > 0 ? 'ink' : 'accent'} timer />
	{#if last !== undefined}
		<div class="rounded-2xl bg-surface p-4">
			<ValueStepper
				label="Série {sets.length}"
				value={last}
				measure={exercise.measure}
				onchange={(changed) => runner.setValue(sets.length - 1, changed)}
			/>
		</div>
	{/if}

	{#snippet actions()}
		<!-- L'arrêt demandé ici s'enregistre d'abord. -->
		<SaveProblem {runner}>
			<Button variant="primary" size="lg" block loading={runner.saving} onclick={() => runner.go()}>
				Série suivante
			</Button>
		</SaveProblem>
	{/snippet}
</Screen>
