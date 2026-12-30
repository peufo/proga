<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/PageHeader.svelte';

	const link = 'text-accent-text underline';
</script>

<svelte:head><title>Crédits · Proga</title></svelte:head>

<!-- Reprend src/lib/components/animation/LICENSE.md, qui accompagne les avatars. -->
<div class="flex flex-col gap-6 px-4 pb-12">
	<PageHeader title="Crédits" back={{ href: resolve('settings'), label: 'Réglages' }} />

	<div class="flex flex-col gap-4">
		<p>
			L’avatar anatomique, le squelette commun et les mouvements sont dérivés d’<a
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
		<p>
			Les autres avatars ont des formes originales, sur le même squelette et sous la même licence.
		</p>
	</div>
</div>
