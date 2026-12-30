<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import StepRow from '#lib/components/step/StepRow.svelte';
	import type { HomeGoal } from '#lib/server/web/home.js';

	// Où en est le chemin vers un objectif, atteint ou non. Mène à l'arbre.
	let { goal, title }: { goal: HomeGoal; title: Snippet } = $props();
</script>

<StepRow href={resolve('tree')} thumbnail={goal.thumbnail} parts={goal.parts} {title}>
	{#snippet status()}
		{goal.passed}/{goal.total}
		{goal.passed > 1 ? 'étapes franchies' : 'étape franchie'}
	{/snippet}
	{#snippet value()}{goal.percent}&nbsp;%{/snippet}
</StepRow>
