---
id: t16
title: "Session : zone du jour, renforcement et budget de temps"
status: ready
priority: normal
story: doc/story/sport.md
depends_on: [t14]
plan_required: true
lane:
review:
model: opus
effort:
zones: [apps/web/src/lib/server/domain/session, apps/web/src/lib/server/domain/progress, apps/web/src/lib/server/testing, apps/web/src/routes/(app)/session, apps/web/src/routes/(app)/SessionCard.svelte, apps/web/e2e/session.e2e.ts, doc/story/sport.md]
branch:
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Session de 4 à 10 minutes aujourd'hui ; Jonas en veut 45 à 50, et la moitié en allégée. Règles et raisons : `doc/story/sport.md`, « La suite : une session complète ».

Le calcul de la session, avec un seul objectif. Les exercices de renforcement s'enchaînent dans l'écran actuel ; l'échauffement, la souplesse et la présentation en blocs sont dans t17, plusieurs objectifs dans t18.

Faits :
- `apps/web/src/lib/server/domain/session/plan.ts` ne prend que `current` (étapes en cours du chemin), `EXERCISES_MAX = 3` au plus. Rien n'estime une durée.
- Le plan est recalculé après chaque exercice enregistré (`saveResult` dans `apps/web/src/routes/(app)/session/session.remote.ts`). La zone et la liste du jour doivent donc rester les mêmes entre deux calculs.
- `doseStep` accepte une étape franchie : l'objectif est plafonné au critère, sans essai.
- `lightDayReason` (`apps/web/src/lib/server/domain/session/dosage.ts`) lit les résultats de tous les exercices : avec six exercices dosés, le jour léger serait proposé presque trois jours sur quatre.
- Le brouillon gardé sur le téléphone copie l'exercice : si `PlannedExercise` change de forme, monter `VERSION` dans `draft.ts`.

## Done criteria
- [ ] La zone du jour est, parmi celles que demandent les étapes en cours par « renforcé par », la moins récemment travaillée en renforcement ; jamais celle de la veille s'il y en a une autre.
- [ ] Le renforcement propose, pour chaque progression de la zone, son étape en cours, ou la dernière si tout est franchi ; la moins récemment travaillée d'abord, sans répéter un exercice de la figure.
- [ ] La session vise 45 min (22 en allégée), échauffement et souplesse compris, d'après une durée estimée par exercice (séries, côtés, mise en place, repos). Le renforcement prend le temps que la figure laisse.
- [ ] Enregistrer un exercice ne change ni la zone, ni la liste de ce qui reste ce jour-là, sauf la figure suivante ouverte par une étape franchie.
- [ ] Jour léger : deux fois moins de séries sur la figure, deux fois moins d'exercices de renforcement avec toutes leurs séries. Seul un échec sur la figure le propose ; la règle des deux jours normaux ne change pas.
- [ ] Sans lien « renforcé par », la session est la même qu'aujourd'hui.
- [ ] Une simulation sur plusieurs semaines montre la rotation des zones et la part de jours légers.
- [ ] L'accueil et l'écran de départ montrent la zone et la durée estimée.
- [ ] « Une session » dans la story décrit les nouvelles règles.
- [ ] Les tests passent, e2e de la session compris

## Plan

## Questions

## Review

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
