<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatSets } from '#lib/format/measures.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Screen from './Screen.svelte';
	import TooHard from './TooHard.svelte';
	import type { SessionRunner } from './runner.svelte.js';
	import { overText, passedTodayText } from './text.js';

	// Fin de la session, ou rien à proposer aujourd'hui.
	let { runner }: { runner: SessionRunner } = $props();

	const { goal, exercises, done, tooHard } = $derived(runner.plan);
	const over = $derived(overText(runner.plan));
	const title = $derived(goal === 'open' && exercises.length > 0 ? 'Session arrêtée' : over.title);
	const announced = $derived(runner.message ?? passedTodayText(runner.plan));
</script>

<div class="flex flex-1 flex-col pt-9">
	<Screen {title}>
		{#if over.advice}<p class="text-ink-2">{over.advice}</p>{/if}
		{#if announced}<Notice icon="check">{announced}</Notice>{/if}
		{#if done.length > 0}
			<dl class="flex flex-col gap-3">
				{#each done as { name, measure, sets } (name)}
					<div class="flex flex-col gap-0.5 rounded-2xl bg-surface p-4">
						<dt class="font-semibold">{name}</dt>
						<dd class="text-ink-2 tabular-nums">
							{formatSets(sets, measure)}
						</dd>
					</div>
				{/each}
			</dl>
		{/if}
		<TooHard steps={tooHard} />

		{#snippet actions()}
			{#if goal !== 'open'}
				<Button variant="primary" size="lg" block href={resolve('tree')}>Ouvrir l’arbre</Button>
			{/if}
			<Button
				variant={goal === 'open' ? 'primary' : 'ghost'}
				size="lg"
				block
				href={resolve('/(app)')}
			>
				Accueil
			</Button>
		{/snippet}
	</Screen>
</div>
