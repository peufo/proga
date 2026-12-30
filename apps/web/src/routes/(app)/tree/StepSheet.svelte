<script lang="ts" module>
	/** Ce que la page lit d'un envoi en cours. */
	export interface SentForm {
		submit: () => Promise<boolean>;
		fields: { allIssues: () => { message: string }[] | undefined };
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import SubmitButton from '#lib/components/form/SubmitButton.svelte';
	import DomainSign from '#lib/components/tree/DomainSign.svelte';
	import { STATUS_LABELS, stepLabels } from '#lib/components/tree/labels.js';
	import { formatDay } from '#lib/format/dates.js';
	import { DOMAIN_LABELS } from '#lib/format/domains.js';
	import { formatValue } from '#lib/format/measures.js';
	import type { TreeStep, TreeView } from '#lib/server/web/tree.js';
	import Button from '#lib/ui/Button.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import { addGoal, declareStep, removeGoal, retractStep } from './tree.remote';

	// Une étape de l'arbre : ce qu'elle demande, où on en est, et ce qu'on peut y changer. `step` et
	// `tree` sont ceux du moment de l'ouverture : le contenu ne change pas pendant la fermeture.
	// La page suit les envois (`onsend`) : une réponse peut arriver après la fermeture. `notice` dit
	// ceux qui ont échoué.
	type Props = {
		open: boolean;
		step: TreeStep;
		tree: TreeView;
		onsend: (action: string, form: SentForm) => Promise<void>;
		notice: Snippet;
	};

	let { open = $bindable(), step, tree, onsend, notice }: Props = $props();

	const effectId = $props.id();

	// Instances créées hors de `pending` : Svelte ne suit pas un état né dans le `$derived` qui le lit.
	const forms = $derived(
		[addGoal, removeGoal, declareStep, retractStep].map((form) => form.for(step.id))
	);
	// Une seule action à la fois sur l'étape.
	const pending = $derived(forms.some((form) => form.pending > 0));

	const isGoal = $derived(tree.goalIds.includes(step.id));
	const value = (amount: number) => formatValue(amount, step.measure);

	/** Étapes citées dans une phrase : « L‑sit groupé (20 s) » et « L‑sit (10 s) ». */
	function quote(ids: string[]): string {
		const labels = stepLabels(tree.steps, ids).map((label) => `«\u00a0${label}\u00a0»`);
		return new Intl.ListFormat('fr').format(labels);
	}

	const retractEffect = $derived.by(() => {
		if (step.passedBy === step.id) {
			return `Elle restera franchie\u00a0: ta meilleure série, ${value(step.best)}, suffit.`;
		}
		if (step.passedBy) return `Elle restera franchie grâce à ${quote([step.passedBy])}.`;
		if (step.wouldLose.length === 0) return 'Elle ne sera plus franchie.';
		return `Elle ne sera plus franchie, ni ${quote(step.wouldLose)}.`;
	});
</script>

{#snippet action(
	remote: typeof addGoal | typeof removeGoal | typeof declareStep | typeof retractStep,
	label: string,
	variant: 'primary' | 'secondary',
	effect?: string
)}
	{@const form = remote.for(step.id)}
	<form {...form.enhance((sent) => onsend(label, sent))} class="flex flex-col gap-1.5">
		<SubmitButton
			remote={form}
			{variant}
			size="lg"
			block
			disabled={pending}
			aria-describedby={effect ? effectId : undefined}
		>
			{label}
		</SubmitButton>
		{#if effect}<p id={effectId} class="text-sm text-ink-2">{effect}</p>{/if}
	</form>
{/snippet}

<Sheet bind:open title={step.name} description="Une série de {value(step.criterion)}">
	<div class="flex flex-col gap-1.5 text-[0.9375rem]">
		<p class="flex items-center gap-1.5 text-ink-2">
			<DomainSign domain={step.domain} />{DOMAIN_LABELS[step.domain]}
		</p>
		<p class="flex items-center gap-1.5 font-medium">
			{#if step.status === 'passed'}<Icon name="check" size={18} class="text-ink-2" />{/if}
			{STATUS_LABELS[step.status]}
		</p>
		{#if isGoal}
			<p class="flex items-center gap-1.5 font-medium text-accent-text">
				<Icon name="flag" size={18} />
				{tree.goalIds.length > 1 ? 'C’est un de tes objectifs' : 'C’est ton objectif'}
			</p>
		{/if}
		<p class="text-ink-2 tabular-nums">
			{step.best > 0 ? `Meilleure série\u00a0: ${value(step.best)}` : 'Pas encore de série réussie'}
		</p>
		{#if step.declaredOn}
			<p class="text-ink-2">Déclarée acquise le {formatDay(step.declaredOn)}.</p>
		{:else if step.passedBy && step.passedBy !== step.id}
			<p class="text-ink-2">Franchie grâce à {quote([step.passedBy])}, plus avancée.</p>
		{/if}
		{#if step.requires.length > 0}
			<p class="text-ink-2">Demande {quote(step.requires)}.</p>
		{/if}
		{#if step.reinforcedBy.length > 0}
			<p class="text-ink-2">
				Renforcée par {new Intl.ListFormat('fr').format(step.reinforcedBy)}.
			</p>
		{/if}
		<a
			href={resolve(`exercises/${step.exerciseId}`)}
			class="-mb-2.5 inline-flex h-11 items-center gap-0.5 self-start font-medium text-accent-text hover:underline"
		>
			Voir l’exercice<Icon name="chevron-right" size={18} />
		</a>
	</div>

	<div class="flex flex-col gap-3">
		{@render notice()}
		{#if step.status !== 'passed'}
			{#if !isGoal}{@render action(addGoal, 'Viser cette étape', 'primary')}{/if}
			{@render action(
				declareStep,
				'Je sais déjà le faire',
				'secondary',
				step.wouldPass.length > 0 ? `Franchit aussi ${quote(step.wouldPass)}.` : undefined
			)}
		{:else if step.declaredOn}
			{@render action(retractStep, 'Retirer l’acquis', 'secondary', retractEffect)}
		{/if}
		{#if isGoal}{@render action(removeGoal, 'Ne plus viser cette étape', 'secondary')}{/if}
		<Button variant="ghost" size="lg" block onclick={() => (open = false)}>Fermer</Button>
	</div>
</Sheet>
