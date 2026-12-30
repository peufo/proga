<script lang="ts" module>
	import type { ExerciseHistory } from './history.server.js';

	/** Ce que la page lit d'un envoi en cours. */
	export interface SentForm {
		submit: () => { updates: () => Promise<boolean> };
		fields: { allIssues: () => { message: string }[] | undefined };
		/** Résultats à jour, une fois l'envoi réussi. */
		readonly result?: ExerciseHistory;
	}
</script>

<script lang="ts">
	import FeedbackChoice from '#lib/components/form/FeedbackChoice.svelte';
	import FormIssues from '#lib/components/form/FormIssues.svelte';
	import SubmitButton from '#lib/components/form/SubmitButton.svelte';
	import ValueStepper from '#lib/components/form/ValueStepper.svelte';
	import { formatDay } from '#lib/format/dates.js';
	import type { ExerciseView } from '#lib/server/web/exercises.js';
	import Button from '#lib/ui/Button.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import TextField from '#lib/ui/TextField.svelte';
	import { issueOf } from '#lib/ui/field.js';
	import type { Entry } from './entry.svelte.js';
	import { removeResult, saveResult } from './exercise.remote';
	import { entryText, sessionText } from './text.js';

	// Noter, corriger ou supprimer un résultat. La saisie (`entry`) et les envois appartiennent à la
	// page : une réponse peut arriver après la fermeture.
	type Props = {
		open: boolean;
		entry: Entry;
		exercise: ExerciseView;
		today: string;
		limits: { dateMin: string; sets: number };
		/** La session partira de la première série notée. */
		setsFirstObjective: boolean;
		/** Critère de l'étape que la session propose encore aujourd'hui avec cet exercice. */
		plannedCriterion: number | null;
		/** Un envoi est en cours, celui-ci ou un autre. */
		busy: boolean;
		onsend: (form: SentForm) => Promise<void>;
		oncancel: () => void;
		onclose: () => void;
	};

	let {
		open = $bindable(),
		entry,
		exercise,
		today,
		limits,
		setsFirstObjective,
		plannedCriterion,
		busy,
		onsend,
		oncancel,
		onclose
	}: Props = $props();

	// Instances créées hors de `pending` : Svelte ne suit pas un état né dans le `$derived` qui le lit.
	const save = $derived(saveResult.for(entry.id));
	const remove = $derived(removeResult.for(entry.id));

	const { measure } = $derived(exercise);
	const description = $derived.by(() => {
		if (entry.removing) {
			const text = entryText(entry.result ?? entry, measure);
			return `${text}${text.endsWith('.') ? '' : '.'} Il ne comptera plus dans ta progression ni dans ta suite de jours.`;
		}
		return entry.result?.session ? sessionText(entry.result.session, measure) : undefined;
	});

	/** Une série au critère franchit l'étape : la session peut alors n'avoir plus rien à proposer. */
	const sessionLeft = $derived(
		!entry.result &&
			plannedCriterion !== null &&
			entry.sets.every((value) => (value ?? 0) < plannedCriterion)
	);

	/** Demande de confirmer la suppression, ou y renonce. */
	function ask(removing: boolean) {
		entry.removing = removing;
		entry.failure = null;
	}
</script>

{#snippet failure()}
	{#if entry.failure}
		<Notice tone="danger" title={entry.failure.title}>{entry.failure.message}</Notice>
	{/if}
{/snippet}

<Sheet
	bind:open
	title={entry.removing
		? 'Supprimer ce résultat ?'
		: entry.result
			? 'Corriger'
			: 'Noter mes séries'}
	{description}
	focusSheet
	{onclose}
>
	{#if entry.removing}
		{@render failure()}
		<form {...remove.enhance(onsend)} class="flex flex-col gap-3">
			<input {...remove.fields.exerciseId.as('hidden', exercise.id)} />
			<FormIssues issues={remove.fields.issues()} />
			<!-- « Garder » prend la place du « Supprimer » qui mène ici : un double toucher n'efface rien. -->
			<Button variant="ghost" size="lg" block disabled={busy} onclick={() => ask(false)}>
				Garder
			</Button>
			<SubmitButton remote={remove} variant="danger" size="lg" block disabled={busy}>
				Supprimer
			</SubmitButton>
		</form>
	{:else}
		<form {...save.enhance(onsend)} class="flex flex-col gap-5">
			<input {...save.fields.exerciseId.as('hidden', exercise.id)} />
			<!-- L'envoi en cours porte ces valeurs : elles ne changent plus avant la réponse. -->
			<fieldset class="contents" disabled={busy}>
				<TextField
					label="Date"
					type="date"
					field={save.fields.date}
					bind:value={entry.date}
					min={limits.dateMin}
					max={today}
					hint={entry.date === today ? 'Aujourd’hui' : entry.date && formatDay(entry.date)}
				/>

				<div class="flex flex-col gap-2">
					{#if !entry.result && setsFirstObjective}
						<p class="text-sm text-ink-2">
							Commence par ta meilleure série&nbsp;: l’app partira de la première.
						</p>
					{/if}
					{#each entry.sets as value, index (index)}
						<ValueStepper
							label="Série {index + 1}"
							{value}
							{measure}
							name={save.fields.sets[index]?.as('number').name}
							error={value === null ? issueOf(save.fields.sets[index]) : undefined}
							onchange={(changed) => entry.setValue(index, changed)}
							onclear={() => entry.setValue(index, null)}
						/>
					{/each}
					<div class="text-sm text-ink-3">
						{#if exercise.oneSided}<p>Une série = les deux côtés. Note le plus faible.</p>{/if}
						<p>0 pour une série tentée et ratée.</p>
					</div>
					{#if !entry.isTrial}
						<div class="flex flex-wrap gap-1">
							{#if entry.sets.length < limits.sets}
								<Button icon="plus" onclick={() => entry.addSet()}>Ajouter une série</Button>
							{/if}
							{#if entry.sets.length > 1}
								<Button variant="ghost" onclick={() => entry.removeLastSet()}>
									Retirer la dernière
								</Button>
							{/if}
						</div>
					{/if}
				</div>

				{#if entry.session}
					{@const { target, feedback } = save.fields.session}
					<input {...target.as('hidden', entry.session.target)} />
					{#if entry.missed}
						<input {...feedback.as('hidden', 'failure')} />
						<p>Une série est sous l’objectif&nbsp;: c’est noté «&nbsp;échec&nbsp;».</p>
					{:else}
						<FeedbackChoice
							showLegend
							name={feedback.as('radio', 'good').name}
							value={entry.feedback}
							onchange={(value) => (entry.feedback = value)}
						/>
					{/if}
				{/if}
			</fieldset>

			{@render failure()}
			<FormIssues issues={save.fields.issues()} />

			{#if sessionLeft}
				<p class="text-sm text-ink-2">Noté hors session&nbsp;: la session du jour reste à faire.</p>
			{/if}

			<div class="flex flex-col gap-3">
				<SubmitButton remote={save} variant="primary" size="lg" block disabled={busy}>
					Enregistrer
				</SubmitButton>
				{#if entry.result}
					<Button variant="danger" size="lg" block disabled={busy} onclick={() => ask(true)}>
						Supprimer
					</Button>
				{/if}
				<Button variant="ghost" size="lg" block disabled={busy} onclick={oncancel}>Annuler</Button>
			</div>
		</form>
	{/if}
</Sheet>
