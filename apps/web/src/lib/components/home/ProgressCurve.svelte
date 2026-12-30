<script lang="ts">
	import { formatDay, formatShortDay } from '#lib/format/dates.js';
	import type { HomeGoal } from '#lib/server/web/home.js';
	import Icon from '#lib/ui/Icon.svelte';

	// La part du chemin parcourue, semaine après semaine, sous la ligne de l'objectif. L'échelle va
	// toujours de 0 à 100 % : monter, c'est se rapprocher de la ligne. Encre neutre : c'est un
	// constat, le teal reste à l'action. Pas de prolongement vers l'objectif, qui se lirait comme
	// une date promise.
	type Props = {
		/** Du plus ancien à aujourd'hui, deux points au moins. */
		points: HomeGoal['curve'];
		goal: string;
		/** Le jour a changé depuis la lecture : le dernier point n'est plus d'aujourd'hui. */
		outdated?: boolean;
	};

	let { points, goal, outdated = false }: Props = $props();

	const start = $derived(points[0]);
	const end = $derived(points.at(-1));

	// Le tracé s'étire à la largeur, en pour cent ; les textes restent hors du dessin pour suivre
	// la taille de police.
	const line = $derived(
		points
			.map(({ percent }, i) => `${((100 * i) / (points.length - 1)).toFixed(2)} ${100 - percent}`)
			.join('L')
	);
</script>

{#if start && end}
	<div
		role="img"
		aria-label="Chemin parcouru vers {goal} : {start.percent} % le {formatDay(
			start.date
		)}, {end.percent} % {outdated ? `le ${formatDay(end.date)}` : 'aujourd’hui'}."
		class="flex flex-col gap-1.5 text-xs text-ink-3 tabular-nums"
	>
		<div class="flex items-center justify-between gap-3">
			<span class="flex min-w-0 items-center gap-1 text-ink-2">
				<Icon name="flag" size={14} />{goal}
			</span>
			<span>100&nbsp;%</span>
		</div>
		<div class="relative h-28 border-y border-line">
			<!-- Le dernier point déborde du tracé d’une demi-largeur. -->
			<div class="absolute inset-y-0 right-1.5 left-0">
				<svg
					aria-hidden="true"
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					class="absolute size-full"
					fill="none"
				>
					<path d="M{line}V100H0Z" class="fill-level-0/40" />
					<path
						d="M{line}"
						class="stroke-level-3"
						stroke-width="2.25"
						stroke-linecap="round"
						stroke-linejoin="round"
						vector-effect="non-scaling-stroke"
					/>
				</svg>
				<span
					class="absolute right-0 size-3 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-level-3"
					style:top="{100 - end.percent}%"
				></span>
			</div>
		</div>
		<div class="flex items-start justify-between gap-3">
			<span>{formatShortDay(start.date, end.date)} : {start.percent}&nbsp;%</span>
			<span>
				{outdated ? formatShortDay(end.date, end.date) : 'aujourd’hui'} :
				<span class="font-semibold text-ink">{end.percent}&nbsp;%</span>
			</span>
		</div>
	</div>
{/if}
