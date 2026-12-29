<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatToday } from '#lib/format/dates.js';
	import IconLink from '#lib/ui/IconLink.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Aujourd’hui · Proga</title></svelte:head>

<div class="flex flex-col gap-8 px-4 pb-10">
	<PageHeader title="Aujourd’hui">
		{#snippet actions()}
			<IconLink href={resolve('settings')} icon="settings" label="Réglages et compte" />
		{/snippet}
		<p class="text-sm text-ink-2">{formatToday(data.now)}</p>
	</PageHeader>

	<div class="flex flex-col gap-1.5">
		<p class="text-lg font-semibold">Pas encore de séance</p>
		<p class="text-ink-2">Ton arbre d’exercices et tes séances arriveront ici.</p>
	</div>
</div>
