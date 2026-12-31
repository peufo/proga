---
id: t44
title: "Animations : L-sit groupé et L-sit, une jambe"
status: done
priority: normal
story: doc/story/sport.md
depends_on: []
plan_required: false
lane:
review: required
model: opus
effort: high
zones: [animation, exercises/tuck-l-sit, exercises/one-leg-l-sit, apps/web/e2e/animations.e2e.ts]
branch: ticket/t44-animations-chemin-l-sit
agent: a3a4ebb76fc5cd82d
paused:
created: 2026-12-31
updated: 2026-12-31
---

## Context
Jonas veut enchaîner les animations avec la méthode rodée dans t28 (`animation/README.md`). Le L-sit, talons au sol, et le L-sit sont faits : voici les deux étapes qui les séparent sur le chemin.

Comme pour le premier : boucle entrée, tenue, sortie, avec les limites articulaires contrôlées.

## Done criteria
- [x] `tuck-l-sit` et `one-leg-l-sit` ont chacun leur mouvement, produit par `python3 animation/movements/make.py <id>` à partir de leur `movement.py`.
- [x] La boucle montre l'entrée, la tenue et la sortie, sans claquement ni pied qui glisse sans raison ; les appuis tiennent.
- [x] Les points d'attention de chaque fiche se voient dans le geste.
- [x] `python3 animation/movements/check.py` passe, et les mouvements existants ne changent pas.
- [x] `e2e/animations.e2e.ts` utilise un autre exercice comme cas « sans mouvement », et la spec passe.
- [x] Le temps passé et ce qui a coincé sont notés dans le journal, et la méthode est complétée si besoin.
- [x] Les tests passent
- [x] Relu par Jonas dans le navigateur.

## Plan

## Questions

## Review
/simplify : 3 corrections appliquées, sans changer les mouvements.

À voir dans le navigateur : Exercices > « L-sit groupé » et « L-sit, une jambe tendue », une boucle entière de chaque (6,5 s et 15 s). Aucune photo de référence n'a servi.
- [x] exercises/tuck-l-sit/movement.py:16 · 7/10 · la tenue : cuisses à environ 50° au-dessus de l'horizontale, tibias presque verticaux, pieds à environ 10 cm du sol. Genoux vers la poitrine, sans la toucher : assez haut ?
- [x] exercises/one-leg-l-sit/movement.py:17 · 7/10 · les deux jambes dans la même boucle, droite, pieds posés, puis gauche. Règle ajoutée au README pour les exercices d'un seul côté.
- [x] exercises/one-leg-l-sit/movement.py:22 · 7/10 · la jambe se tend en 1,6 s, pointe tendue ; vitesse et hauteur du genou plié choisies par l'ouvrier. Miniature : jambe pliée peu lisible.

Remarques de la revue auto laissées telles quelles :
- [ ] exercises/one-leg-l-sit/movement.py:7 · 7/10 · alternance des côtés écrite dans l'exercice ; à partager avec le prochain exercice de ce type (six autres attendent)
- [ ] apps/web/e2e/animations.e2e.ts:82 · 8/10 · `jumping-jacks` devient le cas « sans mouvement », à changer quand il sera animé
- [ ] exercises/tuck-l-sit/movement.py:6 · 9/10 · dernier instant de la chronologie superflu, gardé pour la lisibilité

## Log
- 2026-12-31 — créé à la suite de t28 (Jonas : « que tu puisses ensuite les enchainer ») ; ouvrier lancé en EXECUTION MODE (opus, high)
- 2026-12-31 — DONE (rapport reporté par le chef, écriture refusée à l'ouvrier). Un commit, dfc5cff, sur 5094979, sans conflit. 824 tests, `check.py` et e2e 80/80 verts ; mouvements existants identiques
  - Temps : environ 3 min pour les deux animations, 11 min avec la revue et les tests. Ce qui a coincé : bassin trop en arrière des mains, puis trop avancé pendant la poussée. Méthode complétée (`planted_foot`, un seul côté, temps)
  - Hors zones : `catalog/index.spec.ts` et `doc/story/sport.md` (« 2 à 14 Ko » par mouvement)
- 2026-12-31 — L-sit groupé validé par Jonas dans le navigateur
- 2026-12-31 — L-sit, une jambe, validé par Jonas ; intégré sur `main` par avance rapide (dfc5cff), sans conflit ; worktree et branche supprimés
