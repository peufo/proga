<script lang="ts">
	import { stepScore, type ScoredStep } from '#lib/components/tree/labels.js';

	// « 11/20 s » : la meilleure série sur la cible. Un lecteur d'écran entend « 11 sur 20 s ».
	let { step }: { step: ScoredStep } = $props();
</script>

<span class="whitespace-nowrap tabular-nums">
	<span aria-hidden="true">{stepScore(step)}</span>
	<span class="sr-only">{stepScore(step, ' sur ')}</span>
</span>
