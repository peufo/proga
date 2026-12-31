<script lang="ts">
	import type { PathPart } from '#lib/server/web/path-bar.js';
	import StepTrack from './StepTrack.svelte';

	// Barre d'un chemin : une case par étape, les parallèles empilées. 4 px entre deux exercices ; 2 px et
	// des bords droits entre deux paliers du même. Le texte à côté dit la même chose.
	let { parts }: { parts: readonly PathPart[] } = $props();

	const columns = $derived(Math.max(...parts.map(({ to }) => to)) - 1);
</script>

<span
	aria-hidden="true"
	class="grid gap-x-0.5 gap-y-0.75"
	style:grid-template-columns="repeat({columns}, minmax(0, 1fr))"
>
	{#each parts as { id, from, to, lane, progress, joinsPrevious, joinsNext } (id)}
		<span
			data-step={id}
			class={[!joinsNext && to <= columns && 'mr-0.5']}
			style:grid-area="{lane} / {from} / auto / {to}"
		>
			<StepTrack
				{progress}
				class={['h-1.5', joinsPrevious && 'rounded-l-[1px]', joinsNext && 'rounded-r-[1px]']}
			/>
		</span>
	{/each}
</span>
