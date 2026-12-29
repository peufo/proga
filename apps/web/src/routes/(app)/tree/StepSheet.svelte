<script lang="ts">
	import FormIssues from '#lib/components/form/FormIssues.svelte';
	import SubmitButton from '#lib/components/form/SubmitButton.svelte';
	import { STATUS_LABELS, stepLabel } from '#lib/components/tree/labels.js';
	import { formatDay } from '#lib/format/dates.js';
	import { formatValue } from '#lib/format/measures.js';
	import type { TreeStep, TreeView } from '#lib/server/web/tree.js';
	import Button from '#lib/ui/Button.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import { chooseGoal, declareStep, retractStep } from './tree.remote';

	// Une étape de l'arbre : ce qu'elle demande, où on en est, et ce qu'on peut y changer. Ouverte
	// dès son montage, elle se ferme après un envoi réussi. `step` et `tree` sont ceux du moment de
	// l'ouverture : le contenu ne change pas pendant la fermeture.
	type Props = { step: TreeStep; tree: TreeView };

	let { step, tree }: Props = $props();

	let open = $state(true);
	let failed = $state(false);

	const isGoal = $derived(step.id === tree.goalId);
	const value = (amount: number) => formatValue(amount, step.measure);

	/** Étapes citées dans une phrase : « L‑sit groupé (20 s) » et « L‑sit (10 s) ». */
	function quote(ids: string[]): string {
		const labels = ids.flatMap((id) => {
			const found = tree.steps.find((other) => other.id === id);
			return found ? [`«\u00a0${stepLabel(found)}\u00a0»`] : [];
		});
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

	// Sans réseau, `submit` lève une erreur : la feuille le dit. Un échec la rouvre si elle a été
	// fermée entre-temps.
	async function send({ submit }: { submit: () => Promise<boolean> }) {
		failed = false;
		try {
			open = !(await submit());
		} catch {
			failed = true;
			open = true;
		}
	}
</script>

{#snippet action(
	remote: typeof chooseGoal | typeof declareStep | typeof retractStep,
	label: string,
	variant: 'primary' | 'secondary',
	effect?: string
)}
	{@const form = remote.for(step.id)}
	<form {...form.enhance(send)} class="flex flex-col gap-1.5">
		<FormIssues issues={form.fields.allIssues()} />
		<SubmitButton remote={form} {variant} size="lg" block>{label}</SubmitButton>
		{#if effect}<p class="text-sm text-ink-2">{effect}</p>{/if}
	</form>
{/snippet}

<Sheet
	bind:open
	title={step.name}
	description="Une série de {value(step.criterion)}, niveau {step.difficulty} sur 10"
>
	<div class="flex flex-col gap-1.5 text-[0.9375rem]">
		<p class="flex items-center gap-1.5 font-medium">
			{#if step.status === 'passed'}<Icon name="check" size={18} class="text-ink-2" />{/if}
			{STATUS_LABELS[step.status]}
		</p>
		{#if isGoal}
			<p class="flex items-center gap-1.5 font-medium text-accent-text">
				<Icon name="flag" size={18} />C’est ton objectif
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
	</div>

	<div class="flex flex-col gap-3">
		{#if failed}
			<Notice tone="danger">L’envoi n’a pas abouti. Vérifie ta connexion, puis réessaie.</Notice>
		{/if}
		{#if step.status !== 'passed'}
			{#if !isGoal}{@render action(chooseGoal, 'Viser cette étape', 'primary')}{/if}
			{@render action(
				declareStep,
				'Je sais déjà le faire',
				'secondary',
				step.wouldPass.length > 0 ? `Franchit aussi ${quote(step.wouldPass)}.` : undefined
			)}
		{:else if step.declaredOn}
			{@render action(retractStep, 'Retirer l’acquis', 'secondary', retractEffect)}
		{/if}
		<Button variant="ghost" size="lg" block onclick={() => (open = false)}>Fermer</Button>
	</div>
</Sheet>
