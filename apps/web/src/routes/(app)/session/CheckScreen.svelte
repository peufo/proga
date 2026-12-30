<script lang="ts">
	import Button from '#lib/ui/Button.svelte';
	import SaveProblem from './SaveProblem.svelte';
	import Screen from './Screen.svelte';
	import ValueStepper from '#lib/components/form/ValueStepper.svelte';
	import type { ExerciseDraft } from './draft.js';
	import type { SessionRunner } from './runner.svelte.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { formatValue } from '#lib/format/measures.js';
	import { formatDay } from '#lib/format/dates.js';

	// Série d'ouverture à confirmer : l'app en tire l'objectif, ou franchit l'étape.
	let { runner, draft }: { runner: SessionRunner; draft: ExerciseDraft } = $props();

	const { exercise, kind } = $derived(draft);
	const value = $derived(draft.sets[0] ?? null);
	const timed = $derived(exercise.measure === 'seconds');
	const criterion = $derived(formatValue(exercise.criterion, exercise.measure));
	const title = $derived.by(() => {
		if (value === null) return 'Combien de répétitions ?';
		return `${timed ? 'Tenu' : 'Fait'} ${formatValue(value, exercise.measure)} ?`;
	});
	const consequence = $derived.by(() => {
		if (value === null) return exercise.oneSided ? 'Compte le côté le plus faible.' : '';
		if (value >= exercise.criterion) return `Le critère est ${criterion} : l’étape sera franchie.`;
		if (kind === 'trial') return `Pas encore ${criterion}. Rien ne change, place aux séries.`;
		return 'Corrige si le chrono s’est arrêté trop tard.';
	});
</script>

<Screen {title} subtitle={exercise.name}>
	{#if draft.date !== runner.plan.today}
		<Notice>Ta série du {formatDay(draft.date)} attend ta confirmation.</Notice>
	{/if}
	<div class="rounded-2xl bg-surface p-4">
		<ValueStepper
			label="Ta série"
			{value}
			measure={exercise.measure}
			onchange={(changed) => runner.setValue(0, changed)}
		/>
	</div>
	<p class="text-ink-2">{consequence}</p>
	{#snippet actions()}
		<SaveProblem {runner}>
			<Button
				variant="primary"
				size="lg"
				block
				disabled={value === null}
				loading={runner.saving}
				onclick={() => runner.next()}
			>
				Continuer
			</Button>
		</SaveProblem>
	{/snippet}
</Screen>
