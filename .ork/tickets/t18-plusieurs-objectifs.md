---
id: t18
title: "Suivre plusieurs objectifs à la fois"
status: ready
priority: normal
story: doc/story/sport.md
depends_on: [t16]
plan_required: true
lane:
review: required
model: opus
effort:
zones: [apps/web/prisma, apps/web/src/lib/server/domain/progress, apps/web/src/lib/server/domain/session, apps/web/src/lib/server/web, apps/web/src/lib/server/testing/seed.ts, apps/web/src/lib/components/home, apps/web/src/lib/components/tree, apps/web/src/routes/(app), apps/web/e2e, doc/story/sport.md]
branch:
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Session de 4 à 10 minutes aujourd'hui ; Jonas choisira la durée avec un curseur, de 10 à 80 min par pas de 10, à 40 par défaut. Règles et raisons : `doc/story/sport.md`, « La suite : une session complète ».

Décision de Jonas du 2026-12-30, qui remplace « un seul suivi à la fois ».

Faits :
- `Goal.ownerId` est unique dans `apps/web/prisma/schema.prisma`, et `chooseGoal` remplace la ligne sur place.
- `Progress.goal` et `path` sont uniques (`apps/web/src/lib/server/domain/progress/progress.ts`) ; l'accueil (`GoalProgress.svelte`), la grille et `StepSheet.svelte`, la session (`SessionPlan.goal`) et la seed les lisent.
- L'arbre n'a que le L-sit : la valeur visible attend une deuxième figure, mais deux étapes sans lien entre elles suffisent aux tests.

## Done criteria
- [ ] On ajoute et on retire un objectif depuis la feuille d'une étape ; ajouter deux fois le même ne crée pas de doublon.
- [ ] La migration garde l'objectif existant.
- [ ] L'accueil montre chaque objectif avec sa part du chemin et ses étapes en cours.
- [ ] La grille marque tous les objectifs et leurs chemins.
- [ ] La zone du jour se choisit parmi celles de tous les objectifs non atteints ; la figure est celle d'un objectif que cette zone sert, le moins récemment travaillé d'abord.
- [ ] Un objectif atteint n'arrête pas la session tant qu'un autre est ouvert.
- [ ] Un objectif dont l'étape a disparu de l'arbre est ignoré, sans être effacé.
- [ ] La story est à jour.
- [ ] Les tests passent, e2e de l'accueil et de l'arbre compris

## Plan

## Questions

## Review

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
- 2026-12-30 — après l'intégration : Jonas lance `bun run db:migrate` dans le checkout principal
