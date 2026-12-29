---
id: t2
title: "Jouer l'animation d'un exercice dans le navigateur"
status: done
priority: high
story: doc/story/sport.md
depends_on: []
plan_required: true
lane:
review: 
model: opus
effort: high
zones: [apps/web/src/lib/components/animation, apps/web/static, apps/web/package.json]
branch: ticket/t2-animation-navigateur
agent:
paused:
created: 2026-12-29
updated: 2026-12-29
---

## Context
La vision montre chaque exercice par une animation jouée sur l'appareil. La lecture dans un navigateur n'a jamais été essayée : ce ticket lève le risque technique tôt.

Un seul avatar dans la première version : `animation/avatar.glb` (521 Ko, squelette commun de 25 os). Les mouvements existants sont `animation/movements/{lsit,pushup,handstand}.json`. Voir « Les animations » dans la story et `animation/README.md`.

Le ticket t1 définit en parallèle l'emplacement de la banque : le lecteur reçoit le mouvement en entrée, sans supposer où il est rangé, et ce ticket ne touche ni au Dockerfile ni à `.dockerignore`.

## Done criteria
- [x] Un composant joue en boucle un mouvement donné sur l'avatar, avec pause.
- [x] Le L-sit, la pompe et le handstand sont joués correctement sur ordinateur et au format téléphone (375 px).
- [x] Le lecteur ne se charge que là où il sert : il n'alourdit pas les autres pages. Le poids ajouté est noté dans le journal.
- [x] La préférence système de réduction des animations est respectée.
- [x] Les crédits de `animation/LICENSE.md` sont visibles dans l'app.
- [x] Une page permet de voir le résultat en attendant l'écran Exercices.
- [x] Les tests passent.

## Plan
**Le risque principal est levé.** Un prototype hors du dépôt (three.js, Chromium sans écran, 375 px) affiche des poses justes pour les trois mouvements, sans rien réexporter de Blender.

1. **Bibliothèque : `three` 0.188** (et `@types/three` en dev), environ 160 Ko gzip avec le chargeur GLB, MIT. *Écartés :* `ogl` (rien de publié depuis janvier 2025, éclairage et ombre à écrire), Babylon.js (paquet npm environ quatre fois plus gros), Threlte (une couche de plus pour une seule scène).
2. **`lib/components/animation/movement.ts`** : type `Movement` (le JSON actuel, plus `blocks?`) et conversion en clip three. Rotation = repos × rotation du fichier, réordonnée de `wxyz` en `xyzw`. Bassin = repos + décalage tourné par la rotation de repos. La première image est rejouée à la fin pour fermer la boucle ; three interpole les 12 images/s.
3. **`player.ts`** : la scène (avatar, sol transparent avec ombre, lumière, vue fixe de trois quarts). Cadrage calculé sur les articulations de tout le mouvement. Rendu seulement pendant la lecture ou au redimensionnement ; tout est libéré quand on quitte la page.
4. **`ExerciseAnimation.svelte`** (`movement`, `label`) : charge `player.ts` par `import()` au montage, bouton Lire / Pause (deux icônes à ajouter à `Icon.svelte`), message si le chargement ou WebGL échoue. Mouvement réduit (`prefersReducedMotion`) : pas de départ automatique, image fixe à mi-mouvement, lecture possible au bouton.
5. **Avatar** : copie de `animation/avatar.glb` à côté du composant, importée avec `?url`. Une copie, car l'image Docker exclut `animation/`. Commande de copie notée dans `animation/README.md`.
6. **Couleur unie** au lieu des couleurs du GLB, figées sur les muscles de la pompe, donc fausses pour les deux autres.
7. **Cales du L-sit** : le mouvement pose les mains sur deux cales de 20 cm, absentes du JSON. Le lecteur dessine les `blocks` reçus ; la page d'essai fournit ceux de `poses.py`.
8. **Page `(app)/animations`** : les trois mouvements, un seul affiché à la fois. JSON copiés à côté de la page, à remplacer par la banque de t1. **Réglages** : lien vers cette page et section « Crédits » (texte, licence et modifications de `LICENSE.md`).
9. **Tests** : spec navigateur sur le vrai GLB et les trois mouvements (appuis immobiles à 6 mm près et à la bonne hauteur) ; spec du composant (lecture, pause, erreur) ; e2e (page d'essai, mouvement réduit, crédits, aucune requête vers three ou le GLB depuis l'accueil) ; captures à 375 px et sur ordinateur, regardées une à une ; poids relevé après `build`.
10. **Docs rendues fausses** : `doc/story/sport.md` (« pas encore jouées dans un navigateur », « jamais été essayée ») et `animation/README.md`.

**Corrections après contre-lecture (font foi sur les étapes ci-dessus)**
- JSON de mouvement copiés : ajoutés à `apps/web/.prettierignore`, sinon `lint` échoue.
- `three` et `@types/three` en `devDependencies` : l'image de prod n'en a pas besoin.
- `blocks` suit le format du plan de t1 : `position` (centre) et `size` en mètres, repère Blender (Z vers le haut), à convertir par le lecteur.
- L'absence de three sur l'accueil se prouve en cherchant `WebGLRenderer` dans le contenu des JS reçus, avec un contrôle positif sur `/animations`. Lancer cette e2e.
- Specs navigateur nommées `*.svelte.spec.ts`.
- `LICENSE.md` posé à côté de la copie du GLB. Crédits avec liens vers la licence et Écorché, mention des mouvements et de la couleur unie.
- Cadrage avec une marge au-dessus de la tête (le crâne dépasse l'articulation de 17 cm), contrôlé sur le handstand.

**Vérifié**
- *Axes :* GLB en Y vers le haut, Blender en Z vers le haut, axes propres à chaque os conservés. Rien à convertir dans les mouvements.
- *Os au repos et bassin :* articulations calculées depuis le GLB à moins de 0,01 mm de celles de `check.py`.
- *Appuis et boucle :* glissement de 0,33 mm au plus ; 1,6° au plus entre la dernière et la première image.
- *Piège :* three retire le point des noms d'os (`hand.L` devient `handL`) ; passer par `PropertyBinding.sanitizeNodeName`.

**Risques et incertitudes**
- Pas essayés : Safari, un vrai iPhone, la fluidité, l'autonomie, le mouvement continu. Simulateur iOS à l'exécution si possible ; un vrai téléphone reste à essayer par Jonas.
- GLB servi sans compression : 521 Ko au premier affichage, puis en cache ; environ 690 Ko avec three.
- `blocks` doit trouver sa place dans le format de t1. Proposition : `movement.json` · confidence: 7/10. Lancer t2 après l'intégration de t1 éviterait les copies de JSON.
- `sport.md` peut être modifié aussi par t1 : conflit simple.

## Questions

## Review
`/simplify` : 2 corrections appliquées (libération du lecteur raccourcie, sélection de la page d'essai simplifiée), plus un défaut trouvé au passage : le message d'erreur restait affiché en changeant d'exercice. `/code-review` : 1 correction appliquée (une image à l'arrêt devenait vide quand le système rendait le contexte graphique ; e2e ajoutée).

À regarder :
- [x] apps/web/src/lib/components/animation/player.ts:36 · 6/10 · vue de trois quarts et teinte unie, les mêmes pour tous : le handstand est vu presque de dos. Question de goût ; à regarder aussi sur un vrai iPhone, jamais essayé.
- [x] apps/web/src/routes/(app)/settings/+page.svelte:39 · 8/10 · texte des crédits, repris de `LICENSE.md` avec les liens et la mention de la teinte unie : une obligation de la licence CC BY-SA.

Remarques de la revue non corrigées :
- [x] apps/web/src/routes/(app)/animations/+page.svelte:20 · 5/10 · les cales du L-sit sont recopiées dans la page : tout autre écran l'afficherait en l'air. À mettre dans le mouvement de la banque (t1), avant l'écran Exercices (t5).
- [x] apps/web/src/lib/components/animation/ExerciseAnimation.svelte:77 · 7/10 · changer d'exercice recrée tout le lecteur et relit l'avatar (en cache). Sans gêne ici ; à revoir si la session (t7) en enchaîne plusieurs.
- [x] apps/web/src/lib/components/animation/ExerciseAnimation.svelte:64 · 7/10 · l'image fixe est prise à mi-mouvement. Juste pour les trois actuels, pas garanti pour un prochain.
- [x] apps/web/src/lib/components/animation/movement.svelte.spec.ts:3 · 7/10 · les specs lisent les JSON de la page d'essai : à rebrancher sur la banque quand ces copies partiront.
- [x] apps/web/src/lib/components/animation/player.ts:109 · 7/10 · la lecture continue quand l'image est sortie de l'écran par défilement (pas quand l'onglet est caché).
- [x] apps/web/src/lib/components/animation/ExerciseAnimation.svelte:29 · 8/10 · l'avatar se télécharge après three, pas en même temps, et un chargement abandonné va jusqu'au bout.

## Log
- 2026-12-29 — créé depuis le découpage de la story sport
- 2026-12-29 — ouvrier lancé en PLAN MODE (opus, high)
- 2026-12-29 — délégation de Jonas en conversation (« avancer et commiter en toute autonomie, faire toutes les revues nécessaires »), pour les tickets t1 à t8 : le chef valide le plan après une contre-lecture par `ork:critic`, tranche les questions, fait relire le diff par un agent indépendant si `review: required`, puis intègre sur `main`. Toujours exclus : push, opération forcée, abandon de modifications non commitées
- 2026-12-29 — plan écrit par l'ouvrier, reporté ici par le chef (écriture refusée à l'ouvrier par l'isolation du worktree). Compatibilité vérifiée par calcul et par un prototype hors du dépôt ; aucun fichier du projet modifié
- 2026-12-29 — plan validé par le chef (délégation) après contre-lecture : cinq corrections acceptées, lancé sans attendre t1. EXECUTION MODE
- 2026-12-29 — lecteur, page `/animations`, lien et crédits dans les réglages, en un commit (647caca), rebasé sur `main` (b666a78) sans conflit. Captures regardées à 375 px (clair et sombre) et 1280 px, plus huit images de chaque lecture : poses, appuis et cadrage justes, handstand compris. Chromium seulement : ni Safari ni iPhone essayés, simulateur iOS non lancé.
  - Tests : `bun run check && bun run lint && bun run test && bun run api:check` → tout passe après rebase (49 tests). E2e `animations` lancée à part, juste avant le commit : 5 sur 5.
  - Poids ajouté, seulement là où le lecteur s'affiche : three 159 Ko gzip, avatar 521 Ko non compressé. Page d'essai : 17 Ko gzip, mouvements compris. L'accueil et les réglages ne reçoivent ni three ni l'avatar (vérifié par l'e2e).
  - Worktree : celui du plan avait été supprimé ; je l'ai recréé au même chemin.
  - Pour t1 : `/code-review` a aussi lu son worktree et signale que `animation/mannequins/mannequins.py:23` ouvre encore `movements/<nom>.json`, que t1 déplace dans `exercises/`. Non vérifié de mon côté. Si t1 déplace ces fichiers, le commentaire de la page d'essai, qui cite `animation/movements/`, sera à corriger.
  - Après l'intégration : `bun install` dans le dépôt principal (nouvelle dépendance `three`).
- 2026-12-29 — intégré sur `main` par avance rapide (647caca), sans conflit. Points à relire acceptés par le chef (délégation). Restent à Jonas : l'angle de vue du handstand, et l'essai sur Safari et un iPhone. Copies des mouvements et cales en dur : retirées par t1. Worktree et branche supprimés
