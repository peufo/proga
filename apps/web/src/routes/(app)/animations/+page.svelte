<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import ExerciseAnimation from '#lib/components/animation/ExerciseAnimation.svelte';
	import type { Movement } from '#lib/components/animation/movement.js';
	import Button from '#lib/ui/Button.svelte';
	import handstand from '../../../../../../exercises/handstand/movement.json';
	import lsit from '../../../../../../exercises/l-sit/movement.json';
	import pushup from '../../../../../../exercises/push-up/movement.json';

	// Page d'essai, en attendant l'écran Exercices.
	type Exercise = { label: string; movement: Movement };

	const first: Exercise = { label: 'L-sit', movement: lsit };
	const exercises: Exercise[] = [
		first,
		{ label: 'Pompe', movement: pushup },
		{ label: 'Handstand', movement: handstand }
	];

	let selected = $state.raw(first);
</script>

<svelte:head><title>Animations · Proga</title></svelte:head>

<div class="flex flex-col gap-6 px-4 pb-12">
	<PageHeader title="Animations" back={{ href: resolve('settings'), label: 'Réglages' }} />

	<div class="flex flex-wrap gap-2" role="group" aria-label="Exercice">
		{#each exercises as exercise (exercise.label)}
			<Button
				variant={exercise === selected ? 'primary' : 'secondary'}
				aria-pressed={exercise === selected}
				onclick={() => (selected = exercise)}
			>
				{exercise.label}
			</Button>
		{/each}
	</div>

	<ExerciseAnimation movement={selected.movement} label={selected.label} />
</div>
