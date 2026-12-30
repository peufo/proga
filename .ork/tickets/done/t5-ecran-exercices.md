---
id: t5
title: "Écran Exercices : banque, fiche et saisie"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t2, t3, t4, t7]
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [apps/web/src/routes/(app)/exercises, apps/web/src/lib/components]
branch: ticket/t5-ecran-exercices
agent:
paused:
created: 2026-12-29
updated: 2026-12-30
---

## Context
La banque, avec une fiche par exercice pour voir l'animation et noter ses séries hors d'une session. Voir « La première version » dans la story. Poj a une barre d'onglets dans son `AppShell`, à adapter.

## Done criteria
- [x] La liste montre tous les exercices de la banque, y compris ceux hors de l'arbre, sauf ceux qui sont retirés.
- [x] La fiche montre l'animation si elle existe, les points d'attention, les muscles, les sources et les résultats passés.
- [x] On note des séries à la date voulue, on corrige et on supprime un résultat.
- [x] Une e2e (build et preview) lit une fiche et charge son mouvement depuis la banque.
- [x] La page d'essai `(app)/animations` de t2 et ses copies de mouvements sont supprimées ; les animations viennent de la banque.
- [x] La feuille d'une étape de l'arbre mène à la fiche de son exercice.
- [x] L'écran est utilisable au format téléphone.
- [x] Les tests passent.

## Plan
### Corrections après contre-lecture (font foi sur le reste du plan)
- **Case « Session faite sans l'app » retirée**, avec son objectif, son retour et la conversion d'un résultat en session. Oubliée, elle coûte un cran ; mal remplie, elle fausse la suite. Pour un résultat de session existant, on corrige la date, les séries et le retour. Un essai garde une seule série.
- **Exercice `oneSided` :** la feuille dit « Une série = les deux côtés. Note le plus faible. »
- **Première saisie d'un exercice de l'arbre sans objectif en cours :** « Commence par ta meilleure série : l'app partira de la première. » La règle de t7 ne change pas.
- **Envoi non confirmé :** l'`id` est fixé à l'ouverture de la feuille et gardé avec la saisie jusqu'au succès ou à l'abandon. Le message dit « Envoi non confirmé », et abandonner recharge les résultats. Tester : réponse perdue, autre ligne corrigée, puis « Reprendre » ne crée pas de doublon. L'échec d'une suppression s'affiche au même endroit.
- **Saisie gardée** seulement si une série est remplie ou la date changée ; reprise un autre jour, elle montre sa date.
- **« Retirés de la banque » :** pas dans la liste (contredit le premier critère) ; la fiche reste accessible par son adresse.
- **Animation :** ne pas annuler les téléchargements. Tester WebGL avant de télécharger, et dire « Animation indisponible sur cet appareil ».
- **Lien « Voir l'exercice »** dans la feuille d'une étape de l'arbre : accepté.
- Les autres points « À valider » sont acceptés tels quels. Au départ, revérifier `save`, `ValueStepper` et `isOver` dans la version intégrée de t7.

**Idée :** une liste, une fiche par exercice, et une seule feuille du bas pour noter et corriger. Aucune migration, aucune dépendance.

**Ordre conseillé : exécuter après l'intégration de t7** · 8/10. t5 a besoin de trois choses que t7 écrit déjà : `results.save` (renvoi sans perte), `ValueStepper` (− valeur +) et les libellés du retour. Sans attendre, je les écris aux mêmes noms, et le second intégré compose les conflits.

### Écrans à 375 px
1. **Barre d'onglets :** Accueil · Arbre · **Exercices**.
2. **Liste `/exercises` :** titre « Exercices », puis « En cas de douleur, arrête l'exercice. » Les exercices par domaine, dans l'ordre de la grille (Gainage 5, Poussée 1, Équilibre 1, Souplesse 2), par nom. Une ligne = le nom et un chevron, 48 px de haut. En bas, « Retirés de la banque », seulement si l'un d'eux a des résultats : sinon on ne pourrait plus les corriger, ce que la story promet. Il n'y en a aucun aujourd'hui.
3. **Fiche `/exercises/<id>`,** de haut en bas : retour « Exercices » ; nom ; « Gainage · Poussée » ; animation ; bouton plein **Noter mes séries** ; « Points d'attention » ; « Résultats » ; « Muscles » ; « Sources » (liens, puis « Estimé, sans source : muscles. » d'après `estimated`).
   - *Résultats :* les 5 derniers, puis « Tout afficher (23) ». Une ligne : « 28 décembre 2026 », « 11 s · 11 s · 11 s », et en discret « Objectif 11 s · bien dosé », « Objectif 10 s · jour léger », « Essai à 20 s » ou « Session interrompue ». Rien de plus hors session. Vide : « Rien de noté pour l'instant. » Toucher une ligne la corrige.
   - *Essai :* sans retour, pas léger, une seule série, objectif égal au critère d'une étape de cet exercice.
   - *Exercice retiré :* « Retiré de la banque », sans bouton Noter. Identifiant inconnu : 404 « Exercice introuvable ».
4. **Noter (feuille) :** « Noter mes séries ».
   - « Date » : aujourd'hui, modifiable, du 2000-01-01 à aujourd'hui.
   - « Série 1 » : − [ vide ] + « rép. ». « Ajouter une série » recopie la valeur précédente : 3 × 8 se note en tapant 8, puis deux touchers. « Retirer la dernière » dès deux séries. Aide : « 0 pour une série tentée et ratée. »
   - Case **« Session faite sans l'app »**, décochée, seulement si l'exercice est dans l'arbre. Dessous : « Ton prochain objectif en tiendra compte. » Cochée, elle ouvre « Objectif par série » (vide, obligatoire) et « C'était comment ? » : Facile · **Bien dosé** · Échec. Si une série est sous l'objectif, le choix devient « Une série est sous l'objectif : c'est noté « échec ». », comme dans t7.
   - **Enregistrer** / « Annuler ». Succès : la feuille se ferme et « C'est noté : 8 rép. · 8 rép. · 8 rép. » s'affiche sous le bouton, car la liste peut être hors de l'écran.
5. **Corriger :** la même feuille, remplie. Objectif et retour s'y corrigent s'ils existent. Un essai, un jour léger ou une session interrompue ne montrent que date et séries, et gardent le reste. Un résultat noté hors session peut devenir une session, pas l'inverse. **Enregistrer** / « Supprimer » / « Annuler ».
6. **Supprimer :** la feuille devient « Supprimer ce résultat ? », « 28 décembre 2026 : 11 s · 11 s · 11 s. Il ne comptera plus dans ta progression ni dans ta suite de jours. » **Supprimer** / « Garder ». Une confirmation, car l'app n'a pas d'annulation.
7. **Échec d'envoi :** la feuille reste ouverte avec la saisie et « L'envoi n'a pas abouti. Réessaie. » Fermée d'un toucher à côté, elle garde la saisie ; seul « Annuler » l'efface. Si l'échec arrive après la fermeture, la fiche affiche « Pas enregistré », avec **Reprendre** et « Abandonner ». Un seul envoi à la fois sur la fiche.

### Animations
- **3 exercices animés sur 9** (L-sit, pompe, handstand), dont 1 des 5 exercices de l'arbre. Sans mouvement, la fiche commence au bouton : ni cadre vide ni « bientôt ».
- **Poids, première fiche animée :** environ 690 Ko (three 159 Ko gzip, avatar 521 Ko non compressé, mouvement 2 à 8 Ko gzip). Ensuite, le mouvement seul. Fiche sans animation, liste et autres écrans : 0. Chiffres de t2 pour three, à remesurer après le build.
- **`ExerciseAnimation` reçoit `movementUrl`** (déjà dans le catalogue) au lieu du mouvement. Three, avatar et mouvement partent en même temps ; quitter la page annule les téléchargements.
- **Pause hors de l'écran** par `IntersectionObserver`, sans changer le bouton ; reprise au retour.
- **Image fixe à mi-mouvement : inchangée.** Juste pour les trois mouvements ; un réglage par exercice attendra un mouvement qui en a besoin.

### Étapes
1. **`AppShell` :** reçoit `pathname` et en déduit l'onglet ; chaque onglet porte son chemin, les colonnes suivent leur nombre. `(app)/+layout.svelte` ne fait plus que passer l'adresse. Icônes `exercises` et `minus`.
2. **`lib/server/web/exercises.ts`, pur :** liste groupée, fiche, et ce qu'on dit d'un résultat (essai, léger, interrompue).
3. **`web/schemas/results.ts` :** `exerciseResultSchema` = date et séries, `id` en `z.uuid()`, `exerciseId` en `idSchema`, `session` facultative `{ target, feedback }`. Case cochée et objectif vide : refusé, jamais noté hors session en silence.
4. **`routes/(app)/exercises/` :** liste, puis `[id]/` avec `+page.server.ts`, `+page.svelte`, `ResultSheet.svelte`, `exercise.remote.ts` (`saveResult`, `removeResult`, `ownerOf`, une instance par `id`). L'`id` d'un nouveau résultat vient du serveur (pas de `randomUUID` hors HTTPS). `NotFoundError` et `ConflictError` deviennent des messages du formulaire.
5. **Renvoi :** par `results.save`. Avec `create` seul, une réponse perdue puis une valeur corrigée garderait l'ancienne valeur.
6. **Date du jour** calculée à l'ouverture de la feuille, à Zurich : une app restée ouverte la nuit proposerait sinon hier.
7. **`TextField` :** type `date`, `min`, `max`. `ValueStepper` passe de la session à `lib/components/form/`, avec un `name` et une erreur facultatifs.
8. **Suppression de `(app)/animations`** et de son lien dans les réglages (les crédits restent). Les copies de mouvements ont déjà été retirées par t1 : rien d'autre à supprimer.
9. **Docs :** `DESIGN.md` (trois onglets, usage de `Sheet`), commentaires de `Sheet` et d'`AppShell`, story (saisie après coup, correction, exercices retirés).

### Vérification
- **Vitest :** liste (retiré absent, hors arbre présent) ; libellé d'un essai, d'une session interrompue, d'un jour léger ; schéma (`id` trafiqué, objectif manquant, série vide) ; `AppShell` ; `ExerciseAnimation` (mouvement introuvable, pause hors écran). Et `save`, si t7 n'est pas intégré.
- **`exercises.e2e.ts`, 375 px :**
  - fiche du L-sit : la réponse reçue est identique à `exercises/l-sit/movement.json`, et l'image bouge (critère du ticket) ;
  - fiche sans mouvement : ni three ni avatar téléchargés ;
  - trois séries notées hier, corrigées, supprimées ;
  - réseau coupé, feuille fermée, **Reprendre**, renvoi ; réponse perdue puis valeur changée : une seule ligne, avec la dernière valeur ;
  - session notée après coup, avec objectif et retour.
- **`animations.e2e.ts`** passe sur les fiches (lecture, mouvement réduit, contexte rendu, chargement à la demande, crédits). Chaque test efface ce qu'il note, sur la pompe ou à une date ancienne, pour ne pas gêner l'arbre et la session. Puis tous les e2e.
- **Captures regardées,** 375 × 812 et 1280 × 800, clair et sombre : liste ; fiche animée, sans animation, sans résultat, avec 23 résultats ; feuille vide, à 3 et à 20 séries, avec la session ouverte, en erreur ; correction ; suppression ; échec sur la fiche. Plus un texte agrandi et la hauteur d'un écran avec clavier.

### Fichiers communs avec t7
`(app)/+layout.svelte` (il ajoute `focus`), `web/schemas/results.ts` et sa spec, `results.service.ts` (`save`), `lib/format/dates.ts`, `doc/story/sport.md`, et `session/ValueStepper.svelte` et `session/text.ts` si je les partage. Aucun conflit de fond.

### À valider : visible, ni dans la story ni dans le ticket
- La ligne « douleur » est sur la liste, pas sur chaque fiche : 6 fiches sur 9 ont déjà leur consigne, plus précise. · 7/10
- Première série vide, les suivantes recopiées : rien n'est noté par inertie. · 7/10
- La case de session n'apparaît que pour les exercices de l'arbre, les seuls que la session propose. · 8/10
- Pas de case « jour léger » après coup : il ne change pas l'objectif, il se note sans cocher. · 7/10
- Objectif après coup laissé vide plutôt que deviné : une valeur fausse fausserait la suite. · 7/10
- Résultats avant les muscles et les sources, 5 affichés. · 7/10
- « Retirés de la banque » en bas de la liste. · 8/10
- La saisie survit à une fermeture par erreur. · 8/10
- **Non prévu, à décider :** un lien « Voir l'exercice » dans la feuille d'une étape de l'arbre, qui ne dit pas comment faire le geste. Petit et utile, mais hors du ticket. · 7/10

### Risques
- **iPhone non essayé :** clavier par-dessus la feuille, champ de date natif, WebGL. À essayer par Jonas.
- **Au-delà de 5 séries environ,** la feuille défile et « Enregistrer » sort de l'écran.
- **Changer d'onglet** avant d'enregistrer perd la saisie ; une connexion expirée aussi. Même limite que l'arbre.
- **Exercice dont le dossier a disparu :** sans nom ni unité, pas de fiche (404). La story interdit déjà de supprimer un dossier.
- **Session notée aujourd'hui après coup :** t7 ne repropose plus l'exercice ce jour-là. C'est voulu.


## Questions

## Review
`/simplify` (premier passage) : 3 corrections appliquées, quatre angles relus par l'ouvrier lui-même.
`/code-review` (premier passage) : 10 remarques, toutes corrigées. `/code-review` (commit des cinq corrections) : 6 remarques, 5 corrigées. Ces dernières corrections (e0a4492) n'ont pas été relues ensuite : à couvrir par la vérification finale.

- [ ] apps/web/src/routes/(app)/exercises/[id]/Exercise.svelte:33 · 6/10 · Non corrigé : enregistrer sur un réseau faible, fermer la feuille puis changer d'onglet perd les séries sans rien dire si l'envoi échoue ensuite.
- [ ] apps/web/src/routes/(app)/exercises/[id]/Exercise.svelte:115 · 8/10 · Le brouillon de la session est aussi effacé quand la réponse d'une correction se perd ; un retour choisi sans « Suivant » peut alors se perdre, pas les séries déjà notées.

## Log
- 2026-12-29 — créé depuis le découpage de la story sport
- 2026-12-29 — délégation de Jonas en conversation (« avancer et commiter en toute autonomie, faire toutes les revues nécessaires »), pour les tickets t1 à t8 : le chef valide le plan après une contre-lecture par `ork:critic`, tranche les questions, fait relire le diff par un agent indépendant si `review: required`, puis intègre sur `main`. Toujours exclus : push, opération forcée, abandon de modifications non commitées
- 2026-12-29 — ajout du critère sur la page d'essai de t2
- 2026-12-29 — dépend aussi de t3 : les tests visent les identifiants du vrai contenu
- 2026-12-29 — remarques de la revue de t2 à considérer ici : pause quand l'image sort de l'écran, téléchargement de l'avatar en même temps que three, image fixe prise à mi-mouvement
- 2026-12-29 — ajout de l'e2e demandée par la relecture de t1
- 2026-12-29 — à prévoir : noter après coup une session faite sans réseau, donc avec objectif du jour et retour, sinon l'objectif suivant ne bouge pas
- 2026-12-29 — relecture de t4 : valider les identifiants reçus par `z.uuid()`, sinon une valeur trafiquée donne une erreur 500
- 2026-12-29 — la barre d'onglets est posée par t6 ; ce ticket y ajoute Exercices, et une ligne générale « Douleur : arrêter » plutôt que de compter sur chaque fiche
- 2026-12-29 — notes de t6 : l'onglet courant est déduit dans `routes/(app)/+layout.svelte`, la liste des onglets et `grid-cols-2` sont dans `AppShell` ; ajouter Exercices touche les deux, les regrouper au passage. Formats communs dans `lib/format/measures.ts` et `domains.ts`
- 2026-12-29 — t6 intégré ; ouvrier lancé en PLAN MODE (opus, high)
- 2026-12-30 — ouvrier coupé par la limite d'usage le 29 au soir, relancé à la demande de Jonas après le reset ; travail intact
- 2026-12-30 — plan écrit par l'ouvrier, reporté par le chef (écriture refusée à l'ouvrier). Code et branche `ticket/t7-session` (54ae4f5) lus ; aucun fichier du projet modifié, aucun test lancé. Vérifié par l'ouvrier dans le code de SvelteKit : un fichier importé par `?url` côté serveur est bien copié dans les fichiers statiques du build. Contre-lecture lancée. Exécution après l'intégration de t7 (fichiers communs)
- 2026-12-30 — contre-lecture : exécutable avec corrections. Plan validé par le chef (délégation), corrections en tête du plan. La demande « noter après coup une session sans réseau » est abandonnée : t7 garde déjà la session sur le téléphone et l'envoie plus tard. Attend l'intégration de t7, puis relancer le même ouvrier en EXECUTION MODE
- 2026-12-30 — t7 est sur `main`. Ajouté à ce ticket, dans un commit à part : `workers: 1` dans `playwright.config.ts` (la seed rechargée gêne les autres specs) et `assertRunDatabase(url)` avant le `switch` de `scripts/e2e.ts`. `review: required` : outil qui vide des bases. EXECUTION MODE
- 2026-12-30 — ouvrier (compte rendu reporté par le chef, écriture refusée à l'ouvrier) : liste, fiche animée, saisie, correction et suppression, lien depuis l'arbre, page d'essai supprimée. Commits 6bcd77c (e2e à part) et 0230c7f (écran), sur `main` 622b9ea, sans conflit
  - Tests : commande complète (363 tests) et 36 e2e passent. Captures regardées au téléphone et en 1280 × 800, clair et sombre ; après les dernières corrections, téléphone seulement. Pas d'iPhone
  - Poids d'une fiche animée : three 159 Ko gzip, avatar 521 Ko, mouvement 1,7 à 8 Ko gzip ; rien de tout cela sur une fiche sans mouvement
  - Ni migration ni changement d'API
- 2026-12-30 — relecture indépendante du diff lancée
- 2026-12-30 — relecture indépendante : à corriger avant l'intégration, correction faite sur la fiche écrasée par un brouillon de session (reproduit, parfois sans rien toucher) ; aussi demandés : date après une nuit, message de connexion expirée, deux tests, une phrase de DESIGN. Comptes, validation, WebGL, session de t7 et outils e2e : rien à redire. Ouvrier relancé
- 2026-12-30 — ouvrier (reporté par le chef) : cinq corrections de la relecture faites (6a4bd5c, e0a4492), scénario de la session qui écrase une correction rejoué par une e2e, réponse reçue ou perdue. 369 tests et 39 e2e passent
- 2026-12-30 — intégré sur `main` par avance rapide, sans conflit. Worktree et branche supprimés. Reste à Jonas : essayer la saisie et une animation sur son téléphone
