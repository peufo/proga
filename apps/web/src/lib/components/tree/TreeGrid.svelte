<script lang="ts">
	import { onMount } from 'svelte';
	import { DOMAIN_LABELS } from '#lib/format/domains.js';
	import { formatValue } from '#lib/format/measures.js';
	import type { TreeStep } from '#lib/server/web/tree.js';
	import StepArt from '#lib/components/step/StepArt.svelte';
	import StepTrack from '#lib/components/step/StepTrack.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { ArrangedTree } from './arrange';
	import DomainSign from './DomainSign.svelte';
	import { CARD, columnLeft, MARGIN, rem, rowTop } from './geometry';
	import { STATUS_LABELS, stepScore } from './labels';
	import { linkPath, routeLinks } from './links';

	// L'arbre en grille : chaque étape à droite de ce qu'elle demande, son domaine en signe sur la case.
	// Elle remplit son parent et défile seule, dans les deux sens. Elle s'ouvre sur l'étape `focusId`.
	type Props = { tree: ArrangedTree; onselect: (step: TreeStep) => void };

	let { tree, onselect }: Props = $props();

	const COLORS: Record<TreeStep['status'], string> = {
		passed: 'bg-surface text-ink-2',
		current: 'bg-raised text-ink',
		later: 'bg-canvas text-ink-3'
	};

	let scroller: HTMLElement;

	const columns = $derived(Math.max(0, ...tree.steps.map(({ column }) => column)));
	const width = $derived(columnLeft(columns) + CARD.width + MARGIN);
	const height = $derived(rowTop(1 + Math.max(0, ...tree.steps.map(({ row }) => row))));

	const links = $derived.by(() => {
		const byId = new Map(tree.steps.map((step) => [step.id, step]));
		const ends = tree.links.flatMap(({ from: fromId, to: toId, ahead }) => {
			const from = byId.get(fromId);
			const to = byId.get(toId);
			return from && to ? [{ id: `${fromId} ${toId}`, from, to, ahead }] : [];
		});
		return (
			routeLinks(ends, tree.steps)
				// Les chemins vers les objectifs par-dessus les autres liens.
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
	style:scroll-padding={rem(MARGIN / 2)}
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

		<ul>
			{#each tree.steps as step (step.id)}
				<li
					class="absolute"
					style:left={rem(columnLeft(step.column))}
					style:top={rem(rowTop(step.row))}
					style:width={rem(CARD.width)}
					style:height={rem(CARD.height)}
				>
					{@render card(step)}
				</li>
			{/each}
		</ul>
	</div>
</div>

{#snippet card(step: TreeStep)}
	{@const criterion = formatValue(step.criterion, step.measure)}
	{@const value = step.status === 'current' ? `${step.best} sur ${criterion}` : criterion}
	{@const isGoal = tree.goalIds.includes(step.id)}
	<button
		type="button"
		data-focus={step.id === tree.focusId ? '' : undefined}
		aria-label={[
			step.name,
			value,
			DOMAIN_LABELS[step.domain].toLowerCase(),
			STATUS_LABELS[step.status].toLowerCase(),
			...(isGoal ? ['objectif'] : [])
		].join(', ')}
		onclick={() => onselect(step)}
		class={[
			'relative flex size-full flex-col overflow-hidden rounded-xl text-left text-xs transition-colors duration-150 hover:bg-hover',
			step.status === 'passed' && 'border border-line',
			step.status === 'current' && 'border-2 border-accent-text',
			step.status === 'later' && 'border border-dashed border-ink-3',
			isGoal ? 'bg-accent-soft text-ink' : COLORS[step.status]
		]}
	>
		<StepArt thumbnail={step.thumbnail} size={26} class="h-11" />
		<DomainSign domain={step.domain} class="absolute top-1 left-1" />
		{#if isGoal}
			<Icon name="flag" size={16} class="absolute top-1.5 right-1.5 text-accent-text" />
		{/if}
		<span class="flex flex-1 flex-col justify-between px-2 py-1.5">
			<span class="line-clamp-3 font-semibold text-balance">{step.name}</span>
			<span class="flex flex-col">
				{#if step.status === 'current'}
					<StepTrack parts={[step.best / step.criterion]} class="mb-1 h-1" />
				{:else}
					<span
						class={[
							'flex items-center gap-1 font-medium',
							isGoal && step.status === 'later' && 'text-accent-text'
						]}
					>
						{#if step.status === 'passed'}<Icon name="check" size={14} />{/if}
						{isGoal && step.status === 'later' ? 'Objectif' : STATUS_LABELS[step.status]}
					</span>
				{/if}
				<span class="font-semibold whitespace-nowrap tabular-nums">{stepScore(step)}</span>
			</span>
		</span>
	</button>
{/snippet}
