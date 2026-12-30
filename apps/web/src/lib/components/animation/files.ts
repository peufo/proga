// Fichiers que le lecteur attend, à part de lui : ils se téléchargent en même temps que three.
import avatarUrl from './avatar.glb?url';
import type { Movement } from './movement.js';

async function fetchFile(url: string): Promise<Response> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url} answered ${response.status}`);
	return response;
}

export async function fetchAvatar(): Promise<ArrayBuffer> {
	return (await fetchFile(avatarUrl)).arrayBuffer();
}

/** Mouvement de la banque, déjà contrôlé par `catalog:check`. */
export async function fetchMovement(url: string): Promise<Movement> {
	return (await fetchFile(url)).json();
}
