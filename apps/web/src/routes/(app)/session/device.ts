// Écran allumé et signal sonore : deux aides facultatives. Un navigateur qui les refuse ne bloque
// rien, le décompte à l'écran suffit.

/** Garde l'écran allumé tant que la page est visible ; rend de quoi arrêter. */
export function keepScreenOn(): () => void {
	let lock: WakeLockSentinel | undefined;
	let stopped = false;

	// Le navigateur relâche l'écran quand la page est cachée : on le redemande au retour.
	async function request() {
		if (document.visibilityState !== 'visible') return;
		try {
			const granted = await navigator.wakeLock.request('screen');
			if (stopped) await granted.release();
			else lock = granted;
		} catch {
			// Absent, refusé, ou batterie faible.
		}
	}

	void request();
	document.addEventListener('visibilitychange', request);
	return () => {
		stopped = true;
		document.removeEventListener('visibilitychange', request);
		void lock?.release().catch(() => {});
	};
}

let audio: AudioContext | undefined;

/** À appeler pendant un clic : iOS n'autorise le son qu'après un geste. */
export function unlockSound() {
	try {
		audio ??= new AudioContext();
		void audio.resume().catch(() => {});
	} catch {
		// Pas de son.
	}
}

/** Libère la sortie audio, jusqu'au prochain `unlockSound`. */
export function releaseSound() {
	void audio?.suspend().catch(() => {});
}

/** Signal court, page visible seulement. */
export function beep() {
	if (audio?.state !== 'running' || document.visibilityState !== 'visible') return;
	const { currentTime: start, destination } = audio;
	const tone = audio.createOscillator();
	const volume = audio.createGain();
	tone.frequency.value = 880;
	volume.gain.setValueAtTime(0.25, start);
	volume.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
	tone.connect(volume).connect(destination);
	tone.start(start);
	tone.stop(start + 0.3);
}
