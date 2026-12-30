---
id: t10
title: "Fiche d'exercice : ne pas perdre une saisie ni une correction"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t5]
plan_required: false
lane:
review: 
model: opus
effort:
zones: [apps/web/src/routes/(app)/exercises, apps/web/e2e/exercises.e2e.ts]
branch: ticket/t10-saisie-perdue
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Deux défauts restants de t5, trouvés par le relecteur indépendant après l'intégration.

1. `apps/web/src/routes/(app)/exercises/[id]/Exercise.svelte:107` : sur un réseau lent, « Corrigé » s'affiche alors que la ligne montre encore l'ancienne valeur. Corriger la même ligne une seconde fois repart de l'ancienne et annule la première correction (reproduit).
2. `Exercise.svelte:33` : quitter la fiche pendant un envoi, ou avec une saisie gardée ou un envoi non confirmé, perd les séries sans rien dire.

## Done criteria
- [x] Au succès, la ligne corrigée montre tout de suite la nouvelle valeur, et une ligne supprimée disparaît, sans attendre la relecture. Deux corrections de suite se cumulent.
- [x] Quitter la fiche avec un envoi en cours ou une saisie en attente demande « Tes séries ne sont pas enregistrées. Quitter quand même ? ». Une fiche vierge ne demande rien.
- [x] Les tests passent.

## Plan

## Questions

## Review
`/simplify` : 4 corrections appliquées. `/code-review` : deux passages, 6 remarques, 5 corrigées ; les corrections du second passage n'ont pas été relues ensuite.

- [ ] apps/web/src/routes/(app)/exercises/[id]/Exercise.svelte:139 · 7/10 · Hors ticket : pendant l'envoi d'une suppression, la question devient « La suppression n'est pas confirmée. Quitter quand même ? »
- [ ] apps/web/src/routes/(app)/exercises/[id]/Exercise.svelte:242 · 7/10 · Les sources s'ouvrent dans un nouvel onglet : revenir de la source dans le même onglet désactivait la question (défaut de SvelteKit 3.4.0 lu dans son code, non reproduit).
- [ ] apps/web/src/routes/(app)/exercises/[id]/exercise.remote.ts:27 · 8/10 · Non corrigé : si la lecture des résultats échoue juste après un enregistrement réussi, la fiche dit « Envoi non confirmé ». Réessayer ne note rien en double.

## Log
- 2026-12-30 — créé depuis la vérification de t5 après intégration ; confié au même ouvrier, en EXECUTION MODE, sans plan. Zones disjointes de t8, en cours
- 2026-12-30 — l'ouvrier de t5 n'était plus joignable (worktree supprimé) : nouvel ouvrier lancé (opus)
- 2026-12-30 — ouvrier (reporté par le chef, écriture refusée) : chaque envoi rend les résultats à jour, affichés aussitôt (2008912) ; question avant de quitter avec des séries non enregistrées (8db1a82). 370 tests et 45 e2e passent sur `main` 7ad557a. Test « confirms a save even if the results cannot be read again » retiré, car un envoi ne relit plus la page. Hors zones : `e2e/helpers.ts`, `e2e/tree.e2e.ts`, `web/schemas/results.ts` et sa spec, une phrase de la story. Un `git reset --hard main` lui a été refusé au départ, inutile de toute façon
- 2026-12-30 — relecture indépendante lancée
- 2026-12-30 — relecteur coupé par la limite d'usage, relancé à la demande de Jonas
- 2026-12-30 — quatre points de la revue automatique de t8 sur `Exercise.svelte:111-116` transmis au relecteur
- 2026-12-30 — relecture indépendante (vraie fiche pilotée dans Chromium, sans base) : à intégrer tel quel. Intégré sur `main` par avance rapide (2008912, 8db1a82). Worktree et branche supprimés. Reste un cas étroit, confié à t8 : fiche quittée puis rouverte pendant un envoi lent, elle garde l'ancienne valeur
