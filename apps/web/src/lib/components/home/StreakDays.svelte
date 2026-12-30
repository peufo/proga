<script lang="ts">
	import { formatWeekday } from '#lib/format/dates.js';
	import type { HomeStreak } from '#lib/server/web/home.js';

	// La suite de jours et les sept derniers, aujourd'hui à droite. Un jour sans rien n'est pas une
	// faute : ni alerte, ni couleur.
	type Props = {
		streak: HomeStreak;
		/** Des séries ne sont que sur ce téléphone : le serveur ne peut pas les compter. */
		unsent?: boolean;
		/** À la place de la suite, quand le jour a changé et qu'elle n'est pas relue. */
		notice?: string | null;
	};

	let { streak, unsent = false, notice = null }: Props = $props();

	const { days, last, week } = $derived(streak);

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

<section aria-labelledby="streak" class="flex flex-col gap-3">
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
		<ol class="grid grid-cols-7">
			{#each week as { date, trained }, index (date)}
				{@const today = index === week.length - 1}
				{@const name = formatWeekday(date)}
				<li class="flex flex-col items-center gap-1">
					<span
						aria-hidden="true"
						class={['text-xs uppercase', today ? 'font-semibold text-ink' : 'text-ink-3']}
					>
						{name.charAt(0)}
					</span>
					<span
						aria-hidden="true"
						class={[
							'size-6 rounded-full',
							trained && 'bg-level-3',
							!trained && (today ? 'border-2 border-accent' : 'border border-line-strong')
						]}
					></span>
					<span class="sr-only">
						{today ? 'aujourd’hui' : name} : {trained ? 'entraîné' : 'rien de noté'}
					</span>
				</li>
			{/each}
		</ol>
	{/if}
</section>
