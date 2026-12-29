<script lang="ts">
	import type { Snippet } from 'svelte';
	import ActionBar from './ActionBar.svelte';

	// Un écran du déroulé : une chose à faire, et son bouton en bas, à portée du pouce.
	type Props = {
		title: string;
		/** Ligne discrète sous le titre : où l'on en est. */
		subtitle?: string;
		children: Snippet;
		actions?: Snippet;
	};

	let { title, subtitle, children, actions }: Props = $props();

	// Le bouton touché a disparu avec l'écran d'avant : sans cela, un lecteur d'écran
	// repartirait du haut de la page sans rien annoncer.
	function takeFocus(heading: HTMLElement) {
		if (document.activeElement === document.body) heading.focus({ preventScroll: true });
	}
</script>

<div class="flex flex-1 flex-col gap-6">
	<div class="flex flex-col gap-0.5">
		<h1 tabindex="-1" {@attach takeFocus} class="text-xl font-semibold tracking-tight outline-none">
			{title}
		</h1>
		{#if subtitle}<p class="text-ink-2">{subtitle}</p>{/if}
	</div>
	<div class="flex flex-1 flex-col gap-6">{@render children()}</div>
	{#if actions}
		<ActionBar>{@render actions()}</ActionBar>
	{/if}
</div>
