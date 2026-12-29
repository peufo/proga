<script lang="ts">
	import type { Snippet } from 'svelte';

	// Boutons de l'écran, toujours visibles en bas.
	let { children }: { children: Snippet } = $props();
</script>

<div
	class="sticky bottom-0 -mx-4 flex flex-col gap-2 bg-canvas px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
>
	{@render children()}
</div>
