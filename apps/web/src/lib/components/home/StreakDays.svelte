<script lang="ts">
	import type { HomeStreak } from '#lib/server/web/home.js';
	import StreakCalendar from './StreakCalendar.svelte';

	// La suite de jours et le calendrier de l'année. Un jour sans rien n'est pas une faute : ni
	// alerte, ni couleur.
	type Props = {
		streak: HomeStreak;
		/** Jour dont des séries ne sont que sur ce téléphone : le serveur ne peut pas les compter. */
		unsent?: string | null;
		/** À la place de la suite, quand le jour a changé et qu'elle n'est pas relue. */
		notice?: string | null;
	};

	let { streak, unsent = null, notice = null }: Props = $props();

	const { days, calendar } = $derived(streak);

	const count = $derived(
		days > 0 ? `Série de ${days} ${days > 1 ? 'jours' : 'jour'}` : 'Pas de suite en cours'
	);
</script>

<section aria-labelledby="streak" class="flex flex-col gap-1">
	<div class="flex flex-wrap items-baseline justify-between gap-x-3">
		<h2 id="streak" class="text-lg font-semibold">Entraînements</h2>
		{#if !notice}<p class="font-medium tabular-nums">{count}</p>{/if}
	</div>

	{#if notice}
		<p class="text-sm text-ink-2">{notice}</p>
	{:else}
		<!-- Un autre jour, un autre calendrier : la case choisie ne passe pas de l'un à l'autre. -->
		{#key calendar.at(-1)?.date}
			<StreakCalendar days={calendar} {unsent} />
		{/key}
	{/if}
</section>
