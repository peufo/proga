<script lang="ts">
	import { onDestroy } from 'svelte';
	import { beforeNavigate, invalidate, refreshAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ExerciseAnimation from '#lib/components/animation/ExerciseAnimation.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormSuccess from '#lib/components/form/FormSuccess.svelte';
	import { calendarDay, formatDay } from '#lib/format/dates.js';
	import { DOMAIN_LABELS } from '#lib/format/domains.js';
	import { neededText } from '#lib/format/equipment.js';
	import { formatSets } from '#lib/format/measures.js';
	import type { ResultView } from '#lib/server/web/exercises.js';
	import Button from '#lib/ui/Button.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Notice from '#lib/ui/Notice.svelte';
	import { DraftStore } from '../../session/draft.js';
	import type { PageProps } from './$types';
	import { Entry } from './entry.svelte.js';
	import Performance from './Performance.svelte';
	import ResultSheet, { type SentForm } from './ResultSheet.svelte';
	import { entryText, estimatedText, sessionText } from './text.js';

	// Fiche d'un exercice : ce qu'il faut en savoir, et ses résultats.
	let { data }: Pick<PageProps, 'data'> = $props();

	const exercise = $derived(data.exercise);
	const measure = $derived(exercise.measure);

	/** Un envoi réussi rend les résultats à jour, sans attendre une relecture. */
	let current = $derived(data.history);
	const results = $derived(current.results);

	/** Résultats affichés avant « Tout afficher ». */
	const RECENT = 5;
	let showAll = $state(false);
	const shown = $derived(showAll ? results : results.slice(0, RECENT));

	// Saisies ni enregistrées ni abandonnées : une feuille fermée d'un toucher à côté ne perd rien, et
	// un envoi échoué se reprend après en avoir corrigé un autre.
	let entries = $state.raw<Entry[]>([]);
	let opened = $state.raw<Entry>();
	let open = $state(false);
	/** Relu à chaque ouverture et au retour sur la page : l'app peut rester ouverte la nuit. */
	let today = $state('');
	/** Un seul envoi à la fois sur la fiche. */
	let sending = $state<'sets' | 'deletion' | null>(null);
	let success = $state<string>();

	function show(entry: Entry) {
		if (!entry.failure) entry.removing = false;
		if (!entries.includes(entry)) entries = [...entries, entry];
		today = calendarDay();
		success = undefined;
		opened = entry;
		open = true;
	}

	function wake() {
		if (document.visibilityState !== 'visible') return;
		today = calendarDay();
		opened?.moveTo(today);
	}

	/** Corrige `result`, ou en note un nouveau ; une saisie en attente se reprend. */
	function edit(result: ResultView | null) {
		const kept = entries.find((entry) => (result ? entry.id === result.id : !entry.result));
		show(kept ?? new Entry(result, calendarDay()));
	}

	function forget(entry: Entry) {
		entries = entries.filter((other) => other !== entry);
		if (opened === entry) open = false;
	}

	let left = false;
	onDestroy(() => (left = true));

	/** Vrai si les résultats affichés ne sont peut-être plus ceux du serveur. */
	let stale = false;

	/** Relit la fiche, si le serveur répond : une relecture ratée la remplacerait par une erreur. */
	async function reread() {
		stale = true;
		try {
			const { ok, redirected } = await fetch(page.url.href, { method: 'HEAD', cache: 'no-store' });
			// Redirigé : la connexion a expiré, et y aller perdrait les saisies en attente.
			if (!ok || redirected) return;
			// Une session a pu s'ouvrir entre-temps : elle garde son plan, et une relecture ratée la
			// couperait en pleine série.
			if (page.route.id === '/(app)/session') return;
			const before = data;
			await refreshAll();
			// Sinon, une navigation l'a interrompue.
			if (data !== before) stale = false;
		} catch {
			// Toujours sans réseau : la fiche se relira à son retour.
		}
	}

	function abandon(entry: Entry) {
		forget(entry);
		if (entry.sent) void reread();
	}

	/** La session renverrait les séries d'avant. */
	function dropDraft({ id }: Entry) {
		new DraftStore(data.user.id, () => localStorage).drop(id);
	}

	async function send(entry: Entry, form: SentForm) {
		const { removing } = entry;
		sending = removing ? 'deletion' : 'sets';
		entry.sent = true;
		entry.failure = null;
		try {
			// Sans la relecture automatique, qui remplacerait la fiche par une erreur si elle échouait.
			if (await form.submit().updates()) {
				const verb = entry.result ? 'Corrigé' : 'C’est noté';
				success = removing ? 'Résultat supprimé.' : `${verb} : ${entryText(entry, measure)}`;
				current = form.result ?? current;
				dropDraft(entry);
				forget(entry);
				// Rien à relire, mais les pages préchargées et une relecture en cours datent d'avant.
				void invalidate(() => false);
				// Fiche quittée pendant l'envoi : la page affichée aussi.
				if (left) void reread();
			} else if (!open || opened !== entry) {
				// Ouverte, la feuille montre déjà les erreurs de ses champs.
				const message = form.fields.allIssues()?.at(0)?.message ?? 'Reprends ta saisie.';
				entry.failure = { title: 'Pas enregistré', message };
			}
		} catch {
			// Peut-être enregistré : la session ne doit pas l'écraser non plus.
			dropDraft(entry);
			entry.failure = {
				title: removing ? 'Suppression non confirmée' : 'Envoi non confirmé',
				message: 'La réponse n’est pas arrivée. Réessaie : rien ne sera compté deux fois.'
			};
		} finally {
			sending = null;
		}
	}

	beforeNavigate(({ type, cancel }) => {
		const unsaved = sending === 'sets' || entries.some((entry) => entry.isUnsaved);
		if (!unsaved && !sending) return;
		const loss = unsaved
			? 'Tes séries ne sont pas enregistrées.'
			: 'La suppression n’est pas confirmée.';
		// Page rechargée ou fermée : le navigateur pose lui-même la question.
		if (type !== 'leave' && confirm(`${loss} Quitter quand même ?`)) return;
		cancel();
		// Le retour du téléphone, même refusé, interrompt une relecture.
		if (stale) void reread();
	});
</script>

<svelte:window ononline={() => stale && reread()} />
<!-- Au toucher aussi : minuit peut passer sans que l'écran s'éteigne. -->
<svelte:document onvisibilitychange={wake} onpointerdown={wake} />

{#snippet heading(id: string, text: string)}
	<h2 {id} class="text-lg font-semibold">{text}</h2>
{/snippet}

<div class="flex flex-col gap-8 px-4 pb-10">
	<div class="flex flex-col gap-4">
		<PageHeader title={exercise.name} back={{ href: resolve('exercises'), label: 'Exercices' }}>
			<p class="text-sm text-ink-2">
				{exercise.domains.map((domain) => DOMAIN_LABELS[domain]).join(' · ')}
			</p>
		</PageHeader>

		{#if exercise.movementUrl}
			<ExerciseAnimation
				movementUrl={exercise.movementUrl}
				avatar={data.avatar}
				label={exercise.name}
			/>
		{/if}

		{#if exercise.retired}
			<Notice>Retiré de la banque. Tes résultats restent, et tu peux les corriger.</Notice>
		{:else}
			<Button variant="primary" size="lg" block onclick={() => edit(null)}>Noter mes séries</Button>
		{/if}

		{#if success}<FormSuccess>{success}</FormSuccess>{/if}
		<!-- La feuille ouverte cache la page : elle montre alors son propre échec. -->
		{#if !open}
			{#each entries as entry (entry.id)}
				{#if entry.failure}
					<Notice tone="danger" title={entry.failure.title}>
						<span class="block text-ink">{entryText(entry, measure)}</span>
						{entry.failure.message}
						{#snippet actions()}
							<Button onclick={() => show(entry)}>Reprendre</Button>
							<Button variant="ghost" onclick={() => abandon(entry)}>Abandonner</Button>
						{/snippet}
					</Notice>
				{/if}
			{/each}
		{/if}
	</div>

	<!-- `today` n'est relu qu'au retour sur la page : la lecture peut être plus récente. -->
	<Performance
		{measure}
		{results}
		steps={current.steps}
		today={today > current.today ? today : current.today}
	/>

	{#if exercise.equipment.length > 0}
		<section class="flex flex-col gap-3" aria-labelledby="equipment">
			{@render heading('equipment', 'Matériel')}
			<p class="first-letter:uppercase">{neededText(exercise.equipment)}</p>
		</section>
	{/if}

	<section class="flex flex-col gap-3" aria-labelledby="cues">
		{@render heading('cues', 'Points d’attention')}
		<ul class="flex list-disc flex-col gap-1.5 pl-5 marker:text-ink-3">
			{#each exercise.cues as cue (cue)}<li>{cue}</li>{/each}
		</ul>
	</section>

	{#if shown.length > 0}
		<section class="flex flex-col gap-3" aria-labelledby="results">
			{@render heading('results', 'Résultats')}
			<ul class="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
				{#each shown as result (result.id)}
					<li>
						<button
							type="button"
							class="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-hover"
							onclick={() => edit(result)}
						>
							<span class="flex min-w-0 flex-col gap-0.5">
								<span class="text-sm text-ink-2">{formatDay(result.date)}</span>
								<span class="font-medium tabular-nums">{formatSets(result.sets, measure)}</span>
								{#if result.session}
									<span class="text-sm text-ink-2">{sessionText(result.session, measure)}</span>
								{/if}
							</span>
							<Icon name="pencil" size={18} label="Corriger" class="text-ink-3" />
						</button>
					</li>
				{/each}
			</ul>
			{#if results.length > shown.length}
				<Button variant="ghost" onclick={() => (showAll = true)}>
					Tout afficher ({results.length})
				</Button>
			{/if}
		</section>
	{/if}

	<section class="flex flex-col gap-3" aria-labelledby="muscles">
		{@render heading('muscles', 'Muscles')}
		<p class="first-letter:uppercase">{exercise.muscles.join(', ')}</p>
	</section>

	<section class="flex flex-col gap-3" aria-labelledby="sources">
		{@render heading('sources', 'Sources')}
		<ul class="flex flex-col gap-2">
			{#each exercise.sources as { title, url } (url)}
				<li>
					<a href={url} target="_blank" rel="external noopener" class="text-accent-text underline">
						{title}
					</a>
				</li>
			{/each}
		</ul>
		{#if exercise.estimated.length > 0}
			<p class="text-sm text-ink-2">{estimatedText(exercise.estimated)}</p>
		{/if}
	</section>
</div>

{#if opened}
	{@const entry = opened}
	{#key entry}
		<ResultSheet
			bind:open
			{entry}
			{exercise}
			{today}
			limits={data.limits}
			setsFirstObjective={current.setsFirstObjective}
			plannedCriterion={current.plannedCriterion}
			busy={sending !== null}
			onsend={(form) => send(entry, form)}
			oncancel={() => abandon(entry)}
			onclose={() => {
				if (entries.includes(entry) && !entry.isWorthKeeping && !sending) abandon(entry);
			}}
		/>
	{/key}
{/if}
