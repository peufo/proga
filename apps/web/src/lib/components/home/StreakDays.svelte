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

	const { days, last, calendar } = $derived(streak);

	const texts: Record<HomeStreak['last'], string> = {
		today: 'Aujourd’hui compris.',
		yesterday: 'Pas encore aujourd’hui.',
		'two-days-ago':
			'Rien hier. Un jour raté est toléré, pas deux : une série aujourd’hui garde ta suite.',
		earlier: 'Une série notée en commence une nouvelle.',
		never: 'Elle commence à ta première série notée.'
	};

	const count = $derived.by(() => {
		if (days > 0) return `${days} ${days > 1 ? 'jours entraînés' : 'jour entraîné'}`;
		return last === 'never' ? null : 'Pas de suite en cours';
	});
</script>

<section aria-labelledby="streak" class="flex flex-col gap-1">
	<div class="flex flex-col gap-0.5">
		<div class="flex flex-wrap items-baseline justify-between gap-x-3">
			<h2 id="streak" class="text-lg font-semibold">Suite de jours</h2>
			{#if count && !notice}<p class="font-medium tabular-nums">{count}</p>{/if}
		</div>
		<p class="text-sm text-ink-2">
			{#if notice}
				{notice}
			{:else if unsent}
				Sans les séries gardées sur ce téléphone.
			{:else}
				{texts[last]}
			{/if}
		</p>
	</div>

	{#if !notice}
		<!-- Un autre jour, un autre calendrier : la case choisie ne passe pas de l'un à l'autre. -->
		{#key calendar.at(-1)?.date}
			<StreakCalendar days={calendar} {unsent} />
		{/key}
	{/if}
</section>
