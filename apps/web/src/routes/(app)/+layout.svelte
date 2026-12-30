<script lang="ts">
	import { page } from '$app/state';
	import AppShell from '#lib/components/AppShell.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const pathname = $derived(page.url.pathname);
	// La session occupe tout l'écran : pas d'onglet à toucher par mégarde en plein effort.
	const focus = $derived(pathname.startsWith('/session'));
</script>

<AppShell {pathname} {focus}>{@render children()}</AppShell>
