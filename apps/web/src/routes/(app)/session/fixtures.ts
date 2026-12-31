// Une session d'un exercice, pour les specs de l'accueil et de la session.
import type {
	PlannedExercise,
	PlannedStretch,
	SessionPlan,
	WarmUpMove
} from '#lib/server/domain/index.js';
import type { DraftStorage } from './draft';

export const exercise: PlannedExercise = {
	ids: { opening: 'opening-1', sets: 'sets-1' },
	exerciseId: 'hold',
	name: 'Tenue',
	measure: 'seconds',
	oneSided: false,
	cues: [],
	criterion: 20,
	rest: 60,
	equipment: [],
	objective: { target: 12, reason: 'good', change: 1, holdLeft: 0 },
	normal: { opening: null, count: 3 },
	light: { opening: null, count: 1 },
	next: null,
	zone: null,
	fallbackFor: [],
	balance: false,
	seconds: { normal: 200, light: 50 },
	opened: false,
	passed: false,
	done: false
};

export const reinforcement: PlannedExercise = {
	...exercise,
	ids: { opening: 'opening-2', sets: 'sets-2' },
	exerciseId: 'crunch',
	name: 'Crunch',
	zone: 'abs',
	seconds: { normal: 300, light: 300 }
};

/** Étirement d'un côté puis de l'autre : 80 s par tenue, changement compris. */
export const stretch: PlannedStretch = {
	ids: { sets: 'sets-3' },
	exerciseId: 'lunge',
	name: 'Fente',
	measure: 'seconds',
	oneSided: true,
	cues: ['Bassin en avant'],
	hold: 30,
	equipment: [],
	done: false
};

/** 45 s par tenue. Avec `stretch`, un tour tient en 3 min et deux en 5. */
export const fold: PlannedStretch = {
	...stretch,
	ids: { sets: 'sets-4' },
	exerciseId: 'fold',
	name: 'Flexion',
	oneSided: false
};

const move = (exerciseId: string, name: string, seconds: number): WarmUpMove => ({
	exerciseId,
	name,
	cues: ['Doucement'],
	oneSided: exerciseId === 'swing',
	seconds,
	equipment: []
});

/** 5 min, ou 3 en version courte, mise en place comprise. */
export const warmUp: SessionPlan['warmUp'] = {
	normal: [move('jacks', 'Jumping jacks', 150), move('swing', 'Balancés de jambe', 140)],
	short: [move('jacks', 'Jumping jacks', 90), move('swing', 'Balancés de jambe', 80)]
};

export const plan: SessionPlan = {
	sessionId: 'session-1',
	today: '2026-12-29',
	goal: { id: 'hold-1', name: 'Tenue', measure: 'seconds', criterion: 20 },
	goals: { total: 1, open: 1 },
	equipment: ['bar', 'blocks', 'handles', 'support', 'wall'],
	lightReason: null,
	queue: [exercise],
	warmUp: { normal: [], short: [] },
	stretches: [],
	tooHard: [],
	done: [],
	passed: []
};

/** Le stockage d'un téléphone. */
export function memory(): DraftStorage {
	const items = new Map<string, string>();
	return {
		getItem: (key) => items.get(key) ?? null,
		setItem: (key, value) => void items.set(key, value),
		removeItem: (key) => void items.delete(key)
	};
}
