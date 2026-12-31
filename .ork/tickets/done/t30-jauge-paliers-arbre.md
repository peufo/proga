---
id: t30
title: "Arbre : une seule carte par exercice, avec une jauge de paliers"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t26, t32]
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [apps/web/src/lib/components/tree, apps/web/src/routes/(app)/tree, apps/web/src/lib/server/domain, apps/web/e2e, apps/web/DESIGN.md, doc/story/sport.md]
branch: ticket/t30-jauge-paliers-arbre
agent: a7efa979b93594fc3
paused:
created: 2026-12-31
updated: 2026-12-31
---

## Context
Jonas : « Quand c'est exactement le même exercice avec un nombre de rép. ou une durée différents, on devrait n'afficher qu'une seule carte. Ce ne sont que des paliers du même exo... Et ça alourdit considérablement l'arbre. »

Forme choisie par Jonas parmi quatre maquettes : **B, la jauge**, dans `doc/mockups/tree-tiers.html` (t29). La carte garde sa forme, avec une case par palier et le drapeau au-dessus de celle de l'objectif. Toucher la carte ouvre la feuille, qui montre la jauge avec les valeurs (10, 20, 30 s) et permet de choisir un palier.

Capture de départ : `.ork/tickets/captures/2026-12-31-arbre-paliers.png`.

Dans la maquette, « L-sit écarté » et l'avancement sont inventés : aucune étape réelle ne demande aujourd'hui un palier du milieu.

## Done criteria
- [x] Les étapes d'un même exercice qui se suivent tiennent sur une seule carte, avec une case par palier ; un exercice à un seul palier garde sa carte actuelle.
- [x] La carte montre les paliers franchis, celui en cours et celui de l'objectif, même au milieu, sans texte ajouté.
- [x] Un seul palier se remplit à la fois : ceux d'après restent vides (Jonas : « un palier contient déjà son prédécesseur »).
- [x] La jauge reprend le dessin de la barre d'objectif de l'accueil (t26) : cases jointives pour les paliers d'un même exercice, même remplissage.
- [x] La feuille permet de viser ou de déclarer chaque palier, comme aujourd'hui étape par étape.
- [x] Un lien qui part d'un palier du milieu se lit sur l'arbre.
- [x] Les étapes de `tree.json`, leurs identifiants et les résultats enregistrés ne changent pas ; le compte d'étapes d'un objectif non plus.
- [x] L'arbre garde ses options d'affichage, le chemin de l'objectif et des noms accessibles complets.
- [x] `DESIGN.md` et la story sont à jour.
- [x] Vérifié à 375 et 1280 px, clair et sombre.
- [x] Les tests passent, e2e de l'arbre compris

## Plan
Aucun fichier du projet n'a changé. Ni migration, ni contrat, ni `tree.json`. Pas de nouvelle maquette : la forme B couvre tous les cas réels.

1. **Une seule définition de palier.** `previousTier(steps, step)`, dans `domain/progress` : l'étape du même exercice au critère juste en dessous. Le remplissage (`stepStates`) et les cases jointives (`path-bar.ts`) la lisent tous les deux ; `TreeStep` la porte. Deux paliers *se suivent* si le second demande directement le premier.
2. **Cartes** : nouveau `components/tree/cards.ts`, pur, lu par `arrange.ts`. Les paliers qui se suivent forment une carte ; un exercice à un palier en fait une aussi. Si une autre étape s'intercale (palier 1 → X → palier 2), la carte se coupe là, sinon l'arbre aurait une boucle. L'algorithme de `placement.ts` ne change pas : il place des cartes au lieu d'étapes.
3. **Carte** (`TreeGrid`) : nouveau `components/step/TierGauge.svelte`, une rangée pour les drapeaux au-dessus de `PathTrack`, donc le même dessin qu'à l'accueil. Une carte à un palier garde son contenu. Toutes passent de 138 à 144 px de haut (calculé, à mesurer), pour garder un nom sur trois lignes avec le drapeau.
4. **Liens** (`links.ts`) :
   - depuis le dernier palier, le lien part du bord droit, comme aujourd'hui ;
   - depuis un autre, il part d'un point sous sa case, longe l'espace sous la ligne, puis rejoint l'arrivée ;
   - vers un palier du milieu, il arrive de même sous sa case ;
   - si plusieurs paliers d'une carte ont un départ, le plus avancé prend la voie du haut, pour que les liens ne se croisent pas.
5. **Feuille** (`StepSheet`) :
   - sous le titre, une rangée de cases à choisir (valeur, coche ou drapeau, barre), ouverte sur le palier en cours, ou le dernier si tout est franchi ;
   - dessous, tout suit le palier choisi, avec les mêmes boutons qu'aujourd'hui (viser, déclarer, retirer) ;
   - « Demande… » ne cite plus le palier d'avant, déjà visible ;
   - une seule action à la fois par carte ; réussie, elle ferme la feuille ;
   - un seul palier : feuille inchangée.
6. **Noms et clavier.** Carte : « L-sit, paliers 10, 20 et 30 s, 14 sur 20 s, gainage, en cours, objectif 30 s ». Un seul arrêt de tabulation par carte. Dans la feuille, des boutons radio natifs (flèches), nommés « 20 s, en cours, objectif », comme le choix de l'avatar.
7. **Options d'affichage** : une carte se montre entière dès qu'un de ses paliers est retenu (question 2). L'arbre s'ouvre sur la carte de l'étape en cours la plus avancée.
8. **Tests** :
   - nouveaux : `cards.spec.ts` (suite, étape intercalée, deux cartes qui se demandent l'une l'autre, aucune boucle) et `TierGauge.svelte.spec.ts` ;
   - étendu : `links.spec.ts`, aux départs et arrivées du milieu, arbres aléatoires compris ;
   - adaptés : specs de `arrange`, `TreeGrid`, `labels`, `path-bar`, `progress` et `tree`.
9. **e2e** : `act()` et `addHandstand()` (`helpers.ts`) prennent un palier. `tree.e2e.ts` est adapté, avec un test « viser puis déclarer un palier du milieu ». `home.e2e.ts` est adapté là où il appelle `act()`. `session.e2e.ts` est relancé, car il passe par ces aides.
10. **Docs et contrôle** : `DESIGN.md` (Layout, trois formats, Barres, Sheet) et `sport.md` (« La grille »), après t32. Captures à 375 et 1280 px, clair et sombre.

**Ce que montre une carte à paliers**

| Cas | Bord | Jauge | Valeur |
| --- | --- | --- | --- |
| Rien de franchi, à venir | pointillé | vide | `0/10 s` |
| Rien de franchi, en cours | teal | 1re case en partie | `4/10 s` |
| 2e palier en cours | teal | 1re pleine, 2e en partie, 3e vide | `14/20 s` |
| Tous franchis | gris | pleine | coche, `34/30 s` |
| Objectif au milieu | selon l'état, fond `accent-soft` | drapeau sur sa case | palier en cours |
| Objectif plus loin que le palier en cours | idem | drapeau plus loin | palier en cours |
| Un seul palier | carte actuelle | sans jauge | inchangée |

Comme dans la maquette B, les mots « En cours », « À venir » et « Franchie » ne restent que dans la feuille et sur les cartes à un palier. Une carte avec deux objectifs a deux drapeaux.

**Essayé par simulation** (vrai code de placement ; regroupement et tracé des liens d'essai)
- Arbre actuel : 34 cartes sur 7 colonnes et 7 lignes → 30 cartes sur 5 colonnes et 8 lignes.
- Arbre avec la récolte et la planche groupée (étapes saisies à la main d'après les dossiers et t31) : 122 étapes → 99 cartes, 13 → 10 colonnes, 4 paliers au plus.
- Des liens y partent d'un palier non final dans 7 exercices : pompe, traction australienne, traction, front lever groupé, L-sit, handstand, planche groupée. Aucun n'arrive au milieu et aucune étape ne s'intercale : ces deux cas seront codés et testés, sans exemple réel.
- Image sans style, liens du milieu en teal (fichier temporaire) : `/private/tmp/claude-501/s/372326783887/scratchpad/t30/harvest.png`

**Risques**
- **Espaces entre colonnes chargés avec toute la récolte :** jusqu'à 9 liens côte à côte dans 20 px. Le problème existe sans ce ticket (8 avec les mêmes étapes, une carte par étape). À revoir avec les contenus, en élargissant l'espace.
- **Ajouter un palier déplace un départ :** le lien de l'ancien dernier palier passe du bord droit au dessous de sa case. C'est voulu.
- **Pas d'exemple réel aujourd'hui :** les liens du milieu se vérifieront à l'œil avec un arbre de test, jamais ajouté à `tree.json`.
- **Hauteur de la feuille :** elle peut changer d'un palier à l'autre, selon ses boutons. À contrôler à 375 px.

## Questions
- 2026-12-31 — Quand l'objectif est plus loin que le palier en cours, la carte écrit la valeur en cours et ne montre que le drapeau pour l'objectif. Est-ce assez clair, par exemple pour un handstand visé à 20 s (« 0/10 s », drapeau sur la 2e case) ?
  - Option A: garder ainsi. (Rien de plus à lire ; la valeur visée est déjà en haut de l'écran, « Objectif : Handstand (20 s) », et dans la feuille.)
  - Option B: écrire « 20 s » à côté du drapeau. (Lisible sans rien ouvrir, mais deux valeurs sur une petite carte, et la place manque dès quatre paliers.)
  - Recommendation: A (la place du drapeau suffit, et l'écran donne déjà la valeur) · confidence: 7/10
- 2026-12-31 — Avec « Mon objectif seul » et un objectif avant le dernier palier (L-sit 10 s), que montre la carte ?
  - Option A: tous ses paliers, le drapeau sur le premier. (La carte garde la même forme avec ou sans l'option.)
  - Option B: seulement les paliers jusqu'à l'objectif. (Fidèle au nom de l'option, mais la jauge change de longueur selon l'affichage, et il faut couper l'option pour viser un palier plus loin.)
  - Recommendation: A (une carte ne change pas de forme) · confidence: 7/10

**Réponse de Jonas (2026-12-31) :** plan validé. 1 : A, valeur en cours et drapeau seul. 2 : A, la carte garde tous ses paliers.
- 2026-12-31 — liens entre paliers, à la relecture. **Réponse de Jonas : 1.** Un seul lien par paire de cartes, du côté droit vers le côté gauche, comme dans le reste de l'arbre. Le palier demandé se lit seulement dans la fiche. L'emporte sur le plan et sur `doc/mockups/tree-tiers.html`.

## Review
/simplify : premier passage, 5 corrections appliquées (celles du tracé sont parties avec lui) ; second passage, sur les liens, 1 correction appliquée (paramètres d'un test).

**À regarder**
1. Avec le compte du bac à sable, ouvre Progression : tous les traits vont du bord droit d'une carte au bord gauche de la suivante.
2. Aucun lien ne part encore d'un palier du milieu dans l'arbre réel. Captures d'un arbre de test, clair à gauche et sombre à droite (fichiers temporaires) :
   - grand écran : `.ork/tickets/captures/2026-12-31-t30-liens-simplifies.png`
   - 375 px : `/private/tmp/claude-501/s/372326783887/scratchpad/t30b/liens-375.png`

   « L-sit » y mène à trois cartes : « L-sit écarté » (relié par deux paliers, un seul trait teal), « Manna » et « V-sit groupé ».

- [x] apps/web/src/lib/components/tree/arrange.ts:57 · 9/10 · captures : aucun trait ne traverse une carte. Deux traits partis d'une même carte descendent côte à côte à 7 px, comme déjà sous « Pompe » dans l'arbre réel

Remarques de /simplify non corrigées :
- [x] apps/web/src/lib/server/domain/progress/progress.ts:60 · 9/10 · le palier d'avant est recherché à chaque appel, au lieu d'un index par exercice ; négligeable à 150 étapes
- [x] apps/web/src/lib/components/step/TierGauge.svelte:11 · 9/10 · les drapeaux sont dans une rangée à part de la barre ; un test contrôle leur alignement
- [x] apps/web/src/routes/(app)/tree/StepSheet.svelte:171 · 8/10 · troisième copie du style de choix (avatar, retour de série) ; l'extraire toucherait des écrans hors du ticket
- [x] doc/mockups/tree-tiers.html:373 · 9/10 · une petite fonction de la maquette ne sert plus qu'à la forme D ; maquette jetable

## Log
- 2026-12-31 — créé après le choix de Jonas sur les maquettes de t29
- 2026-12-31 — dépend de t26, dont il reprend la barre ; règle « un seul palier à la fois » ajoutée (Jonas)
- 2026-12-31 — venu de t26 : `TreeStep.progress` applique la règle d'un seul palier ; `pathBar`, appelé avec les seuls paliers d'un exercice, devrait rendre des cases jointives (non testé). À trancher ici : « palier » a deux définitions dans `path-bar.ts`
- 2026-12-31 — t26 intégré ; ouvrier lancé en PLAN MODE (opus, high). Exécution après t32 : `domain` et `sport.md` en commun
- 2026-12-31 — plan écrit, deux choix pour Jonas. Regroupement et liens essayés par simulation, hors du dépôt. Aucun code changé, aucun test lancé. Rapport reporté par le chef (écriture refusée à l'ouvrier)
- 2026-12-31 — plan validé par Jonas ; à lancer en EXECUTION MODE dès que t32 est intégré (`domain` et `sport.md` en commun)
- 2026-12-31 — t32 intégré ; nouvel ouvrier lancé en EXECUTION MODE (opus), sur la branche existante
- 2026-12-31 — plan exécuté en un commit, rebasé sur `main` (t47 compris) sans conflit. Arbre actuel : 34 → 30 cartes, 7 → 5 colonnes. Vu à 375 et 1280 px, clair et sombre ; arbre de test non versionné, vu à 375 et 1000 px.
  - Choix : la feuille superpose les paliers et n'en montre qu'un, pour garder sa hauteur. Le nom accessible d'une carte à paliers dit la valeur du premier à franchir, même « à venir ». Au-delà de trois paliers, la feuille les range sur deux colonnes. Sous une même case, un lien arrive un peu à gauche du point de départ, pour ne pas se confondre avec ceux qui en partent.
  - Tests après rebase : `check`, `lint`, `test` (882), `api:check` et `catalog:check` passent ; e2e complet 80 sur 80. Rien à faire après l'intégration (ni migration, ni contrat).
- 2026-12-31 — écran 1 validé par Jonas : une carte par exercice, jauge et drapeau
- 2026-12-31 — écran 2 validé par Jonas : fiche à hauteur fixe, vide accepté sous un palier franchi. Liste « Renforcée par… » trop longue, notée dans t22
- 2026-12-31 — écran 3 refusé par Jonas : les liens qui partent des paliers du milieu sont illisibles (« c'est quoi ce bordel ? »). Proposé : un seul lien par paire de cartes, départ à droite, le palier demandé dit dans la fiche ; réponse attendue
- 2026-12-31 — ouvrier relancé pour simplifier les liens ; écrans 1 et 2 restent validés
- 2026-12-31 — plan exécuté en un commit. Arbre actuel : 34 → 30 cartes, 7 → 5 colonnes. e2e complet sur ce commit : 80 sur 80. La feuille superpose les paliers et n'en montre qu'un, pour garder sa hauteur ; au-delà de trois, elle les range sur deux colonnes.
- 2026-12-31 — liens refaits selon la décision de Jonas : un trait par paire de cartes, teal dès qu'un des paliers reliés reste à parcourir vers l'objectif. `links.ts` et ses tests reviennent à la version de `main` ; le tracé par palier, ses mesures et ses tests sont retirés. `sport.md` et la forme B de la maquette sont à jour. Carte, jauge, drapeau et fiche inchangés.
  - Rebasé sur `main` (t46 compris) sans conflit. Après rebase : `check`, `lint`, `test` (897), `api:check` et `catalog:check` passent ; e2e de l'arbre 13 sur 13. L'e2e complet n'a pas été relancé sur ce second commit. Rien à faire après l'intégration (ni migration, ni contrat).
- 2026-12-31 — liens simplifiés validés par Jonas ; intégré sur `main` par avance rapide (1874488), sans conflit ; worktree et branche supprimés
