<script lang="ts">
	// Barre d'avancement, en encre neutre : une seule case pour une étape, une par étape pour un
	// chemin. Le texte à côté dit la même chose.
	type Props = {
		/** Part remplie de chaque case, de 0 à 1. */
		parts: readonly number[];
		class?: string;
	};

	let { parts, class: className = 'h-1.5' }: Props = $props();
</script>

<span aria-hidden="true" class={['flex gap-0.75', className]}>
	{#each parts as part, index (index)}
		<span class="flex-1 overflow-hidden rounded-full bg-level-0">
			<span class="block h-full rounded-full bg-level-3" style:width="{100 * Math.min(1, part)}%"
			></span>
		</span>
	{/each}
</span>
