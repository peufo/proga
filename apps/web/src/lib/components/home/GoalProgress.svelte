<script lang="ts">
	import { stepLabel } from '#lib/components/tree/labels.js';
	import { formatValue } from '#lib/format/measures.js';
	import type { HomeGoal } from '#lib/server/web/home.js';
	import ProgressCurve from './ProgressCurve.svelte';

	// Où en est le chemin vers l'objectif : la part parcourue, les étapes en cours, la courbe.
	type Props = {
		goal: HomeGoal;
		/** Le jour a changé et l'avancement n'a pas pu être relu. */
		outdated?: boolean;
	};

	let { goal, outdated = false }: Props = $props();

	const label = $derived(stepLabel(goal));
	const passed = $derived(
		`${goal.passed} ${goal.passed > 1 ? 'étapes franchies' : 'étape franchie'} sur ${goal.total}`
	);
</script>

<section aria-labelledby="goal" class="flex flex-col gap-4">
	<div class="flex flex-col gap-0.5">
		<h2 id="goal" class="text-lg font-semibold">Objectif : {label}</h2>
		<p class="text-sm text-ink-2 tabular-nums">{goal.percent}&nbsp;% du chemin, {passed}</p>
	</div>

	{#if goal.current.length > 0}
		<div class="flex flex-col gap-2">
			<h3 id="current" class="text-sm font-medium text-ink-2">
				{goal.current.length > 1 ? 'Étapes en cours' : 'Étape en cours'}
			</h3>
			<ul aria-labelledby="current" class="flex flex-col gap-3">
				{#each goal.current as { id, name, best, criterion, measure } (id)}
					<li class="flex flex-col gap-1.5">
						<div class="flex items-baseline justify-between gap-3">
							<span class="font-medium">{name}</span>
							<span class="shrink-0 text-sm text-ink-2 tabular-nums">
								{best} sur {formatValue(criterion, measure)}
							</span>
						</div>
						<div aria-hidden="true" class="h-1.5 overflow-hidden rounded-full bg-level-0">
							<div
								class="h-full rounded-full bg-level-3"
								style:width="{(100 * best) / criterion}%"
							></div>
						</div>
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	{#if goal.curve.length > 0}
		<ProgressCurve points={goal.curve} goal={label} {outdated} />
	{:else if goal.percent < 100}
		<p class="text-sm text-ink-2">La courbe commencera à ton prochain progrès sur ce chemin.</p>
	{/if}
</section>
