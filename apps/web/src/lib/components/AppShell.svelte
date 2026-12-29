<script lang="ts">
	import type { Snippet } from 'svelte';

	// Cadre de l'application : une colonne à la largeur d'un téléphone, la même sur tous les
	// écrans. La barre d'onglets viendra avec le deuxième onglet (doc/story/sport.md).
	let { children }: { children: Snippet } = $props();
</script>

<div class="mx-auto min-h-dvh w-full max-w-120 border-line min-[30.0625rem]:border-x">
	{@render children()}
</div>
