---
id: t17
title: "Écran de session en blocs : échauffement, figure, renforcement, souplesse"
status: ready
priority: normal
story: doc/story/sport.md
depends_on: [t14, t16]
plan_required: true
lane:
review:
model: opus
effort:
zones: [apps/web/src/routes/(app)/session, apps/web/src/routes/(app)/SessionCard.svelte, apps/web/src/lib/server/domain/session, apps/web/e2e, apps/web/DESIGN.md, doc/story/sport.md]
branch:
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Session de 4 à 10 minutes aujourd'hui ; Jonas choisira la durée avec un curseur, de 10 à 80 min par pas de 10, à 40 par défaut. Règles et raisons : `doc/story/sport.md`, « La suite : une session complète ».

L'écran enchaîne aujourd'hui les exercices sans les regrouper, et ne connaît que des séries dosées. L'échauffement et les étirements n'ont ni critère ni progression.

Choix proposés : l'échauffement ne s'enregistre pas ; un étirement s'enregistre comme un résultat sans objectif ni retour, comme une saisie sur sa fiche, et compte donc dans la suite de jours (décision déjà prise : « souplesse comprise »).

À vérifier : un résultat sans objectif sert à se situer quand son exercice est utilisé par une étape (`dosage.ts`, `objectiveOf`). Les deux étirements actuels ne le sont pas.

## Done criteria
- [ ] L'écran de départ montre les quatre blocs, leur contenu et leur durée ; un bloc vide ne s'affiche pas.
- [ ] L'échauffement se déroule avant la figure, avec son minuteur, et peut se passer. Il n'enregistre rien.
- [ ] Les étirements se déroulent à la fin, avec le même chronomètre que les tenues, côté par côté si besoin. Ils sont enregistrés et ne demandent pas de retour.
- [ ] À 20 min ou moins, l'échauffement prend sa liste courte et la souplesse se réduit ; à 10 min, il n'y a pas de souplesse.
- [ ] Recharger la page ou revenir dans la journée reprend au bon bloc, sans refaire l'échauffement.
- [ ] L'écran est vérifié à 375 px, clair et sombre.
- [ ] La story et `apps/web/DESIGN.md` sont à jour.
- [ ] Les tests passent, e2e de la session compris

## Plan

## Questions

## Review

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
