<script lang="ts">
	import { page } from '$app/state';
	import AppShell from '#lib/components/AppShell.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Tout ce qui n'est pas l'arbre s'empile sur l'accueil, réglages compris.
	const current = $derived(page.url.pathname.startsWith('/tree') ? 'tree' : 'home');
</script>

<AppShell {current}>{@render children()}</AppShell>
