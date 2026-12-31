<script lang="ts">
	import { page } from '$app/state';
	import AppShell from '#lib/components/AppShell.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const pathname = $derived(page.url.pathname);
	// La session occupe tout l'écran : pas d'onglet à toucher par mégarde en plein effort.
	const focus = $derived(pathname.startsWith('/session'));
	// L'arbre profite de toute la largeur d'un grand écran.
	const wide = $derived(pathname === '/tree');
</script>

<AppShell {pathname} {focus} {wide}>{@render children()}</AppShell>
