<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { formatDay } from '#lib/format/dates.js';
	import { withoutText } from '#lib/format/equipment.js';
	import { formatSets } from '#lib/format/measures.js';
	import type { SessionPlan } from '#lib/server/domain/index.js';
	import Button from '#lib/ui/Button.svelte';
	import SessionChoices from './SessionChoices.svelte';
	import type { PendingDraft } from './session/draft.js';
	import { isStarted, rankByEquipment, selectionOf, type Choices } from './session/choices.js';
	import {
		BLOCKS,
		canStartNew,
		durationText,
		exerciseSummary,
		goalText,
		LIGHT_LABEL,
		overText,
		passedStepsText,
		unsentDraftText,
		zonesText
	} from './session/text.js';

	// La session en cours ou la prochaine, ou l'ajout d'un objectif s'il n'en reste aucun à atteindre,
	// avec les règles et les mots de l'écran Session : le brouillon du téléphone passe d'abord, comme à
	// son ouverture. Dessous, les sessions qu'on peut lui préférer, sauf avec un brouillon à envoyer : le
	// téléphone n'en garde qu'un. La suggérée est la première dont le matériel du jour permet la figure.
	type Props = {
		/** Session en cours, ou celle que suggère le serveur. */
		plan: SessionPlan;
		/** Nouvelles sessions à choisir ; la suggérée n'y est que si une autre est en cours. */
		others?: SessionPlan[];
		/** Durée et matériel choisis sur ce téléphone pour une session, ou ceux par défaut. */
		choicesOf: (plan: SessionPlan) => Choices;
		pending: PendingDraft | null;
		/** À la place de la session, quand le jour a changé et qu'elle n'est pas relue. */
		notice: string | null;
		reading: boolean;
		/** Absent tant qu'il n'y a rien à réessayer. */
		onretry?: () => void;
	};

	let { plan: given, others = [], choicesOf, pending, notice, reading, onretry }: Props = $props();

	const started = $derived(isStarted(given));
	const { plan, choices } = $derived.by(() => {
		// Un exercice commencé se reprend dans la session qu'ouvre le serveur.
		if (started || pending) return { plan: given, choices: rankByEquipment(others, choicesOf) };
		const [plan = given, ...choices] = rankByEquipment([given, ...others], choicesOf);
		return { plan, choices };
	});
	const selection = $derived(selectionOf(plan, choicesOf(plan)));
	const { figure, reinforcement, blocked, stretches } = $derived(selection);
	const names = new Intl.ListFormat('fr', { type: 'unit' });
	const passed = $derived(passedStepsText(plan));
	const goal = $derived(goalText(plan));
	/** Ouverte sans son objectif, la page Session prendrait la suggérée du serveur. */
	const address = $derived(
		plan !== given && plan.goal ? resolve(`session?goal=${plan.goal.id}`) : resolve('session')
	);
</script>

{#snippet card(title: string, content?: Snippet, action?: Snippet)}
	<section
		aria-labelledby="session"
		class="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3"
	>
		<div class="flex flex-col gap-2">
			<h2 id="session" class="text-lg font-semibold">{title}</h2>
			{@render content?.()}
		</div>
		{@render action?.()}
	</section>
{/snippet}

{#snippet line(name: string, detail: string)}
	<li>
		<p class="font-medium">{name}</p>
		<p class="text-sm text-ink-2 tabular-nums">{detail}</p>
	</li>
{/snippet}

{#snippet openSession(label: string)}
	<Button variant="primary" size="lg" block href={address}>{label}</Button>
{/snippet}

{#snippet newSession()}
	{#if canStartNew(plan) && others.length === 0}
		<Button size="lg" block href={resolve('session?new')}>Nouvelle session</Button>
	{/if}
{/snippet}

{#if notice}
	{#snippet content()}<p aria-live="polite" class="text-ink-2">{notice}</p>{/snippet}
	{#snippet action()}
		{#if onretry}
			<Button size="lg" block loading={reading} onclick={onretry}>Réessayer</Button>
		{/if}
	{/snippet}
	{@render card('Session', content, action)}
{:else if pending?.action === 'resume'}
	{@const { exercise, date } = pending.draft}
	{#snippet content()}
		<p>{exercise.name}</p>
		{#if date < plan.today}<p class="text-sm text-ink-2">Commencée le {formatDay(date)}.</p>{/if}
	{/snippet}
	{#snippet action()}{@render openSession('Reprendre')}{/snippet}
	{@render card('Session commencée', content, action)}
{:else if pending}
	{#snippet content()}<p class="text-ink-2">{unsentDraftText(pending.draft)}</p>{/snippet}
	{#snippet action()}{@render openSession('Ouvrir la session')}{/snippet}
	{@render card('Séries à enregistrer', content, action)}
{:else if !selection.isOver}
	{#snippet content()}
		{#if goal}<p class="font-medium">{goal}</p>{/if}
		{#if !selection.isEmpty}
			<p class="text-sm text-ink-2 tabular-nums">
				{durationText(plan, selection)}{selection.light ? `\u00a0· ${LIGHT_LABEL}` : ''}
			</p>
		{/if}
		<ul class="flex flex-col gap-2">
			{#each blocked as { exerciseId, name, equipment } (exerciseId)}
				{@render line(name, withoutText(equipment))}
			{/each}
			{#each figure as exercise (exercise.exerciseId)}
				{@render line(exercise.name, exerciseSummary(exercise, selection.light))}
			{/each}
			{#if reinforcement.length > 0}
				{@render line(
					zonesText(selection) ?? BLOCKS.reinforcement,
					names.format(reinforcement.map(({ name }) => name))
				)}
			{/if}
			{#if selection.exercises.length === 0 && stretches.length > 0}
				{@render line(BLOCKS.stretches, names.format(stretches.map(({ stretch }) => stretch.name)))}
			{/if}
		</ul>
	{/snippet}
	{#snippet action()}
		{@render openSession(started ? 'Continuer la session' : 'Ouvrir la session')}
		{@render newSession()}
	{/snippet}
	{@render card(!started && others.length > 0 ? 'Session suggérée' : 'Session', content, action)}
{:else if plan.goals.open === 0}
	{#snippet action()}
		<Button variant="primary" size="lg" block href={resolve('tree')}>Ajouter un objectif</Button>
	{/snippet}
	{@render card('Prochain objectif', undefined, action)}
{:else}
	{#snippet content()}
		{#if passed}<p>{passed}</p>{/if}
		{#if canStartNew(plan)}
			<ul class="flex flex-col gap-2">
				{#each plan.done as { name, measure, sets } (name)}
					{@render line(name, formatSets(sets, measure))}
				{/each}
			</ul>
		{/if}
	{/snippet}
	{@render card(overText(plan).title, content, newSession)}
{/if}

{#if !notice && !pending && others.length > 0}
	<SessionChoices plans={choices} {choicesOf} {started} />
{/if}
