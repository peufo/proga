<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { formatDay } from '#lib/format/dates.js';
	import { formatSets } from '#lib/format/measures.js';
	import type { SessionPlan } from '#lib/server/domain/index.js';
	import Button from '#lib/ui/Button.svelte';
	import type { PendingDraft } from './session/draft.js';
	import { isStarted, selectionOf } from './session/choices.js';
	import {
		BLOCKS,
		canStartNew,
		durationText,
		exerciseSummary,
		overText,
		passedStepsText,
		unsentDraftText,
		zonesText
	} from './session/text.js';

	// La session en cours ou la prochaine, avec les règles et les mots de l'écran Session : le brouillon
	// du téléphone passe d'abord, comme à son ouverture.
	type Props = {
		plan: SessionPlan;
		/** Durée choisie sur ce téléphone, ou celle par défaut. */
		minutes: number;
		pending: PendingDraft | null;
		/** À la place de la session, quand le jour a changé et qu'elle n'est pas relue. */
		notice: string | null;
		reading: boolean;
		/** Absent tant qu'il n'y a rien à réessayer. */
		onretry?: () => void;
	};

	let { plan, minutes, pending, notice, reading, onretry }: Props = $props();

	const selection = $derived(selectionOf(plan, minutes));
	const figure = $derived(selection.exercises.filter(({ zone }) => zone === null));
	const reinforcement = $derived(selection.exercises.filter(({ zone }) => zone !== null));
	const names = new Intl.ListFormat('fr', { type: 'unit' });
	const over = $derived(overText(plan));
	const passed = $derived(passedStepsText(plan));
</script>

{#snippet card(title: string, content: Snippet, action?: Snippet)}
	<section
		aria-labelledby="session"
		class="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3"
	>
		<div class="flex flex-col gap-2">
			<h2 id="session" class="text-lg font-semibold">{title}</h2>
			{@render content()}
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
	<Button variant="primary" size="lg" block href={resolve('session')}>{label}</Button>
{/snippet}

{#snippet newSession()}
	<Button size="lg" block href={resolve('session?new')}>Nouvelle session</Button>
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
{:else if selection.exercises.length > 0 || selection.stretches.length > 0}
	{#snippet content()}
		<p class="text-sm text-ink-2 tabular-nums">
			{durationText(plan, selection)}{selection.light ? '\u00a0· session légère' : ''}
		</p>
		<ul class="flex flex-col gap-2">
			{#each figure as exercise (exercise.exerciseId)}
				{@render line(exercise.name, exerciseSummary(exercise, selection.light))}
			{/each}
			{#if reinforcement.length > 0}
				{@render line(
					zonesText(selection) ?? BLOCKS.reinforcement,
					names.format(reinforcement.map(({ name }) => name))
				)}
			{/if}
			{#if selection.exercises.length === 0}
				{@render line(
					BLOCKS.stretches,
					names.format(selection.stretches.map(({ stretch }) => stretch.name))
				)}
			{/if}
		</ul>
	{/snippet}
	{#snippet action()}
		{@render openSession(isStarted(plan) ? 'Continuer la session' : 'Ouvrir la session')}
		{#if canStartNew(plan)}{@render newSession()}{/if}
	{/snippet}
	{@render card('Session', content, action)}
{:else}
	{#snippet content()}
		{#if over.advice}<p class="text-ink-2">{over.advice}</p>{/if}
		{#if passed}<p>{passed}</p>{/if}
		{#if plan.goal === 'open' && plan.done.length > 0}
			<ul class="flex flex-col gap-2">
				{#each plan.done as { name, measure, sets } (name)}
					{@render line(name, formatSets(sets, measure))}
				{/each}
			</ul>
		{/if}
	{/snippet}
	{#snippet action()}
		{#if over.action}
			<Button variant="primary" size="lg" block href={resolve('tree')}>{over.action}</Button>
		{:else if canStartNew(plan)}
			{@render newSession()}
		{/if}
	{/snippet}
	{@render card(over.title, content, action)}
{/if}
