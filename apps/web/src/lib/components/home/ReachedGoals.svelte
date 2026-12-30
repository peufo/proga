<script lang="ts">
	import { stepLabel } from '#lib/components/tree/labels.js';
	import type { HomeGoal } from '#lib/server/web/home.js';
	import GoalRow from './GoalRow.svelte';

	// Les objectifs atteints, tant qu'on ne les retire pas dans l'arbre.
	let { goals }: { goals: HomeGoal[] } = $props();
</script>

<section aria-labelledby="reached" class="flex flex-col gap-2">
	<h2 id="reached" class="text-lg font-semibold">Objectifs atteints</h2>
	<ul class="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
		{#each goals as goal (goal.id)}
			<li>
				<GoalRow {goal}>{#snippet title()}{stepLabel(goal)}{/snippet}</GoalRow>
			</li>
		{/each}
	</ul>
</section>
