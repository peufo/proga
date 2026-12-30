import {
	AnimationMixer,
	Box3,
	BoxGeometry,
	DirectionalLight,
	HemisphereLight,
	MathUtils,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShadowMaterial,
	Vector3,
	WebGLRenderer
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { findBone, toClip, type Block, type Movement } from './movement.js';

export type Player = {
	/** Durée d'une boucle, en secondes. */
	duration: number;
	play(): void;
	pause(): void;
	seek(seconds: number): void;
	dispose(): void;
};

// Teintes neutres, lisibles sur le fond clair comme sur le fond sombre. Les couleurs du GLB
// sont ignorées : elles y sont figées sur les muscles de la pompe.
const BODY_COLOR = '#c2bcae';
const BLOCK_COLOR = '#7d8288';

/** Vue de trois quarts, légèrement plongeante. */
const VIEW = new Vector3(0.57, 0.25, 0.82).normalize();
/** Le corps dépasse les articulations : 17 cm pour le crâne, moins ailleurs. */
const BODY_MARGIN = 0.18;

/** Avatar du fichier GLB, dans sa pose de repos. */
export async function readAvatar(file: ArrayBuffer) {
	return (await new GLTFLoader().parseAsync(file, '')).scene;
}

/** Place `movement` dans `canvas`, à l'arrêt sur sa première image. */
export async function createPlayer(
	canvas: HTMLCanvasElement,
	movement: Movement,
	avatarFile: ArrayBuffer
): Promise<Player> {
	const avatar = await readAvatar(avatarFile);
	const clip = toClip(movement, avatar);
	const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.shadowMap.enabled = true;

	const mixer = new AnimationMixer(avatar);
	mixer.clipAction(clip).play();

	const body = new MeshStandardMaterial({ color: BODY_COLOR, roughness: 0.75 });
	avatar.traverse((node) => {
		if (!(node instanceof Mesh)) return;
		node.material = body;
		node.castShadow = true;
		node.receiveShadow = true;
		// La boîte du maillage est celle du repos : le corps en sort dès qu'il bouge.
		node.frustumCulled = false;
	});

	const blocks = (movement.blocks ?? []).map(createBlock);
	const floor = new Mesh(new PlaneGeometry(8, 8), new ShadowMaterial({ opacity: 0.22 }));
	floor.rotation.x = -Math.PI / 2;
	floor.receiveShadow = true;

	const bounds = movementBounds();
	const center = bounds.getCenter(new Vector3());
	const sun = createSun(center);
	const scene = new Scene();
	scene.add(avatar, ...blocks, floor, new HemisphereLight('#ffffff', '#8a8a8a', 1.8));
	scene.add(sun, sun.target);

	const camera = new PerspectiveCamera(28, 1, 0.1, 50);
	const render = () => renderer.render(scene, camera);

	const observer = new ResizeObserver(() => {
		const { clientWidth, clientHeight } = canvas;
		if (!clientWidth || !clientHeight) return;
		renderer.setSize(clientWidth, clientHeight, false);
		camera.aspect = clientWidth / clientHeight;
		frameBounds(camera, bounds);
		render();
	});
	observer.observe(canvas);
	// Le système peut reprendre le contexte d'une page en arrière-plan : three le reconstruit,
	// mais ne redessine pas une image à l'arrêt.
	canvas.addEventListener('webglcontextrestored', render);

	/** Volume occupé par le corps et ses appuis sur tout le mouvement. */
	function movementBounds() {
		const box = new Box3();
		const joints = movement.bones.map((name) => findBone(avatar, name));
		for (let i = 0; i < movement.rotations.length; i++) {
			mixer.setTime(i / movement.fps);
			for (const joint of joints) box.expandByPoint(joint.getWorldPosition(new Vector3()));
		}
		mixer.setTime(0);
		box.expandByScalar(BODY_MARGIN);
		for (const block of blocks) box.expandByObject(block);
		return box;
	}

	return {
		duration: clip.duration,
		play() {
			let last: number | undefined;
			renderer.setAnimationLoop((now: number) => {
				mixer.update((now - (last ?? now)) / 1000);
				last = now;
				render();
			});
		},
		pause() {
			renderer.setAnimationLoop(null);
		},
		seek(seconds) {
			mixer.setTime(seconds);
			render();
		},
		dispose() {
			observer.disconnect();
			canvas.removeEventListener('webglcontextrestored', render);
			renderer.dispose();
			// Rend le contexte et sa mémoire tout de suite : les navigateurs en limitent le nombre.
			renderer.forceContextLoss();
		}
	};
}

function createBlock({ position, size }: Block) {
	const [x = 0, y = 0, z = 0] = position;
	const [width = 0, depth = 0, height = 0] = size;
	// Du repère de Blender (Z vers le haut) à celui de three (Y vers le haut).
	const block = new Mesh(
		new BoxGeometry(width, height, depth),
		new MeshStandardMaterial({ color: BLOCK_COLOR, roughness: 0.8 })
	);
	block.position.set(x, z, -y);
	block.castShadow = true;
	block.receiveShadow = true;
	return block;
}

function createSun(target: Vector3) {
	const sun = new DirectionalLight('#ffffff', 2.4);
	sun.position.copy(target).add(new Vector3(1.2, 4, 1.8));
	sun.target.position.copy(target);
	sun.castShadow = true;
	sun.shadow.mapSize.set(1024, 1024);
	sun.shadow.radius = 5;
	sun.shadow.normalBias = 0.02;
	Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, far: 9 });
	return sun;
}

/** Recule la caméra juste assez pour que `bounds` tienne dans la vue, en largeur et en hauteur. */
function frameBounds(camera: PerspectiveCamera, bounds: Box3) {
	const center = bounds.getCenter(new Vector3());
	const size = bounds.getSize(new Vector3());
	const tanY = Math.tan(MathUtils.degToRad(camera.fov) / 2);
	const tanX = tanY * camera.aspect;

	camera.position.copy(center).add(VIEW);
	camera.lookAt(center);
	const toCamera = camera.quaternion.clone().invert();

	let distance = 0;
	for (const x of [-0.5, 0.5]) {
		for (const y of [-0.5, 0.5]) {
			for (const z of [-0.5, 0.5]) {
				const corner = new Vector3(x, y, z).multiply(size).applyQuaternion(toCamera);
				const needed = Math.max(Math.abs(corner.x) / tanX, Math.abs(corner.y) / tanY);
				distance = Math.max(distance, corner.z + needed);
			}
		}
	}
	camera.position.copy(center).addScaledVector(VIEW, distance);
	camera.updateProjectionMatrix();
}
