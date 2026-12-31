<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import Icon from '#lib/ui/Icon.svelte';

	// Cadre de l'application : une colonne à la largeur d'un téléphone, sauf pour un écran large
	// (`wide`), et une barre d'onglets au pouce. Chaque onglet a son écran racine ; les autres
	// écrans s'empilent dessus, avec un retour en haut. En plein écran (`focus`), la barre s'efface.
	// `--tab-bar-height` sert aux écrans qui remplissent la hauteur restante.
	type Props = {
		/** Adresse de l'écran affiché : elle donne l'onglet courant. */
		pathname: string;
		focus?: boolean;
		/** L'écran prend toute la largeur de la fenêtre ; les onglets gardent leur place. */
		wide?: boolean;
		children: Snippet;
	};

	let { pathname, focus = false, wide = false, children }: Props = $props();

	const tabs = [
		{ label: 'Accueil', icon: 'home', root: '/', href: resolve('/(app)') },
		{ label: 'Progression', icon: 'tree', root: '/tree', href: resolve('tree') },
		{ label: 'Exercices', icon: 'body', root: '/exercises', href: resolve('exercises') },
		{ label: 'Réglages', icon: 'settings', root: '/settings', href: resolve('settings') }
	] as const;

	// Un écran hors des autres onglets s'empile sur l'accueil. `root` et non `href`, que `resolve` rend
	// relatif pendant le rendu serveur.
	const current = $derived(
		tabs.find(({ root }) => pathname === root || pathname.startsWith(`${root}/`)) ?? tabs[0]
	);

	const column = $derived(!wide && 'mx-auto max-w-120 border-line min-[30.0625rem]:border-x');
</script>

<div
	class={[
		'min-h-dvh w-full',
		column,
		wide && 'pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]'
	]}
	style:--tab-bar-height={focus ? '0px' : 'calc(4rem + env(safe-area-inset-bottom))'}
>
	<div class="flex min-w-0 flex-col pb-(--tab-bar-height)">
		{@render children()}
	</div>

	{#if !focus}
		<nav
			aria-label="Navigation principale"
			class={[
				'fixed inset-x-0 bottom-0 z-20 h-(--tab-bar-height) border-t border-line bg-canvas/85 backdrop-blur-xl backdrop-saturate-150',
				column
			]}
		>
			<ul class="mx-auto grid h-[calc(4rem-1px)] max-w-120 auto-cols-fr grid-flow-col">
				{#each tabs as tab (tab.href)}
					<li>
						<a
							href={tab.href}
							aria-current={tab === current ? 'page' : undefined}
							class={[
								'flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors duration-150',
								tab === current ? 'text-accent-text' : 'text-ink-3 hover:text-ink'
							]}
						>
							<Icon name={tab.icon} size={22} />
							{tab.label}
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	{/if}
</div>
