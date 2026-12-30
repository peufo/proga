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
zones: [apps/web/src/lib/server/domain/session, apps/web/src/lib/server/domain/progress, apps/web/src/lib/server/testing, apps/web/src/routes/(app)/session, apps/web/src/routes/(app)/SessionCard.svelte, apps/web/src/routes/(app)/tree/StepSheet.svelte, apps/web/src/lib/server/web/tree.ts, apps/web/e2e/session.e2e.ts, doc/story/sport.md]
branch:
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Session de 4 à 10 minutes aujourd'hui ; Jonas choisira la durée avec un curseur, de 10 à 80 min par pas de 10, à 40 par défaut. Règles et raisons : `doc/story/sport.md`, « La suite : une session complète ».

Le calcul de la session, avec un seul objectif. Les exercices de renforcement s'enchaînent dans l'écran actuel ; l'échauffement, la souplesse et la présentation en blocs sont dans t17, plusieurs objectifs dans t18.

Faits :
- `apps/web/src/lib/server/domain/session/plan.ts` ne prend que `current` (étapes en cours du chemin), `EXERCISES_MAX = 3` au plus. Rien n'estime une durée.
- Le plan est recalculé après chaque exercice enregistré (`saveResult` dans `apps/web/src/routes/(app)/session/session.remote.ts`). La zone et la liste du jour doivent donc rester les mêmes entre deux calculs, et la durée choisie doit suivre chaque lecture (`readPlan`, `saveResult`).
- `doseStep` accepte une étape franchie : l'objectif est plafonné au critère, sans essai.
- `lightDayReason` (`apps/web/src/lib/server/domain/session/dosage.ts`) lit les résultats de tous les exercices : avec six exercices dosés, le jour léger serait proposé presque trois jours sur quatre.
- Le brouillon gardé sur le téléphone copie l'exercice : si `PlannedExercise` change de forme, monter `VERSION` dans `draft.ts`.

- Le temps de figure dépend de son type, force ou équilibre, lu sur le domaine principal de l'exercice (`balance`) : voir « Temps de figure selon son type » dans la story. Aucune étape d'équilibre n'est encore dans `tree.json` : à tester avec un arbre de test.
- Le matériel disponible filtrera la session dans t19 : garder un seul endroit qui reçoit les choix du jour (durée, puis matériel).

## Done criteria
- [ ] La zone du jour est, parmi celles que demandent les étapes en cours par « renforcé par », la moins récemment travaillée en renforcement ; jamais celle de la veille s'il y en a une autre.
- [ ] Le renforcement propose, pour chaque progression de la zone, son étape en cours, ou la dernière si tout est franchi ; la moins récemment travaillée d'abord, sans répéter un exercice de la figure.
- [ ] Un curseur sur l'écran de départ choisit la durée, de 10 à 80 min par pas de 10. Il est à 40 par défaut chaque jour, s'utilise au clavier et annonce sa valeur aux lecteurs d'écran.
- [ ] Bouger le curseur met à jour la liste des exercices et la durée estimée. Le choix vaut pour la journée, sur ce téléphone, et l'accueil montre la même liste.
- [ ] La session vise la durée choisie, échauffement et souplesse compris, d'après une durée estimée par exercice (séries, côtés, mise en place, repos). Le renforcement prend le temps que la figure laisse.
- [ ] Une figure d'équilibre (domaine principal `balance`) reçoit le temps prévu par son tableau dans la story, 15 min sur 40, et le renforcement en reçoit d'autant moins ; une figure de force garde le sien. Le type suit l'étape en cours.
- [ ] Quand la zone du jour n'a plus d'exercice à proposer, la suivante de la rotation prend le temps qui reste.
- [ ] À 10 min, la figure passe avant le renforcement ; à 80 min, la session ne répète aucun exercice.
- [ ] Enregistrer un exercice ne change ni la zone, ni la liste de ce qui reste ce jour-là, sauf la figure suivante ouverte par une étape franchie.
- [ ] Jour léger : seul un échec sur la figure le propose ; la règle des deux jours normaux ne change pas. Le curseur se place alors sur 20 au lieu de 40, et reste libre. La figure garde deux fois moins de séries, un exercice de renforcement garde toutes les siennes.
- [ ] Sans lien « renforcé par », la session est la même qu'aujourd'hui.
- [ ] Une simulation sur plusieurs semaines montre la rotation des zones et la part de jours légers.
- [ ] L'accueil et l'écran de départ montrent la zone et la durée estimée.
- [ ] La feuille d'une étape dit par quoi elle est renforcée, sans flèche dans la grille.
- [ ] « Une session » dans la story décrit les nouvelles règles.
- [ ] Les tests passent, e2e de la session compris

## Plan

## Questions
- 2026-12-30 — quand la zone du jour n'a plus d'exercice, la suivante de la rotation remplit-elle le reste d'une longue session ? Jonas : oui
- 2026-12-30 — un jour léger place-t-il le curseur sur 20, avec deux fois moins de séries sur la figure et toutes celles du renforcement ? Jonas : oui
- 2026-12-30 — comment remplir les 15 min d'une figure d'équilibre, alors que le dosage donne environ 3 séries : plus de séries courtes, ou des essais libres dans un temps donné ? (ouverte, à trancher dans le plan)

## Review

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
- 2026-12-30 — ajout de l'affichage de « renforcé par », oublié au découpage (validé par Jonas)
- 2026-12-30 — Jonas : un curseur de 10 à 80 min par pas de 10, à 40 par défaut, remplace les durées de 45 et 22 min
- 2026-12-30 — ajout du temps de figure selon son type, force ou équilibre (demandé par Jonas)
