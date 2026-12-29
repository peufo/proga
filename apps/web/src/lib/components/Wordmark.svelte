<script lang="ts">
	// Logo provisoire : une figure en équilibre sur les mains, puis le nom. `size` est la
	// hauteur de la figure, en pixels.
	let { size = 22 }: { size?: number } = $props();
</script>

<p class="flex items-center gap-2 text-ink" style:font-size="{size * 0.9}px">
	<svg
		viewBox="0 0 24 24"
		width={size}
		height={size}
		fill="none"
		stroke="currentColor"
		stroke-width="2.25"
		stroke-linecap="round"
		stroke-linejoin="round"
		class="shrink-0 text-mark"
		aria-hidden="true"
	>
		<circle cx="12" cy="17" r="2.25" /><path d="M6 21v-6l6-4 6 4v6M12 11V7.5L7 3M12 7.5 17 3" />
	</svg>
	<span class="leading-none font-bold tracking-tight">proga</span>
</p>
