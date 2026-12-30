<script lang="ts">
	import type { PageProps } from './$types';
	import Exercise from './Exercise.svelte';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.exercise.name} · Proga</title></svelte:head>

<!-- Une saisie gardée appartient à son exercice : d'une fiche à l'autre, tout repart de zéro. -->
{#key data.exercise.id}
	<Exercise {data} />
{/key}
