<script lang="ts">
	// Points d'attention d'un étirement ou d'un mouvement d'échauffement : ouverts, faute d'animation.
	let { cues }: { cues: string[] } = $props();
</script>

<ul class="flex list-disc flex-col gap-1.5 rounded-2xl bg-surface p-4 pl-9 text-ink-2">
	{#each cues as cue (cue)}<li>{cue}</li>{/each}
</ul>
