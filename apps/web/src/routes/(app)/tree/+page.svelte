<script lang="ts">
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { stepLabel } from '#lib/components/tree/labels.js';
	import TreeGrid from '#lib/components/tree/TreeGrid.svelte';
	import type { TreeStep, TreeView } from '#lib/server/web/tree.js';
	import type { PageProps } from './$types';
	import StepSheet from './StepSheet.svelte';

	let { data }: PageProps = $props();

	const goal = $derived(data.tree.steps.find(({ id }) => id === data.tree.goalId));

	// Un nouvel objet à chaque ouverture : la feuille repart de zéro, même sur la même étape.
	let opened = $state.raw<{ step: TreeStep; tree: TreeView }>();
</script>

<svelte:head><title>Arbre · Proga</title></svelte:head>

<!-- L'écran tient dans la hauteur visible : seule la grille défile. -->
<div class="flex h-[calc(100dvh-var(--tab-bar-height))] flex-col">
	<div class="px-4 pb-3">
		<PageHeader title="Arbre">
			<p class="text-sm text-ink-2">
				{goal
					? `Objectif\u00a0: ${stepLabel(goal)}`
					: 'Touche une étape pour choisir ton objectif.'}
			</p>
		</PageHeader>
	</div>
	<TreeGrid tree={data.tree} onselect={(step) => (opened = { step, tree: data.tree })} />
</div>

{#if opened}
	{#key opened}<StepSheet {...opened} />{/key}
{/if}
