<script lang="ts">
	import type { TooHardStep } from '#lib/server/domain/index.js';
	import Notice from '#lib/ui/Notice.svelte';

	// Étapes ratées deux sessions de suite, qui restent proposées.
	let { steps }: { steps: TooHardStep[] } = $props();
</script>

{#each steps as { name, previous } (name)}
	<Notice title="{name} : trop dur pour l’instant">
		Deux sessions de suite à 0.
		{#if previous.length > 0}Retravaille aussi {previous.join(' et ')}.{/if}
		L’exercice reste proposé, en commençant par te situer.
	</Notice>
{/each}
