<script lang="ts">
	import { resolve } from '$app/paths';
	import StepArt from '#lib/components/step/StepArt.svelte';
	import StepScore from '#lib/components/step/StepScore.svelte';
	import StepTrack from '#lib/components/step/StepTrack.svelte';
	import type { HomeGoal } from '#lib/server/web/home.js';
	import Icon from '#lib/ui/Icon.svelte';

	// Une étape en cours, sous son objectif : l'illustration, un peu en retrait, le nom, puis la barre
	// et sa valeur. Mène à la fiche de son exercice.
	let { step }: { step: HomeGoal['current'][number] } = $props();
</script>

<a
	href={resolve(`exercises/${step.exerciseId}`)}
	class="flex items-center gap-2.5 py-2 pr-3 pl-9 transition-colors duration-150 hover:bg-hover focus-visible:-outline-offset-2"
>
	<StepArt thumbnail={step.thumbnail} size={24} class="size-10 rounded-lg" />
	<div class="flex min-w-0 flex-1 flex-col gap-1">
		<div class="flex items-start justify-between gap-2">
			<span class="min-w-0 text-[0.9375rem] leading-5 font-medium">{step.name}</span>
			<Icon name="chevron-right" size={18} class="mt-px text-ink-3" />
		</div>
		<div class="flex items-center gap-3 text-sm font-semibold">
			<StepTrack progress={step.progress} class="h-1.5 flex-1" />
			<StepScore step={{ ...step, status: 'current' }} />
		</div>
	</div>
</a>
