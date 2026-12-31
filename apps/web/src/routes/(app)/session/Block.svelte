<script lang="ts">
	import type { Snippet } from 'svelte';

	// Un bloc de la session sur l'écran de départ, avec sa durée, absente s'il est infaisable.
	type Props = { title: string; minutes?: number; children: Snippet };

	let { title, minutes, children }: Props = $props();
</script>

<section class="flex flex-col gap-3">
	<div class="flex items-baseline justify-between gap-3">
		<h2 class="font-semibold">{title}</h2>
		{#if minutes !== undefined}
			<p class="shrink-0 text-sm text-ink-2 tabular-nums">{minutes}&nbsp;min</p>
		{/if}
	</div>
	{@render children()}
</section>
