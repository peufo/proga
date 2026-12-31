<script lang="ts">
	import EquipmentChoice from '#lib/components/form/EquipmentChoice.svelte';
	import type { Equipment } from '#lib/server/catalog/schema.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { InstantChoice } from './instant-choice.svelte.js';
	import { chooseEquipment } from './settings.remote.js';

	// Matériel disponible par défaut, enregistré dès qu'on le touche.
	type Props = { options: readonly Equipment[]; saved: Equipment[]; labelledby: string };

	let { options, saved, labelledby }: Props = $props();

	let form = $state<HTMLFormElement>();
	const choice = new InstantChoice<Equipment[]>({
		request: () => form?.requestSubmit(),
		isPending: () => chooseEquipment.pending > 0
	});
	const shown = $derived(choice.wanted ?? saved);
</script>

<form
	{...chooseEquipment.enhance(({ submit }) => choice.send(submit))}
	bind:this={form}
	class="flex flex-col gap-3"
>
	{#each shown as id, index (id)}
		<input {...chooseEquipment.fields.equipment[index]?.as('hidden', id)} />
	{/each}
	<EquipmentChoice
		{options}
		available={shown}
		onchange={(available) => choice.choose(available)}
		{labelledby}
	/>
	{#if choice.failed}
		<Notice tone="danger" title="Matériel pas enregistré">Vérifie ta connexion et réessaie.</Notice>
	{/if}
</form>
