<script lang="ts">
	import { resolve } from '$app/paths';
	import { stepLabel } from '#lib/components/tree/labels.js';
	import type { SessionPlan } from '#lib/server/domain/index.js';
	import Icon from '#lib/ui/Icon.svelte';
	import { selectionOf, type Choices } from './session/choices.js';
	import { sessionSummary } from './session/text.js';

	// Les nouvelles sessions qu'on peut démarrer, une ligne par objectif. Avec une session en cours, la
	// première est la suggérée ; sinon elle a sa carte au-dessus.
	type Props = {
		plans: SessionPlan[];
		choicesOf: (plan: SessionPlan) => Choices;
		started: boolean;
	};

	let { plans, choicesOf, started }: Props = $props();

	const titleId = $props.id();
</script>

<section aria-labelledby={titleId} class="flex flex-col gap-2">
	<h2 id={titleId} class="font-semibold">{started ? 'Nouvelle session' : 'Autres sessions'}</h2>
	<ul class="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
		{#each plans as plan, index (plan.goal?.id)}
			{#if plan.goal}
				<li>
					<a
						href={resolve(`session?${started ? 'new&' : ''}goal=${plan.goal.id}`)}
						class="flex items-center gap-2 px-3 py-1.5 transition-colors duration-150 hover:bg-hover focus-visible:-outline-offset-2"
					>
						<span class="flex min-w-0 flex-1 flex-col">
							<span class="flex items-baseline gap-2">
								<span class="min-w-0 truncate font-medium">{stepLabel(plan.goal)}</span>
								{#if started && index === 0}
									<span class="shrink-0 text-sm font-medium text-accent-text">Suggérée</span>
								{/if}
							</span>
							<span class="truncate text-sm text-ink-2 tabular-nums">
								{sessionSummary(selectionOf(plan, choicesOf(plan)))}
							</span>
						</span>
						<Icon name="chevron-right" size={18} class="shrink-0 text-ink-3" />
					</a>
				</li>
			{/if}
		{/each}
	</ul>
</section>
