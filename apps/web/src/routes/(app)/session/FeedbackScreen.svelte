<script lang="ts">
	import Button from '#lib/ui/Button.svelte';
	import SaveProblem from './SaveProblem.svelte';
	import Screen from './Screen.svelte';
	import FeedbackChoice from '#lib/components/form/FeedbackChoice.svelte';
	import ValueStepper from '#lib/components/form/ValueStepper.svelte';
	import type { ExerciseDraft } from './draft.js';
	import { feedbackOf, isMissed, isPassed, type SessionRunner } from './runner.svelte.js';
	import { nextText, passedText } from './text.js';

	// Une fois par exercice, après la dernière série. L'exercice est déjà enregistré avec le
	// retour présélectionné : fermer ici ne perd rien.
	let { runner, draft }: { runner: SessionRunner; draft: ExerciseDraft } = $props();

	const { exercise, sets, light } = $derived(draft);
	const feedback = $derived(feedbackOf(draft));
	const missed = $derived(isMissed(draft));
	const passed = $derived(isPassed(draft));
	const next = $derived(exercise.next?.[feedback]);
	// Le retour s'envoie sans retenir « Suivant » ; les séries, si : la suite vient avec la réponse.
	const waiting = $derived(runner.advancing || (runner.saving && !draft.sent));
	const outcome = $derived.by(() => {
		if (passed) return passedText(exercise);
		if (light) return 'Session légère : ton objectif ne bouge pas.';
		return next ? nextText(next, exercise.measure) : '';
	});
</script>

<Screen title={light || missed ? 'Exercice terminé' : 'C’était comment ?'} subtitle={exercise.name}>
	{#if !light && missed}
		<p>Une série est sous l’objectif : c’est noté «&nbsp;échec&nbsp;».</p>
	{:else if !light}
		<FeedbackChoice value={feedback} onchange={(value) => runner.chooseFeedback(value)} />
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
			<Button variant="primary" size="lg" block loading={waiting} onclick={() => runner.next()}>
				Suivant
			</Button>
		</SaveProblem>
	{/snippet}
</Screen>
