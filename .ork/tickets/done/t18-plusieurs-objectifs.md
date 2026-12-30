---
id: t18
title: "Suivre plusieurs objectifs à la fois"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t16]
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [apps/web/prisma, apps/web/src/lib/server/domain/progress, apps/web/src/lib/server/domain/session, apps/web/src/lib/server/web, apps/web/src/lib/server/testing/seed.ts, apps/web/src/lib/components/home, apps/web/src/lib/components/tree, apps/web/src/routes/(app), apps/web/e2e, doc/story/sport.md]
branch: ticket/t18-plusieurs-objectifs
agent: a1e1f6e7016383417
paused:
created: 2026-12-30
updated: 2026-12-31
---

## Context
Session de 4 à 10 minutes aujourd'hui ; Jonas choisira la durée avec un curseur, de 10 à 80 min par pas de 10, à 40 par défaut. Règles et raisons : `doc/story/sport.md`, « La suite : une session complète ».

Décision de Jonas du 2026-12-30, qui remplace « un seul suivi à la fois ».

Faits :
- `Goal.ownerId` est unique dans `apps/web/prisma/schema.prisma`, et `chooseGoal` remplace la ligne sur place.
- `Progress.goal` et `path` sont uniques (`apps/web/src/lib/server/domain/progress/progress.ts`) ; l'accueil (`GoalProgress.svelte`), la grille et `StepSheet.svelte`, la session (`SessionPlan.goal`) et la seed les lisent.
- L'arbre n'a que le L-sit : la valeur visible attend une deuxième figure, mais deux étapes sans lien entre elles suffisent aux tests.

## Done criteria
- [x] On ajoute et on retire un objectif depuis la feuille d'une étape ; ajouter deux fois le même ne crée pas de doublon.
- [x] La migration garde l'objectif existant.
- [x] L'accueil montre chaque objectif avec sa part du chemin et ses étapes en cours.
- [x] La grille marque tous les objectifs et leurs chemins ; l'option « Mon objectif seul » (t23) garde les chemins de tous.
- [x] La zone du jour se choisit parmi celles de tous les objectifs non atteints ; la figure est celle d'un objectif que cette zone sert, le moins récemment travaillé d'abord.
- [x] On peut démarrer la session de son choix ; la session suggérée est tout en haut, les autres en dessous.
- [x] Un objectif atteint n'arrête pas la session tant qu'un autre est ouvert.
- [x] Un objectif dont l'étape a disparu de l'arbre est ignoré, sans être effacé.
- [x] La story est à jour.
- [x] Les tests passent, e2e de l'accueil et de l'arbre compris

## Plan

Révisé le 2026-12-30 : on choisit sa session, la suggérée en premier.

**Étapes**
1. **Modèle.** `Goal` : `@@unique([ownerId, stepId])` à la place de `ownerId @unique`, plus `deletedAt`, comme `DeclaredStep`. `Result` : colonne `goal_id` (texte, nullable), l'objectif de la session, à côté de `session_id`. Une migration, sans toucher à une ligne : index unique remplacé par un moins strict, deux colonnes nullables. L'objectif existant garde id, étape et date ; les anciens résultats ont `goal_id` vide.
2. **Migration sans la base de dev.** SQL produit par `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, `DATABASE_URL` forcée sur le bac à sable du worktree. Contrôle : `sandbox:reset` avant (la seed crée un objectif et des résultats), `migrate deploy` sur cette base, lignes comparées, puis `migrate diff --exit-code` vide.
3. **Domaine `progress`.** `Progress.goals: { goal, path, current }[]`, dans l'ordre d'ajout ; une étape inconnue est sautée. `addGoal` (rejouable, ravive un objectif retiré) et `removeGoal` remplacent `chooseGoal`.
4. **Domaine `session`.** `planSession` reçoit l'objectif de la session et une fonction pure classe les objectifs, le premier étant suggéré (règles plus bas). Tout se calcule sur l'état d'avant la session. `SessionPlan` porte son objectif et l'état d'ensemble : `missing`, `passed` si tous sont atteints, `open` sinon.
5. **Écrans de session.** `SessionCard`, une liste des autres sessions, écran de départ, `?goal=` dans la page, `readPlan`, `saveResult`, le runner et le brouillon.
6. **Arbre.** `TreeView.goalIds` ; `forGoal` et `ahead` sur l'union des chemins, donc « Mon objectif seul » les garde tous. Ouverture sur l'étape en cours la plus avancée de tous. Feuille : « Viser cette étape » ou « Ne plus viser cette étape », aussi sur un objectif atteint.
7. **Accueil.** Un panneau `GoalProgress` par objectif. La seed garde un seul objectif : les e2e de la session en dépendent.
8. **Tests et docs :** voir plus bas.

**Choisir sa session**
- *Lecture retenue :* une session par objectif non atteint. *Autre lecture possible :* une session par zone (abdos, hanches, poussée), puisque « une session se concentre sur une zone ». Je recommande l'objectif : on choisit une figure, et la zone tourne pour ne pas répéter les mêmes muscles. **Limite à dire à Jonas : avec un seul objectif, comme aujourd'hui, il n'y a rien à choisir.** S'il veut un choix même dans ce cas, c'est la lecture par zone ; à trancher avant l'exécution. · 6/10
- *Où :* à l'accueil, tout en haut. La carte actuelle devient « Session suggérée », avec son objectif (« L-sit (30 s) »), son détail et son bouton. Juste dessous, « Autres sessions » : une ligne cliquable par autre objectif. L'écran de départ ne répète pas la liste ; il écrit l'objectif sous le titre, et le retour mène à l'accueil.
- *Une ligne, à 375 px :* l'objectif en gras, puis sur une seule ligne coupée au besoin « 38 min · poussée · Position piquée » (durée au choix du curseur, zone principale, figure). Environ 3,5 rem par ligne. À deux objectifs, le premier panneau d'objectif peut passer sous la barre d'onglets d'un téléphone de 667 px ; à un seul, rien ne bouge.
- *Session en cours :* sa carte reste en haut avec « Continuer ». Dessous, « Nouvelle session » liste tous les objectifs, le suggéré en premier et marqué. Un exercice commencé et pas encore envoyé cache la liste : le téléphone n'a qu'un brouillon.
- *Un seul objectif :* aucun changement (« Session », « Nouvelle session »).
- *Zone d'une session :* la moins récemment travaillée parmi celles que **son** objectif demande. Les autres zones de la rotation complètent ensuite, comme aujourd'hui. *Classement :* par rang de cette zone dans la rotation, puis l'objectif le moins récemment travaillé, puis l'ordre d'ajout. Le premier est donc exactement la session de la règle du ticket.
- *Effet sur la suite :* aucun réglage gardé, seuls les résultats comptent. Les zones faites et l'objectif choisi passent en dernier ; la suggestion écartée revient en tête, sauf si la session choisie a aussi travaillé sa zone.
- *Garder le choix :* avant la première série, l'adresse le porte (`/session?goal=…`), donc un rechargement le garde, échauffement compris. Ensuite, `goal_id` sur chaque résultat : rechargement, accueil et autre appareil retrouvent la même session. Une session commencée sur un autre objectif ne prend pas la place de celle demandée. *Rejeté :* deviner l'objectif d'après les exercices faits, ambigu dès que deux chemins partagent une étape ; le garder sur le téléphone seul, perdu ailleurs. · 8/10
- *Objectif inconnu, atteint ou retiré dans l'adresse :* la session suggérée.
- *Session légère :* elle n'entre pas dans la liste. Elle reste une durée proposée (20 min) avec sa raison, la même pour toutes les sessions, car la récupération est générale. Jonas a déjà écarté un choix léger ou normal.

**Tests.** Service : doublon, retrait, réajout, autre compte, étape disparue ignorée mais ligne gardée, `goal_id` noté et conservé à la correction. `plan.spec`, `reinforcement.spec` : deux figures sans lien, zone d'un seul objectif, classement, session choisie autre que la suggérée et suggestion suivante, objectif atteint avant et pendant, objectif ajouté en pleine session. Simulation L-sit et handstand sur le vrai arbre à 10, 20 et 40 min. Runner : objectif gardé à la relecture et à l'envoi, « Nouvelle session ». Composants : `SessionCard` et liste (un, deux objectifs, en cours, brouillon), `home`, `tree`, `arrange`, `GoalProgress`, `TreeGrid`. E2e : `tree` (ajouter, retirer, option), `home` (deux objectifs, suggérée en haut, 375 px sans débordement), `session` (démarrer l'autre session, recharger pendant l'échauffement puis après une série, retour à l'accueil), `first-launch`.

**Story et docs.** `sport.md` : statut, table du modèle (Résultat, Objectif), étape disparue, « Une session n'est pas liée au jour », contenu (figure), durée (l'accueil montre la liste), zone, souplesse, session légère, grille, écran Accueil, « La suite » (décision de Jonas citée, choix de la zone, figure). `DESIGN.md` : l'arbre, `StepRow`, la liste des sessions. `content-import.md` : le risque « un seul objectif avant t18 », devenu faux.

**Choix visibles à valider** (recommandation appliquée sauf avis contraire)
- A. *Objectif sans « renforcé par »* (pompe, crunch). Il a sa session dans la liste, mais à la lettre aucune zone ne le sert et il ne serait jamais suggéré. Recommandé : la zone de ses propres exercices en cours compte comme demandée, et leurs résultats la datent. · 8/10
- B. *Renforcement :* celui de tous les objectifs non atteints, même dans une session choisie ; la zone principale, elle, vient de l'objectif choisi. · 7/10
- C. *Objectif atteint :* affiché à 100 % et marqué dans la grille jusqu'à ce qu'on le retire. Il n'a plus de session dans la liste. · 7/10
- D. *Session légère :* un échec sur la figure d'un objectif la propose pour toutes les sessions suivantes, quel que soit l'objectif. · 7/10
- E. *Textes :* au pluriel à partir de deux objectifs (« Objectifs : … », « Mes objectifs seuls », « C'est un de tes objectifs », « Objectifs atteints »), et « Session suggérée » seulement dans ce cas. Pas de nombre maximal. · 7/10

**Risques**
- *Sessions de 10 min :* il reste, mais ne bloque plus. Sans renforcement (17 sessions sur 42 pour le L-sit, 42 sur 42 pour le handstand, simulé sur le code actuel ; aucune à 20 et 40 min), la zone n'est pas datée et la même session peut rester suggérée. Jonas peut désormais prendre l'autre. Je ne m'arrête donc plus : je mesure la plus longue répétition et la signale dans `## Review` si elle dépasse trois. La corriger changerait la règle de rotation.
- *Zone jamais datée :* les exercices d'un chemin ne datent pas une zone. Si tous ceux d'une zone sont sur le chemin d'un autre objectif, elle resterait toujours première ; dans ce cas seulement, ils comptent.
- *Objectif ajouté ou retiré en pleine session :* la figure ne change plus, grâce à `goal_id` ; le renforcement restant peut changer.
- *Taille :* le choix de session ajoute une colonne et touche le runner, la partie la plus délicate de l'écran. Le ticket grossit d'environ moitié (estimation). Il pourrait se couper en deux : plusieurs objectifs, puis le choix. Je recommande de garder un seul ticket, car la règle de suggestion et la liste sont le même calcul. · 7/10
- *t19* touchera les mêmes fichiers de session : à faire après.
- *Un objectif retiré puis remis* reprend sa place d'origine dans la liste.
- *Base de dev :* le nouveau code ne marche pas avant `bun run db:migrate`, à lancer par Jonas après l'intégration.

## Questions
- 2026-12-30 — correction de Jonas au plan : « Pour les sessions, on doit être libre de démarrer celle qu'on veut, mais tout en haut, on doit avoir celle qui est suggérée. » Lecture du chef, à confirmer avec le plan : une session par objectif non atteint, la suggérée étant celle que donne la règle du plan. Les choix A à E ne sont pas encore validés.
- 2026-12-30 — réponse de Jonas : une session par objectif, plan révisé validé avec ses choix A à E, en un seul ticket

## Review
/simplify : 10 corrections appliquées (règle des zones écrite une seule fois, session suggérée calculée une fois au lieu de deux, `goalPath` réutilisé, demande de session passée en un seul objet au runner, doublons des specs)
- [x] apps/web/prisma/migrations/20261230212000_add_several_goals/migration.sql:1 · 9/10 · Aucune ligne modifiée, vérifié sur le bac à sable seulement (1 objectif et 29 résultats identiques avant et après), pas sur la base de dev. Un objectif retiré garde sa ligne, avec `deleted_at`.
- [x] apps/web/src/lib/server/domain/session/reinforcement.ts:125 · 7/10 · Règle de suggestion : zone la moins récente, puis objectif le moins récent, puis ordre d'ajout. En sessions de 10 min (L-sit et handstand, 42 jours simulés), le même objectif est suggéré jusqu'à 3 fois de suite à une session par jour, 4 fois à trois par jour ; le même objectif avec la même zone, 2 fois au plus. À 20 et 40 min, jamais deux fois la même zone principale de suite.
- [x] apps/web/src/routes/(app)/SessionCard.svelte:130 · 7/10 · Textes et place des sessions à l'accueil. « Session suggérée » et la liste n'apparaissent que s'il reste deux objectifs à franchir : avec deux objectifs dont un atteint, on retrouve la carte simple, avec le nom de l'objectif.
- [x] apps/web/src/lib/server/domain/session/plan.ts:204 · 7/10 · Revue auto : remplir `goal_id` des anciens résultats dans la migration, au lieu de cette exception. Laissé, car le plan validé ne touche aucune ligne ; conséquence : les sessions d'avant ne comptent pas pour dire quel objectif a été travaillé en dernier.
- [x] apps/web/src/lib/server/domain/session/plan.ts:179 · 8/10 · Revue auto : séparer le choix de l'objectif et le calcul de la session, car le classement est refait pour chaque session de la liste. Laissé : 0,1 à 0,3 ms par session, mesuré.
- [x] apps/web/src/lib/server/web/home.ts:42 · 7/10 · Revue auto : envoyer au téléphone une version réduite des autres sessions, qui pèsent environ 9 Ko non compressés par objectif en plus. Laissé : le gain est faible à deux objectifs.
- [x] apps/web/src/routes/(app)/+page.svelte:34 · 8/10 · Revue auto : lire la durée choisie une seule fois, au lieu de relire le stockage du téléphone pour chaque session affichée. Laissé : quelques lignes au plus, et les durées sont relues à chaque retour sur la page.
- [x] apps/web/src/routes/(app)/session/+page.server.ts:17 · 7/10 · Revue auto : si l'objectif choisi est atteint ou retiré ailleurs pendant que l'écran de départ est ouvert, l'adresse garde l'ancien jusqu'à la première série. L'écran, lui, montre la session suggérée.
- [x] apps/web/src/lib/server/domain/session/plan.ts:248 · 9/10 · Revue auto, petits doublons laissés : `lastWorked` et le tri « un par exercice » (déjà là avant), la forme de `passed` (plan.ts:358), les deux requêtes d'`addGoal` (même forme que `declareStep`), des données de test répétées, et le contrôle de débordement d'`e2e/exercises.e2e.ts`, hors du ticket.
- [x] Écran de départ de la session · remarque de Jonas : « L'UI ne doit pas être une documentation. Montre au lieu d'expliquer, et garde le silence quand ce n'est pas réellement utile. » Retirer la phrase sur la récupération et les textes du même genre. Capture : `.ork/tickets/captures/2026-12-30-session-texte-bavard.png`

/simplify, sur la correction des textes : 3 corrections appliquées (libellé « session légère » écrit à un seul endroit, phrase de la story devenue fausse, « La session a changé » limité au cas où la durée proposée change vraiment)
- [x] apps/web/src/routes/(app)/session/StartScreen.svelte:86 · 8/10 · Écran de départ : bouger le curseur de 20 à 30 min doit suffire à comprendre la session légère, sans phrase. Vérifié à 375 px, clair et sombre.
- [x] apps/web/src/routes/(app)/session/text.ts:98 · 7/10 · Objectif atteint : il ne reste que le titre et « Voir la progression ». À regarder : est-ce assez clair qu'il faut viser une autre étape ?
- [x] apps/web/src/lib/server/domain/session/dosage.ts:243 · 8/10 · Revue auto : la raison de la session légère (`LightReason`) n'est plus affichée nulle part, un oui ou non suffirait. Laissé : cela touche une dizaine de fichiers, et les tests du domaine s'en servent.
- [x] Accueil · remarque de Jonas, ordre de la page : 1. en cours, proposition de session, ou proposition d'ajouter un objectif quand il n'en reste plus ; 2. objectifs non atteints ; 3. historique (calendrier), sans la phrase inutile ; 4. objectifs atteints, dans leur propre section.
- [x] Accueil · remarque de Jonas : titre « Entraînements » au lieu de « Suite de jours », et « Série de N jours » au lieu de « N jours entraînés ». Le nombre et la règle (un jour raté toléré) ne changent pas.

/simplify, sur la correction de l'accueil : 8 corrections appliquées (règle « objectif atteint » lue à un seul endroit, données de test et geste e2e partagés, tests en double retirés, un niveau de mise en page en moins, reformatage involontaire de `sport.md` annulé)
- [x] apps/web/src/routes/(app)/+page.svelte:129 · 7/10 · Le calendrier est caché tant qu'aucune série n'est notée depuis un an. Avant, il s'affichait vide dès qu'un objectif était choisi.
- [x] apps/web/src/lib/components/home/StreakDays.svelte:20 · 6/10 · Le compteur dit « Série de 19 jours », mais « Pas de suite en cours » et le détail d'un jour touché (« 3 séries, suite de 19 jours ») gardent « suite ».
- [x] apps/web/src/routes/(app)/SessionCard.svelte:135 · 7/10 · Le titre « Prochain objectif » est un choix de l'ouvrier, y compris pour un compte neuf.
- [x] apps/web/src/routes/(app)/SessionCard.svelte:131 · 7/10 · L'accueil et l'écran de fin n'ont pas les mêmes mots quand tout est atteint (« Objectif atteint », « Voir la progression » à l'écran de fin).

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
- 2026-12-30 — après l'intégration : Jonas lance `bun run db:migrate` dans le checkout principal
- 2026-12-30 — option d'affichage de t23 prise en compte
- 2026-12-30 — ouvrier lancé en PLAN MODE (opus, high), après l’intégration de t17
- 2026-12-30 — plan écrit, aucun fichier du projet modifié. Worktree préparé (`ticket/t18-plusieurs-objectifs`, aligné sur `main` 1701656), tests pas lancés. Règles actuelles simulées à 10, 20 et 40 min pour le risque des sessions courtes. Cinq choix visibles à valider (A à E)
- 2026-12-30 — plan renvoyé à l'ouvrier : choix libre de la session, la suggérée en tête (Jonas)
- 2026-12-30 — plan révisé : choix de la session à l'accueil, `goal_id` ajouté aux résultats, choix A à E ajustés. Aucun fichier du projet modifié, tests pas lancés. Le worktree préparé a été supprimé depuis ; la branche `ticket/t18-plusieurs-objectifs` existe toujours, sans commit au-delà de `main` : relancer l'exécution dans un nouveau worktree avec `EXISTING BRANCH`
- 2026-12-30 — plan validé par Jonas, exécution confiée à un nouvel ouvrier (opus, high) sur la branche existante, le worktree du premier ayant été supprimé
- 2026-12-30 — plan exécuté en un commit (219fe77) : objectifs multiples, `goal_id` sur les résultats, choix de la session, docs. Choix notables : « Nouvelle session » depuis l'écran de fin revient à la suggérée ; durée et échauffement suivent quand on change de session avant la première série.
  `bun run check && bun run lint && bun run test && bun run api:check && bun run catalog:check` : tout passe (763 tests), relancé après le rebase, sans conflit (`main` n'avait pas bougé). E2e `tree`, `home`, `session`, `first-launch` : 74 passent. Accueil, session et arbre regardés à 375 px, clair et sombre. `openapi.json` inchangé.
  Après l'intégration, Jonas doit lancer `bun run db:migrate` dans le checkout principal : le nouveau code ne marche pas sans.
- 2026-12-30 — rapport reporté par le chef : l'écriture du ticket a été refusée à l'ouvrier
- 2026-12-30 — relecture ouverte sur `review/t18` ; 5 remarques techniques mineures cochées d'office par le chef
- 2026-12-30 — relecture passée en mode navigateur à la demande de Jonas : bac à sable du worktree sur http://localhost:5484, lancé par le chef, à arrêter à la fermeture
- 2026-12-30 — relecture navigateur, écran 1 (accueil) validé par Jonas
- 2026-12-30 — écran 2 : remarque sur les textes bavards, envoyée au même ouvrier ; le reste de l'app est dans t24
- 2026-12-30 — ouvrier coupé par la limite d'usage pendant la correction des textes, relancé après sa réinitialisation
- 2026-12-30 — remarque de relecture de Jonas corrigée (05bd199) : textes explicatifs retirés de l'écran de départ, de l'accueil, de l'écran de fin et de la feuille d'étape ; principe « montrer au lieu d'expliquer » ajouté à `DESIGN.md`, story mise à jour. La règle de calcul de la session légère n'a pas changé.
  `bun run check && bun run lint && bun run test && bun run api:check && bun run catalog:check` : tout passe (763 tests). E2e `tree`, `home`, `session` : 34 passent. Rebase sans conflit, `main` n'avait pas bougé.
- 2026-12-30 — relecture navigateur, écran 2 (autre session, textes corrigés) validé par Jonas
- 2026-12-30 — écran 3 : détour d'un trait de l'arbre signalé par Jonas, déjà sur main, repris dans t25
- 2026-12-31 — relecture navigateur, écran 3 (arbre) validé par Jonas
- 2026-12-31 — écran 4 : nouvel ordre de l'accueil demandé par Jonas, envoyé au même ouvrier
- 2026-12-31 — correction de relecture (362d6c1) : accueil réordonné, section « Objectifs atteints », carte « Prochain objectif », ligne sous la suite retirée, « Entraînements » / « Série de N jours ». `lastTrained` supprimé du domaine. `DESIGN.md` et la story à jour ; la maquette `doc/mockups/step-formats.html` garde les anciens textes. Commande de tests complète : tout passe (751 tests). E2e `home`, `session`, `tree` et `first-launch` passent. Pas de nouvelle migration.
- 2026-12-31 — relecture navigateur, écran 4 (accueil réordonné) validé par Jonas
- 2026-12-31 — relecture terminée par Jonas (point 5 validé), intégré sur `main` par avance rapide (219fe77, 05bd199, 362d6c1), sans conflit ; worktree, branche et bases supprimés
