/** Attente d'une relecture, au plus : un réseau bloqué ne retient pas l'écran. */
export const READ_TIMEOUT_MS = 5000;

/** `reading`, ou une erreur s'il n'a pas répondu à temps. */
export async function inTime<T>(reading: Promise<T>): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const tooLate = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new Error('No answer in time')), READ_TIMEOUT_MS);
	});
	try {
		return await Promise.race([reading, tooLate]);
	} finally {
		clearTimeout(timer);
	}
}
