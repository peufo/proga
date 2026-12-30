---
id: t14
title: "Banque et arbre : zones, liens « renforcé par », étirements et échauffement"
status: done
priority: normal
story: doc/story/sport.md
depends_on: []
plan_required: true
lane:
review:
model: opus
effort:
zones: [apps/web/src/lib/server/catalog, apps/web/src/lib/server/testing/test-catalog.ts, apps/web/scripts/check-catalog.ts, exercises, tree.json, doc/story/sport.md]
branch: ticket/t14-format-zones-renforcement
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
- [x] Chaque exercice qui sert à une étape a une zone de la liste fermée ; une zone inconnue ou absente est refusée.
- [x] Une étape peut citer des étapes qui la renforcent et des exercices d'étirement. Une référence inconnue, un exercice retiré, une étape qui se renforce elle-même ou par une étape de son propre chemin sont refusés, avec un message qui cite l'étape.
- [x] Un lien « renforcé par » ne change ni les étapes franchies, ni le chemin, ni la grille.
- [x] L'échauffement est lu et contrôlé au build comme le reste.
- [x] Les exercices et étapes existants sont renseignés ; les deux étirements de la banque sont liés aux étapes du L-sit qu'ils aident.
- [x] La story décrit le format.
- [x] Les tests passent, `catalog:check` compris

## Plan
Validé par Jonas le 2026-12-30.

1. **Exercice** : `zone` (`abs`, `hips`, `push`, `pull`, `legs`), obligatoire dès qu'une étape utilise l'exercice ; `hold`, durée conseillée d'une tenue en secondes, obligatoire pour un étirement cité.
2. **Étape** : `reinforcedBy` (la plus avancée de chaque progression) et `stretches` (exercices), facultatifs.
3. **Échauffement** : `warm-up.json` à la racine, listes `normal` et `short` d'exercices de la banque avec une durée.
4. **Refusés** : référence inconnue, en double ou vers un exercice retiré ; étape renforcée par elle-même, par une étape de son chemin ou par une étape qui la demande.
5. **Données** : poussée pour les talons au sol, la pompe et le handstand ; abdos pour le L-sit groupé et le L-sit ; hanches pour la levée de jambe et le L-sit une jambe. Avant de la hanche : toutes les étapes sauf les talons au sol. Flexion avant : celles où une jambe est tendue en l'air. `reinforcedBy` et l'échauffement restent vides jusqu'à t15.
6. **Rien ne change** à l'écran, ni dans les étapes franchies, le chemin ou la grille : un test le prouve.

## Questions

## Review
- `/simplify` pas lancé ; diff du code relu en session
- [ ] tree.json · 7/10 · `hold` vaut 30 s pour les deux étirements : la source de l'avant de la hanche dit 20 à 30 s

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
- 2026-12-30 — pris en session
- 2026-12-30 — plan validé par Jonas ; l'affichage de « renforcé par » sur la feuille d'une étape est ajouté à t16
- 2026-12-30 — codé et commité sur la branche. check, lint, test (577), api:check, catalog:check et build verts ; e2e non lancés, rien ne change à l'écran
- 2026-12-30 — la liste `light` de l'échauffement devient `short` : elle dépend de la durée choisie, plus du jour léger. Corrigé : des JSON reformatés par erreur dans le commit
- 2026-12-30 — intégré sur `main` par avance rapide, sans conflit (`6db3070`, `49d7f8f`). Aucune migration
