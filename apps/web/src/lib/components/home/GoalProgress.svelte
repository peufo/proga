<script lang="ts">
	import { stepLabel } from '#lib/components/tree/labels.js';
	import type { HomeGoal } from '#lib/server/web/home.js';
	import Icon from '#lib/ui/Icon.svelte';
	import GoalRow from './GoalRow.svelte';
	import StepRow from './StepRow.svelte';

	// Un objectif à atteindre et, reliées à sa vignette, ses étapes en cours.
	let { goal }: { goal: HomeGoal } = $props();

	const titleId = $props.id();

	/** Sous le bord gauche de la vignette de l'objectif, juste avant celles des étapes. */
	const line = 'pointer-events-none absolute left-5.5 border-line-strong';
</script>

<section
	aria-labelledby={titleId}
	class="overflow-hidden rounded-2xl border border-line bg-surface pb-1.5"
>
	<div class="relative">
		<GoalRow {goal}>
			{#snippet title()}
				<h2 id={titleId}>
					<span class="sr-only">Objectif :</span>
					<Icon
						name="flag"
						size={16}
						class="mr-1.5 -ml-0.5 inline-block align-[-0.125rem] text-accent-text"
					/>{stepLabel(goal)}
				</h2>
			{/snippet}
		</GoalRow>
		<span class={[line, 'bottom-0 h-[calc(50%-1.875rem)] border-l']}></span>
	</div>

	<ul aria-label={goal.current.length > 1 ? 'Étapes en cours' : 'Étape en cours'}>
		{#each goal.current as step, index (step.id)}
			<li class="relative">
				<StepRow {step} />
				<span class={[line, 'top-0 h-1/2 w-2.5 rounded-bl-lg border-b border-l']}></span>
				{#if index < goal.current.length - 1}
					<span class={[line, 'inset-y-0 border-l']}></span>
				{/if}
			</li>
		{/each}
	</ul>
</section>
