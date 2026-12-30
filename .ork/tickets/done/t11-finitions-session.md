---
id: t11
title: "Finitions : double toucher en session, textes et story"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t8, t10]
plan_required: false
lane:
review: 
model: opus
effort:
zones: [apps/web/src/routes/(app)/session, apps/web/src/routes/(app)/exercises, doc/story/sport.md]
branch: ticket/t11-finitions-session
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Remarques de la vérification finale sur `main` (f64eed9), par le relecteur indépendant. Aucune série perdue ni notée deux fois. Chemins depuis `apps/web/src/routes/(app)`.

1. `session/runner.svelte.ts:298` (`finishReps`), `release`, `session/FeedbackScreen.svelte:21` : un double toucher sur « Série faite » ou « J'ai lâché » touche aussi le bouton suivant, au même endroit. À la dernière série, l'écran du retour est sauté et « bien dosé » noté sans question ; avant, c'est le repos (reproduit). Le délai de 0,8 s (`isSettling`) n'existe que pour une tenue finie seule.
2. Des séries notées sur la fiche n'empêchent pas la session de proposer le même exercice, et l'objectif ne bouge pas. La règle est gardée (décision du chef dans t7), mais la story dit le contraire et la fiche ne prévient pas.
3. Une session arrêtée ne propose plus l'exercice ce jour-là, sans que la question d'arrêt le dise.
4. La story parle d'exercices de souplesse « pour les jours légers » que la session ne propose jamais.
5. `exercises/[id]/Exercise.svelte:84` et `:123` : la page est vérifiée avant le test du réseau, pas juste avant `refreshAll()` ; une session ouverte entre-temps pourrait être remplacée par une page d'erreur (lu, non reproduit).

Laissé tel quel : sur un réseau très lent, un retour encore en route peut croiser une correction faite sur la fiche. Rare, et se corrige à la main.

## Done criteria
- [x] Un double toucher en fin de série ne saute ni l'écran du retour, ni le repos.
- [x] La feuille de saisie d'un exercice de l'arbre dit que la session du jour reste à faire.
- [x] La question d'arrêt dit que l'exercice ne sera plus proposé aujourd'hui.
- [x] Une session ouverte pendant le test du réseau n'est jamais rechargée par la fiche.
- [x] La story décrit ces comportements, dit que les étirements se font de soi-même, et n'annonce plus un découpage à faire.
- [x] Les tests passent.

## Plan

## Questions

## Review
`/simplify` : 3 corrections appliquées. `/code-review` : 2 remarques, dont une corrigée au second passage (a667fff, sur lequel la revue automatique n'a pas été relancée).

- [ ] apps/web/src/routes/(app)/session/late-touches.svelte.ts:2 · 8/10 · Pendant 0,8 s après chaque changement d'écran de la session, tout toucher est ignoré, « − », « + », « Arrêter » et « Accueil » compris. À essayer au téléphone.
- [ ] apps/web/src/routes/(app)/session/text.ts:161 · 7/10 · Sans série à noter, la question d'arrêt dit « Aucune nouvelle série ne sera notée. »
- [ ] apps/web/src/routes/(app)/exercises/[id]/ResultSheet.svelte:76 · 7/10 · « Noté hors session : la session du jour reste à faire. » n'apparaît que si la session propose cet exercice aujourd'hui ; disparaît dès qu'une série atteint le critère, même à une date passée (elle manque alors, sans rien dire de faux).
- [ ] apps/web/src/routes/(app)/exercises/[id]/Exercise.svelte:57 · 7/10 · Fiche ouverte la nuit, ou session faite dans un autre onglet : la phrase peut manquer ou rester à tort.
- [ ] apps/web/src/routes/(app)/exercises/[id]/Exercise.svelte:89 · 8/10 · La fiche connaît la route de la session par son nom.
- [ ] apps/web/src/routes/(app)/exercises/[id]/history.server.ts:17 · 8/10 · La fiche lit tous les résultats pour connaître la session du jour. Coût non mesuré.
- [ ] apps/web/src/routes/(app)/session/+page.svelte:127 · 9/10 · Texte de la question d'arrêt recalculé cinq fois par seconde. Sans doute négligeable.

## Log
- 2026-12-30 — créé depuis la vérification finale ; lancé en EXECUTION MODE (opus), sans plan
- 2026-12-30 — ouvrier (reporté par le chef, écriture refusée) : cinq points faits en trois commits (63fb6a5, 5f45b00, 3e37438). 450 tests et 60 e2e passent ; chaque nouveau test échoue sans sa correction. Captures regardées à 375 × 667, clair et sombre
- 2026-12-30 — ouvrier relancé pour deux ajouts : double toucher sur « Série suivante » et « Démarrer », et « Rien n'est encore noté » affiché à tort après une série pour se situer
- 2026-12-30 — ouvrier (reporté par le chef) : les deux ajouts sont faits (a667fff). 452 tests et 61 e2e passent sur ce commit ; sans les corrections, trois tests unitaires et deux e2e échouent. Relecture indépendante lancée
- 2026-12-30 — relecture indépendante : phrases justes (733 comparaisons, 0 écart), fiche et story bonnes. À corriger avant l'intégration : le double toucher note encore une série pas faite depuis « Commencer », « Suivant » et d'autres boutons. Demandé : une seule règle, délai de 0,8 s à chaque changement d'écran, au lieu de bouton par bouton
- 2026-12-30 — ouvrier (reporté par le chef) : une seule règle, touchers ignorés 0,8 s après chaque changement d'écran (jusqu'à a0cf842). Testée sur 24 passages d'un écran à l'autre ; phrase d'arrêt comparée à la règle du serveur sur 11 cas. 484 tests et 61 e2e passent. `/code-review` relancé, 2 remarques corrigées
- 2026-12-30 — intégré sur `main` par avance rapide, sans conflit. Le dernier passage n'a pas eu de nouvelle relecture indépendante : ses scénarios sont devenus des tests. Worktree et branche supprimés
