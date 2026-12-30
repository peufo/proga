---
id: t23
title: "Arbre serré : domaine en signe sur la case, options d'affichage"
status: done
priority: high
story: doc/story/sport.md
depends_on: []
plan_required: true
lane:
review: required
model: opus
effort:
zones: [apps/web/src/lib/components/tree, apps/web/src/lib/server/web/tree.ts, "apps/web/src/routes/(app)/tree", apps/web/src/lib/ui/Icon.svelte, apps/web/e2e/tree.e2e.ts, doc/story/sport.md, doc/story/content-import.md]
branch: ticket/t23-arbre-serre
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Jonas, devant l'arbre à deux figures (t21) : « Ça prend trop de lignes, je pense que les domaines devraient plutôt s'afficher avec un signe distinctif plutôt qu'une position. » Puis : « Serré, en 7 lignes. Ajoute des options d'affichage. Par exemple, le renforcement est optionnel. »

Mesuré sur les 34 étapes : 18 lignes, soit 4,5 écrans de téléphone. Dix d'entre elles ne portent qu'un ou deux exercices, car chaque point de départ ouvre la sienne. Retirer les catégories sans partager les lignes n'enlèverait que les trois titres.

## Done criteria
- [x] Les étapes ne sont plus rangées par domaine, et les titres de catégorie disparaissent.
- [x] Chaque case porte le signe de son domaine : une icône et une teinte, jamais la teinte seule. Le nom du domaine est dit aux lecteurs d'écran et écrit dans la feuille de l'étape.
- [x] Une progression garde sa forme : une étape reste juste à droite de ce qu'elle demande, et le chemin d'une figure reste sur une ligne. Les progressions courtes comblent les places libres, sans élargir la grille.
- [x] L'arbre actuel tient en 7 lignes et 7 colonnes. Le placement est stable : mêmes données, même grille.
- [x] Option « Renforcement », activée par défaut : la couper retire les étapes qui ne mènent à aucune figure (19 aujourd'hui), et la grille se resserre à 4 lignes.
- [x] Option « Mon objectif seul », coupée par défaut : ne garde que le chemin de l'objectif, avec les progressions qui le renforcent si « Renforcement » est activé. Sans objectif, elle n'est pas proposée.
- [x] Les options se changent depuis l'écran Progression en un toucher, et restent sur le téléphone d'une visite à l'autre.
- [x] L'objectif et son chemin sont toujours visibles, quelles que soient les options, même si l'objectif est une étape de renforcement.
- [x] Les noms des étapes du L-sit et du handstand se lisent en entier à 375 px.
- [x] Vérifié dans l'app à 375 px, clair et sombre.
- [x] La story est à jour : « La grille », la définition de la ligne, « Chemin seul », et les filtres reportés.
- [x] Les tests passent, e2e de l'arbre compris

## Plan
**Validé par Jonas le 2026-12-30.**

1. **Renforcement :** se calcule, sans champ de plus. Une étape est « de figure » si elle a un `reinforcedBy`, ou si une telle étape la demande, directement ou non. Les autres sont du renforcement. Limite : une figure écrite sans aucun `reinforcedBy` passerait pour du renforcement ; le contrôle du catalogue ne le verrait pas.
2. **Placement (`placeSteps`) :** grouper les étapes reliées par `requires`, ranger chaque groupe en bloc (lignes comme aujourd'hui, une ligne pouvant être partagée quand les cases sont libres), puis poser les blocs du plus grand au plus petit à la première place libre, sur la largeur du plus large. Écart : les figures passent d'abord, dans l'ordre du fichier, pour qu'une nouvelle figure s'ajoute sous les autres. Le groupe de l'objectif ne passe pas devant : l'arbre ne doit pas bouger quand on change d'objectif.
3. **Options :** la grille se recalcule à chaque choix. La fonction de placement est pure : la sortir de `lib/server` pour l'appeler sur la page, plutôt que d'envoyer quatre placements.
4. **Case :** signe du domaine en haut à gauche de l'image, drapeau de l'objectif à droite, nom sur trois lignes au plus. Teintes à prendre dans la palette de l'app, distinctes de l'accent, qui dit « en cours ».
5. **Traits :** vérifier que deux progressions voisines sans lien ne semblent pas reliées, et qu'aucun trait ne passe derrière une case d'un autre bloc.

## Questions
- 2026-12-30 — Serré (7 lignes) ou renforcement à part (11 lignes) ? **Serré** (Jonas).
- 2026-12-30 — Filtre par domaine ? Pas prévu : le signe suffit à repérer un domaine, et filtrer couperait les chemins qui en traversent deux. À rouvrir si Jonas le demande.

## Review

## Log
- 2026-12-30 — créé depuis la discussion avec Jonas après t21 ; croquis des trois rangements montré dans la conversation
- 2026-12-30 — plan validé, pris en session
- 2026-12-30 — placement, signe, options, specs et story écrits ; vu dans l'app à 375 px, clair et sombre : 1122 px de haut contre 2916 avant
- 2026-12-30 — intégré sur `main` par avance rapide (`47478d3`), sans conflit, sur accord de Jonas ; `/simplify` proposé, pas lancé
