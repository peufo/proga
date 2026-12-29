<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import type { Movement } from './movement.js';
	import type { Player } from './player.js';

	// Un mouvement joué en boucle sur l'avatar. Le lecteur (three et l'avatar) n'est
	// téléchargé qu'au montage : une page qui n'affiche pas ce composant ne le charge pas.
	type Props = {
		movement: Movement;
		/** Nom de l'exercice, lu à la place de l'image. */
		label: string;
	};

	let { movement, label }: Props = $props();

	let player = $state.raw<Player>();
	let playing = $state(false);
	let unplayable = $state.raw<Movement>();
	const failed = $derived(unplayable === movement);

	function mount(canvas: HTMLCanvasElement) {
		const shown = movement;
		let mounted = true;

		async function load() {
			try {
				const { createPlayer } = await import('./player.js');
				const created = await createPlayer(canvas, shown);
				if (mounted) player = created;
				else created.dispose();
			} catch (error) {
				console.error(error);
				if (mounted) unplayable = shown;
			}
		}
		void load();

		return () => {
			mounted = false;
			player?.dispose();
			player = undefined;
			playing = false;
		};
	}

	function play() {
		player?.play();
		playing = true;
	}

	function pause() {
		player?.pause();
		playing = false;
	}

	// Mouvement réduit : une image fixe, à mi-mouvement (la position y est tenue), que l'on
	// peut toujours lancer soi-même.
	$effect(() => {
		if (!player) return;
		if (prefersReducedMotion.current) {
			pause();
			player.seek(player.duration / 2);
		} else {
			play();
		}
	});
</script>

{#if failed}
	<Notice tone="warn" title="L’animation n’a pas pu s’afficher">
		Recharge la page pour réessayer.
	</Notice>
{:else}
	<div class="relative overflow-hidden rounded-2xl bg-surface">
		{#key movement}
			<div role="img" aria-label="Animation : {label}">
				<canvas class="block aspect-square w-full" {@attach mount}></canvas>
			</div>
		{/key}
		{#if player}
			<Button
				class="absolute right-3 bottom-3"
				icon={playing ? 'pause' : 'play'}
				onclick={playing ? pause : play}
			>
				{playing ? 'Pause' : 'Lire'}
			</Button>
		{:else}
			<p class="absolute inset-0 flex items-center justify-center text-sm text-ink-3">
				Chargement…
			</p>
		{/if}
	</div>
{/if}
