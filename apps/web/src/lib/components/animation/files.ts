// Fichiers que le lecteur attend, à part de lui : ils se téléchargent en même temps que three.
import type { Avatar } from '#lib/server/domain/index.js';
import anatomical from './avatars/anatomical.glb?url';
import classic from './avatars/classic.glb?url';
import hero from './avatars/hero.glb?url';
import ninja from './avatars/ninja.glb?url';
import robot from './avatars/robot.glb?url';
import stickman from './avatars/stickman.glb?url';
import type { Movement } from './movement.js';

const AVATAR_URLS: Record<Avatar, string> = { stickman, classic, robot, ninja, hero, anatomical };

async function fetchFile(url: string): Promise<Response> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url} answered ${response.status}`);
	return response;
}

export async function fetchAvatar(avatar: Avatar): Promise<ArrayBuffer> {
	return (await fetchFile(AVATAR_URLS[avatar])).arrayBuffer();
}

/** Mouvement de la banque, déjà contrôlé par `catalog:check`. */
export async function fetchMovement(url: string): Promise<Movement> {
	return (await fetchFile(url)).json();
}
