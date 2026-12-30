<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatValue } from '#lib/format/measures.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Screen from './Screen.svelte';
	import TooHard from './TooHard.svelte';
	import type { SessionRunner } from './runner.svelte.js';

	// Fin de la session, ou rien à proposer aujourd'hui.
	let { runner }: { runner: SessionRunner } = $props();

	const { goal, exercises, done, tooHard, passed } = $derived(runner.plan);
	const title = $derived.by(() => {
		if (goal === 'missing') return 'Choisis d’abord une étape à viser';
		if (goal === 'passed') return 'Objectif atteint';
		if (exercises.length > 0) return 'Session arrêtée';
		return done.length > 0 ? 'C’est fait pour aujourd’hui' : 'Rien à faire aujourd’hui';
	});
	const announced = $derived(
		runner.message ??
			(passed.length > 0
				? `Franchi aujourd’hui : ${passed.map(({ name, criterion, measure }) => `${name}, ${formatValue(criterion, measure)}`).join(' · ')}.`
				: null)
	);
</script>

<div class="flex flex-1 flex-col pt-9">
	<Screen {title}>
		{#if goal === 'missing'}
			<p class="text-ink-2">La session propose les étapes qui y mènent.</p>
		{:else if goal === 'passed'}
			<p class="text-ink-2">Choisis une nouvelle étape à viser pour continuer.</p>
		{/if}
		{#if announced}<Notice icon="check">{announced}</Notice>{/if}
		{#if done.length > 0}
			<dl class="flex flex-col gap-3">
				{#each done as { name, measure, sets } (name)}
					<div class="flex flex-col gap-0.5 rounded-2xl bg-surface p-4">
						<dt class="font-semibold">{name}</dt>
						<dd class="text-ink-2 tabular-nums">
							{sets.map((value) => formatValue(value, measure)).join(' · ')}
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
