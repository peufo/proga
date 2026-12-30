<script lang="ts">
	import StepScore from '#lib/components/step/StepScore.svelte';
	import { STATUS_LABELS } from '#lib/components/tree/labels.js';
	import { formatDay } from '#lib/format/dates.js';
	import { formatSets, formatValue } from '#lib/format/measures.js';
	import type { ExerciseStep, ExerciseView, ResultView } from '#lib/server/web/exercises.js';
	import Icon from '#lib/ui/Icon.svelte';
	import {
		dayPoints,
		periodsOf,
		targetLines,
		targetStep,
		timeScale,
		valueScale
	} from './performance.js';
	import { sessionText } from './text.js';

	// Format détaillé d'une étape : la meilleure série de chaque jour, à sa date, face à la cible.
	// L'échelle part de 0. Un constat, sans réussite ni échec : la ligne reste en encre neutre, et
	// seule la cible à atteindre est en teal. Un point touché dit ses séries.
	type Props = {
		measure: ExerciseView['measure'];
		/** Du plus récent au plus ancien. */
		results: readonly ResultView[];
		/** Étapes de l'arbre qui portent sur l'exercice, de la plus facile à la plus dure. */
		steps: readonly ExerciseStep[];
		today: string;
	};

	let { measure, results, steps, today }: Props = $props();

	/** Au-delà, les points se touchent : la ligne seule. */
	const DOTS_MAX = 24;
	const MEASURE_NAMES = { seconds: 'secondes', reps: 'répétitions' };

	const days = $derived(dayPoints(results));
	const best = $derived(Math.max(0, ...days.map((day) => day.best)));
	const target = $derived(targetStep(steps));
	const lines = $derived(targetLines(steps));

	const first = $derived(days[0]?.date ?? today);
	const periods = $derived(periodsOf(first, today));
	let chosen = $state<number | null>(null);
	/** La période choisie peut disparaître avec le plus vieux résultat. */
	const period = $derived(periods.some((other) => other.days === chosen) ? chosen : null);

	const time = $derived(timeScale(first, today, period));
	const values = $derived(valueScale([best, ...lines.map(({ criterion }) => criterion)]));
	const shown = $derived(days.filter(({ date }) => date >= time.from));
	const dotted = $derived(shown.length <= DOTS_MAX);
	const path = $derived(
		shown
			.filter(({ light }) => !light)
			.map((day) => `${time.x(day.date).toFixed(2)} ${values.y(day.best).toFixed(2)}`)
			.join('L')
	);

	/** Jour touché ; le dernier sinon. */
	let picked = $state<string>();
	const selected = $derived(shown.find(({ date }) => date === picked) ?? shown.at(-1));
	const index = $derived(selected ? shown.indexOf(selected) : -1);

	function pickAt({ clientX, currentTarget }: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = currentTarget.getBoundingClientRect();
		const x = (100 * (clientX - left)) / width;
		const distance = (date: string) => Math.abs(time.x(date) - x);
		picked = shown.toSorted((a, b) => distance(a.date) - distance(b.date))[0]?.date;
	}

	function pickByKey(event: KeyboardEvent) {
		const last = shown.length - 1;
		const next = {
			ArrowLeft: index - 1,
			ArrowDown: index - 1,
			ArrowRight: index + 1,
			ArrowUp: index + 1,
			Home: 0,
			End: last
		}[event.key];
		if (next === undefined) return;
		event.preventDefault();
		picked = shown[Math.max(0, Math.min(last, next))]?.date;
	}
</script>

<section class="flex flex-col gap-3" aria-labelledby="performance">
	<h2 id="performance" class="text-lg font-semibold">Performances</h2>
	<div class="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 tabular-nums">
		{#if days.length === 0}
			<p class="text-ink-2">
				Le graphique commencera à ta première série.
				{#if target}Cible : {formatValue(target.criterion, measure)}.{/if}
			</p>
		{:else}
			<div class="flex flex-col">
				<p class="flex items-baseline justify-between gap-3">
					<span class="text-xl font-semibold tracking-tight">
						{#if target}
							<StepScore step={{ ...target, best, measure }} />
						{:else}
							{formatValue(best, measure)}
						{/if}
					</span>
					{#if target}
						<span
							class={[
								'flex items-center gap-1 text-sm font-medium',
								target.status === 'current' ? 'text-accent-text' : 'text-ink-2'
							]}
						>
							{#if target.status === 'passed'}<Icon name="check" size={16} />{/if}
							{STATUS_LABELS[target.status]}
						</span>
					{/if}
				</p>
				<p class="flex flex-wrap justify-between gap-x-3 text-xs text-ink-2">
					<span>Meilleure série par jour, en {MEASURE_NAMES[measure]}</span>
					{#if dotted && shown.some(({ light }) => light)}
						<span class="flex items-center gap-1.5">
							<span class="size-2 rounded-full border-[1.5px] border-level-3"></span>session légère
						</span>
					{/if}
				</p>
			</div>

			{#if periods.length > 0}
				<div role="group" aria-label="Période" class="flex rounded-lg bg-level-0/45 p-0.5">
					{#each periods as { label, days } (label)}
						<button
							type="button"
							aria-pressed={days === period}
							onclick={() => (chosen = days)}
							class={[
								'h-11 flex-1 rounded-md text-sm font-medium transition-colors duration-150',
								days === period ? 'bg-raised text-ink' : 'text-ink-2 hover:text-ink'
							]}
						>
							{label}
						</button>
					{/each}
				</div>
			{/if}

			{#if selected}
				<div class="flex flex-col gap-1.5 pr-2 pl-7 text-xs text-ink-3">
					<div
						role="slider"
						tabindex="0"
						aria-label="Jour affiché"
						aria-valuemin={1}
						aria-valuemax={shown.length}
						aria-valuenow={index + 1}
						aria-valuetext="{formatDay(selected.date)} : {formatValue(selected.best, measure)}"
						onpointerdown={pickAt}
						onpointermove={pickAt}
						onkeydown={pickByKey}
						class="relative h-44 cursor-crosshair touch-pan-y"
					>
						{#each values.ticks as tick (tick)}
							<div class="absolute inset-x-0 border-t border-line" style:top="{values.y(tick)}%">
								<span class="absolute right-full mr-2 -translate-y-1/2">{tick}</span>
							</div>
						{/each}
						{#each lines as { criterion, status } (criterion)}
							<div
								class={[
									'absolute inset-x-0 border-t-[1.5px]',
									status === 'passed'
										? 'border-ink-3 text-ink-2'
										: 'border-accent-text text-accent-text'
								]}
								style:top="{values.y(criterion)}%"
							>
								<span class="absolute bottom-0.5 left-0 flex items-center gap-1 font-medium">
									{#if status === 'passed'}<Icon name="check" size={12} />{/if}
									Cible {formatValue(criterion, measure)}
								</span>
							</div>
						{/each}
						<div
							class="absolute inset-y-0 border-l border-ink-3"
							style:left="{time.x(selected.date)}%"
						></div>
						<svg
							aria-hidden="true"
							viewBox="0 0 100 100"
							preserveAspectRatio="none"
							class="absolute inset-0 size-full overflow-visible"
							fill="none"
						>
							{#if path}
								<path
									d="M{path}"
									class="stroke-level-3"
									stroke-width="2.25"
									stroke-linecap="round"
									stroke-linejoin="round"
									vector-effect="non-scaling-stroke"
								/>
							{/if}
						</svg>
						{#each dotted ? shown : [selected] as day (day.date)}
							<span
								class={[
									'absolute -translate-1/2 rounded-full',
									day === selected ? 'size-3.5 ring-2 ring-surface' : 'size-2',
									day.light ? 'border-[1.5px] border-level-3 bg-surface' : 'bg-level-3'
								]}
								style:left="{time.x(day.date)}%"
								style:top="{values.y(day.best)}%"
							></span>
						{/each}
					</div>
					<div aria-hidden="true" class="relative h-4">
						{#each time.ticks as { x, label, align } (label)}
							<span
								class={[
									'absolute whitespace-nowrap',
									align === 'center' && '-translate-x-1/2',
									align === 'end' && '-translate-x-full'
								]}
								style:left="{x}%"
							>
								{label}
							</span>
						{/each}
					</div>
				</div>

				<!-- Hauteur d’un résultat de session : passer d’un jour à l’autre ne déplace pas la page. -->
				<div class="flex min-h-19 flex-col border-t border-line pt-3">
					<p class="text-sm text-ink-2">{formatDay(selected.date)}</p>
					{#each selected.results as { id, sets, session } (id)}
						<p class="font-medium">{formatSets(sets, measure)}</p>
						{#if session}<p class="text-sm text-ink-2">{sessionText(session, measure)}</p>{/if}
					{/each}
				</div>
			{:else}
				<p class="text-ink-2">Rien de noté sur cette période.</p>
			{/if}
		{/if}
	</div>
</section>
