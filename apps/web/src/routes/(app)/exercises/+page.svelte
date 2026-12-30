<script lang="ts">
	import { resolve } from '$app/paths';
	import ExerciseThumbnail from '#lib/components/animation/ExerciseThumbnail.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { DOMAIN_LABELS } from '#lib/format/domains.js';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Exercices · Proga</title></svelte:head>

<div class="flex flex-col gap-6 px-4 pb-10">
	<PageHeader title="Exercices">
		<p class="text-sm text-ink-2">En cas de douleur, arrête l’exercice.</p>
	</PageHeader>

	{#each data.groups as { domain, exercises } (domain)}
		<section class="flex flex-col gap-2" aria-labelledby="domain-{domain}">
			<h2 id="domain-{domain}" class="text-sm font-medium text-ink-2">{DOMAIN_LABELS[domain]}</h2>
			<ul class="divide-y divide-line overflow-hidden rounded-2xl bg-surface">
				{#each exercises as { id, name, thumbnail } (id)}
					<li>
						<a
							href={resolve(`exercises/${id}`)}
							class="flex items-center gap-3 py-1.5 pr-4 pl-3 font-medium transition-colors duration-150 hover:bg-hover"
						>
							<!-- Sans mouvement, la place reste vide : les noms restent alignés. -->
							<span class="size-14 shrink-0">
								{#if thumbnail}<ExerciseThumbnail {thumbnail} />{/if}
							</span>
							<span class="min-w-0 flex-1">{name}</span>
							<Icon name="chevron-right" size={18} class="text-ink-3" />
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>
