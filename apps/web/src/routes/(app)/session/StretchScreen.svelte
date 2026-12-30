<script lang="ts">
	import Button from '#lib/ui/Button.svelte';
	import BigNumber from './BigNumber.svelte';
	import Cues from './Cues.svelte';
	import Hold from './Hold.svelte';
	import SaveProblem from './SaveProblem.svelte';
	import Screen from './Screen.svelte';
	import type { StretchDraft } from './draft.js';
	import type { SessionRunner } from './runner.svelte.js';
	import { unit } from './text.js';

	// Un étirement : ses tenues l'une après l'autre, puis l'envoi, sans rien demander.
	let { runner, draft }: { runner: SessionRunner; draft: StretchDraft } = $props();

	const { exercise, count, sets } = $derived(draft);
	const work = $derived(runner.work);
	const over = $derived(draft.phase === 'feedback');
	const rank = $derived(Math.min(sets.length + 1, count));
</script>

<Screen title={exercise.name} subtitle={count > 1 ? `Tenue ${rank} sur ${count}` : undefined}>
	{#if over}
		<p class="text-ink-2">Étirement terminé.</p>
	{:else}
		{#if work && work.stage !== 'reps'}
			<Hold {work} now={runner.now} />
		{:else}
			<BigNumber value={exercise.hold} label={unit(exercise.hold, exercise)} />
		{/if}
		{#if work?.stage !== 'hold'}<Cues
				class="rounded-2xl bg-surface p-4 pl-9"
				cues={exercise.cues}
			/>{/if}
	{/if}

	{#snippet actions()}
		<SaveProblem {runner}>
			{#if over}
				<Button
					variant="primary"
					size="lg"
					block
					loading={runner.advancing || runner.saving}
					onclick={() => runner.next()}
				>
					Suivant
				</Button>
			{:else if work?.stage === 'hold'}
				<Button size="lg" block onclick={() => runner.release()}>
					{runner.now < work.startsAt ? 'Annuler' : 'J’ai lâché'}
				</Button>
			{:else}
				<Button variant="primary" size="lg" block onclick={() => runner.go()}>
					{work?.stage === 'switch' ? 'Démarrer l’autre côté' : 'Démarrer'}
				</Button>
			{/if}
		</SaveProblem>
	{/snippet}
</Screen>
