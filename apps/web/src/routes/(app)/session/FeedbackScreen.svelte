<script lang="ts">
	import Button from '#lib/ui/Button.svelte';
	import SaveProblem from './SaveProblem.svelte';
	import Screen from './Screen.svelte';
	import ValueStepper from './ValueStepper.svelte';
	import type { Draft } from './draft.js';
	import { feedbackOf, isMissed, isPassed, type SessionRunner } from './runner.svelte.js';
	import { feedbackTexts, nextText, passedText } from './text.js';

	// Une fois par exercice, après la dernière série. L'exercice est déjà enregistré avec le
	// retour présélectionné : fermer ici ne perd rien.
	let { runner, draft }: { runner: SessionRunner; draft: Draft } = $props();

	const { exercise, sets, light } = $derived(draft);
	const feedback = $derived(feedbackOf(draft));
	const missed = $derived(isMissed(draft));
	const passed = $derived(isPassed(draft));
	const next = $derived(exercise.next?.[feedback]);
	const outcome = $derived.by(() => {
		if (passed) return passedText(exercise);
		if (light) return 'Jour léger : ton objectif ne bouge pas.';
		return next ? nextText(next, exercise.measure) : '';
	});
</script>

<Screen title={light || missed ? 'Exercice terminé' : 'C’était comment ?'} subtitle={exercise.name}>
	{#if !light && missed}
		<p>Une série est sous l’objectif : c’est noté «&nbsp;échec&nbsp;».</p>
	{:else if !light}
		<fieldset class="flex flex-col gap-2">
			<legend class="sr-only">C’était comment ?</legend>
			{#each feedbackTexts as { value, label, hint } (value)}
				<label
					class="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-line-strong bg-raised px-4 py-2 has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
				>
					<input
						type="radio"
						name="feedback"
						class="size-5 outline-none"
						checked={feedback === value}
						onchange={() => runner.chooseFeedback(value)}
					/>
					<span class="flex flex-col">
						<span class="font-medium">{label}</span>
						<span class="text-sm text-ink-2">{hint}</span>
					</span>
				</label>
			{/each}
		</fieldset>
	{/if}

	<p aria-live="polite" class="font-medium">{outcome}</p>

	<div class="flex flex-col gap-2 rounded-2xl bg-surface p-4">
		{#each sets as value, index (index)}
			<ValueStepper
				label="Série {index + 1}"
				{value}
				measure={exercise.measure}
				onchange={(changed) => runner.setValue(index, changed)}
			/>
		{/each}
	</div>
	{#snippet actions()}
		<SaveProblem {runner}>
			<Button
				variant="primary"
				size="lg"
				block
				loading={runner.saving}
				onclick={() => runner.next()}
			>
				Suivant
			</Button>
		</SaveProblem>
	{/snippet}
</Screen>
