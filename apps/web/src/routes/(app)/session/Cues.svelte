<script lang="ts">
	import type { ClassValue } from 'svelte/elements';

	// Points d'attention d'un exercice.
	let { cues, class: className }: { cues: string[]; class?: ClassValue } = $props();
</script>

<ul class={['flex list-disc flex-col gap-1.5 text-ink-2', className]}>
	{#each cues as cue (cue)}<li>{cue}</li>{/each}
</ul>
