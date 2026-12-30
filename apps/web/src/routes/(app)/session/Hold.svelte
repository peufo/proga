<script lang="ts">
	import { formatValue } from '#lib/format/measures.js';
	import BigNumber from './BigNumber.svelte';
	import type { Work } from './runner.svelte.js';
	import { secondsUntil } from './text.js';

	// Une tenue chronométrée : mise en place, décompte, puis changement de côté.
	let { work, now }: { work: Exclude<Work, { stage: 'reps' }>; now: number } = $props();
</script>

{#if work.stage === 'switch'}
	<BigNumber value={formatValue(work.first, 'seconds')} label="Souffle, puis change de côté" />
{:else if now < work.startsAt}
	<BigNumber
		value={secondsUntil(work.startsAt, now)}
		label={work.first === null ? 'En place' : 'En place, l’autre côté'}
		tone="accent"
		timer
	/>
{:else}
	<BigNumber
		value={work.endsAt === null
			? Math.floor((now - work.startsAt) / 1000)
			: secondsUntil(work.endsAt, now)}
		label="Tiens"
		timer
	/>
{/if}
