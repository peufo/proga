<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	// Option activée ou non d'un toucher : affichage, matériel. La coche ou le cercle la disent sans la
	// couleur, et sans changer la largeur : les pastilles voisines ne bougent pas.
	type Props = { pressed: boolean; onclick: () => void; children: Snippet };

	let { pressed, onclick, children }: Props = $props();
</script>

<button
	type="button"
	aria-pressed={pressed}
	{onclick}
	class={[
		// Zone de toucher plus haute que la pastille.
		'relative inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors duration-150 after:absolute after:inset-x-0 after:-inset-y-1',
		pressed
			? 'border-accent-text bg-accent-soft text-accent-text'
			: 'border-line-strong text-ink-2 hover:bg-hover'
	]}
>
	<Icon name={pressed ? 'check' : 'circle'} size={16} />
	{@render children()}
</button>
