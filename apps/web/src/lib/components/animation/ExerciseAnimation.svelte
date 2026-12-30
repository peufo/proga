<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Avatar } from '#lib/server/domain/index.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { fetchAvatar, fetchMovement } from './files.js';
	import type { Player } from './player.js';

	// Un mouvement joué en boucle sur l'avatar. Le lecteur (three et l'avatar) n'est
	// téléchargé qu'au montage : une page qui n'affiche pas ce composant ne le charge pas.
	type Props = {
		/** Adresse du fichier de mouvement (`Exercise.movementUrl`). */
		movementUrl: string;
		/** Avatar choisi dans les réglages. */
		avatar: Avatar;
		/** Nom de l'exercice, lu à la place de l'image. */
		label: string;
	};

	let { movementUrl, avatar, label }: Props = $props();

	// Une prop change à chaque relecture de la page, même à valeur égale ; un `$derived`, non. Sans
	// lui, le lecteur se remonterait sur un canvas dont le contexte graphique est déjà rendu.
	const url = $derived(movementUrl);
	const body = $derived(avatar);
	const source = $derived(`${body} ${url}`);

	let player = $state.raw<Player>();
	/** Lecture demandée ; elle s'interrompt quand l'image sort de l'écran. */
	let playing = $state(false);
	let visible = $state(false);
	let failure = $state.raw<{ source: string; reason: 'unsupported' | 'broken' }>();
	const failed = $derived(failure?.source === source ? failure.reason : undefined);

	/** Essai sur un canvas à part, rendu aussitôt : inutile de télécharger ce qu'on ne jouera pas. */
	function hasWebGL(): boolean {
		const context = document.createElement('canvas').getContext('webgl2');
		context?.getExtension('WEBGL_lose_context')?.loseContext();
		return context !== null;
	}

	function mount(canvas: HTMLCanvasElement) {
		const current = source;
		const files = { movement: url, avatar: body };
		if (!hasWebGL()) {
			failure = { source: current, reason: 'unsupported' };
			return;
		}
		let mounted = true;

		async function load() {
			try {
				const [{ createPlayer }, movement, avatarFile] = await Promise.all([
					import('./player.js'),
					fetchMovement(files.movement),
					fetchAvatar(files.avatar)
				]);
				if (!mounted) return;
				const created = await createPlayer(canvas, movement, avatarFile);
				if (mounted) player = created;
				else created.dispose();
			} catch (error) {
				console.error(error);
				if (mounted) failure = { source: current, reason: 'broken' };
			}
		}
		void load();

		const observer = new IntersectionObserver((entries) => {
			visible = entries.at(-1)?.isIntersecting ?? false;
		});
		observer.observe(canvas);

		return () => {
			mounted = false;
			observer.disconnect();
			player?.dispose();
			player = undefined;
			playing = false;
			visible = false;
		};
	}

	// Mouvement réduit : une image fixe, à mi-mouvement (la position y est tenue), que l'on
	// peut toujours lancer soi-même.
	$effect(() => {
		if (!player) return;
		const still = prefersReducedMotion.current;
		if (still) player.seek(player.duration / 2);
		playing = !still;
	});

	$effect(() => {
		if (playing && visible) player?.play();
		else player?.pause();
	});
</script>

{#if failed === 'unsupported'}
	<Notice>Animation indisponible sur cet appareil.</Notice>
{:else if failed}
	<Notice tone="warn" title="L’animation n’a pas pu s’afficher">
		Recharge la page pour réessayer.
	</Notice>
{:else}
	<div class="relative overflow-hidden rounded-2xl bg-surface">
		{#key source}
			<div role="img" aria-label="Animation : {label}">
				<canvas class="block aspect-square w-full" {@attach mount}></canvas>
			</div>
		{/key}
		{#if player}
			<Button
				class="absolute right-3 bottom-3"
				icon={playing ? 'pause' : 'play'}
				onclick={() => (playing = !playing)}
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
