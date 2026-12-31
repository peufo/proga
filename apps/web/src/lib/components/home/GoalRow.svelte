<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import PathTrack from '#lib/components/step/PathTrack.svelte';
	import StepArt from '#lib/components/step/StepArt.svelte';
	import type { HomeGoal } from '#lib/server/web/home.js';
	import Icon from '#lib/ui/Icon.svelte';

	// Où en est le chemin vers un objectif, atteint ou non. Mène à l'arbre.
	let { goal, title }: { goal: HomeGoal; title: Snippet } = $props();
</script>

<a
	href={resolve('tree')}
	class="flex items-center gap-3.5 p-3 transition-colors duration-150 hover:bg-hover focus-visible:-outline-offset-2"
>
	<StepArt thumbnail={goal.thumbnail} size={32} class="size-15 rounded-xl" />
	<div class="flex min-w-0 flex-1 flex-col gap-1.5">
		<div class="flex items-start justify-between gap-2">
			<div class="min-w-0 text-lg font-semibold">{@render title()}</div>
			<Icon name="chevron-right" size={18} class="mt-1 text-ink-3" />
		</div>
		<PathTrack parts={goal.parts} />
		<div class="flex justify-between gap-3 text-sm tabular-nums">
			<span class="text-ink-2">
				{goal.passed}/{goal.total}
				{goal.passed > 1 ? 'étapes franchies' : 'étape franchie'}
			</span>
			<span class="font-semibold">{goal.percent}&nbsp;%</span>
		</div>
	</div>
</a>
