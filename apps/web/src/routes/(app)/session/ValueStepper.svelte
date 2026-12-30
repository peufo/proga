<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { VALUE_MAX } from './draft.js';
	import { UNITS } from '#lib/format/measures.js';

	// Valeur d'une série, à corriger d'un pouce ou au clavier.
	type Props = {
		label: string;
		/** `null` : rien n'est encore saisi. */
		value: number | null;
		measure: 'seconds' | 'reps';
		onchange: (value: number) => void;
	};

	let { label, value, measure, onchange }: Props = $props();

	const id = $props.id();
	const button =
		'flex size-12 items-center justify-center rounded-xl border border-line-strong bg-raised text-ink transition-colors duration-150 hover:bg-hover disabled:opacity-45';

	let before: number | null = null;

	function read(event: Event & { currentTarget: HTMLInputElement }) {
		const text = event.currentTarget.value.trim();
		if (/^\d+$/.test(text)) onchange(Math.min(VALUE_MAX, Number(text)));
	}

	/** Un champ laissé vide ou illisible revient à sa valeur d'avant la saisie. */
	function restore({ currentTarget: field }: Event & { currentTarget: HTMLInputElement }) {
		if (before !== null && !/^\d+$/.test(field.value.trim())) onchange(before);
		field.value = value === null ? '' : String(value);
	}
</script>

<div class="flex min-h-12 items-center justify-between gap-3">
	<label for={id} class="font-medium">{label}</label>
	<div class="flex items-center gap-2">
		<button
			type="button"
			class={button}
			aria-label="{label} : moins"
			disabled={!value}
			onclick={() => onchange((value ?? 0) - 1)}
		>
			<svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" aria-hidden="true">
				<path d="M5 12h14" stroke-width="1.75" stroke-linecap="round" />
			</svg>
		</button>
		<div class="flex w-20 items-baseline justify-center gap-1">
			<input
				{id}
				type="text"
				inputmode="numeric"
				autocomplete="off"
				value={value ?? ''}
				placeholder="–"
				onfocus={() => (before = value)}
				oninput={read}
				onblur={restore}
				class="field-sizing-content min-w-6 rounded-md bg-transparent text-center text-xl font-semibold tabular-nums"
			/>
			<span class="text-sm text-ink-2">{UNITS[measure]}</span>
		</div>
		<button
			type="button"
			class={button}
			aria-label="{label} : plus"
			disabled={value === VALUE_MAX}
			onclick={() => onchange((value ?? 0) + 1)}
		>
			<Icon name="plus" size={20} />
		</button>
	</div>
</div>
