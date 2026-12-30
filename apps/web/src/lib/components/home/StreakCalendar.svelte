<script lang="ts">
	import { activityLevel, activityWeeks, describeDay } from '#lib/format/activity.js';
	import type { Streak, TrainingDay } from '#lib/server/domain/index.js';

	// L'année écoulée : une colonne par semaine, du lundi au dimanche, une case par jour. Un fond
	// relie les jours d'une même suite. Encre neutre pour les séries : c'est le passé, le teal vif
	// reste à aujourd'hui tant que rien n'est noté.
	type Props = {
		/** Jours consécutifs, d'un lundi à aujourd'hui. */
		days: TrainingDay[];
		/** Jour dont des séries ne sont que sur ce téléphone. */
		unsent: string | null;
	};

	let { days, unsent }: Props = $props();

	const weeks = $derived(activityWeeks(days));
	const today = $derived(days.length - 1);

	const fills = ['bg-line', 'bg-level-1', 'bg-level-2', 'bg-level-3'];
	const weekdays = ['lun.', '', 'mer.', '', 'ven.', '', ''];

	/** Date de la case choisie, au toucher ou au clavier. */
	let picked = $state<string | null>(null);
	const pickedIndex = $derived(days.findIndex(({ date }) => date === picked));
	const pickedDay = $derived(days[pickedIndex]);
	/** Où en est le curseur : aujourd'hui sans case choisie. */
	const cursor = $derived(pickedDay ? pickedIndex : today);
	const describe = (day: TrainingDay) => describeDay(day, day.date === unsent);

	let grid: HTMLElement;

	function toggle({ target }: MouseEvent) {
		const date =
			target instanceof Element && target.closest<HTMLElement>('[data-date]')?.dataset.date;
		if (date) picked = date === picked ? null : date;
	}

	function pick(index: number) {
		const day = days[index];
		if (!day) return;
		picked = day.date;
		grid
			.querySelector(`[data-date="${day.date}"]`)
			?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	}

	function move(event: KeyboardEvent) {
		const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[event.key];
		if (step === undefined) return;
		event.preventDefault();
		pick(cursor + step);
	}

	/**
	 * Fond d'une case dans une suite. Il déborde sur l'écart, sauf vers une autre suite : deux
	 * suites voisines d'une semaine à l'autre restent séparées. Seuls le début et la fin sont
	 * arrondis, du côté où la suite ne continue pas.
	 */
	function linkClass(day: TrainingDay, streak: Streak, index: number) {
		const left = days[index - 7]?.streak;
		const right = days[index + 7]?.streak;
		const openLeft = left?.start !== streak.start;
		const openRight = right?.start !== streak.start;
		return [
			'absolute -top-0.5 bottom-[0.0625rem] bg-streak',
			left && openLeft ? 'left-0' : '-left-0.5',
			right && openRight ? 'right-[0.1875rem]' : 'right-[0.0625rem]',
			day.date === streak.start && ['rounded-tl-[4px]', openRight && 'rounded-tr-[4px]'],
			day.date === streak.end && ['rounded-br-[4px]', openLeft && 'rounded-bl-[4px]']
		];
	}
</script>

<svelte:window
	onpointerdown={({ target }) => {
		if (target instanceof Node && !grid.contains(target)) picked = null;
	}}
/>

<div class="relative">
	<div aria-hidden="true" class="flex text-[0.625rem] leading-none text-ink-3">
		<!-- Hors de la zone qui défile : toujours visibles. -->
		<div class="rows grid shrink-0 pr-2">
			<span></span>
			{#each weekdays as weekday, index (index)}
				<span class="flex h-2.5 items-center">{weekday}</span>
			{/each}
		</div>
		<!-- `rtl` : la zone s'ouvre calée à droite, sur la semaine en cours, sans script. Au clavier et
		     au lecteur d'écran, le curseur plus bas la remplace : pas d'arrêt sur elle. -->
		<div dir="rtl" tabindex="-1" class="min-w-0 overflow-x-auto outline-none">
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div
				bind:this={grid}
				dir="ltr"
				class="rows weeks grid w-max cursor-pointer touch-manipulation"
				onclick={toggle}
			>
				{#each weeks as { days: week, month }, column (column)}
					<!-- Au-dessus de la dernière semaine, le mois dépasserait du cadre à droite. -->
					<span class={['whitespace-nowrap', column === weeks.length - 1 && 'justify-self-end']}>
						{month}
					</span>
					{#each week as day, row (row)}
						{@const index = 7 * column + row}
						{#if day}
							<span
								data-date={day.date}
								class={['relative scroll-m-1', day.date === picked && 'z-10']}
							>
								{#if day.streak}
									<span data-link class={linkClass(day, day.streak, index)}></span>
								{/if}
								<span
									class={[
										'absolute top-0 left-0 size-2.5 rounded-[2px]',
										index === today && day.sets === 0
											? 'border-[1.5px] border-accent'
											: fills[activityLevel(day.sets)],
										day.date === picked
											? 'outline-2 outline-focus'
											: index === today && day.sets > 0 && 'outline-1 outline-offset-1 outline-ink'
									]}
								></span>
							</span>
						{:else}
							<span class="size-2.5 rounded-[2px] border border-line"></span>
						{/if}
					{/each}
				{/each}
			</div>
		</div>
	</div>

	{#if pickedDay}
		<!-- Sous la grille, qui ne bouge donc pas sous le doigt. Une ligne tient dans l'espace qui suit la
		     section ; une seconde, pour un long texte, pousse la suite de la page. -->
		<p aria-hidden="true" class="-mb-5 pt-1 text-xs tabular-nums">{describe(pickedDay)}</p>
	{/if}

	{#if days[today]}
		<!-- `step` écrit : sans lui, VoiceOver avance de 5 %. -->
		<input
			type="range"
			class="sr-only"
			aria-label="Jour du calendrier"
			aria-valuetext={describe(pickedDay ?? days[today])}
			min="0"
			max={today}
			step="1"
			value={cursor}
			onfocus={() => pick(cursor)}
			onblur={() => (picked = null)}
			oninput={(event) => pick(event.currentTarget.valueAsNumber)}
			onkeydown={move}
		/>
	{/if}
</div>

<style>
	/* Des cases de 10 px, dont chacune prend aussi l'écart de 3 px à droite et en bas : un toucher
	   donne toujours un jour. Près d'une suite, son fond déborde de 2 px dans cet écart : c'est
	   souvent le jour d'en dessous ou de droite qui répond. */
	.rows {
		grid-template-rows: 0.875rem repeat(7, 0.8125rem);
	}

	.weeks {
		grid-auto-flow: column;
		grid-auto-columns: 0.8125rem;
	}
</style>
