import {
	AnimationClip,
	PropertyBinding,
	Quaternion,
	QuaternionKeyframeTrack,
	Vector3,
	VectorKeyframeTrack,
	type Object3D
} from 'three';

/** Pavé posé dans la scène : centre et taille en mètres, dans le repère de Blender (Z vers le haut). */
export type Block = { position: number[]; size: number[] };

/** Mouvement exporté de Blender (`animation/movements/export.py`), relatif au squelette au repos. */
export type Movement = {
	name: string;
	fps: number;
	bones: string[];
	/** Décalage du bassin à chaque image, dans les axes de l'os. */
	pelvis: number[][];
	/** Rotation de chaque os à chaque image, en quaternions `wxyz`. */
	rotations: number[][][];
	/** Appuis surélevés dont le mouvement a besoin (les cales du L-sit). */
	blocks?: Block[];
};

/** three retire les points des noms de nœuds du GLB (`hand.L` y devient `handL`). */
export function findBone(avatar: Object3D, name: string): Object3D {
	const bone = avatar.getObjectByName(PropertyBinding.sanitizeNodeName(name));
	if (!bone) throw new Error(`Bone not found in the avatar: ${name}`);
	return bone;
}

/** Clip three du mouvement, pour un avatar encore dans sa pose de repos. */
export function toClip(movement: Movement, avatar: Object3D): AnimationClip {
	const { fps, bones, rotations, pelvis } = movement;
	// La première image est rejouée à la fin : la boucle se referme sans à-coup.
	const closed = <T>(frames: T[]) => [...frames, ...frames.slice(0, 1)];
	const times = closed(rotations).map((_, i) => i / fps);

	const tracks = bones.map((name, b) => {
		const bone = findBone(avatar, name);
		const values = closed(rotations).flatMap((frame) => {
			const [w, x, y, z] = frame[b] ?? [];
			return bone.quaternion
				.clone()
				.multiply(new Quaternion(x, y, z, w))
				.normalize()
				.toArray();
		});
		return new QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, values);
	});

	const root = findBone(avatar, 'pelvis');
	const positions = closed(pelvis).flatMap(([x, y, z]) =>
		new Vector3(x, y, z).applyQuaternion(root.quaternion).add(root.position).toArray()
	);

	return new AnimationClip(movement.name, rotations.length / fps, [
		...tracks,
		new VectorKeyframeTrack(`${root.name}.position`, times, positions)
	]);
}
