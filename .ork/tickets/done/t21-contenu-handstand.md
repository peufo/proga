---
id: t21
title: "Contenu : le handstand, figure pilote de l'importation"
status: done
priority: normal
story: doc/story/content-import.md
depends_on: []
plan_required: true
lane:
review: required
model: opus
effort:
zones: [exercises, tree.json, apps/web/src/lib/server/catalog, apps/web/e2e/exercises.e2e.ts, apps/web/e2e/tree.e2e.ts, doc/story/content-import.md, doc/story/sport.md]
branch: ticket/t21-contenu-handstand
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Jonas veut une première figure complète avant d'importer le reste, pour corriger la forme tant qu'il y a peu de contenu. Le chemin, les critères, les sources et la recette sont dans `doc/story/content-import.md`, validés le 2026-12-30. Ce ticket est l'étape 1 du déroulé ; sa relecture est l'étape 2.

Déjà tranché, à ne pas rouvrir sans fait nouveau :
- dos au mur sur le chemin, ventre au mur en renforcement ;
- sortie sur le côté obligatoire avant le handstand libre ;
- `wall` ajouté au matériel.

Faits :
- `handstand` existe dans `exercises/`, animé, hors de l'arbre. Son identifiant et sa mesure ne changent pas.
- `pike-push-up-1` et `hollow-hold-1` existent dans `tree.json` et servent de renforcement tels quels.
- `EQUIPMENT` est dans `apps/web/src/lib/server/catalog/schema.ts`.
- `apps/web/e2e/exercises.e2e.ts` (ligne 219) prend `handstand` comme exemple d'exercice hors de l'arbre : en choisir un autre.
- Les critères viennent de transcriptions automatiques, qui déforment parfois les chiffres.
- `sport.md` dit encore que le handstand est hors de l'arbre. t16, t17, t18 et t19 modifient aussi ce fichier : n'y toucher que cette phrase et la liste du matériel.

Hors périmètre : nouvelles animations, session d'équilibre (t16), plusieurs objectifs (t18), filtres et « Chemin seul ».

## Done criteria
- [x] Le plan complète le chemin validé : séries, repos, cran, zone et matériel de chaque étape, liens « renforcé par » et étirements ; Jonas l'a validé avant la rédaction.
- [x] Les 8 étapes du chemin et les 2 de renforcement sont dans `tree.json`, avec 8 nouveaux exercices au plus.
- [ ] Chaque critère tiré d'une vidéo est vérifié dans la vidéo elle-même, et la source pointe vers le bon minutage. Ce qui n'a pas pu l'être est signalé à Jonas.
- [x] Chaque valeur a une source, ou figure dans `estimated`.
- [x] Les points d'attention sont écrits avec nos propres mots, en français, et disent comment sortir et quand arrêter.
- [x] `wall` est un matériel accepté, inscrit sur les exercices qui demandent un mur.
- [x] Le chemin du L-sit n'a pas changé.
- [x] Les fiches et l'arbre à deux figures sont vérifiés dans l'app, à 375 px, clair et sombre.
- [x] Le rapport liste ce qui gêne dans la forme (fiche, arbre, critères), pour la relecture avec Jonas.
- [x] Les tests passent, `catalog:check` et e2e des exercices et de l'arbre compris

## Plan
**Validé par Jonas le 2026-12-30.** `*` : estimé. Zone `push` pour tous les exercices, sauf l'étirement, qui n'en a pas. Critère = une seule série.

### Le chemin

| Étape | Exercice | Matériel | Après | Critère | Séries × repos | Cran |
| --- | --- | --- | --- | --- | --- | --- |
| `pike-hold-1` | Position piquée | aucun | départ | 20 s | 3* × 60 s | 2 s* |
| `elevated-pike-hold-1` | Position piquée, pieds surélevés | `support` | `pike-hold-1` | 20 s* | 3* × 90 s | 2 s* |
| `back-to-wall-handstand-1` | Handstand dos au mur | `wall` | `elevated-pike-hold-1` | 30 s | 3 × 90 s | 2 s* |
| `handstand-side-exit-1` | Sortie du handstand sur le côté (`oneSided`) | aucun | `back-to-wall-handstand-1` | 5 rép.* | 3 × 60 s | 1 rép.* |
| `wall-handstand-balance-1` | Handstand décollé du mur | `wall` | `back-to-wall-handstand-1` | 15 s | 5* × 60 s | 1 s* |
| `handstand-1` | Handstand | aucun | `wall-handstand-balance-1`, `handstand-side-exit-1` | 10 s | 4* × 60 s | 1 s* |
| `handstand-2` | Handstand | aucun | `handstand-1` | 20 s | 5* × 90 s | 1 s* |
| `handstand-3` | Handstand | aucun | `handstand-2` | 30 s | 5* × 90 s | 1 s* |

Domaine : `balance` pour tout le chemin et son renforcement propre (changé après relecture, voir `## Questions`).

### Renforcement et souplesse

- `frog-stand-1`, grenouille (`balance`) : départ, 20 s, 3 × 60 s, cran 2 s*.
- `chest-to-wall-handstand-1`, handstand ventre au mur (`push`, `wall`) : après `elevated-pike-hold-1`, 30 s, 3* × 90 s*, cran 2 s*.
- « Renforcé par » : pompe piquée, gainage creux et grenouille sur tout le chemin ; ventre au mur à partir de `back-to-wall-handstand-1`.
- `puppy-pose`, étirement des épaules bras devant : tenue 30 s, à partir de `back-to-wall-handstand-1`.

### Sources des valeurs

- **Brieuc Le Dantec :** 20 s piqué (`59ttse_W0gk`, 0:14) ; 30 s au mur (même vidéo, 3:10 ; `A4x8HDRVvqA`, 0:50 ; `BlxdYllF2jI`, 16:18) ; 15 s décollé (`A4x8HDRVvqA`, 1:07), 20 s (`59ttse_W0gk`, 5:18) ; 20 s libre (`BlxdYllF2jI`, 21:47) ; repos de 1 à 2 min au début, donnés pour des pompes piquées (`BlxdYllF2jI`, 9:47).
- **[Fitness Volt](https://fitnessvolt.com/calisthenics/handstand/) :** 10 puis 30 s libre, 30 s ventre au mur, sortie sur le côté apprise des deux côtés avant le handstand libre.
- **[Coach](https://www.coachweb.com/bodyweight-workouts/8537/start-building-up-to-do-a-handstand-with-this-workout) :** 2 ou 3 séries et 1 à 2 min de repos ; grenouille de 10 à 20 s.
- **[Dani Winks](https://daniwinks.squarespace.com/flexopedia/puppy-pose) :** étirement tenu de 10 à 30 s.
- Les durées de Brieuc sont lues dans des sous-titres automatiques horodatés, pas entendues : à confirmer par Jonas à l'oreille.

### Le reste

- La fiche `handstand` conseille de sortir en roulant : la remplacer par la sortie sur le côté, pour ne pas donner deux consignes.
- `wall` dans `EQUIPMENT`, avec un test du schéma.
- e2e : autre exemple d'exercice hors de l'arbre, et une vérification de l'arbre à deux figures.
- Limite connue : le renforcement ne compte que 3 progressions en poussée et 1 en abdos. t16 complète avec la zone suivante.

## Questions
- 2026-12-30 — Regrouper tout le chemin sous « Équilibre » ? **Oui** (Jonas). La position piquée, surtout de la force, sera donc traitée par t16 comme une figure d'équilibre.

## Review

**Ce qui gêne dans la forme**, vu dans l'app à 375 px :

1. **Le chemin était coupé en deux dans l'arbre** (« Poussée », puis « Équilibre » bien plus bas). Corrigé dans t21 en le passant sous `balance`. La grille range toujours par domaine : à surveiller pour chaque nouvelle figure.
2. **Le matériel n'est affiché nulle part.** `wall` et `support` sont dans les données, mais la fiche n'en dit rien.
3. **« 5 rép. » ne dit pas « par côté »**, ni dans l'arbre ni sur la fiche. Seul un point d'attention l'explique.
4. **« Je sais déjà le faire » sur le handstand franchit aussi la sortie sur le côté**, sans la nommer comme une question de sécurité.
5. **Les noms longs sont coupés** dans l'arbre : « Sortie du handstand s… », « Handstand décollé du… ».
6. **`estimated` ne distingue pas** ce qui vient d'une vidéo reformulée de ce qui n'a aucune source : la fiche affiche « sans source : points d'attention » sous des liens vers les vidéos.
7. **« Cible : 5 rép.. »** : double point sur la fiche d'un exercice en répétitions. Déjà là avant t21.

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur l'importation du contenu ; figure pilote et trois choix validés
- 2026-12-30 — pris en session
- 2026-12-30 — worktree prêt, plan proposé
- 2026-12-30 — plan validé ; fiches, arbre, `wall`, tests et story écrits
- 2026-12-30 — `handstand-1` passe de 5 à 4 séries : à 5, la simulation du dosage dépasse les 8 jours de retard admis (9 au pire, 2 cas sur 30)
- 2026-12-30 — fiches et arbre vus dans l'app à 375 px, clair et sombre ; liens des sources vérifiés ; ce qui gêne est dans `## Review`
- 2026-12-30 — commit `30264cf` ; reste à Jonas : écouter les quatre passages de Brieuc, relire la forme
- 2026-12-30 — tout le chemin passe sous `balance`, sur une seule ligne de l'arbre
- 2026-12-30 — intégré sur `main` par avance rapide (`30264cf`, `af04964`), sans conflit, sur accord de Jonas ; les quatre durées de Brieuc restent à écouter
