<script lang="ts">
	import type { ResolvedPathname } from '$app/types';
	import Icon, { type IconName } from './Icon.svelte';

	// Action d'en-tête réduite à son icône : 44 px à toucher, l'icône alignée sur la marge.
	type Props = { href: ResolvedPathname; icon: IconName; label: string };

	let { href, icon, label }: Props = $props();
</script>

<a
	{href}
	aria-label={label}
	class="-mr-2.5 flex size-11 items-center justify-center rounded-full text-ink-2 transition-colors duration-150 hover:bg-hover hover:text-ink"
>
	<Icon name={icon} size={22} />
</a>
