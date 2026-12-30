---
id: t8
title: "Accueil : objectif, étapes en cours, courbe et suite"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t5, t6, t7]
plan_required: true
lane:
review: 
model: opus
effort: high
zones: [apps/web/src/routes/(app)/+page.svelte, apps/web/src/lib/components]
branch: ticket/t8-accueil
agent:
paused:
created: 2026-12-29
updated: 2026-12-30
---

## Context
L'accueil dit où on en est et fait partir la session. Voir « La première version » dans la story. Poj a `ProgressCurve.svelte` et `ActivityGrid.svelte`, à adapter. Pas de célébration ni de badge.

## Done criteria
- [x] L'accueil montre l'objectif, les étapes en cours, la courbe et la suite de jours.
- [x] La session se lance depuis l'accueil.
- [x] Sans objectif choisi, l'accueil mène à l'arbre.
- [x] L'écran est utilisable au format téléphone.
- [x] Les tests passent.

## Plan
### Corrections après contre-lecture (font foi sur le reste du plan)
- **Brouillon déjà enregistré (`synced`) :** l'accueil montre l'état du serveur, le jour même comme un autre jour. « À enregistrer » et « Sans les séries gardées… » seulement s'il reste des séries non envoyées. Pas de lien vers le retour à donner : il se corrige sur la fiche. Tester chaque cas, dont l'e2e « fermer sur l'écran de retour ».
- **Ne pas compter les séries du brouillon :** « Session commencée », le nom de l'exercice, **Reprendre**. Brouillon d'un autre jour à reprendre : afficher sa date.
- **Le mot « suite » est visible dans tous les états**, par exemple « Suite de jours » en titre ; prévoir le singulier. Sans ce mot, « 1 jour entraîné » se lit comme un total.
- **« Continuer la session »** seulement si un résultat de session existe aujourd'hui, pas une saisie faite sur une fiche. Fonction partagée, qui corrige aussi l'écran Session.
- **Jour changé et lecture en échec :** la carte de session et le texte de la suite deviennent « Pas à jour, pas de réseau », avec **Réessayer**. L'objectif et la courbe restent.
- **Courbe :** écrire aussi la valeur de départ à gauche ; avec des acquis déclarés, elle ne part pas de 0 %.
- **Brouillon de forme inattendue :** ignoré, sans faire échouer l'accueil.
- Accepté tel quel : l'accueil n'annonce ni l'essai au critère, ni « trop dur pour l'instant ». `DESIGN.md` ne doit plus ranger la suite de jours parmi les choses à éviter.
- Tous les points « À valider » sont acceptés. Au départ, relire `text.ts`, `draft.ts` et `EndScreen.svelte` dans la version intégrée de t5.

**Idée :** un seul écran, dans l'ordre des questions qu'on se pose : que faire aujourd'hui, est-ce que je tiens le rythme, où en est l'objectif. Un seul bouton plein. Aucune migration, dépendance ni API. **À exécuter après l'intégration de t5** (fichiers communs plus bas) · 9/10.

### L'écran à 375 px, de haut en bas (données de la seed)
1. **En-tête, inchangé :** « Aujourd'hui », « Mercredi 30 décembre », réglages.
2. **Session** (panneau) : « Session du jour » ; « Session légère proposée » ; « L-sit groupé », « 1 × 12 s » ; bouton plein sur toute la largeur **Ouvrir la session**.
3. **Suite de jours :** « 19 jours entraînés », « Pas encore aujourd'hui. » Dessous, les 7 derniers jours, aujourd'hui à droite : J V S D L M **M**. Rond plein = entraîné, contour = rien noté, contour teal = aujourd'hui, à faire.
4. **Objectif :** « Objectif : L-sit (30 s) » ; « 36 % du chemin, 2 étapes franchies sur 7 ».
5. **Étapes en cours :** « L-sit groupé », « 11 sur 20 s » (comme dans l'arbre) et une barre fine. Une ligne par étape en cours du chemin.
6. **Courbe.**

**Sans défiler** (hauteurs calculées, à vérifier sur captures) : à 375 × 667, les blocs 2 à 5 ; à 375 × 812, aussi l'essentiel de la courbe. Les barres de Safari en cachent davantage ; la session et la suite restent visibles. Ordinateur : la même colonne.

### La courbe
- **Vertical :** la part du chemin, de 0 % (ligne du bas) à 100 % (ligne du haut, avec un drapeau et « L-sit (30 s) »). L'échelle est fixe : monter, c'est se rapprocher de la ligne.
- **Horizontal :** le temps, un point par semaine. À gauche la date du départ (« 6 déc. »), à droite « aujourd'hui ». Le dernier point porte « 36 % ».
- **Pourquoi des % :** le domaine calcule une somme d'avancements (2,55 sur 7). « 2,55 étapes » demanderait une explication, et contredirait « 2 étapes franchies ». Arrondi vers le bas : 100 % seulement quand tout est franchi.
- **Pas de pointillé vers l'objectif,** contrairement à Poj : il se lirait comme une date promise. Couleurs neutres `level-*`. Un `aria-label` dit la même chose en une phrase.

### États de la session (mêmes règles et mêmes mots que l'écran Session)
| État | Accueil |
| --- | --- |
| Sans objectif (compte neuf, ou étape disparue) | « Choisis d'abord une étape à viser », « La session propose les étapes qui y mènent. », **Ouvrir l'arbre**. Ni objectif ni courbe. La suite seulement si un résultat existe. |
| À faire, première fois | « L-sit, talons au sol », « Une série pour te situer, puis 2 à l'objectif » |
| À faire | « L-sit groupé », « 3 × 12 s · repos 1 min », **Ouvrir la session** |
| Jour léger | « Session légère proposée » (« Session légère » une fois choisie), séries du jour léger. Le choix se fait dans la session. |
| Entamée, il reste un exercice | Ce qui reste, **Continuer la session** |
| Faite | « C'est fait pour aujourd'hui », « L-sit groupé : 12 s · 12 s · 12 s » et, s'il y a lieu, « Franchi aujourd'hui : … ». Pas de bouton. |
| Objectif franchi | « Objectif atteint », « Choisis une nouvelle étape à viser pour continuer. », **Ouvrir l'arbre**. Dessous, « 100 % du chemin, 7 étapes franchies sur 7 » et la courbe s'il y en a une ; pas d'étapes en cours. |
| Brouillon à reprendre | « Session commencée », « L-sit groupé, 2 séries faites. » (ou « aucune série faite »), **Reprendre**. Passe avant tous les autres états, comme dans la session. |
| Brouillon d'un autre jour, avec séries | « Séries à enregistrer », « Tes 2 séries du 28 décembre 2026 (L-sit groupé) sont encore sur ce téléphone. Elles seront notées à cette date. », **Ouvrir la session**. Sans série, le brouillon est ignoré. |

L'accueil **lit** le brouillon, il n'écrit et n'envoie jamais : une seule page en est responsable. « À reprendre » ou « à enregistrer » vient d'une fonction de `draft.ts`, que `runner.open()` utilise aussi. Le brouillon n'est connu qu'une fois la page démarrée ; avant, le bouton mène déjà à `/session`.

### États de la suite
| État | Texte |
| --- | --- |
| Entraîné aujourd'hui | « 20 jours entraînés », « Aujourd'hui compris. » |
| Entraîné hier | « 19 jours entraînés », « Pas encore aujourd'hui. » Aucun avertissement. |
| Rien hier : dernier jour avant qu'elle se casse | « 19 jours entraînés », « Rien hier. Un jour raté est toléré, pas deux : une série aujourd'hui garde ta suite. » Texte normal, ni orange ni icône. |
| Cassée | « Pas de suite en cours », « Une série notée en commence une nouvelle. » L'ancienne longueur n'est pas rappelée. |
| Jamais entraîné, avec objectif | « Elle commence à ta première série notée. » |
| Séries non envoyées sur le téléphone | Le texte devient « Sans les séries gardées sur ce téléphone. » : sinon l'accueil pourrait dire « Rien hier » à tort. |

### Courbe vide
Elle l'est sans aucun gain, mais aussi quand des acquis déclarés couvrent tout ce qui a été fait. Le pourcentage reste donc affiché (calculé depuis les états, pas depuis la courbe), avec « La courbe commencera à ton prochain progrès sur ce chemin. » À 100 %, rien à la place.

### Étapes
1. **Domaine :** `progress.overview` rend aussi `lastTrainedOn` et `week` (7 jours, entraîné ou non), calculés dans `streak.ts`. `trainingStreak` ne change pas. `sessions.today(ownerId, now)` rend l'avancement et le plan d'une même lecture ; `plan` s'appuie dessus. Pas de troisième lecture des résultats.
2. **`lib/server/web/home.ts`, pur :** objectif, pourcentage, étapes franchies, étapes en cours, points de la courbe, état de la suite, plan.
3. **Textes partagés :** le résumé d'un exercice et « léger ou non » passent de `StartScreen` à `session/text.ts`, « Franchi aujourd'hui » de `EndScreen` au même fichier. Les deux écrans ne peuvent plus se contredire. `stepLabel` accepte tout objet avec nom, critère et mesure.
4. **Page :** `+page.server.ts`, `+page.svelte`, `SessionCard.svelte` à côté ; `ProgressCurve.svelte` et `StreakDays.svelte` dans `lib/components/home/`.
5. **Page restée ouverte la nuit :** au retour, relire le brouillon et, si le jour a changé, les données par une remote `query` (`home.remote.ts`, même garde que `readPlan`). Pas `refreshAll()` : sans réseau, il remplacerait l'accueil par une page d'erreur.
6. **Docs :** `DESIGN.md` (accueil, courbe), « La première version » dans la story (part du chemin en %, 7 derniers jours).

### Vérification
- **Objectif, étapes, courbe, suite :** `home.spec.ts` (chaque état des tableaux, arrondi, objectif déclaré acquis, courbe vide à plus de 0 %), `streak.spec.ts` (hier, avant-hier, trois jours), spec des services sur la vraie base. Composants dans le navigateur à 375 px : courbe à 2 points et à 60 semaines, 1 et 3 exercices, chaque brouillon.
- **`home.e2e.ts`, 375 × 667, seed rechargée :** la session s'ouvre depuis l'accueil ; une série faite, retour à l'accueil, « Session commencée », **Reprendre** retrouve le repos ; session finie, « C'est fait pour aujourd'hui » et 20 jours ; objectif déclaré acquis, « Objectif atteint » ; bouton de session visible sans défiler ; pas de défilement horizontal.
- **`first-launch.e2e.ts` :** compte neuf, **Ouvrir l'arbre**, choix d'un objectif, accueil sans courbe avec « Une série pour te situer ». Puis tous les e2e.
- **Captures regardées,** 375 × 812 et 1280 × 800, clair et sombre : chaque ligne des deux tableaux. Plus 375 × 667, texte agrandi, courbe d'un an. Jour toléré et suite cassée : seed chargée avec une date décalée (`seedSandbox` accepte `now`), par un script jetable sur la base du bac à sable du worktree.

### Fichiers communs avec t5
Je ne touche ni à `AppShell`, ni à `(app)/+layout.svelte`, ni à `components/form`, ni à `routes/(app)/tree`. Restent communs, sans conflit de fond : `session/text.ts`, `session/draft.ts`, `session/runner.svelte.ts` et `session/EndScreen.svelte` (t5 y déplace `VALUE_MAX`, `feedbackTexts`, `formatSets`), `lib/format/dates.ts`, `DESIGN.md`, la story. J'ai besoin de son `workers: 1` : recharger la seed gêne sinon les autres specs.

### À valider : visible, ni dans la story ni dans le ticket
- Session d'abord, objectif ensuite (la story cite l'objectif en premier) : lancer la session est l'action du jour. · 7/10
- Courbe en % du chemin, de 0 à 100 : lisible sans explication, au prix d'une pente douce (un petit progrès se voit peu). · 7/10
- Les 7 derniers jours au lieu de la grille d'un an de Poj : ils suffisent à montrer la tolérance, et une teinte par quantité pousserait à en faire plus. · 7/10
- « Ouvrir la session », pas « Commencer » : l'écran suivant a déjà ce bouton et le choix du jour léger. Un toucher de plus, accepté. · 7/10
- Le jour toléré se dit en texte normal, sans alerte. · 7/10
- Suite cassée : ni « 0 » ni ancienne longueur, car les records sont exclus. · 8/10
- Session faite : pas de bouton, tout est déjà affiché. · 8/10

### Risques
- **Sans réseau,** « Reprendre » ne s'ouvre pas : `/session` se charge depuis le serveur. Limite existante de t7, les séries restent sur le téléphone.
- **Changer d'objectif ou corriger un résultat** recalcule toute la courbe et le pourcentage peut baisser. Voulu par la story, mais l'accueil le rend visible.
- **Deux téléphones :** l'accueil ne voit que le brouillon du sien.
- **iPhone non essayé :** hauteur réelle avec les barres de Safari, retour après une nuit.
- **t9** (objectif après un échec) : aucun effet, l'accueil affiche ce que le plan rend.

---

## Questions

## Review
`/simplify`, premier passage : 11 corrections appliquées (attente de 5 s, calcul de l'avancement, règle de tolérance, textes du brouillon, données de test et outils e2e mis en commun ; relecture au retour sur la page).
`/code-review`, premier passage : 7 remarques, 6 corrigées.
`/code-review` sur les corrections de relecture (056f7eb..a79f36d, dans ce worktree) : 7 remarques, 4 corrigées (« Suivant » touché juste après un retour était ignoré, premier toucher après minuit perdu, « Réessayer » oubliait l'arrêt demandé, relecture qui pouvait couper une session). Les deux commits de ces quatre corrections (5415bb7, 4e4e27b) sont testés, mais n'ont pas été relus à leur tour.

À regarder :
- [ ] apps/web/src/routes/(app)/session/runner.svelte.ts:311 · 8/10 · Le retour part dès qu'on le choisit, sans retenir « Suivant ». L'envoi automatique des séries, lui, le retient toujours : un double toucher sur la dernière série sauterait sinon l'écran du retour.
- [ ] apps/web/src/routes/(app)/session/draft.ts:78 · 8/10 · Ce que l'accueil dit du brouillon : rien si le serveur a ces séries. Une série corrigée après l'envoi, sans « Suivant », redonne « Session commencée » et **Reprendre** : je la compte comme non envoyée.
- [ ] apps/web/src/routes/(app)/+page.svelte:101 · 7/10 · L'écran lui-même (ordre, mots, courbe) et le premier toucher après minuit, à essayer sur l'iPhone : ni Safari ni un vrai téléphone n'ont été essayés.

Remarques non corrigées :
- [ ] apps/web/src/routes/(app)/exercises/[id]/Exercise.svelte:123 · 7/10 · Fiche quittée pendant un envoi, puis réseau coupé juste après la réponse : si on a rouvert la fiche, elle garde l'ancienne valeur et rien ne la relit au retour du réseau. L'accueil, lui, se relit.
- [ ] apps/web/src/routes/(app)/session/+page.svelte:31 · 7/10 · Session ouverte pendant l'envoi d'une fiche : elle garde l'objectif lu avant l'enregistrement. Il faut avoir répondu « Quitter quand même » puis démarré aussitôt. Existait avant ; la session n'est exprès pas relue depuis la fiche, une panne couperait une tenue (cette exception n'a pas de test).
- [ ] apps/web/src/routes/(app)/+page.svelte:68 · 8/10 · Accueil demandé à 23:59:59 et reçu après minuit : il montre la veille jusqu'au prochain toucher ou retour.
- [ ] apps/web/src/routes/(app)/+page.svelte:91 · 8/10 · Écran resté allumé après minuit : au premier toucher, l'état d'hier reste affiché pendant la relecture (5 s au plus), sans « Mise à jour… », qui retirerait le bouton sous le doigt.
- [ ] apps/web/src/routes/(app)/+page.svelte:71 · 8/10 · Deux onglets, session finie dans l'un, réseau coupé, même jour : l'autre garde l'ancien état sans le dire. La contre-lecture limite « Pas à jour » au changement de jour.
- [ ] apps/web/src/lib/server/domain/session/session.service.ts:23 · 8/10 · Les résultats sont lus deux fois par accueil (avancement, puis plan). Déjà le cas dans la session ; coût non mesuré, faible à l'échelle d'un seul compte.
- [ ] apps/web/src/routes/(app)/SessionCard.svelte:59 · 7/10 · Le message « Pas à jour… » apparaît deux fois (session et suite), et il est plus long qu'avant. Demandé ainsi par la contre-lecture.
- [ ] apps/web/src/routes/(app)/session/text.ts:36 · 7/10 · « Jour léger » et « session entamée » sont des règles rangées avec les textes : l'app Swift devrait les refaire. À déplacer dans le plan de session le jour où l'API l'expose.
- [ ] apps/web/src/lib/server/web/home.ts:56 · 9/10 · Troisième copie de « exercice d'une étape, sinon erreur ». La mettre en commun toucherait la session et l'arbre.
- [ ] apps/web/src/routes/(app)/SessionCard.svelte:37 · 9/10 · Cinq états écrits en blocs `content` / `action` ; un petit composant serait plus court. Forme seulement.
- [ ] apps/web/src/routes/(app)/session/draft.ts:108 · 8/10 · Le contrôle de forme du brouillon ne vérifie que les champs dont l'accueil a besoin, pas tous.
- [ ] apps/web/src/routes/(app)/home.remote.ts:9 · 9/10 · La garde « connexion expirée » est écrite ici et dans `session.remote.ts`.

## Log
- 2026-12-29 — créé depuis le découpage de la story sport
- 2026-12-29 — délégation de Jonas en conversation (« avancer et commiter en toute autonomie, faire toutes les revues nécessaires »), pour les tickets t1 à t8 : le chef valide le plan après une contre-lecture par `ork:critic`, tranche les questions, fait relire le diff par un agent indépendant si `review: required`, puis intègre sur `main`. Toujours exclus : push, opération forcée, abandon de modifications non commitées
- 2026-12-29 — à prévoir : courbe vide tant qu'aucun progrès n'est fait sur le chemin, et objectif déjà franchi (proposer d'en choisir un autre)
- 2026-12-30 — t6 et t7 intégrés ; ouvrier lancé en PLAN MODE (opus, high)
- 2026-12-30 — plan écrit par l'ouvrier, reporté par le chef (écriture refusée à l'ouvrier). Aucun fichier du projet modifié, aucun test lancé. Contre-lecture lancée. Exécution après l'intégration de t5 (fichiers communs)
- 2026-12-30 — contre-lecture : exécutable avec corrections (surtout la lecture du brouillon). Plan validé par le chef (délégation), corrections en tête du plan. Attend l'intégration de t5, puis relancer le même ouvrier en EXECUTION MODE
- 2026-12-30 — t5 intégré. EXECUTION MODE
- 2026-12-30 — ouvrier coupé par la limite d'usage après son commit aeb11a9, relancé à la demande de Jonas ; rien de perdu
- 2026-12-30 — accueil livré sur `ticket/t8-accueil`, un commit (aeb11a9), rebasé sur `main` (7ad557a, inchangé) sans conflit. Session du jour, suite de jours, objectif, étapes en cours et courbe ; « Continuer » de l'écran Session corrigé par la même fonction ; `DESIGN.md`, `PRODUCT.md` (principe 3) et la story mis à jour
  - **Tests :** `bun run check` 0 erreur ; `lint` propre ; `test` 433 réussis (41 fichiers) ; `api:check` et `catalog:check` à jour ; tous les e2e, 45 réussis sur 45. Lancés juste avant le commit, sur le même contenu : le rebase n'a rien changé, ils n'ont pas été relancés. Un e2e avait d'abord échoué : l'accueil lu pendant le dernier envoi restait périmé. Corrigé, avec un test
  - **Captures regardées :** 22 états à 375 × 812, clair et sombre (dont texte agrandi, courbe d'un an, brouillons, jour changé sans réseau) ; la seed à 375 × 667 et à 1280, clair et sombre. Les autres états n'ont pas été regardés à 1280 (même colonne). Après les corrections de la revue, 4 états repris et regardés. Corrigé grâce aux captures : espacements, année manquante au départ d'une courbe d'un an, « aujourd'hui » sous une courbe d'hier, séparateur en début de ligne. Aucun défilement horizontal
  - **Sans défiler à 375 × 667 (seed) :** session, suite, objectif et étape en cours avec sa barre, juste au-dessus des onglets. La courbe est dessous. À 375 × 812, la courbe se voit, sauf sa ligne de dates. Avec deux étapes en cours, il faut défiler pour la courbe dans les deux cas
  - **Choix :** `sent` ajouté au brouillon (les séries sont au serveur, même si le retour a changé), sans changer sa version : un brouillon déjà sur le téléphone reste lu. L'accueil se relit à chaque ouverture et retour. Limite : après la seule série pour se situer, puis un arrêt, l'accueil dit « Ouvrir la session », pas « Continuer »
  - **Après l'intégration :** rien à appliquer à la base de dev, aucune migration ni dépendance. À essayer sur l'iPhone
  - **Pour t10 :** le premier passage de `/code-review` a lu par erreur le worktree `agent-aee093cd34915a11d`. Il y signale 4 points dans `exercises/[id]/Exercise.svelte` (lignes 111 à 116), non vérifiés par moi : depuis qu'un enregistrement ne recharge plus la page, l'arbre préchargé peut rester périmé, une relecture lente peut remettre l'ancienne valeur, la page ouverte pendant l'envoi n'est pas rafraîchie, et `invalidate` peut tout recharger sans réseau. Rien n'y a été modifié
- 2026-12-30 — relecture indépendante du diff lancée. Conflit prévu avec t10 sur `apps/web/e2e/helpers.ts` : le second intégré le règle au rebase
- 2026-12-30 — t10 est sur `main`. À faire au rebase : conflit sur `e2e/helpers.ts`, et, dans un commit à part, `Exercise.svelte:116` doit appeler `reread()` si la fiche a été quittée (`onDestroy`), sinon une page ouverte pendant un envoi lent (fiche ou accueil) garde l'ancienne valeur ; tester aussi un `exerciseId` trafiqué à la suppression
- 2026-12-30 — relecture indépendante : aucune série perdue ni envoyée deux fois, chiffres justes sur sept cas calculés avec le vrai arbre. À corriger avant l'intégration : retour choisi sans « Suivant » non envoyé, donc accueil et session en désaccord ; aussi demandés : deux tests, attente au changement de jour, texte d'erreur. Ouvrier relancé, avec le rebase sur `main` (0b73565)
- 2026-12-30 — corrections de relecture faites, branche rebasée sur `main` (0b73565), dernier commit 4e4e27b, 6 commits en tout
  - **Fait :** (1) le retour choisi s'envoie aussitôt si le serveur a les séries, y compris pour un brouillon de t7 sans `sent` ; (2) les deux tests demandés, plus ceux du point 1 : chacun échoue bien quand on casse la ligne visée ; (3) jour changé : « Mise à jour… » tout de suite, à la place de la session et de la suite ; (4) « Pas de réseau, ou le serveur ne répond pas. », une seule phrase partagée avec l'écran Session ; (5) commentaire de `home.remote.ts`
  - **À part, pour t10 :** fiche quittée pendant un envoi, la page ouverte se relit. e2e sur la fiche rouverte et sur l'accueil : les deux échouent sans la correction. `invalidate` reste appelé dans tous les cas, pour jeter les pages préchargées. `exerciseId` trafiqué à la suppression : testé
  - **Conflit :** `apps/web/e2e/helpers.ts`, les deux ajouts gardés (`holdThenFail` de t10, `button` et `holdFor` de t8). La story s'est fusionnée seule
  - **Tests, tous sur 4e4e27b :** `bun run check` 0 erreur ; `lint` propre ; `test` 442 réussis (41 fichiers) ; `api:check` et `catalog:check` à jour ; e2e 55 réussis sur 55
  - **Captures regardées à 375 × 812 :** attente et échec, clair et sombre, et échec en texte agrandi (clair). Aucun défilement horizontal. Prises avant 5415bb7 et 4e4e27b, qui ne changent pas ces deux états
  - **Test existant modifié :** `session.e2e.ts` comptait sur un retour resté sur le téléphone ; il le choisit maintenant hors réseau
- 2026-12-30 — intégré sur `main` par avance rapide, après relecture et corrections. Les commits 5415bb7 et 4e4e27b n'ont pas été relus avant l'intégration : couverts par la vérification finale. Worktree et branche supprimés. Reste à Jonas : essayer l'accueil sur son iPhone
