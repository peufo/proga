<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Thumbnail } from '#lib/server/catalog/schema.js';
	import Icon from '#lib/ui/Icon.svelte';
	import StepArt from './StepArt.svelte';
	import StepTrack from './StepTrack.svelte';

	// Format compact d'une étape, ou de l'objectif : l'illustration, le nom, la barre, puis l'état à
	// gauche et la valeur à droite. Toute la ligne mène au détail.
	type Props = {
		href: string;
		thumbnail: Thumbnail | null;
		/** Cases de la barre (`StepTrack`). */
		parts: readonly number[];
		title: Snippet;
		status: Snippet;
		value: Snippet;
	};

	let { href, thumbnail, parts, title, status, value }: Props = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- le parent passe un chemin résolu -->
<a
	{href}
	class="flex items-center gap-3.5 p-3 transition-colors duration-150 hover:bg-hover focus-visible:-outline-offset-2"
>
	<StepArt {thumbnail} size={32} class="size-15 rounded-xl" />
	<div class="flex min-w-0 flex-1 flex-col gap-1.5">
		<div class="flex items-start justify-between gap-2">
			<div class="min-w-0 font-medium">{@render title()}</div>
			<Icon name="chevron-right" size={18} class="mt-0.75 text-ink-3" />
		</div>
		<StepTrack {parts} />
		<div class="flex justify-between gap-3 text-sm tabular-nums">
			<span class="text-ink-2">{@render status()}</span>
			<span class="font-semibold">{@render value()}</span>
		</div>
	</div>
</a>
