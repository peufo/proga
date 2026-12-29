<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import ExerciseAnimation from '#lib/components/animation/ExerciseAnimation.svelte';
	import type { Movement } from '#lib/components/animation/movement.js';
	import Button from '#lib/ui/Button.svelte';
	import handstand from './handstand.json';
	import lsit from './lsit.json';
	import pushup from './pushup.json';

	// Page d'essai, en attendant l'écran Exercices. Les mouvements sont des copies de
	// animation/movements/, à remplacer par la banque d'exercices.
	type Exercise = { label: string; movement: Movement };

	const first: Exercise = {
		label: 'L-sit',
		movement: {
			...lsit,
			// Les cales de `animation/poses.py`.
			blocks: [
				{ position: [0.05, 0.25, 0.1], size: [0.3, 0.15, 0.2] },
				{ position: [0.05, -0.25, 0.1], size: [0.3, 0.15, 0.2] }
			]
		}
	};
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
