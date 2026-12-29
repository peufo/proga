<script lang="ts">
	import { onMount } from 'svelte';
	import { DOMAIN_LABELS } from '#lib/format/domains.js';
	import { formatValue } from '#lib/format/measures.js';
	import type { TreeStep, TreeView } from '#lib/server/web/tree.js';
	import Icon from '#lib/ui/Icon.svelte';
	import {
		CARD,
		categoryHeight,
		columnLeft,
		HEADING_HEIGHT,
		LEVELS_HEIGHT,
		MARGIN,
		rem,
		rowTops
	} from './geometry';
	import { STATUS_LABELS } from './labels';
	import { linkPath, routeLinks } from './links';

	// L'arbre en grille : les catégories de haut en bas, plus difficile vers la droite. Elle remplit
	// son parent et défile seule, dans les deux sens. Elle s'ouvre sur l'étape `focusId`.
	type Props = { tree: TreeView; onselect: (step: TreeStep) => void };

	let { tree, onselect }: Props = $props();

	const COLORS: Record<TreeStep['status'], string> = {
		passed: 'bg-surface text-ink-2',
		current: 'bg-raised text-ink',
		later: 'bg-canvas text-ink-3'
	};

	// Une étape atteinte au clavier ne reste pas cachée sous les niveaux ni le nom de la catégorie.
	const SCROLL_PADDING = `${rem(LEVELS_HEIGHT + HEADING_HEIGHT)} ${rem(MARGIN / 2)} ${rem(MARGIN / 2)}`;

	let scroller: HTMLElement;

	const tops = $derived(rowTops(tree.categories));
	const columns = $derived(Math.max(0, ...tree.steps.map(({ column }) => column)));
	const width = $derived(columnLeft(columns) + CARD.width + MARGIN);
	const height = $derived(
		tree.categories.reduce((sum, { rows }) => sum + categoryHeight(rows), LEVELS_HEIGHT)
	);

	const links = $derived.by(() => {
		const byId = new Map(tree.steps.map((step) => [step.id, step]));
		const ends = tree.links.flatMap(({ from: fromId, to: toId, ahead }) => {
			const from = byId.get(fromId);
			const to = byId.get(toId);
			return from && to ? [{ id: `${fromId} ${toId}`, from, to, ahead }] : [];
		});
		return (
			routeLinks(ends, tree.steps, tops)
				// Le chemin vers l'objectif par-dessus les autres liens.
				.sort((a, b) => Number(a.ahead) - Number(b.ahead))
		);
	});

	// Une seule fois : la grille ne bouge pas quand les données changent.
	onMount(() => {
		const card = scroller.querySelector('[data-focus]');
		if (!card) return;
		const frame = scroller.getBoundingClientRect();
		const box = card.getBoundingClientRect();
		scroller.scrollTo({
			left: box.left - frame.left - (scroller.clientWidth - box.width) / 2,
			top: box.top - frame.top - (scroller.clientHeight - box.height) / 2
		});
	});
</script>

<div
	bind:this={scroller}
	class="relative min-h-0 flex-1 overflow-auto overscroll-contain border-t border-line"
	style:scroll-padding={SCROLL_PADDING}
>
	<div class="relative" style:width={rem(width)} style:height={rem(height)}>
		<svg
			class="absolute inset-0 size-full"
			viewBox="0 0 {width} {height}"
			fill="none"
			aria-hidden="true"
		>
			{#each links as link (link.id)}
				<path
					d={linkPath(link.points)}
					class={link.ahead ? 'stroke-accent-text' : 'stroke-ink-3'}
					stroke-width={link.ahead ? 2.5 : 1.5}
				/>
			{/each}
		</svg>

		<div
			class="sticky top-0 z-20 border-b border-line bg-canvas text-xs text-ink-3 tabular-nums"
			style:height={rem(LEVELS_HEIGHT)}
			aria-hidden="true"
		>
			{#each { length: columns }, index (index)}
				<span
					class="absolute inset-y-0 flex items-center justify-center"
					style:left={rem(columnLeft(index + 1))}
					style:width={rem(CARD.width)}
				>
					Niveau {index + 1}
				</span>
			{/each}
		</div>

		{#each tree.categories as { domain, rows } (domain)}
			<section style:height={rem(categoryHeight(rows))} aria-labelledby="tree-{domain}">
				<h2
					id="tree-{domain}"
					class="sticky left-2 z-10 flex w-fit items-center rounded-lg bg-canvas px-2 text-[0.9375rem] font-semibold"
					style:height={rem(HEADING_HEIGHT)}
				>
					{DOMAIN_LABELS[domain]}
				</h2>
				<ul>
					{#each tree.steps.filter((step) => step.domain === domain) as step (step.id)}
						<li
							class="absolute"
							style:left={rem(columnLeft(step.column))}
							style:top={rem(tops[step.row] ?? 0)}
							style:width={rem(CARD.width)}
							style:height={rem(CARD.height)}
						>
							{@render card(step)}
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>
</div>

{#snippet card(step: TreeStep)}
	{@const criterion = formatValue(step.criterion, step.measure)}
	{@const value = step.status === 'current' ? `${step.best} sur ${criterion}` : criterion}
	{@const isGoal = step.id === tree.goalId}
	<button
		type="button"
		data-focus={step.id === tree.focusId ? '' : undefined}
		aria-label={[
			step.name,
			value,
			STATUS_LABELS[step.status].toLowerCase(),
			...(isGoal ? ['objectif'] : [])
		].join(', ')}
		onclick={() => onselect(step)}
		class={[
			'flex size-full flex-col justify-between rounded-xl px-2 py-1.5 text-left text-xs transition-colors duration-150 hover:bg-hover',
			step.status === 'passed' && 'border border-line',
			step.status === 'current' && 'border-2 border-accent-text',
			step.status === 'later' && 'border border-dashed border-ink-3',
			isGoal ? 'bg-accent-soft text-ink' : COLORS[step.status]
		]}
	>
		<span class="flex justify-between gap-1">
			<span class="line-clamp-3 min-w-0 font-medium text-balance">{step.name}</span>
			{#if isGoal}<Icon name="flag" size={16} class="text-accent-text" />{/if}
		</span>
		<span class="flex items-center gap-1 whitespace-nowrap tabular-nums">
			{#if step.status === 'passed'}<Icon name="check" size={14} />{/if}
			{value}
		</span>
	</button>
{/snippet}
