<script lang="ts">
	import ExerciseThumbnail from '#lib/components/animation/ExerciseThumbnail.svelte';
	import type { Thumbnail } from '#lib/server/catalog/schema.js';
	import Icon from '#lib/ui/Icon.svelte';

	// Illustration d'une étape : la miniature de son exercice ou, sans mouvement, le même bonhomme
	// partout. Le parent donne la taille ; `size` est celle de ce bonhomme.
	type Props = { thumbnail: Thumbnail | null; size: number; class?: string };

	let { thumbnail, size, class: className = '' }: Props = $props();
</script>

<span
	aria-hidden="true"
	class={['flex shrink-0 items-center justify-center bg-level-0/45 p-0.5 text-ink-3', className]}
>
	{#if thumbnail}
		<ExerciseThumbnail {thumbnail} />
	{:else}
		<Icon name="body" {size} />
	{/if}
</span>
