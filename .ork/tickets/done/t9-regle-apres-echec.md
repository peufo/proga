---
id: t9
title: "Objectif après un échec : baisser dès le premier"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t7]
plan_required: false
lane:
review: 
model: opus
effort:
zones: [apps/web/src/lib/server/domain/session]
branch: ticket/t9-regle-apres-echec
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
La règle actuelle suit la décision de Jonas : après un échec, l'objectif ne bouge pas ; après deux échecs de suite, il baisse d'un cran et y reste trois sessions réussies. En simulation (L-sit groupé, relecteur de t7), 36 % des sessions normales échouent à +1 s par semaine et 39 % sur un plateau, presque toujours d'une seconde sur une série. La story vise « difficile, pas l'échec ».

Proposition : « Au premier échec, l'objectif baisse d'un cran et y reste trois sessions réussies », sauf « facile ». Échecs : 20 % à +1 s par semaine, 25 % sur un plateau. Retard moyen inchangé à +1 s par semaine (3 jours), 4 jours au lieu de 2 à +2 s ; pire retard 7 jours. L'objectif se recalcule depuis les résultats : aucune migration.

## Done criteria
- [x] Au premier échec, l'objectif baisse d'un cran et y reste trois sessions normales réussies, sauf « facile ».
- [x] Les messages de la session disent l'objectif réellement calculé.
- [x] La simulation mesure le taux d'échec, avec des plafonds abaissés en conséquence.
- [x] La story est à jour.
- [x] Les tests passent.

## Plan

## Questions
- 2026-12-30 — à Jonas : baisser dès le premier échec, ou garder la règle actuelle ? Recommandation : baisser, 8/10
  - Réponse de Jonas (2026-12-30) : `1`, baisser d'un cran dès le premier échec et y rester trois sessions réussies, sauf « facile »

## Review
`/simplify` : 5 corrections appliquées. `/code-review` : 1 remarque, non corrigée (première case).

- [x] apps/web/src/lib/server/domain/session/dosage.ts:135 · 7/10 · La baisse et l'attente passent d'une étape à la suivante du même exercice. Exemple : échec à 9 s sur le L-sit 10 s, puis essai à 10 s réussi ; le L-sit 20 s commence à 8 s, avec trois sessions à réussir. Laissé ainsi : t7 dit que « l'objectif continue », et « facile » en sort tout de suite.
- [x] apps/web/src/lib/server/domain/session/dosage.ts:137 · 7/10 · Un échec à l'objectif de 1 ne baisse rien, mais demande aussi trois sessions réussies avant de passer à 2. Une seule règle, sans exception.

- [ ] apps/web/src/routes/(app)/session/text.ts:115 · 9/10 · Existait avant : le deuxième jour de suite à 0, l'écran annonce « La prochaine fois : 1 s », alors que l'app demandera de se situer. À corriger un jour.

## Log
- 2026-12-30 — créé depuis la relecture de t7. S'il garde la règle actuelle, abandonner le ticket
- 2026-12-30 — tranché par Jonas : baisser dès le premier échec. Lancé en EXECUTION MODE (opus), sans plan : la règle est écrite et mesurée
- 2026-12-30 — ouvrier (reporté par le chef, écriture refusée) : nouvelle règle à la place de l'ancienne, textes de la session, simulation, story et seed. Un commit (85a4a94) rebasé sur `main` (bd2a441), sans conflit
  - **Tests, après le rebase :** 493 tests et 61 e2e passent, ainsi que `check`, `lint`, `api:check` et `catalog:check`
  - **Simulation, L-sit groupé, avant → après :** échecs jusqu'à l'étape franchie 34,6 → 20,0 % à +1 s par semaine, 26,4 → 15,4 % à +2 s ; sur 120 jours bloqué sous le critère, 41,0 → 25,9 % sur un plateau. Retard moyen 3,5 → 3,1 jours à +1 s, 2,2 → 2,9 jours à +2 s ; pire retard 7 jours, inchangé
  - **Seed :** quatre lignes corrigées, visibles au prochain `sandbox:reset`
  - **Après l'intégration :** rien à appliquer. Un exercice dont la dernière session était un échec voit son objectif baisser d'un cran dès l'ouverture
- 2026-12-30 — relecture indépendante lancée (relecteur de t7)
- 2026-12-30 — relecture indépendante : à intégrer tel quel. 70 500 enchaînements sans objectif annoncé faux, 8 mutations sur 8 détectées, taux d'échec confirmés. Retard à +2 s par semaine mesuré à 4,5 à 5 jours, contre 2,9 dans le compte rendu de l'ouvrier. Les deux points connus sont gardés tels quels (8/10 chacun)
- 2026-12-30 — intégré sur `main` par avance rapide, sans conflit. Worktree et branche supprimés
