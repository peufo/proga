<script lang="ts">
	import type { ClassValue } from 'svelte/elements';

	// Barre d'avancement d'une étape, en encre neutre. Celle d'un chemin est `PathTrack`. Le texte à côté
	// dit la même chose. Le parent donne la hauteur.
	type Props = {
		/** Part remplie, de 0 à 1. */
		progress: number;
		class: ClassValue;
	};

	let { progress, class: className }: Props = $props();
</script>

<span aria-hidden="true" class={['block overflow-hidden rounded-full bg-level-0', className]}>
	<span class="block h-full rounded-[inherit] bg-level-3" style:width="{100 * progress}%"></span>
</span>
