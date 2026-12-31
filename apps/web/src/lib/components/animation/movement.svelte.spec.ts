import { AnimationMixer, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import footSupportedLsit from '../../../../../../exercises/foot-supported-l-sit/movement.json';
import handstand from '../../../../../../exercises/handstand/movement.json';
import lsit from '../../../../../../exercises/l-sit/movement.json';
import pushup from '../../../../../../exercises/push-up/movement.json';
import { findBone, toClip } from './movement.js';
import { AVATARS, type Avatar } from '#lib/server/domain/settings/avatars.js';
import { fetchAvatar } from './files.js';
import { readAvatar } from './player.js';

const loadAvatar = async (avatar: Avatar) => readAvatar(await fetchAvatar(avatar));

// Sur les avatars réels : un axe, un ordre de quaternion ou un os au repos mal lu décolle les
// appuis du sol ou les fait glisser. Hauteurs du poignet et des orteils, paume ou pied posés.
const HANDS = ['hand.L', 'hand.R'];
const movements = [
	{ movement: footSupportedLsit, supports: HANDS, height: 0.223 },
	{ movement: lsit, supports: HANDS, height: 0.223 },
	{ movement: pushup, supports: [...HANDS, 'toes.L', 'toes.R'], height: 0.023 },
	{ movement: handstand, supports: HANDS, height: 0.023 }
];
const cases = AVATARS.flatMap((name) => movements.map((movement) => ({ name, ...movement })));

describe('toClip', () => {
	it.each(cases)(
		'keeps the supports of $movement.name in place on the $name avatar',
		async ({ name, movement, supports, height }) => {
			const avatar = await loadAvatar(name);
			const clip = toClip(movement, avatar);
			const mixer = new AnimationMixer(avatar);
			mixer.clipAction(clip).play();
			const positions = () =>
				supports.map((name) => findBone(avatar, name).getWorldPosition(new Vector3()));

			mixer.setTime(0);
			const start = positions();
			for (const { y } of start) expect(y).toBeCloseTo(height, 2);

			// Entre les images aussi : l'interpolation ne doit pas faire glisser les appuis.
			for (let t = 0; t < clip.duration; t += 1 / 30) {
				mixer.setTime(t);
				positions().forEach((position, i) => {
					expect(position.distanceTo(start[i] ?? new Vector3())).toBeLessThan(0.006);
				});
			}
		}
	);

	it('ends on its first image, so that the loop is seamless', async () => {
		const clip = toClip(pushup, await loadAvatar('stickman'));

		expect(clip.duration).toBe(pushup.rotations.length / pushup.fps);
		for (const { times, values } of clip.tracks) {
			const size = values.length / times.length;
			expect(times.at(-1)).toBeCloseTo(clip.duration);
			expect(values.slice(-size)).toEqual(values.slice(0, size));
		}
	});

	it('refuses a movement made for another skeleton', async () => {
		const avatar = await loadAvatar('stickman');

		expect(() => toClip({ ...pushup, bones: ['tail'] }, avatar)).toThrow('tail');
	});
});
