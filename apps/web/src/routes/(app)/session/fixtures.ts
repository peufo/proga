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
	next: null
};

export const plan: SessionPlan = {
	sessionId: 'session-1',
	today: '2026-12-29',
	goal: 'open',
	light: { reason: null, chosen: null },
	exercises: [exercise],
	tooHard: [],
	done: [],
	passed: []
};
