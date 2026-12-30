---
id: t14
title: "Banque et arbre : zones, liens « renforcé par », étirements et échauffement"
status: ready
priority: normal
story: doc/story/sport.md
depends_on: []
plan_required: true
lane:
review:
model: opus
effort:
zones: [apps/web/src/lib/server/catalog, apps/web/src/lib/server/testing/test-catalog.ts, apps/web/scripts/check-catalog.ts, exercises, tree.json, doc/story/sport.md]
branch:
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Session de 4 à 10 minutes aujourd'hui ; Jonas en veut 45 à 50, et la moitié en allégée. Règles et raisons : `doc/story/sport.md`, « La suite : une session complète ».

Ce ticket pose le format et son contrôle, avec les exercices existants. Le contenu nouveau est dans t15, l'usage par la session dans t16.

Faits :
- Le seul lien entre étapes est `requires` (`apps/web/src/lib/server/catalog/schema.ts`). Il est obligatoire : franchir une étape franchit tout ce qu'elle demande.
- `domain` ne peut pas servir de zone : `core` mélange abdos et hanches.
- Le renforcement a besoin de séries, d'un repos et d'un cran, qui sont sur l'étape. Le lien vise donc une étape, pas un exercice.
- Une clé inconnue est refusée par les schémas ; la banque est lue par `catalog/index.ts` (app) et `catalog/files.ts` (script).

Format proposé, à ajuster dans le plan : `zone` sur l'exercice (`abs`, `hips`, `push`, `pull`, `legs`), `reinforcedBy` et `stretches` sur l'étape, et un fichier à la racine pour l'échauffement, commun à toutes les sessions (une durée par élément, sans critère).

## Done criteria
- [ ] Chaque exercice qui sert à une étape a une zone de la liste fermée ; une zone inconnue ou absente est refusée.
- [ ] Une étape peut citer des étapes qui la renforcent et des exercices d'étirement. Une référence inconnue, un exercice retiré, une étape qui se renforce elle-même ou par une étape de son propre chemin sont refusés, avec un message qui cite l'étape.
- [ ] Un lien « renforcé par » ne change ni les étapes franchies, ni le chemin, ni la grille.
- [ ] L'échauffement est lu et contrôlé au build comme le reste.
- [ ] Les exercices et étapes existants sont renseignés ; les deux étirements de la banque sont liés aux étapes du L-sit qu'ils aident.
- [ ] La story décrit le format.
- [ ] Les tests passent, `catalog:check` compris

## Plan

## Questions

## Review

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
