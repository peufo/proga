<script lang="ts">
	import { resolve } from '$app/paths';
	import StepRow from '#lib/components/step/StepRow.svelte';
	import StepScore from '#lib/components/step/StepScore.svelte';
	import { STATUS_LABELS, stepLabel } from '#lib/components/tree/labels.js';
	import type { HomeGoal } from '#lib/server/web/home.js';
	import GoalRow from './GoalRow.svelte';

	// Un objectif à atteindre et ses étapes en cours. Une étape mène à la fiche de son exercice.
	let { goal }: { goal: HomeGoal } = $props();

	const titleId = $props.id();
</script>

<section
	aria-labelledby={titleId}
	class="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface"
>
	<GoalRow {goal}>
		{#snippet title()}
			<h2 id={titleId} class="font-semibold">Objectif : {stepLabel(goal)}</h2>
		{/snippet}
	</GoalRow>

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
</section>
