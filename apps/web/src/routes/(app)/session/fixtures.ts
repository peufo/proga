// Une session d'un exercice, pour les specs de l'accueil et de la session.
import type { PlannedExercise, SessionPlan } from '#lib/server/domain/index.js';

export const exercise: PlannedExercise = {
	ids: { opening: 'opening-1', sets: 'sets-1' },
	exerciseId: 'hold',
	name: 'Tenue',
	measure: 'seconds',
	oneSided: false,
	cues: [],
	criterion: 20,
	rest: 60,
	objective: { target: 12, reason: 'good', change: 1, holdLeft: 0 },
	normal: { opening: null, count: 3 },
	light: { opening: null, count: 1 },
	next: null,
	zone: null,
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

export const plan: SessionPlan = {
	sessionId: 'session-1',
	today: '2026-12-29',
	goal: 'open',
	lightReason: null,
	queue: [exercise],
	tooHard: [],
	done: [],
	passed: []
};
