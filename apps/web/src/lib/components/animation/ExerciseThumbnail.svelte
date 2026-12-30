<script lang="ts">
	import type { Thumbnail } from '#lib/server/catalog/schema.js';

	// Le bonhomme bâton en 2D, tiré du mouvement. Décoratif : le nom de l'exercice est à côté.
	let { thumbnail }: { thumbnail: Thumbnail } = $props();

	const [x, y, radius] = $derived(thumbnail.head);
	const TONES = {
		near: 'fill-none stroke-ink-2',
		far: 'fill-none stroke-level-1',
		block: 'fill-line-strong'
	};
</script>

<svg
	viewBox="0 0 100 100"
	class="size-full"
	stroke-width={thumbnail.line}
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#each thumbnail.parts as { tone, path }, index (index)}
		<path d={path} class={TONES[tone]} />
	{/each}
	<circle cx={x} cy={y} r={radius} class="fill-ink-2" />
</svg>
