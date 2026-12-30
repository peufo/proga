<script lang="ts">
	import { resolve } from '$app/paths';
	import StepRow from '#lib/components/step/StepRow.svelte';
	import StepScore from '#lib/components/step/StepScore.svelte';
	import { STATUS_LABELS, stepLabel } from '#lib/components/tree/labels.js';
	import type { HomeGoal } from '#lib/server/web/home.js';

	// Où en est le chemin vers l'objectif, et les étapes en cours. L'objectif mène à l'arbre, une
	// étape à la fiche de son exercice.
	let { goal }: { goal: HomeGoal } = $props();

	const titleId = $props.id();
</script>

<section
	aria-labelledby={titleId}
	class="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface"
>
	<StepRow href={resolve('tree')} thumbnail={goal.thumbnail} parts={goal.parts}>
		{#snippet title()}
			<h2 id={titleId} class="font-semibold">Objectif : {stepLabel(goal)}</h2>
		{/snippet}
		{#snippet status()}
			{goal.passed}/{goal.total}
			{goal.passed > 1 ? 'étapes franchies' : 'étape franchie'}
		{/snippet}
		{#snippet value()}{goal.percent}&nbsp;%{/snippet}
	</StepRow>

	{#if goal.current.length > 0}
		<ul
			aria-label={goal.current.length > 1 ? 'Étapes en cours' : 'Étape en cours'}
			class="divide-y divide-line"
		>
			{#each goal.current as step (step.id)}
				<li>
					<StepRow
						href={resolve(`exercises/${step.exerciseId}`)}
						thumbnail={step.thumbnail}
						parts={[step.best / step.criterion]}
					>
						{#snippet title()}{step.name}{/snippet}
						{#snippet status()}
							<span class="font-medium text-accent-text">{STATUS_LABELS.current}</span>
						{/snippet}
						{#snippet value()}<StepScore step={{ ...step, status: 'current' }} />{/snippet}
					</StepRow>
				</li>
			{/each}
		</ul>
	{/if}
</section>
