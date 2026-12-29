<script lang="ts">
	import type { TooHardStep } from '#lib/server/domain/index.js';
	import Notice from '#lib/ui/Notice.svelte';
	import { formatDay } from '#lib/format/dates.js';

	// Étapes mises de côté, au lieu de proposer sans fin une série à 1.
	let { steps }: { steps: TooHardStep[] } = $props();
</script>

{#each steps as { name, previous, until } (name)}
	<Notice title="{name} : trop dur pour l’instant">
		Deux sessions à 0. {#if previous.length > 0}Retravaille {previous.join(' et ')}.{/if}
		L’app te le reproposera le {formatDay(until)}.
	</Notice>
{/each}
