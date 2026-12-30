<script lang="ts">
	import { page } from '$app/state';
	import AppShell from '#lib/components/AppShell.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Tout ce qui n'est pas l'arbre s'empile sur l'accueil, réglages compris.
	const current = $derived(page.url.pathname.startsWith('/tree') ? 'tree' : 'home');
	// La session occupe tout l'écran : pas d'onglet à toucher par mégarde en plein effort.
	const focus = $derived(page.url.pathname.startsWith('/session'));
</script>

<AppShell {current} {focus}>{@render children()}</AppShell>
