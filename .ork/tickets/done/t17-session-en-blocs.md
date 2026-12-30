---
id: t17
title: "Écran de session en blocs : échauffement, figure, renforcement, souplesse"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t14, t16]
plan_required: true
lane:
review:
model: opus
effort:
zones: [apps/web/src/lib/server/catalog, apps/web/src/routes/(app)/session, apps/web/src/routes/(app)/SessionCard.svelte, apps/web/src/lib/server/domain/session, apps/web/e2e, apps/web/DESIGN.md, doc/story/sport.md]
branch: ticket/t17-session-en-blocs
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
- [x] L'écran de départ montre les quatre blocs, leur contenu et leur durée ; un bloc vide ne s'affiche pas.
- [x] L'échauffement se déroule avant la figure, avec son minuteur, et peut se passer. Il n'enregistre rien.
- [x] Les étirements se déroulent à la fin, avec le même chronomètre que les tenues, côté par côté si besoin. Ils sont enregistrés et ne demandent pas de retour.
- [x] À 20 min ou moins, l'échauffement prend sa liste courte et la souplesse se réduit ; à 10 min, il n'y a pas de souplesse.
- [x] Recharger la page ou revenir pendant la session reprend au bon bloc, sans refaire l'échauffement.
- [x] L'écran est vérifié à 375 px, clair et sombre.
- [x] La story et `apps/web/DESIGN.md` sont à jour.
- [x] Les tests passent, e2e de la session compris

## Plan
Validé par Jonas le 2026-12-30. Pas de migration, pas de changement du contrat OpenAPI.

### Déroulé
1. **Échauffement :** « Commencer » le lance. Les mouvements de `warm-up.json` s'enchaînent seuls : 5 s de mise en place, le décompte, un signal, le suivant. À mi-temps d'un mouvement `oneSided`, un signal et « Change de côté ». Deux boutons : « Mouvement suivant » et « Passer l'échauffement ». À la fin, l'écran du premier exercice attend un toucher.
2. **Figure et renforcement :** inchangés, avec le nom du bloc au-dessus du titre.
3. **Souplesse :** après le dernier exercice, un étirement à la fois. Le chronomètre des tenues sert tel quel : mise en place, décompte, côté par côté. « J'ai lâché » note le temps tenu. Ni repos, ni objectif, ni retour. Enregistré à la dernière tenue, puis le suivant démarre au toucher.
4. **« Terminer » ou « Arrêter »** finit la session depuis n'importe quel bloc, comme aujourd'hui.

### Quels étirements, combien de tenues
- Ceux des étapes de la figure ; si elles n'en citent aucun, ceux de l'objectif. Cas réels : `foot-supported-l-sit-1`, `pike-hold-1`, `elevated-pike-hold-1`.
- La liste entière est répétée tant qu'elle tient dans le temps du bloc (3 ou 5 min), 4 tenues au plus par étirement (estimation). L-sit : 1 tour en 3 min, 2 en 5 min. Handstand : un seul étirement, 4 tenues.
- Les tenues d'un même étirement se suivent, pour ne l'enregistrer qu'une fois.
- La durée estimée compte le temps réel des étirements : ce qui n'est pas utilisé revient au renforcement.

### Code
- **Catalogue :** le contrôle refuse un exercice qui a `hold` et sert aussi d'étape. Sans cela, un étirement noté sans objectif servirait à se situer (« À vérifier » du contexte).
- **`plan.ts` :** `SessionPlan` gagne `warmUp` (listes normale et courte, avec nom, consignes, `oneSided`) et `stretches` (identifiant du résultat, nom, consignes, durée de tenue, `done`). Les étirements sont fixés au départ, comme la file.
- **`choices.ts` :** `selectionOf` rend les étirements et leur nombre de tenues. Le choix gardé sur le téléphone gagne l'avancement de l'échauffement (mouvement en cours, ou fini). Il suit la session non commencée pendant une heure, comme la durée.
- **`draft.ts` :** le brouillon devient une union : exercice ou étirement. `VERSION` passe à 4.
- **`runner.svelte.ts` :** étape `warm-up` dans `work`, passage aux étirements dans `#advance`, pas de relecture du plan pendant l'échauffement.
- **Écrans :** `WarmUpScreen.svelte` et `StretchScreen.svelte` nouveaux ; `StartScreen` montre les quatre blocs avec leur durée ; écran allumé et son aussi pendant l'échauffement ; `EndScreen`, accueil et textes d'arrêt adaptés aux étirements.
- **Résultat d'un étirement :** `sessionId` rempli, `session: null`, par le `saveResult` actuel. Il compte dans la suite de jours, pas dans la proposition de session légère, qui ne lit que le chemin.

### Tests
- Serveur : choix des étirements et repli sur l'objectif, `done`, contrôle du catalogue, durées à 10, 20, 40 et 80 min.
- Runner : enchaînement et mi-temps, passer, rechargement en plein échauffement, retour après une page cachée, tenue lâchée, arrêt au milieu des étirements, envoi en échec.
- Simulation de t16 relancée : le renforcement ne doit pas perdre de temps.
- e2e : une session de 20 min par les quatre blocs, et un rechargement après l'échauffement. `startNormal` passe l'échauffement.
- Écrans vus à 375 px, clair et sombre.

### Limites
- Aucun mouvement d'échauffement ni étirement n'a d'animation : l'écran montre le nom et les points d'attention.
- Les essais libres d'équilibre restent un conseil, sans minuteur.
- Une fois commencée, la session ne repropose pas l'échauffement, même après une pause.

## Questions
- 2026-12-30 — confirmé avec le plan : l'échauffement s'enchaîne sans toucher ; les étirements viennent de l'objectif si l'étape en cours n'en cite pas ; 4 tenues au plus par étirement

## Review
- `/simplify` lancé (`87b42e0`) : toutes les remarques appliquées, sauf l'attente du réseau entre deux étirements, laissée telle quelle
- [ ] apps/web/src/routes/(app)/session/runner.svelte.ts · 7/10 · enchaînement de l'échauffement, reprise après rechargement, passage aux étirements
- [ ] apps/web/src/routes/(app)/session/choices.ts · 6/10 · nombre de tenues : 4 au plus par étirement, estimation

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
- 2026-12-30 — pris en session, plan proposé. Critère de reprise reformulé : une session n'est pas liée au jour (décision de Jonas)
- 2026-12-30 — plan validé par Jonas, code commencé
- 2026-12-30 — codé (`68040b6`). check, lint, api:check, catalog:check, 705 tests unitaires et 71 e2e verts ; écrans vus à 375 px, clair et sombre
- 2026-12-30 — `/simplify` appliqué (`87b42e0`), tout relancé : 707 tests unitaires et 71 e2e verts
- 2026-12-30 — rebasé sans conflit sur t23 (`68040b6` et `87b42e0` deviennent `06fa8a4` et `b7fc347`), tout relancé : 720 tests unitaires et 72 e2e verts
- 2026-12-30 — intégré sur `main` par avance rapide (`b7fc347`), à la demande de Jonas
