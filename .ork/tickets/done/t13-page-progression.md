---
id: t13
title: "Page Progression : colonnes selon les dépendances, sans niveaux"
status: done
priority: normal
story: doc/story/sport.md
depends_on: []
plan_required: true
lane:
review:
model: opus
effort:
zones: [apps/web/src/routes/(app)/tree, apps/web/src/lib/components/tree, apps/web/src/lib/server/web/tree.ts, apps/web/src/lib/server/catalog, tree.json, apps/web/e2e, apps/web/DESIGN.md, doc/story/sport.md]
branch: ticket/t13-page-progression
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Remarque de Jonas sur l'écran Arbre : « Cette page devrait plutôt s'appeler "progression". Les colonnes par niveau ne font pas vraiment sens. Un exercice est simplement poussé dans la colonne suivante par ses dépendances. »

Aujourd'hui, l'en-tête montre « Niveau 1 » à « Niveau 7 ». La levée de jambe assis, sans prérequis, est en colonne 2, et une colonne reste vide entre le L-sit talons au sol et le L-sit groupé.

Capture : .ork/tickets/captures/2026-12-30-arbre-niveaux.png

Faits (enquête, code lu ; `W` = apps/web/src) :
- Le niveau est le champ `difficulty` (1 à 10) de `tree.json`. Il sert à deux choses : la colonne, `max(difficulty, 1 + colonne des prérequis)` (`W/lib/server/web/tree.ts:70`), et « niveau N sur 10 » dans la feuille d'une étape (`W/routes/(app)/tree/StepSheet.svelte:90`). Ni la session, ni l'API, ni la base ne le lisent. L'en-tête « Niveau N » (`TreeGrid.svelte:103`) est le numéro de colonne.
- Nouvelles colonnes : L-sit talons au sol 1, levée de jambe assis 1, L-sit groupé 2, une jambe tendue 3, L-sit 10 s 4, 20 s 5, 30 s 6. Aucune collision, lignes inchangées.
- Textes de la page : `AppShell.svelte:21`, `tree/+page.svelte:39` et `:60`, `SessionCard.svelte:107`, `session/EndScreen.svelte:40` (« Ouvrir l'arbre »), `tree/tree.remote.ts:14`.
- Tests : `AppShell`, `SessionCard`, `TreeGrid`, `tree.spec.ts` (l'étape ouverte par défaut change, `:134`), `catalog.spec.ts`, `files.spec.ts`, `dosage.spec.ts`, `test-catalog.ts` ; e2e `tree`, `home`, `exercises`, `first-launch`.
- Docs : `doc/story/sport.md` l. 16, 33, 42, 55, 104 à 106, 152, 170 ; `apps/web/DESIGN.md` l. 186 et 188.

## Done criteria
- [x] La page, l'onglet et les textes affichés disent « Progression », plus « Arbre ».
- [x] La colonne d'une étape vient de ses prérequis : sans prérequis en première colonne, sinon juste après le prérequis le plus à droite.
- [x] Plus d'en-tête « Niveau N », ni de niveau dans la feuille d'une étape ; le champ `difficulty` disparaît de la banque et du code.
- [x] La story et `DESIGN.md` décrivent la nouvelle règle et le nouveau nom.
- [x] Les tests passent.

## Plan
Essayé dans une copie jetable (Chromium, sans base) : placement, étape d'ouverture et rendu. L'exécution part de `main` après t12.

1. **Colonne (`web/tree.ts:70`)** : `1 + max(0, colonnes des prérequis)`. Seule ligne qui change dans `placeSteps` : l'ordre (colonne, puis plus longue suite) et le calcul des lignes restent. Obtenu : talons au sol 1, levée de jambe 1 (ligne du dessous), groupé 2, une jambe 3, L-sit 4, 5 et 6. Aucune colonne vide n'est possible.
2. **En-tête retiré (`TreeGrid.svelte`, `geometry.ts`)** : la ligne « Niveau N » et `LEVELS_HEIGHT` partent, la grille commence au nom de la catégorie (28 px gagnés), qui ne colle qu'à gauche comme aujourd'hui. `scroll-padding` devient une marge égale de 8 px.
3. **Ouverture** : règle gardée, l'étape en cours la plus à droite du chemin (de tout l'arbre sans objectif). À égalité, la première dans l'ordre de lecture (ligne du haut) : le tri le fait déjà, le commentaire le dira. Avec la seed, toujours le L-sit groupé. Sans aucun résultat, les talons au sol remplacent la levée de jambe.
4. **Textes** : « Progression » pour l'onglet, le titre et `<title>`. Bouton de `SessionCard` et `EndScreen` : « Choisir un objectif » (affiché seulement sans objectif ou objectif atteint). `tree.remote.ts` : « Cette étape n'existe plus. Recharge la page. » `ResultSheet.svelte:70` (« ta progression ») inchangé.
5. **`difficulty` retiré** : `schema.ts` (champ et `STEP_ESTIMABLE`), `TreeStep`, `tree.json`, `test-catalog.ts` et les specs. `estimated` disparaît là où il ne citait que lui ; la levée de jambe garde `rest` et `increment`. Une clé inconnue est déjà refusée.
6. **Lecture d'écran** : l'en-tête était déjà masqué. La feuille perd « niveau N sur 10 » et garde « Demande … », qui dit la vraie position.
7. **Docs** : `sport.md` l. 16, 33 (remplacée par la décision du 2026-12-30, difficulté de 1 à 10 en *Rejeté*), 42, 55, 104, 105 (« trois colonnes »), 106 (un point de départ est en première colonne), 152, 170 (supprimée) ; `DESIGN.md` l. 186 et 188. Maquette, `vision.md` et `PRODUCT.md` inchangés.
8. **Tests, un par comportement** : `tree.spec` (chemin du L-sit ; après le prérequis le plus à droite, quel que soit l'ordre du fichier ; fourche ; autre catégorie ; aucune collision ; ouverture la plus à droite, puis ligne du haut) ; `catalog.spec` perd ses deux cas de difficulté ; `TreeGrid.svelte.spec` perd « under the levels » ; fixtures de `files.spec` et `dosage.spec` ; textes de `AppShell` et `SessionCard`.
9. **e2e** : `tree` (nom, feuille sans niveau), `exercises` l. 419 et 468, `home` l. 185 et 193, `first-launch` l. 33. Puis toutes les commandes et tous les e2e.

Risques : recoupements avec t12 dans `sport.md`, `DESIGN.md` et `home.e2e.ts`, à d'autres lignes ; à 320 px et texte à 200 %, le titre déborde de 5 px (laissé) ; dans un arbre plus grand, tous les points de départ seront en première colonne et certains liens traverseront plusieurs colonnes (c'est la règle demandée).

### Corrections après contre-lecture (elles priment sur le plan)
- **Boutons** : « Choisir un objectif » seulement sans objectif ; « Voir la progression » quand il est atteint, dans `SessionCard` et `EndScreen`. Même correction pour « Choisis une nouvelle étape à viser pour continuer. » (`session/text.ts:66`), qui promet un choix impossible quand toutes les étapes sont franchies : ne le dire que s'il reste une étape à viser, si c'est simple à savoir, sinon écrire une phrase toujours vraie.
- **Test d'ouverture** : une seconde branche hors du chemin, avec une étape en cours plus à droite que celle du chemin. Avec objectif, l'écran s'ouvre sur le chemin ; sans objectif, sur l'autre.
- **Story** : à colonne et longueur égales, l'ordre du fichier décide de la ligne. Code inchangé.
- Commentaires à suivre : `tree.ts:1` et `:54`, `TreeGrid.svelte:20` et `:32`.

## Questions
- 2026-12-30 — que faire de `difficulty`, qui ne sert plus à placer ? Le chef : le retirer (auto 8/10). Son rôle dans la story était de placer les étapes, et la remarque de Jonas l'écarte. Signalé à Jonas ; réversible depuis git
- 2026-12-30 — la route `/tree` et les noms de code ? Le chef : inchangés (auto 9/10), « arbre » reste le nom de la structure

## Review
- `/simplify` : 3 corrections appliquées (style du bouton « Accueil » de `EndScreen` lié à `over.action`, colonnes réalistes dans la fixture de `TreeGrid`, règle répétée retirée de la story)
- `/code-review` : 1 correction appliquée (mise en forme de `EndScreen.svelte`)
- [ ] apps/web/src/routes/(app)/session/text.ts:71 · 7/10 · Objectif atteint : « La session reprendra quand tu viseras une étape à franchir. », avec le bouton « Voir la progression ». Vrai même quand tout est franchi, mais moins direct que l'ancienne phrase : une question de goût
- [ ] apps/web/src/lib/components/tree/TreeGrid.svelte:91 · 9/10 · `/simplify` pense que le `z-10` du nom de catégorie ne sert à rien. Il existait avant ce ticket et ne gêne pas : laissé

Captures à 375 px, clair et sombre, regardées, dans `/private/tmp/claude-501/s/991103241391/scratchpad/t13/final/` : `page-*.png`, `step-*.png`, `home-no-goal-*.png`, `home-goal-passed-*.png`, `session-goal-passed-*.png`, et `sheet.png` qui les réunit.
- [ ] apps/web/src/routes/(app)/session/text.ts:61 · 8/10 · Sans objectif et tout franchi (« Je sais déjà le faire » sur la dernière étape), l'accueil demande encore de choisir une étape à viser. Existait avant, rare, disparaît avec une deuxième figure.

## Log
- 2026-12-30 — créé depuis une remarque de Jonas dans l'aperçu ; enquête lancée sur l'usage des niveaux
- 2026-12-30 — enquête finie. Lancé en PLAN MODE (opus, high), car plus de cinq fichiers ; l'exécution attend l'intégration de t12 (`home.e2e.ts`, `DESIGN.md`, `sport.md` en commun)
- 2026-12-30 — plan rendu, reporté par le chef (écriture refusée à l'ouvrier). 81 tests sans base verts dans la copie, captures à 375 px regardées ; suite complète non lancée. Contre-lecture lancée
- 2026-12-30 — contre-lecture : colonnes, lignes, ouverture et retrait de `difficulty` bons ; trois corrections retenues. Plan validé par le chef selon la délégation de Jonas ; essai montré à Jonas. Attend l'intégration de t12 pour partir
- 2026-12-30 — lancé en EXECUTION MODE à la demande de Jonas, en parallèle de t12. Fichiers communs : `home.e2e.ts`, `DESIGN.md`, `sport.md` ; le second intégré se rebase
- 2026-12-30 — fait : commit `e52b999`, sur `main` à f525ba6, dans un nouveau worktree `.claude/worktrees/t13-page-progression` (le premier avait été supprimé). `overText` donne aussi le libellé du bouton, pour l'accueil et la fin de session
  - Tests sur ce commit : check, lint, api:check et catalog:check verts ; `test` 491 verts ; e2e 61 verts, sans relance. Aucun conflit au rebase, `main` n'a pas bougé
  - Fusion à blanc avec t12 (6e27746) : seul `sport.md` entre en conflit, dans la liste des trois écrans (ligne « Accueil » de t12, ligne « Progression » de t13) : garder les deux
  - Après l'intégration : rien à faire pour Jonas, aucune migration
- 2026-12-30 — relecture indépendante : à intégrer tel quel. 1 500 arbres tirés au hasard sans collision ni lien sur une carte ; test d'ouverture vérifié en retirant le filtre. Une remarque mineure, notée
- 2026-12-30 — intégré sur `main` par avance rapide, sans conflit. Worktree et branche supprimés
