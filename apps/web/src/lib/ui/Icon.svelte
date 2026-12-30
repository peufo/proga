<script lang="ts" module>
	// Jeu d'icônes de Proga : trait de 1,75 sur une grille de 24, extrémités arrondies.
	const paths = {
		plus: '<path d="M12 5v14M5 12h14"/>',
		minus: '<path d="M5 12h14"/>',
		search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
		'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
		'arrow-left': '<path d="M19 12H5M11 18l-6-6 6-6"/>',
		'chevron-left': '<path d="m15 18-6-6 6-6"/>',
		'chevron-right': '<path d="m9 18 6-6-6-6"/>',
		x: '<path d="M18 6 6 18M6 6l12 12"/>',
		circle: '<circle cx="12" cy="12" r="8.5"/>',
		check: '<path d="M20 6 9 17l-5-5"/>',
		eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
		undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
		trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
		pencil: '<path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
		alert:
			'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
		info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
		play: '<path d="M7 4.5v15l12-7.5Z"/>',
		pause: '<path d="M8.5 5v14M15.5 5v14"/>',
		clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
		calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
		today:
			'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8.5 15.5l2.5 2.5 4.5-4.5"/>',
		home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v12h14V9M10 21v-6h4v6"/>',
		'domain-pull': '<path d="M4 4h16M12 20V9M7.5 13.5 12 9l4.5 4.5"/>',
		'domain-core': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/>',
		'domain-push': '<path d="M4 20h16M12 4v11M7.5 10.5 12 15l4.5-4.5"/>',
		'domain-balance': '<path d="M3 9h18M12 9 7 20h10Z"/>',
		'domain-mobility':
			'<path d="M4 15a8.5 8.5 0 0 1 16 0M4 15l-1-4.5M4 15l4.5-1M20 15l1-4.5M20 15l-4.5-1"/>',
		'domain-legs': '<path d="M9 3v8l-2 4v6M15 3v8l2 4v6"/>',
		tree: '<rect x="2.5" y="4" width="6" height="6" rx="1.5"/><rect x="2.5" y="14" width="6" height="6" rx="1.5"/><rect x="15.5" y="9" width="6" height="6" rx="1.5"/><path d="M8.5 7H12v10H8.5M12 12h3.5"/>',
		body: '<circle cx="12" cy="4.5" r="2"/><path d="M4.5 9.5h15M12 9.5V15M12 15l-3.5 6M12 15l3.5 6"/>',
		flag: '<path d="M5 21V4M5 4h13l-3 4.5 3 4.5H5"/>',
		sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
		moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
		monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
		more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
		logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
		user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
		settings:
			'<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'
	} as const;

	export type IconName = keyof typeof paths;
	export const iconNames = Object.keys(paths) as IconName[];
</script>

<script lang="ts">
	type Props = {
		name: IconName;
		size?: number;
		/** Texte alternatif ; sans lui, l'icône est décorative. */
		label?: string;
		class?: string;
	};

	let { name, size = 18, label, class: className = '' }: Props = $props();
</script>

<svg
	viewBox="0 0 24 24"
	width={size}
	height={size}
	fill="none"
	stroke="currentColor"
	stroke-width="1.75"
	stroke-linecap="round"
	stroke-linejoin="round"
	class="shrink-0 {className}"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- chemins statiques définis ci-dessus -->
	{@html paths[name]}
</svg>
