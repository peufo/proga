<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';

	// Emplacement de l'illustration d'un exercice : le même bonhomme partout, en attendant les
	// vraies, tirées des mouvements. Le parent donne la taille.
	type Props = { size: number; class?: string };

	let { size, class: className = '' }: Props = $props();
</script>

<span
	aria-hidden="true"
	class={['flex shrink-0 items-center justify-center bg-level-0/45 text-ink-3', className]}
>
	<Icon name="body" {size} />
</span>
