import { flushSync } from 'svelte';

interface Options {
	/** Envoie le formulaire. */
	request: () => void;
	/** Vrai pendant un envoi. */
	isPending: () => boolean;
}

/** Réglage enregistré dès qu'on le touche ; un échec rend celui d'avant. */
export class InstantChoice<T> {
	/** Choix pas encore enregistré. */
	wanted = $state.raw<T>();
	failed = $state(false);
	readonly #options: Options;

	constructor(options: Options) {
		this.#options = options;
	}

	choose(value: T) {
		this.wanted = value;
		this.failed = false;
		// Un envoi à la fois : le dernier choix part à la fin de l'envoi en cours.
		if (!this.#options.isPending()) this.#request();
	}

	async send(submit: () => Promise<boolean>) {
		const sent = this.wanted;
		try {
			this.failed = !(await submit());
		} catch {
			this.failed = true;
		}
		if (this.wanted === sent) this.wanted = undefined;
		else this.#request();
	}

	/** Les champs du formulaire suivent d'abord le choix. */
	#request() {
		flushSync();
		this.#options.request();
	}
}
