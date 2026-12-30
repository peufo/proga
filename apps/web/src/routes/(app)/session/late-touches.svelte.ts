/** Temps pendant lequel un toucher visait encore ce qui vient d'être remplacé. */
const SETTLE_MS = 800;

/**
 * Écarte un toucher destiné à ce que `shown` remplace : le bouton suivant prend souvent la place du
 * précédent. À appeler à la création d'un composant, et à brancher sur `onclickcapture`.
 *
 * @param shown ce qui est affiché ; `undefined` tant qu'il n'y a rien
 */
export function ignoreLateTouches(shown: () => string | null | undefined) {
	const current = $derived(shown());
	let before: string | null | undefined;
	let changedAt = -Infinity;

	$effect(() => {
		if (before !== undefined) changedAt = performance.now();
		before = current;
	});

	return (event: MouseEvent) => {
		if (performance.now() - changedAt >= SETTLE_MS) return;
		event.preventDefault();
		event.stopPropagation();
	};
}
