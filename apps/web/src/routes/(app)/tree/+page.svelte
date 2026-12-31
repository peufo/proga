<script lang="ts">
	import { onMount } from 'svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import {
		arrange,
		DEFAULT_OPTIONS,
		OptionsStore,
		type ViewOptions
	} from '#lib/components/tree/arrange.js';
	import { stepLabel, stepLabels } from '#lib/components/tree/labels.js';
	import TreeGrid from '#lib/components/tree/TreeGrid.svelte';
	import type { TreeStep, TreeView } from '#lib/server/web/tree.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import ToggleChip from '#lib/ui/ToggleChip.svelte';
	import type { PageProps } from './$types';
	import StepSheet, { type SentForm } from './StepSheet.svelte';

	let { data }: PageProps = $props();

	const goalsText = $derived.by(() => {
		const goals = stepLabels(data.tree.steps, data.tree.goalIds);
		if (goals.length === 0) return 'Touche une étape pour choisir ton objectif.';
		const names = new Intl.ListFormat('fr').format(goals);
		return `${data.tree.goalIds.length > 1 ? 'Objectifs' : 'Objectif'}\u00a0: ${names}`;
	});

	// Lues sur le téléphone : le serveur affiche celles par défaut.
	let options = $state.raw(DEFAULT_OPTIONS);
	const arranged = $derived(arrange(data.tree, options));
	const store = () => new OptionsStore(data.user.id, () => localStorage);

	onMount(() => {
		options = store().read();
	});

	function choose(change: Partial<ViewOptions>) {
		options = { ...options, ...change };
		store().write(options);
	}

	// Un nouvel objet à chaque ouverture : la feuille repart de zéro, même sur la même étape.
	let opened = $state.raw<{ step: TreeStep; tree: TreeView }>();
	let open = $state(false);

	// Envois échoués, un par action et par étape. Ils sont gardés ici, car la réponse peut arriver
	// quand la feuille est fermée ou montre une autre étape.
	let failures = $state.raw<{ title: string; message: string }[]>([]);

	async function send(step: TreeStep, action: string, { submit, fields }: SentForm) {
		const title = `${action}\u00a0: ${stepLabel(step)}`;
		const fail = (message = 'L’envoi n’a pas abouti. Réessaie.') => {
			failures = [...failures, { title, message }];
		};
		failures = failures.filter((failure) => failure.title !== title);
		try {
			if (!(await submit())) fail(fields.allIssues()?.at(0)?.message);
			else if (opened?.step.id === step.id) open = false;
		} catch {
			// Réseau coupé ou erreur du serveur.
			fail();
		}
	}
</script>

<svelte:head><title>Progression · Proga</title></svelte:head>

{#snippet notice()}
	{#each failures as { title, message } (title)}
		<Notice tone="danger" {title}>
			{message}
			{#snippet actions()}
				<Button
					size="sm"
					onclick={() => (failures = failures.filter((failure) => failure.title !== title))}
				>
					Masquer
				</Button>
			{/snippet}
		</Notice>
	{/each}
{/snippet}

<!-- L'écran tient dans la hauteur visible : seule la grille défile. -->
<div class="flex h-[calc(100dvh-var(--tab-bar-height))] flex-col">
	<div class="flex flex-col gap-3 px-4 pb-3">
		<PageHeader title="Progression">
			<p class="text-sm text-ink-2">{goalsText}</p>
		</PageHeader>
		<div class="flex gap-2" role="group" aria-label="Affichage">
			<ToggleChip
				pressed={options.reinforcement}
				onclick={() => choose({ reinforcement: !options.reinforcement })}
			>
				Renforcement
			</ToggleChip>
			{#if data.tree.goalIds.length > 0}
				<ToggleChip
					pressed={options.goalOnly}
					onclick={() => choose({ goalOnly: !options.goalOnly })}
				>
					{data.tree.goalIds.length > 1 ? 'Mes objectifs seuls' : 'Mon objectif seul'}
				</ToggleChip>
			{/if}
		</div>
		<!-- La feuille ouverte cache la page : elle affiche alors les échecs elle-même. -->
		{#if !open && failures.length > 0}
			<div class="flex max-w-120 flex-col gap-3">{@render notice()}</div>
		{/if}
	</div>
	<!-- Une autre disposition se rouvre sur l'étape en cours. -->
	{#key options}
		<TreeGrid
			tree={arranged}
			onselect={(step) => {
				opened = { step, tree: data.tree };
				open = true;
			}}
		/>
	{/key}
</div>

{#if opened}
	{@const { step, tree } = opened}
	{#key opened}
		<StepSheet
			bind:open
			{step}
			{tree}
			{notice}
			onsend={(action, form) => send(step, action, form)}
		/>
	{/key}
{/if}
