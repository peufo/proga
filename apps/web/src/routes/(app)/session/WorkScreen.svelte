<script lang="ts">
	import { formatValue } from '#lib/format/measures.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import BigNumber from './BigNumber.svelte';
	import Screen from './Screen.svelte';
	import type { Draft } from './draft.js';
	import { setCount, targetOf, type SessionRunner } from './runner.svelte.js';
	import { reasonText, secondsUntil, unit } from './text.js';

	// Une série : la consigne avant la première, puis la tenue chronométrée ou les répétitions.
	let { runner, draft }: { runner: SessionRunner; draft: Draft } = $props();

	const { exercise, kind } = $derived(draft);
	const work = $derived(runner.work);
	const target = $derived(targetOf(draft));
	const timed = $derived(exercise.measure === 'seconds');

	const subtitle = $derived.by(() => {
		if (kind === 'situate') return 'Pour te situer';
		if (kind === 'trial') return `Essai à ${formatValue(exercise.criterion, exercise.measure)}`;
		return `Série ${draft.sets.length + 1} sur ${setCount(draft)}`;
	});
</script>

{#snippet instructions()}
	{#if kind === 'situate'}
		<p>
			{timed
				? 'Tiens aussi longtemps que tu gardes la bonne position. L’app part de là.'
				: 'Fais autant de répétitions propres que tu peux. L’app part de là.'}
		</p>
	{:else if kind === 'trial'}
		<p>
			Tu approches des {formatValue(exercise.criterion, exercise.measure)} qui franchissent l’étape. Tente-les
			d’abord, une fois. Manqué, rien ne change.
		</p>
	{:else if exercise.objective}
		<p class="text-center text-ink-2">{reasonText(exercise.objective, exercise.measure)}</p>
	{/if}
	<details class="rounded-2xl bg-surface p-4">
		<summary class="cursor-pointer font-medium">Points d’attention</summary>
		<ul class="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-ink-2">
			{#each exercise.cues as cue (cue)}<li>{cue}</li>{/each}
		</ul>
	</details>
{/snippet}

<Screen title={exercise.name} {subtitle}>
	{#if work?.stage === 'hold' && runner.now < work.startsAt}
		<BigNumber
			value={secondsUntil(work.startsAt, runner.now)}
			label={work.first === null ? 'En place' : 'En place, l’autre côté'}
			tone="accent"
			timer
		/>
	{:else if work?.stage === 'hold'}
		<BigNumber
			value={work.endsAt === null
				? Math.floor((runner.now - work.startsAt) / 1000)
				: secondsUntil(work.endsAt, runner.now)}
			label="Tiens"
			timer
		/>
	{:else if work?.stage === 'switch'}
		<BigNumber
			value={formatValue(work.first, exercise.measure)}
			label="Souffle, puis change de côté"
		/>
	{:else}
		{#if runner.message}<Notice icon="check">{runner.message}</Notice>{/if}
		{#if target === null}
			{@render instructions()}
		{:else}
			<BigNumber value={target} label={unit(target, exercise)} />
			{#if draft.phase === 'ready'}{@render instructions()}{/if}
		{/if}
	{/if}

	{#snippet actions()}
		{#if work?.stage === 'hold'}
			{@const settingUp = runner.now < work.startsAt}
			<Button
				variant={kind === 'situate' && !settingUp ? 'primary' : 'secondary'}
				size="lg"
				block
				onclick={() => runner.release()}
			>
				{#if settingUp}
					Annuler
				{:else}
					{kind === 'situate' ? 'J’ai fini' : 'J’ai lâché'}
				{/if}
			</Button>
		{:else if !timed}
			<Button variant="primary" size="lg" block onclick={() => runner.finishReps()}>
				Série faite
			</Button>
		{:else}
			<Button variant="primary" size="lg" block onclick={() => runner.go()}>
				{#if work?.stage === 'switch'}
					Démarrer l’autre côté
				{:else if kind === 'trial'}
					Tenter {formatValue(exercise.criterion, exercise.measure)}
				{:else}
					Démarrer
				{/if}
			</Button>
		{/if}
		{#if kind === 'trial' && !work}
			<Button variant="ghost" size="lg" block onclick={() => runner.refuseTrial()}>
				Faire mes séries
			</Button>
		{/if}
	{/snippet}
</Screen>
