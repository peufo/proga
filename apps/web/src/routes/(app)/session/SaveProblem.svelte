<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { ignoreLateTouches } from './late-touches.svelte.js';
	import type { SessionRunner } from './runner.svelte.js';
	import { UNREACHABLE } from './text.js';

	// L'envoi a échoué : ce qu'il reste à faire remplace le bouton de l'écran. Les séries restent
	// sur le téléphone tant qu'on ne les abandonne pas.
	let { runner, children }: { runner: SessionRunner; children?: Snippet } = $props();

	// Le reste de l'écran ne bouge pas : ses touchers comptent.
	const ignoreLateTouch = ignoreLateTouches(() => runner.problem);
</script>

<div class="contents" role="presentation" onclickcapture={ignoreLateTouch}>
	{#if runner.problem === 'offline'}
		<Notice tone="warn" title="Pas enregistré">
			{UNREACHABLE} Tes séries sont gardées sur ce téléphone.
			{#snippet actions()}
				<Button size="md" loading={runner.saving} onclick={() => runner.retry()}>Réessayer</Button>
			{/snippet}
		</Notice>
	{:else if runner.problem === 'signed-out'}
		<Notice tone="warn" title="Tu n’es plus connecté">
			Tes séries sont gardées sur ce téléphone. Reconnecte-toi pour les enregistrer.
			{#snippet actions()}
				<!-- La page demandée mène à la connexion, qui ramène ici. -->
				<Button size="md" onclick={() => location.reload()}>Se connecter</Button>
			{/snippet}
		</Notice>
	{:else if runner.problem === 'refused'}
		<Notice tone="danger" title="Impossible à enregistrer">
			Cet exercice n’est plus dans la banque, ou ce résultat a été supprimé.
			{#snippet actions()}
				<Button size="md" variant="danger" onclick={() => runner.discard()}>
					Abandonner ces séries
				</Button>
			{/snippet}
		</Notice>
	{:else}
		{@render children?.()}
	{/if}
</div>
