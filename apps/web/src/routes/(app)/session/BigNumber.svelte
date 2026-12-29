<script lang="ts">
	// Le nombre de l'écran, lisible téléphone posé au sol.
	type Props = {
		value: number | string;
		label: string;
		tone?: 'ink' | 'accent';
		/** Un minuteur : annoncé comme tel, sans lire chaque seconde. */
		timer?: boolean;
	};

	let { value, label, tone = 'ink', timer = false }: Props = $props();
</script>

<div class="flex flex-1 flex-col items-center justify-center gap-2 py-4 text-center">
	<p
		role={timer ? 'timer' : undefined}
		class={[
			'text-[7rem] leading-none font-semibold tracking-tight tabular-nums',
			tone === 'accent' && 'text-accent-text'
		]}
	>
		{value}
	</p>
	<p class="text-lg text-ink-2">{label}</p>
</div>
