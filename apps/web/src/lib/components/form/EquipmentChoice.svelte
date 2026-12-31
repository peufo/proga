<script lang="ts">
	import { EQUIPMENT_LABELS } from '#lib/format/equipment.js';
	import type { Equipment } from '#lib/server/catalog/schema.js';
	import ToggleChip from '#lib/ui/ToggleChip.svelte';

	// Matériel disponible : le réglage du compte, ou l'ajustement du jour.
	type Props = {
		/** Tout ce que la banque connaît, dans l'ordre d'affichage. */
		options: readonly Equipment[];
		available: readonly Equipment[];
		onchange: (available: Equipment[]) => void;
		/** Identifiant du titre. */
		labelledby: string;
	};

	let { options, available, onchange, labelledby }: Props = $props();

	const toggle = (id: Equipment) =>
		onchange(options.filter((each) => available.includes(each) !== (each === id)));
</script>

<div class="flex flex-wrap gap-2" role="group" aria-labelledby={labelledby}>
	{#each options as id (id)}
		<ToggleChip pressed={available.includes(id)} onclick={() => toggle(id)}>
			<span class="inline-block first-letter:uppercase">{EQUIPMENT_LABELS[id]}</span>
		</ToggleChip>
	{/each}
</div>
