---
id: t16
title: "Session : zone du jour, renforcement et budget de temps"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t14, t20]
plan_required: true
lane:
review:
model: opus
effort:
zones: [apps/web/src/lib/server/domain/session, apps/web/src/lib/server/domain/progress, apps/web/src/lib/server/testing, apps/web/src/routes/(app)/session, apps/web/src/routes/(app)/SessionCard.svelte, apps/web/src/routes/(app)/tree/StepSheet.svelte, apps/web/src/lib/server/web/tree.ts, apps/web/e2e/session.e2e.ts, doc/story/sport.md]
branch: ticket/t16-session-zone-du-jour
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
- [x] La zone de la session est, parmi celles que demandent les étapes en cours par « renforcé par », la moins récemment travaillée en renforcement ; jamais celle de la session précédente s'il y en a une autre.
- [x] Le renforcement propose, pour chaque progression de la zone, son étape en cours, ou la dernière si tout est franchi ; la moins récemment travaillée d'abord, sans répéter un exercice de la figure.
- [x] Un curseur sur l'écran de départ choisit la durée, de 10 à 80 min par pas de 10. Il est à 40 par défaut à chaque nouvelle session, s'utilise au clavier et annonce sa valeur aux lecteurs d'écran.
- [x] Bouger le curseur met à jour la liste des exercices et la durée estimée. Le choix vaut pour la session, sur ce téléphone, et l'accueil montre la même liste.
- [x] La session vise la durée choisie, échauffement et souplesse compris, d'après une durée estimée par exercice (séries, côtés, mise en place, repos). Le renforcement prend le temps que la figure laisse.
- [x] Une figure d'équilibre (domaine principal `balance`) reçoit le temps prévu par son tableau dans la story, 15 min sur 40, et le renforcement en reçoit d'autant moins ; une figure de force garde le sien. Le type suit l'étape en cours.
- [x] Quand la zone de la session n'a plus d'exercice à proposer, la suivante de la rotation prend le temps qui reste.
- [x] À 10 min, la figure passe avant le renforcement ; à 80 min, la session ne répète aucun exercice.
- [x] Enregistrer un exercice ne change ni la zone, ni la liste de ce qui reste dans la session, sauf la figure suivante ouverte par une étape franchie.
- [x] Pas de choix léger ou normal à l'écran, le curseur suffit. Après un échec sur la figure ou deux sessions normales d'affilée, il se place sur 20 au lieu de 40 et l'écran dit pourquoi. Laissé à 20 ou moins, la figure garde deux fois moins de séries ; au-dessus, la session est normale. Un exercice de renforcement garde toutes ses séries.
- [x] Sans lien « renforcé par », la session est la même qu'aujourd'hui.
- [x] Une simulation sur plusieurs semaines montre la rotation des zones et la part de sessions légères, avec une et avec trois sessions par jour.
- [x] L'accueil et l'écran de départ montrent la zone et la durée estimée.
- [x] La feuille d'une étape dit par quoi elle est renforcée, sans flèche dans la grille.
- [x] « Une session » dans la story décrit les nouvelles règles.
- [x] Les tests passent, e2e de la session compris

## Plan
**Version 2, proposée le 2026-12-30, validée par Jonas.** La première liait la session au jour et gardait un choix léger ou normal.

### A. La session, sans le jour
Fait dans t20, à intégrer d'abord.

### B. La session complète (ce ticket)
1. **Calcul (`plan.ts`, nouveau `reinforcement.ts`).** Le serveur rend toute la file, calculée sur les résultats d'avant la session : la figure (trois exercices au plus), puis le renforcement, zone de la session d'abord et zones suivantes ensuite. Chaque exercice porte son bloc, sa zone, sa durée estimée et s'il est déjà fait. Zone : la plus ancienne ; à égalité, celle qui a eu le moins d'exercices la dernière fois. Deux progressions au même exercice n'en donnent qu'un.
2. **Coupe selon la durée, sur le téléphone,** par une fonction pure : le curseur répond sans réseau, et l'accueil montre la même liste.
3. **Durée estimée :** séries, côtés, 5 s de mise en place par tenue, 3 s par répétition, repos, 30 s pour changer d'exercice. Échauffement et souplesse sont réservés dans le total.
4. **Session légère :** l'échec ne se lit que sur les exercices du chemin. Le renforcement y garde ses séries et compte pour la progression.
5. **« Étape franchie » :** l'exercice dit s'il l'est déjà, sinon l'app l'annoncerait à chaque fois. `VERSION` du brouillon passe à 2.
6. **Écran de départ et accueil :** curseur, zone, durée estimée, un seul bouton « Commencer ». Les choix de la session vivent dans un seul module, que t19 complétera avec le matériel.
7. **Feuille d'une étape :** « Renforcée par … ».
8. **Tests et story :** simulation, specs, e2e de la session, de l'accueil et de l'arbre, « Une session » réécrite.

Choix proposés, sans remarque de Jonas sur la version 1 :
- **Équilibre :** les séries dosées servent de mesure, puis des essais libres, non notés, jusqu'au temps prévu. Ici, seulement le temps réservé et une ligne de texte.
- **Longues durées :** l'arbre actuel ne remplit pas plus de 50 min environ sans répéter un exercice. Le curseur va à 80, et l'écran dit la durée réelle.
- **Avant t17 :** l'écran compte l'échauffement et la souplesse dans la durée et le dit, sans les guider.

Simulation jetable (vrai arbre, athlète simulé, une session par jour) : à 40 min, 6 à 7 exercices et 1 à 2 min inutilisées ; à 60, 70 et 80 min, 9, 19 et 29 min vides ; zone principale jamais répétée deux fois de suite. À refaire avec plusieurs sessions par jour.

## Questions
- 2026-12-30 — quand la zone du jour n'a plus d'exercice, la suivante de la rotation remplit-elle le reste d'une longue session ? Jonas : oui
- 2026-12-30 — un jour léger place-t-il le curseur sur 20, avec deux fois moins de séries sur la figure et toutes celles du renforcement ? Jonas : oui
- 2026-12-30 — comment remplir les 15 min d'une figure d'équilibre, alors que le dosage donne environ 3 séries : plus de séries courtes, ou des essais libres dans un temps donné ? Plan validé : les séries dosées, puis des essais libres non notés
- 2026-12-30 — léger ou normal, un choix à l'écran ? Jonas : non, le curseur suffit
- 2026-12-30 — Jonas : retirer la notion de « jour ». Une session est une session, et il peut en faire trois dans la journée
- 2026-12-30 — reprendre les anciens résultats ? Jonas : non, il n'a pas encore utilisé l'app

## Review
- `/simplify` pas lancé
- [ ] apps/web/src/lib/server/domain/session/reinforcement.ts · 7/10 · rotation des zones : une zone qui complète une session compte comme travaillée, et devient donc moins souvent la principale (à 40 min, les abdos)
- [ ] apps/web/src/routes/(app)/session/choices.ts · 7/10 · coupe à la durée, et choix gardé sur le téléphone
- [ ] apps/web/src/routes/(app)/session/choices.ts · 6/10 · à 20 min ou moins, la session n'est légère que s'il y a une raison de récupérer

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
- 2026-12-30 — ajout de l'affichage de « renforcé par », oublié au découpage (validé par Jonas)
- 2026-12-30 — Jonas : un curseur de 10 à 80 min par pas de 10, à 40 par défaut, remplace les durées de 45 et 22 min
- 2026-12-30 — ajout du temps de figure selon son type, force ou équilibre (demandé par Jonas)
- 2026-12-30 — pris en session, plan proposé
- 2026-12-30 — plan repris après les remarques de Jonas : sessions indépendantes du jour, sans choix léger ou normal
- 2026-12-30 — plan validé ; la partie A est devenue t20, à faire d'abord
- 2026-12-30 — t20 intégré, pris en session
- 2026-12-30 — codé (`1686d46`). check, lint, tests unitaires, api:check, catalog:check et 69 e2e verts. `VERSION` du brouillon passe à 3, t20 avait déjà pris 2
- 2026-12-30 — simulation sur 6 semaines à la durée proposée : jamais la même zone principale deux fois de suite ; 43 % de sessions légères avec une session par jour, 41 % avec trois
- 2026-12-30 — clos trop tôt (`80a4ee4`) : l'avance rapide avait été refusée, `main` ayant avancé avec t21
- 2026-12-30 — rebasé sans conflit sur t21 (`1686d46` devient `d45966c`), tout relancé : 667 tests unitaires et 70 e2e verts. Vérifié aussi en simulation sur le chemin du handstand
- 2026-12-30 — intégré sur `main` par avance rapide (`d45966c`), à la demande de Jonas
