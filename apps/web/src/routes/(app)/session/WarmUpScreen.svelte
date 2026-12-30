<script lang="ts">
	import Button from '#lib/ui/Button.svelte';
	import BigNumber from './BigNumber.svelte';
	import Cues from './Cues.svelte';
	import Screen from './Screen.svelte';
	import { halfOf, type SessionRunner } from './runner.svelte.js';
	import { clock, restText, secondsUntil } from './text.js';

	// Un mouvement de l'échauffement. Le suivant part tout seul, et rien n'est noté.
	let { runner }: { runner: SessionRunner } = $props();

	const current = $derived(runner.warmUpMove);
	const time = $derived(runner.warmUp?.time);
	const label = $derived.by(() => {
		if (!current?.move.oneSided || !time) return 'Continue';
		return runner.now < halfOf(time) ? 'Premier côté' : 'Change de côté';
	});
</script>

{#if current}
	{@const { move, isLast } = current}
	<Screen title={move.name} subtitle={restText(move.seconds)}>
		{#if time && runner.now < time.startsAt}
			<BigNumber
				value={secondsUntil(time.startsAt, runner.now)}
				label="En place"
				tone="accent"
				timer
			/>
		{:else if time}
			<BigNumber value={clock(secondsUntil(time.endsAt, runner.now))} {label} timer />
		{/if}
		<Cues class="rounded-2xl bg-surface p-4 pl-9" cues={move.cues} />

		{#snippet actions()}
			{#if !time}
				<Button variant="primary" size="lg" block onclick={() => runner.resumeWarmUp()}>
					Reprendre
				</Button>
			{:else if !isLast}
				<Button size="lg" block onclick={() => runner.nextMove()}>Mouvement suivant</Button>
			{/if}
			<Button variant="ghost" size="lg" block onclick={() => runner.skipWarmUp()}>
				Passer l’échauffement
			</Button>
		{/snippet}
	</Screen>
{/if}
