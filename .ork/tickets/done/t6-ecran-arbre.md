---
id: t6
title: "Écran Arbre : la grille, l'objectif et les acquis"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t3, t4]
plan_required: true
lane:
review: 
model: opus
effort: high
zones: [apps/web/src/routes/(app)/tree, apps/web/src/lib/components/tree]
branch: ticket/t6-ecran-arbre
agent:
paused:
created: 2026-12-29
updated: 2026-12-29
---

## Context
L'arbre en lecture, en grille à deux axes : catégories de haut en bas, difficulté vers la droite, sans zoom. Voir « La grille » dans la story et la maquette `doc/mockups/sport-tree.html`, antérieure à certaines décisions (elle montre encore « Marcher »). Filtres et « Chemin seul » sont reportés.

Ce ticket pose aussi la barre d'onglets de l'app (Accueil, Arbre), inspirée de l'`AppShell` de Poj ; t5 y ajoutera Exercices. t7 travaille en parallèle sur la session et n'y touche pas.

## Done criteria
- [x] La grille place les étapes par calcul, sans coordonnée enregistrée, et montre leurs liens.
- [x] On distingue les étapes franchies, en cours et à venir, et l'objectif.
- [x] L'écran s'ouvre sur les étapes en cours.
- [x] On choisit son objectif, on déclare et on retire un acquis.
- [x] L'écran est utilisable au format téléphone.
- [x] Les tests passent.

## Plan
### Corrections après contre-lecture (font foi sur le reste du plan)
- **Envoi hors ligne :** `try/catch` autour de `submit()`, message dans la feuille restée ouverte, testé. La feuille garde l'étape telle qu'elle était à l'ouverture jusqu'à la fin de sa fermeture.
- **Retirer un acquis dit son effet**, sans confirmation : « Restera franchie grâce à … », ou les étapes d'avant qui ne le seront plus.
- **Placement :** tri par colonne, puis par la plus longue suite dans la catégorie, puis par ordre du fichier.
- **Liens :** une seule règle. Le lien suit sa ligne si elle est libre, sinon l'espace dessous, puis rejoint la carte d'arrivée juste avant elle. Deux liens sans extrémité commune ne partagent aucun segment ; testé.
- **Défilement :** hauteur fixée pour cet écran, la grille seule défile (`scrollTo` et `scroll-padding`), testé avec un arbre plus haut que l'écran. Nom de catégorie collé à gauche au-dessus de ses lignes, pas dans une colonne.
- Boutons de la feuille en `lg`. Schéma `{ id }`, déjà envoyé par `.for(id)`.
- **`AppShell` :** option `focus` de Poj, qui masque la barre d'onglets ; t7 s'en servira.
- Les deux points « À valider » sont acceptés.

1. **L'écran à 375 px :** titre « Arbre », puis « Objectif : L-sit, 30 s » (sans objectif : « Touche une étape pour choisir ton objectif »), puis la grille jusqu'à la barre d'onglets. La grille seule défile, dans les deux sens, par le défilement du navigateur. Trois colonnes entières tiennent en largeur ; « Niveau N » reste collé en haut, le nom de la catégorie à gauche. L'arbre actuel tient en hauteur (2 lignes) : on ne défile que vers la droite.
2. **Une carte :** nom et critère, sans image (il n'existe pas d'image fixe des exercices). Franchie : fond gris et coche. En cours : bord teal épais et « 11 sur 20 s ». À venir : bord en pointillé. L'objectif ajoute un drapeau à l'un de ces états. L'état est aussi lu aux lecteurs d'écran.
3. **Toucher une carte** ouvre la feuille du bas (`Sheet`) : critère, niveau, état, meilleure série, étapes demandées. Boutons : « Viser cette étape » (si elle n'est ni franchie ni déjà l'objectif), « Je sais déjà le faire » (si elle n'est pas franchie, en disant que les étapes d'avant le seront aussi), « Retirer l'acquis » (si elle est déclarée). Sans confirmation, car tout se défait. La feuille se ferme après un envoi réussi et la grille ne bouge pas. Une étape franchie seulement grâce à une étape plus avancée le dit, car elle n'a pas d'acquis à retirer.
4. **Placement**, `lib/server/web/tree.ts`, fonction pure sur un `Catalog`. Colonne : le plus grand de la difficulté et de 1 + la colonne des étapes demandées. Ligne : l'étape prolonge la ligne d'une étape demandée de sa catégorie qui en occupe le bout (la plus à droite s'il y en a deux) ; sinon elle ouvre une ligne, juste sous l'étape demandée si elle est de la même catégorie, en bas de la catégorie sinon. Pour l'arbre actuel : ligne 1, talons au sol, groupé, une jambe, L-sit × 3 ; ligne 2, levée de jambe assis.
5. **Liens**, `lib/components/tree/links.ts`, fonction pure : trait droit si la voie est libre, sinon un coude dans l'espace entre deux colonnes, sinon un détour entre deux lignes. Un lien ne passe jamais sur une carte. Teal pour le chemin restant vers l'objectif, gris pour les autres.
6. **Page** `routes/(app)/tree/` : `+page.server.ts` (`progress.overview` et placement, réduits à ce que l'écran affiche), `+page.svelte`, `tree.remote.ts` (`chooseGoal`, `declareStep`, `retractStep`, une instance par étape avec `.for(id)`, `ownerOf`, `NotFoundError` rendue en erreur du formulaire), schéma dans `web/schemas/progress.ts`. Composants `TreeGrid` et `StepSheet` dans `components/tree/`. Libellés communs dans `lib/format/` (domaines, « 20 s », « 10 rép. »). À l'ouverture, `scrollIntoView` centre l'étape en cours la plus avancée du chemin (sans objectif : de tout l'arbre ; si rien n'est en cours : l'objectif), une seule fois.
7. **Barre d'onglets** dans `AppShell`, reprise de Poj : Accueil (`/`, réglages compris) et Arbre (`/tree`), icônes `home`, `tree` et `flag` ajoutées à `Icon`. Le titre « Aujourd'hui » de l'accueil ne change pas (t8).
8. **Tests :** *placement* (node) sur le vrai arbre et sur des arbres fictifs (colonne repoussée, bifurcation, deux catégories liées, plusieurs lignes, deux étapes jamais dans la même case) ; *liens* (node), aucun tracé ne traverse une carte ; `TreeGrid` (navigateur, 375 px), états, objectif et ouverture sur l'étape en cours ; `AppShell`, onglet courant ; *e2e* `tree.e2e.ts` à 375 px : onglet, ouverture sur « L-sit groupé », choix d'un objectif, acquis déclaré puis retiré, état de la seed remis à la fin. Puis tous les e2e, car la barre d'onglets touche chaque page.
9. **Captures à regarder** (bac à sable, 375 × 812 et 1280 × 800, clair et sombre) : ouverture, défilement à fond à droite, feuille d'une étape en cours, à venir, franchie et déclarée, compte sans objectif ni résultat, accueil avec la barre. Plus un arbre fictif à plusieurs catégories, et un texte agrandi (tailles en rem).
10. **Docs rendues fausses :** `DESIGN.md` (barre d'onglets, usage de `Sheet`), commentaires d'`AppShell` et de `Sheet`, « La grille » dans la story (voir le premier point ci-dessous).

**À valider**
- *Écart avec la story :* pas de recherche du meilleur ordre des lignes ni de progressions courtes sur une même ligne. Inutile avec 2 lignes ; la story le noterait comme reporté à la deuxième figure. Confiance 8/10.
- *`Sheet` pour lire une étape :* `DESIGN.md` la réserve aux confirmations. La maquette l'utilise déjà ainsi, et un panneau sous la grille mangerait la moitié de l'écran avec un arbre plus grand. Confiance 7/10.

**Risques**
- Avec plusieurs étapes en cours éloignées, une seule est centrée. Dans l'arbre actuel, il y en a deux au plus, visibles ensemble.
- Au premier chargement (pas en changeant d'onglet), la grille peut s'afficher un instant à gauche avant de se placer.
- Dans un arbre dense, deux détours vers la même ligne peuvent se superposer.
- t7 : la barre reste visible pendant une session, sauf si t7 ajoute une option à `AppShell`. t7 peut aussi vouloir le format « 20 s » : le premier intégré fait foi. Ne pas lancer `worktree:setup` en même temps que lui.

## Questions

## Review
`/simplify` : 6 corrections appliquées (catégorie envoyée par le serveur au lieu d'être redéduite, une seule règle « franchie grâce à », champs inutiles retirés, tracé rendu avec son lien, trait d'union insécable dans le libellé, reformatage de la story annulé).
`/code-review` : 2 corrections appliquées (double point après « rép. », échec perdu si la feuille était fermée avant la réponse). Les deux ont une e2e.
`/code-review` sur le commit des corrections de relecture : 1 correction appliquée (« Viser » restait actif pendant l'envoi de « Je sais déjà le faire »). Reproduit par une e2e, puis corrigé ; revue pas relancée après.

- [ ] apps/web/src/routes/(app)/tree/+page.svelte:21 · 8/10 · Un échec d'envoi reste affiché, avec l'action et l'étape, jusqu'à « Masquer » ou un nouvel essai de la même action. Il est gardé par la page : si on passe sur un autre onglet avant la réponse, il se perd.
- [ ] apps/web/src/routes/(app)/tree/StepSheet.svelte:115 · 7/10 · Les textes et les boutons de la feuille : « Viser cette étape », « Je sais déjà le faire », « Retirer l'acquis » agissent sans confirmation, l'effet est écrit sous le bouton. J'ai ajouté un bouton « Fermer », absent du plan, pour fermer sans toucher le fond. À juger à l'usage, sur un vrai téléphone.
- [ ] apps/web/src/lib/components/tree/TreeGrid.svelte:1 · 7/10 · L'aspect de la grille : l'objectif a un fond teal clair en plus du drapeau (ajout au plan, le drapeau seul se voyait peu). Vu sur captures Chromium, pas sur iPhone ni dans Safari.
- [ ] apps/web/src/lib/server/web/tree.ts:127 · 8/10 · Remarque de `/simplify` non corrigée : la règle « une étape se franchit elle-même » est répétée ici, alors qu'elle est dans `stepStates` (domaine). À y déplacer après t7, qui modifie le domaine.
- [ ] apps/web/src/routes/(app)/tree/+page.server.ts:11 · 9/10 · Remarque de `/simplify` non corrigée : `overview` calcule aussi la courbe et la suite de jours, inutiles ici. Quelques millisecondes pour 3000 résultats.
- [ ] apps/web/src/routes/(app)/+layout.svelte:9 · 8/10 · Remarque de `/simplify` non corrigée : l'onglet courant est déduit du chemin ici, loin de la liste des onglets d'`AppShell`. t5 devra toucher les deux, et `grid-cols-2`.
- [ ] apps/web/src/lib/server/web/tree.spec.ts:11 · 9/10 · Remarque de `/simplify` non corrigée : troisième copie d'un exercice et d'une étape d'essai, après `test-catalog.ts` et `catalog.spec.ts`.

## Log
- 2026-12-29 — créé depuis le découpage de la story sport
- 2026-12-29 — délégation de Jonas en conversation (« avancer et commiter en toute autonomie, faire toutes les revues nécessaires »), pour les tickets t1 à t8 : le chef valide le plan après une contre-lecture par `ork:critic`, tranche les questions, fait relire le diff par un agent indépendant si `review: required`, puis intègre sur `main`. Toujours exclus : push, opération forcée, abandon de modifications non commitées
- 2026-12-29 — dépend aussi de t3 : les tests visent les identifiants du vrai contenu
- 2026-12-29 — ouvrier lancé en PLAN MODE (opus, high). Reçoit la barre d'onglets
- 2026-12-29 — plan écrit par l'ouvrier, reporté par le chef (écriture refusée à l'ouvrier). Aucun fichier du projet modifié. À valider : ordre des lignes simplifié par rapport à la story, `Sheet` pour lire une étape. Contre-lecture lancée
- 2026-12-29 — plan validé par le chef (délégation) après contre-lecture : cinq corrections acceptées. EXECUTION MODE
- 2026-12-29 — fait : grille, feuille d'une étape, barre d'onglets avec `focus`, formats « 20 s » et « 10 rép. » (`lib/format/measures.ts`). Worktree recréé depuis `main`, car il avait disparu. Deux commits, aucun conflit (`main` n'a pas bougé).
  - Tests sur le commit final : `check`, `lint`, `test` (196), `api:check`, `catalog:check` passent. Les 16 e2e passent sur le même code, juste avant le commit.
  - Captures regardées : 375 px et ordinateur, clair et sombre, objectif absent, acquis déclaré, texte agrandi, arbre fictif à 4 catégories. Corrigé ensuite : drapeau déplacé en haut de la carte, fond de l'objectif, coupure de « L-sit » en fin de ligne.
  - Choix : l'accueil dit maintenant « Tes séances arriveront ici », puisque l'arbre existe. Rien à faire après l'intégration (pas de migration).
  - Pour t7 : `focus` est une option d'`AppShell`, à passer depuis `routes/(app)/+layout.svelte`.
- 2026-12-29 — relecture indépendante du diff lancée (délégation : toutes les revues nécessaires)
- 2026-12-29 — relecture indépendante : placement, liens et états justes (18 mutations détectées sur 18). À corriger avant l'intégration : échec d'envoi perdu quand on ouvre une autre étape, effet non relié à son bouton, test du `scroll-padding` qui ne prouve rien, message d'erreur trompeur. Laissé pour l'usage : un double appui sur une carte ouvre puis referme la feuille (à essayer sur téléphone)
- 2026-12-29 — les quatre corrections de la relecture sont faites, dans un troisième commit (`ffa2bd7`). `main` n'a pas bougé, aucun conflit.
  - Les échecs sont gardés par la page et affichés dans la feuille ouverte ou au-dessus de la grille. Une seule action à la fois par étape, dans les deux sens, même si la feuille est rouverte. Cas a, b et c testés en e2e.
  - Le test du `scroll-padding` échoue bien quand la règle est retirée (vérifié).
  - Tests sur le commit final : `check`, `lint`, `test` (196), `api:check`, `catalog:check` et les 18 e2e passent. Les deux messages d'échec ont été regardés en capture.
- 2026-12-29 — intégré sur `main` par avance rapide (trois commits), sans conflit, après relecture indépendante et corrections. La dernière correction, trouvée par `/code-review`, n'a pas été relue à nouveau. Worktree et branche supprimés. Reste à Jonas : essayer l'arbre sur son téléphone (double appui, défilement, panneau)
