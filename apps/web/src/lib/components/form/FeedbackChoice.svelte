<script lang="ts">
	import type { Feedback } from '#lib/server/domain/index.js';

	// Retour après la dernière série d'un exercice, dans la session et à la correction.
	type Props = {
		value: Feedback;
		onchange: (value: Feedback) => void;
		/** Dans un remote form : nom du champ. */
		name?: string;
		/** Affiche la question ; sinon, elle est seulement lue. */
		showLegend?: boolean;
	};

	let { value, onchange, name = 'feedback', showLegend = false }: Props = $props();

	const choices: { value: Feedback; label: string; hint: string }[] = [
		{ value: 'easy', label: 'Facile', hint: 'Il en restait beaucoup' },
		{ value: 'good', label: 'Bien dosé', hint: 'Dur, mais il en restait un peu' },
		{ value: 'failure', label: 'Échec', hint: 'Je ne pouvais plus' }
	];
</script>

<fieldset class="flex flex-col gap-2">
	<legend class={showLegend ? 'pb-2 text-sm font-medium' : 'sr-only'}>C’était comment ?</legend>
	{#each choices as choice (choice.value)}
		<label
			class="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-line-strong bg-raised px-4 py-2 has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
		>
			<input
				type="radio"
				{name}
				value={choice.value}
				class="size-5 outline-none"
				checked={choice.value === value}
				onchange={() => onchange(choice.value)}
			/>
			<span class="flex flex-col">
				<span class="font-medium">{choice.label}</span>
				<span class="text-sm text-ink-2">{choice.hint}</span>
			</span>
		</label>
	{/each}
</fieldset>
