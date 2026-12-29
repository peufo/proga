<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import SubmitButton from '#lib/components/form/SubmitButton.svelte';
	import { logout } from '#lib/remote/logout.remote.js';
	import Button from '#lib/ui/Button.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const link = 'text-accent-text underline';
</script>

<svelte:head><title>Réglages · Proga</title></svelte:head>

<div class="flex flex-col gap-6 px-4 pb-12">
	<PageHeader title="Réglages" back={{ href: '/', label: 'Aujourd’hui' }} />

	<section class="flex flex-col gap-4" aria-labelledby="account-title">
		<div class="flex flex-col gap-1">
			<h2 id="account-title" class="text-lg font-semibold text-ink">Compte</h2>
			<p class="text-sm text-ink-2">Connecté avec {data.user.email}.</p>
		</div>
		<form {...logout}>
			<SubmitButton remote={logout} icon="logout">Se déconnecter</SubmitButton>
		</form>
	</section>

	<section class="flex flex-col items-start gap-4" aria-labelledby="animations-title">
		<div class="flex flex-col gap-1">
			<h2 id="animations-title" class="text-lg font-semibold text-ink">Animations</h2>
			<p class="text-sm text-ink-2">Les mouvements déjà animés, en attendant l’écran Exercices.</p>
		</div>
		<Button href={resolve('animations')} icon="play">Voir les animations</Button>
	</section>

	<!-- Reprend src/lib/components/animation/LICENSE.md, qui accompagne l'avatar. -->
	<section class="flex flex-col gap-1" aria-labelledby="credits-title">
		<h2 id="credits-title" class="text-lg font-semibold text-ink">Crédits</h2>
		<div class="flex flex-col gap-2 text-sm text-ink-2">
			<p>
				L’avatar et les mouvements des animations sont dérivés d’<a
					class={link}
					href="https://github.com/Charleeh/ecorche"
				>
					Écorché
				</a>
				et diffusés sous licence
				<a
					class="{link} whitespace-nowrap"
					href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr"
				>
					CC BY-SA 4.0
				</a>.
			</p>
			<p lang="en">
				Écorché (github.com/Charleeh/ecorche), CC BY-SA 4.0. Based on BodyParts3D, © The Database
				Center for Life Science, CC BY 4.0, and Z-Anatomy by Gauthier Kervyn, CC BY-SA 4.0.
			</p>
			<p>
				Modifications&nbsp;: pièces regroupées, simplifiées et fondues en un seul corps lisse&nbsp;;
				bras écartés au repos&nbsp;; squelette d’animation et mouvements ajoutés&nbsp;; couleurs
				remplacées par une teinte unie.
			</p>
		</div>
	</section>
</div>
