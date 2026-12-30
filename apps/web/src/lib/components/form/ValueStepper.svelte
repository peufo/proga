<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { UNITS, VALUE_MAX } from '#lib/format/measures.js';

	// Valeur d'une série, à corriger d'un pouce ou au clavier.
	type Props = {
		label: string;
		/** `null` : rien n'est encore saisi. */
		value: number | null;
		measure: 'seconds' | 'reps';
		onchange: (value: number) => void;
		/** Série vide avant la saisie, et laissée vide ou illisible. */
		onclear?: () => void;
		/** Dans un remote form : nom du champ. */
		name?: string;
		error?: string;
	};

	let { label, value, measure, onchange, onclear, name, error }: Props = $props();

	const id = $props.id();
	// En px : à 200 % de texte, la ligne doit encore tenir sur un téléphone.
	const button =
		'flex size-[48px] shrink-0 items-center justify-center rounded-xl border border-line-strong bg-raised text-ink transition-colors duration-150 hover:bg-hover disabled:opacity-45';

	let before: number | null = null;

	function read(event: Event & { currentTarget: HTMLInputElement }) {
		const text = event.currentTarget.value.trim();
		if (/^\d+$/.test(text)) onchange(Math.min(VALUE_MAX, Number(text)));
	}

	/**
	 * Un champ laissé vide ou illisible revient à sa valeur d'avant la saisie, aussi avant un envoi
	 * par Entrée.
	 */
	function restore({ currentTarget: field }: Event & { currentTarget: HTMLInputElement }) {
		if (!/^\d+$/.test(field.value.trim())) {
			if (before === null) onclear?.();
			else onchange(before);
		}
		field.value = value === null ? '' : String(value);
	}
</script>

<div class="flex flex-col gap-1">
	<div class="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1">
		<label for={id} class="font-medium">{label}</label>
		<div class="flex items-center gap-2">
			<button
				type="button"
				class={button}
				aria-label="{label} : moins"
				disabled={!value}
				onclick={() => onchange((value ?? 0) - 1)}
			>
				<Icon name="minus" size={20} />
			</button>
			<div class="flex w-20 items-baseline justify-center gap-1">
				<input
					{id}
					{name}
					type="text"
					inputmode="numeric"
					autocomplete="off"
					value={value ?? ''}
					placeholder="–"
					onfocus={() => (before = value)}
					oninput={read}
					onblur={restore}
					onkeydown={(event) => event.key === 'Enter' && restore(event)}
					aria-invalid={error ? 'true' : undefined}
					aria-describedby={error ? `${id}-error` : undefined}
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
	{#if error}<p id="{id}-error" class="text-sm text-danger">{error}</p>{/if}
</div>
