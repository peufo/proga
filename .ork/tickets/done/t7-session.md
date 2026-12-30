---
id: t7
title: "Session dosée avec minuteur de repos et retour"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t3, t4]
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [apps/web/src/routes/(app)/session, apps/web/src/lib/server/domain]
branch: ticket/t7-session
agent:
paused:
created: 2026-12-29
updated: 2026-12-30
---

## Context
L'app dit quoi faire : quelles étapes, combien de séries, à quel objectif, avec quel repos. La règle est fixe et lisible, voir « Une session » dans la story. On vise une session difficile, pas l'échec musculaire.

Décidé par le chef après la relecture de t4 : un jour léger ne change pas l'objectif suivant ; une session interrompue s'enregistre avec un retour `null` et ne change pas l'objectif non plus ; un exercice déjà fait dans la session du jour n'est pas reproposé, même si l'étape suivante utilise le même exercice ; un premier essai à 0 ne donne jamais un objectif de 0.

Règles ajoutées par le chef après la relecture de t3, à écrire dans la story et à signaler à Jonas :
- la session propose **une à trois** étapes en cours (le chemin du L-sit n'en a qu'une à partir du L-sit à une jambe) ;
- **essai au critère :** quand l'objectif atteint les deux tiers du critère, l'app propose de commencer par un essai au critère, au plus une fois par semaine, jamais un jour léger, et on peut refuser. Un essai manqué ne compte pas comme un échec. Sans lui, l'étape n'est franchie que très tard ;
- **deux échecs de suite :** l'objectif baisse d'un cran ;
- **jour léger** proposé aussi après deux jours normaux d'affilée, toujours refusable ; séries arrondies vers le bas, au moins une ;
- premier objectif : deux tiers de la première série, au moins 1 ;
- exercice fait d'un côté puis de l'autre : une série couvre les deux côtés, le repos part après le second, on note le plus faible ;
- un étirement de la banque peut être proposé en fin de session, sans obligation, si cela reste simple.

À proposer dans le plan : ce que devient une session interrompue.

## Done criteria
- [x] La session propose une à trois étapes en cours du chemin, avec séries, objectif du jour et repos.
- [x] Le minuteur de repos se lance après chaque série, et on peut corriger la valeur réellement faite.
- [x] Le retour se demande une fois par exercice, après la dernière série, avec « bien dosé » présélectionné ; pas un jour léger, où il ne change rien.
- [x] L'objectif suivant suit la règle : deux crans après facile, un cran après bien dosé, inchangé après un échec ou une série ratée. Exception : après une baisse, trois sessions normales réussies avant de remonter, sauf « facile ».
- [x] Un jour léger divise les séries par deux ; il est proposé le lendemain d'un échec ou après deux jours normaux, et peut être refusé.
- [x] L'essai au critère et la baisse après deux échecs de suite suivent les règles ci-dessus, et une simulation testée montre que l'étape finit par être franchie, sans échouer trop souvent, et que la reprise après une pause marche.
- [x] Une première fois sans résultat commence par une série pour se situer.
- [x] Les tests passent.

## Plan
### Corrections après contre-lecture (font foi sur le reste du plan)
**Règle**
- **Après une baisse** (deux échecs de suite) : l'objectif reste au cran baissé jusqu'à trois sessions normales réussies à ce niveau, sauf « facile ». Sinon il remonte aussitôt au niveau raté et la règle fait échouer plus d'une session sur deux.
- **Après 14 jours sans l'exercice :** on se situe à nouveau.
- **Deux sessions à 0 :** un message dit que l'étape est trop dure pour l'instant, au lieu de « 3 × 1 » sans fin.
- **Simulation :** mesurer aussi la part de sessions normales en échec (progrès de 1 et 2 s par semaine, plateau) et la reprise après une pause, avec un plafond testé. Donner les chiffres dans le journal.
- **« Fait aujourd'hui »** = un résultat de session du jour qui n'est pas un essai manqué ; après un essai manqué ou la série pour se situer, le reste de l'exercice est toujours proposé, même après un rechargement. Se situer au critère ou plus termine l'exercice. S'il y a plusieurs saisies de la fiche, dire laquelle sert de départ.

**Enregistrement et reprise**
- Enregistrer **dès la dernière série**, avec « bien dosé », ou « échec » si une série est sous l'objectif ; l'écran de retour corrige par `update`. `null` est réservé à un exercice incomplet.
- À l'ouverture : envoyer le brouillon en attente, recharger les données, puis afficher le plan. Recharger aussi quand le jour a changé. La date vient du serveur (Zurich).
- Le brouillon garde une copie du dosage : étape, séries, objectif, repos, phase. Le relire avant chaque écriture et au retour sur la page : un onglet en retard n'écrase jamais des séries plus récentes.
- Distinguer trois erreurs : réseau (« Réessayer »), connexion expirée (vers la connexion, brouillon gardé), refus définitif (abandonner ce brouillon).
- Les `id` des résultats sont fournis par le serveur avec le plan : `crypto.randomUUID()` n'existe pas hors HTTPS.

**Écrans**
- Le message « la prochaine fois » affiche l'objectif réellement calculé, baisse comprise. Jour léger : « Ton objectif ne bouge pas », sans question.
- « Série suivante » lance directement les 5 s de mise en place ; l'écran « Prêt » ne sert qu'à la première série.
- Après un essai terminé : « Tenu 20 s ? » avec − et +, avant de franchir l'étape.
- Répétitions des deux côtés : un seul bouton, « 10 de chaque côté ».
- Barre d'onglets masquée par l'option `focus` d'`AppShell`, posée par t6 : à brancher au rebase si t6 est intégré avant.

**iPhone :** le décompte visuel suffit seul. Le son est un bonus, débloqué par « Démarrer » ; pas de vibration sur Safari ; Wake Lock demande iOS 18.4 dans une app ajoutée à l'écran d'accueil. Rien de tout cela ne doit bloquer.

**Retiré de cette version :** étirement de fin, « Noter sans chrono », « Faire léger » quand il n'est pas proposé, repos en petit sur l'écran de retour.

Les autres points « À trancher » sont acceptés tels quels.

**Idée :** le serveur dit quoi faire (règle pure du domaine), le téléphone déroule. Un exercice s'enregistre quand il est fini ; entre-temps ses séries sont gardées sur le téléphone. Aucune migration.

1. **`domain/session/dosage.ts`, pur :** `dose(step, results, today, { light })` rend séries, objectif, repos, raison de l'objectif et ouverture (`situate`, `trial` ou rien) ; `lightDayReason(results, today)` rend `failure`, `two-days` ou `null` ; `isTrial(step, result)`.
2. **`domain/session/session.service.ts` :** `plan(ownerId, now)` choisit une à trois étapes et rend pour chacune le dosage normal et le léger. Appelle `progress.overview` et `results.list`. Branché dans `web/services.ts`.
3. **Fiche d'exercice :** champ facultatif `oneSided: true` dans `catalog/schema.ts`, posé sur `one-leg-l-sit`, `seated-leg-lift` et `hip-flexor-stretch`. Sans lui, l'app ne sait pas qu'il faut deux côtés avant le repos (seul un texte de consigne le dit).
4. **`web/schemas/results.ts` :** `sessionResultSchema` (id par `z.uuid()`, exercice, date, séries, objectif, retour ou `null`, léger).
5. **`routes/(app)/session/session.remote.ts` :** une `command` `saveResult` (`ownerOf`, puis `results.create`). Pas un `form` : elle part aussi d'un arrêt, d'un essai et d'une reprise, sans champ à l'écran. Première `command` du dépôt.
6. **`routes/(app)/session/` :** `+page.server.ts`, `+page.svelte`, et à côté `runner.svelte.ts` (déroulé et brouillon), `clock.ts` (temps restant d'après une heure de fin), `wake-lock.ts`, et les composants des écrans. Rien dans `lib/components` ni dans la barre d'onglets.
7. **Tests :** règle en tables, simulation, service sur la vraie base, schéma, horloge et reprise du brouillon (Vitest), et une e2e à 375 px avec l'horloge de Playwright.
8. **Seed :** les deux séries au critère (il y a 13 et 8 jours) deviennent des essais (`target` = critère, sans retour). Données seulement.
9. **Story :** « Une session » reçoit les règles ajoutées par le chef et celles retenues ci-dessous ; « À préciser » perd la part de la première série ; le modèle cite `oneSided`.

### La règle
Seuls comptent les résultats de l'exercice venus d'une session, **non légers et avec un retour** ; le plus récent donne l'objectif.
- **Facile :** + 2 crans. **Bien dosé :** + 1 cran. **Échec, ou une série sous l'objectif quel que soit le retour :** inchangé.
- **Deux échecs de suite au même objectif :** − 1 cran, 1 au moins. « Au même objectif » évite qu'un troisième échec, le premier au nouvel objectif, le baisse encore.
- **Plafond :** le critère de l'étape. À ce niveau, chaque série vaut un essai.
- **Première fois :** aucun résultat de session. Une série pour se situer, notée hors session ; puis objectif = ⌊2/3 de la première série⌋, 1 au moins. Une saisie déjà faite sur la fiche en tient lieu.
- **Même exercice, étape suivante** (L-sit 10 puis 20 s) : l'objectif continue, on ne se situe pas à nouveau.
- **Essai au critère :** jour normal, objectif ≥ 2/3 du critère et inférieur à lui, aucun essai dans les 7 derniers jours. Il **remplace la première série** : 1 essai + 2 séries, pas 1 + 3. Réussi, il termine l'exercice pour ce jour.
- **Jour léger proposé :** la veille a un échec un jour normal, ou les deux jours précédents sont normaux (au moins un résultat de session non léger). Séries : ⌊n/2⌋, 1 au moins. Il vaut pour toute la session.
- **Choix des étapes :** les étapes en cours du chemin dont l'exercice n'est pas fait aujourd'hui, trois exercices au plus par jour, le moins récemment travaillé d'abord. Une étape franchie ouvre la suivante dans la même session si l'exercice change ; on peut s'arrêter là.

**Reconnaître un essai sans migration :** `target` = critère, une série, `feedback` à `null`. « Sans retour » l'exclut déjà du calcul, et une série interrompue à ce niveau est bien une tentative au critère. *Autre solution :* une colonne `kind`, plus lisible en base, mais une migration pour une seule question. · 8/10. Pour t5 : ne pas afficher « interrompue » quand `isTrial` est vrai.

### Deux semaines : L-sit groupé, critère 20 s, 3 séries, repos 60 s, cran 1 s
Sortie d'un prototype jetable : athlète qui tient 13 s et gagne 2 s par semaine.

| Jour | Prévu et pourquoi | Fait |
| --- | --- | --- |
| 1 | se situer, puis 2 × 8 (deux tiers de 13) | 13 ; 8, 8, bien dosé |
| 2 | 3 × 9 | bien dosé |
| 3 | léger (deux jours normaux), 1 × 10 | bien dosé, ne compte pas |
| 4 | 3 × 10 | bien dosé |
| 5 | 3 × 11 | bien dosé |
| 6 | léger, 1 × 12 | ne compte pas |
| 7 | 3 × 12 | bien dosé |
| 8 | 3 × 13 | 13, 13, 12 : échec |
| 9 | léger (échec la veille), 1 × 13 | ne compte pas |
| 10 | 3 × 13, inchangé | bien dosé |
| 11 | essai (14 ≥ 2/3 de 20), puis 2 × 14 | essai 15 sur 20, manqué ; 14, 14, bien dosé |
| 12 | léger, 1 × 15 | ne compte pas |
| 13 | 3 × 15 | 15, 15, 13 : échec |
| 14 | léger, 1 × 15 | ne compte pas |

Ensuite : échec au jour 15, donc 14 s ; essais aux jours 18 (17 s), 25 (19 s) et 32 (20 s, **franchie**). Il en était capable depuis le jour 26.

**Simulation testée** (`dosage.spec.ts`), pour chaque étape du vrai arbre et un athlète déterministe (chaque série perd 8 %) : l'étape est franchie au plus 8 jours après en être capable. Dans le prototype : 7 jours au plus sur 180 athlètes (niveaux de départ, vitesses, jours légers acceptés ou refusés), et jusqu'à 44 jours sans essai. Un athlète plafonné exactement au critère finit par franchir avec l'essai, jamais sans. Plus : objectif toujours entre 1 et le critère, départ à 0, jours légers tous refusés.

### Le parcours, à 375 px
Un seul bouton plein par écran, en bas, 48 px de haut.
1. **Départ.** « Session du jour ». Une ligne par exercice : « L-sit groupé · 3 × 12 s · repos 1 min », et dessous « Bien dosé la dernière fois : 1 s de plus ». Bouton **Commencer**, et en secondaire « Faire léger ». Si le jour léger est proposé, il devient le bouton plein : « Deux jours normaux d'affilée : une session légère aide à récupérer. » (ou « Échec hier : … »), **Commencer en léger** / « Session normale ».
2. **Ouverture**, s'il y en a une.
   - *Se situer :* « Première fois. Tiens aussi longtemps que tu gardes la bonne position ; l'app part de là. » **Démarrer**.
   - *Essai :* « Tu approches des 20 s. Tente-les d'abord, une fois. Manqué, rien ne change. » **Tenter 20 s** / « Faire mes séries ».
3. **Prêt.** Nom, « Série 1 sur 3 », « 12 s » en très grand, la raison de l'objectif, les points d'attention repliés. **Démarrer** / « Noter sans chrono ».
4. **Tenue** (secondes). « En place : 5… », puis le décompte 12 → 0. « J'ai lâché » arrête et note le temps tenu. À 0, passage au repos **sans rien toucher**. *D'un côté puis de l'autre :* « Change de côté », **Démarrer**, puis seulement le repos ; la valeur est la plus faible des deux. *Répétitions :* pas de chrono, « 10 répétitions », **Série faite**.
5. **Repos.** « 0:48 » en très grand ; « Série 1 : 12 s » avec − et +, préréglé sur l'objectif ; « Ensuite : série 2 sur 3 ». Bouton **Série suivante**, utilisable avant la fin. À 0 : « C'est reparti quand tu veux », rien ne démarre seul.
6. **Retour**, après la dernière série. Les séries, toutes corrigeables ; « C'était comment ? » : Facile (« il en restait beaucoup ») · **Bien dosé** (« dur, mais il en restait un peu ») · Échec (« je ne pouvais plus ») ; puis « La prochaine fois : 13 s ». **Suivant**. Si une série est sous l'objectif, Échec est sélectionné et la question remplacée par « Une série est sous l'objectif : même objectif la prochaine fois. » Le repos continue en petit.
7. **Suite ou fin.** Exercice suivant (écran 2 ou 3), avec « Terminer ici ». À la fin : ce qui a été fait, « Étape franchie : L-sit groupé, 20 s » sans célébration, et « Pour finir, si tu veux : Flexion avant assise », avec ses consignes, sans rien à noter (un étirement de la banque, en alternance d'un jour à l'autre).
8. **Rien à faire :** « Choisis d'abord une étape à viser », « Objectif atteint, choisis la suite », ou « C'est fait pour aujourd'hui ». Lien vers l'arbre si t6 est intégré, sinon vers l'accueil.

### Chronomètre, veille, rechargement
- **L'app chronomètre la tenue :** on ne peut pas compter juste ni toucher l'écran en plein L-sit. Avec le décompte, une série demande un seul toucher. Pour se situer, le temps monte et s'arrête au toucher, donc une ou deux secondes trop tard : − et + corrigent.
- **Minuteur juste :** on enregistre l'heure de fin (`Date.now()`), jamais un compteur. Au retour d'un onglet en arrière-plan ou d'une veille, l'affichage se recalcule ; une tenue finie entre-temps a lancé son repos à la bonne heure.
- **Veille :** `navigator.wakeLock` pendant la session, redemandé au retour sur la page. Refusé ou absent : tout marche, l'écran peut s'éteindre. Il exige HTTPS ou localhost.
- **Signal sonore court** à la fin de la tenue et du repos, page visible seulement. Pas de notification écran verrouillé : il faudrait un service worker.
- **Rechargement :** brouillon dans `localStorage`, par compte : date, léger ou non, exercice, `id` du résultat, objectif, séries faites, fin du repos. On reprend au même endroit ; seule une tenue en cours recommence. Brouillon illisible : ignoré.
- **Réseau coupé :** « Pas enregistré. Tes séries sont gardées sur ce téléphone. » **Réessayer**, avec le même `id`. Comme `create` rejoué ignore de nouvelles séries, `saveResult` fait suivre d'un `update` si elles ont changé.

### Session interrompue
- **« Arrêter » :** confirmation « Arrêter ici ? Tes 2 séries seront notées. » L'exercice en cours s'enregistre avec un retour `null` : le jour compte, l'objectif ne bouge pas, l'exercice n'est plus proposé ce jour-là. Sans série faite, rien n'est noté.
- **Page fermée, même jour :** le brouillon reprend où il en était.
- **Brouillon d'un jour passé :** noté tout seul à sa date, retour `null`, et « Tes 2 séries d'hier sont notées ». *Rejeté :* demander quoi en faire, une question de plus avant de s'entraîner. · 8/10
- Les exercices déjà finis sont enregistrés à mesure : jamais perdus.

### À trancher : visible, ni dans la story ni dans le ticket
- L'essai remplace la première série : même charge, sinon l'effort maximal fait rater les séries suivantes. · 7/10
- La série pour se situer compte aussi comme la première : on s'entraîne dès le premier jour. · 7/10
- Un échec un jour léger ne propose pas un autre jour léger : sinon on peut rester en léger sans fin. · 8/10
- Un essai refusé est reproposé à la session normale suivante : la limite d'une semaine vise les essais faits ; un refus un jour de fatigue ne dit rien du lendemain. Mémoriser le refus demanderait une colonne. · 7/10
- « Faire léger » reste possible sans proposition : on sait soi-même si on est fatigué. · 7/10
- L'app chronomètre la tenue, avec 5 s pour se mettre en place. · 8/10 (les 5 s : 6/10, à essayer)
- Signal sonore, sans réglage. Son effet sur le mode silencieux et sur une musique en cours reste à vérifier sur un iPhone. · 6/10
- Étirement cité sans saisie : il se notera sur sa fiche (t5). · 7/10
- Pas d'animation dans la session : t5 pose le chargement depuis la banque, à ajouter ensuite ici. · 7/10
- Champ `oneSided` dans la fiche d'exercice, contrôlé par `catalog:check`. · 8/10

### Vérification des critères
- **Étapes, séries, objectif, repos :** spec du service sur la vraie base (une, deux, plus de trois étapes ; exercice déjà fait ; étape franchie en route ; sans objectif ; deux comptes) et e2e.
- **Repos et correction, retour une fois, « bien dosé » présélectionné :** spec du déroulé et e2e, avec rechargement en plein repos et arrêt.
- **Objectif suivant, jour léger, essai, baisse, première fois :** tables de `dosage.spec.ts` et simulation.
- **Tests :** la commande du ticket, l'e2e de la session, et un passage à la main à 375 px dans le bac à sable, clair et sombre.

### Risques
- **Rien n'est essayé sur un iPhone :** veille, son et `localStorage` s'y comportent parfois autrement. Jonas devra faire une vraie session.
- **La règle reste une supposition pour les positions tenues.** La simulation prouve la logique, pas la physiologie.
- **Barre d'onglets de t6 :** elle s'affichera sous la session. Sortir par un onglet ne perd rien ; la masquer serait plus calme, à décider avec t6.
- **Session à cheval sur minuit :** l'exercice en cours garde sa date de départ, les suivants relèvent du nouveau jour.
- **Deux appareils à la fois :** chacun a son brouillon, donc deux résultats possibles le même jour, à supprimer à la main.
- **`seed.ts` est dans `testing/` :** la règle de relecture du projet peut s'appliquer, même si seules des données changent.

## Questions
- 2026-12-30 — question déplacée dans `t9-regle-apres-echec` ; ce ticket est intégré avec la règle décidée par Jonas
- 2026-12-29 — à Jonas, non bloquant pour les autres corrections : au premier échec, l'objectif doit-il baisser d'un cran et y rester trois sessions réussies (au lieu de « ne bouge pas, puis baisse après deux échecs ») ? Simulation du relecteur, L-sit groupé : échecs de 36 à 20 % à +1 s par semaine, de 39 à 25 % sur un plateau ; retard moyen inchangé à +1 s (3 j), pire retard 7 j. Contredit la décision de la story « échec : il ne bouge pas ». Sept tests à adapter, aucune migration. Recommandation : oui, 8/10

## Review
- `/simplify` : une douzaine de corrections appliquées (essai et jour léger résolus par le domaine et non par les écrans, règles « ratée » / « franchie » écrites une seule fois côté client, parcours de l'historique plus rapide, barre de boutons et format de date partagés)
- `/code-review` (medium) : 10 remarques, 10 corrigées (arrêt hors réseau sans message, passage de minuit, série seule interrompue à l'objectif du critère, champ vidé au clavier, son après des répétitions, touchers accidentels, deux onglets, maximum de trois exercices, arrêt pendant un envoi)
- `/code-review` (medium) sur les corrections et les branchements : 2 remarques, 2 corrigées (attente sans fin avant de démarrer sur un réseau bloqué, plan pas relu après l'abandon de séries refusées)
- [ ] apps/web/src/routes/(app)/session/draft.ts:64 · 8/10 · Des séries laissées en plan un autre jour sont notées seules à leur date, sans question, après une heure sans toucher l'écran. Seule une série d'ouverture à confirmer (essai ou pour se situer) attend. À regarder parce que cela écrit des données sans demander.
- [ ] apps/web/src/routes/(app)/session/runner.svelte.ts:257 · 7/10 · Sur une page restée ouverte depuis la veille, « Commencer » refuse de démarrer sans réseau. Le même jour, il démarre quand même après 5 s d'attente au plus. Vérifier que ce blocage convient en salle.
- [ ] apps/web/src/routes/(app)/session/device.ts:5 · 6/10 · Écran allumé, son et brouillon n'ont été essayés que dans Chromium, jamais sur un iPhone. Faire une vraie session, surtout le signal en mode silencieux ou avec de la musique.
- [ ] apps/web/src/lib/server/domain/session/session.service.ts:18 · 9/10 · Remarque de `/simplify` non corrigée : la session relit tous les résultats deux fois et calcule la courbe de l'accueil pour rien. Sans effet visible à cette taille ; l'éviter demande de découper `overview`.
- [ ] apps/web/src/routes/(app)/session/draft.ts:37 · 8/10 · Remarque de `/simplify` non corrigée : le plafond de 3600 est recopié de `SET_VALUE_MAX`, car le navigateur ne peut pas importer `lib/server`. À changer aux deux endroits.

## Log
- 2026-12-29 — créé depuis le découpage de la story sport
- 2026-12-29 — délégation de Jonas en conversation (« avancer et commiter en toute autonomie, faire toutes les revues nécessaires »), pour les tickets t1 à t8 : le chef valide le plan après une contre-lecture par `ork:critic`, tranche les questions, fait relire le diff par un agent indépendant si `review: required`, puis intègre sur `main`. Toujours exclus : push, opération forcée, abandon de modifications non commitées
- 2026-12-29 — dépend aussi de t3 : les tests visent les identifiants du vrai contenu
- 2026-12-29 — règles ajoutées après la relecture de t4 (jour léger, session interrompue, premier essai à 0)
- 2026-12-29 — règles de dosage complétées après la relecture de t3 (essai au critère, baisse, jour léger régulier)
- 2026-12-29 — relecture de t4 : `create` rejoué avec le même `id` ignore les nouvelles séries (donc `create` une fois puis `update`, ou un seul `create` à la fin ou à l'interruption) ; valider les identifiants par `z.uuid()`
- 2026-12-29 — ouvrier lancé en PLAN MODE (opus, high)
- 2026-12-29 — plan écrit par l'ouvrier, reporté par le chef (écriture refusée à l'ouvrier). Règle essayée dans un prototype jetable : 180 athlètes simulés, étape franchie au plus 7 jours après en être capable. Aucune base touchée, tests du projet non lancés. Contre-lecture lancée
- 2026-12-29 — contre-lecture : exécutable avec corrections. Plan validé par le chef (délégation), corrections en tête du plan, deux critères précisés (retour un jour léger, remontée après une baisse), à signaler à Jonas. `review: required` : règles de calcul et risque de perdre des séries. EXECUTION MODE
- 2026-12-29 — ouvrier : règle de dosage, plan du jour et écrans de session faits, en trois commits, sans migration ni dépendance. Rebase sur `main` (cec5f53) sans rien à rejouer, donc aucun conflit.
  - **Tests :** `bun run check && bun run lint && bun run test && bun run api:check && bun run catalog:check` passe (286 tests) ; tous les e2e passent (11). Session déroulée à 375 px, clair et sombre, avec rechargement en plein repos, arrêt et coupure de réseau ; captures regardées une à une.
  - **Simulation :** 210 combinaisons d'athlètes et d'étapes, étape franchie au plus 7 jours après en être capable (plafond testé : 8). Part de sessions normales en échec, jours légers acceptés : 0,40 au plateau, 0,37 à 0,41 à +1 s par semaine, 0,37 à 0,39 à +2 s (plafonds testés : 0,40, 0,45, 0,45). Tous les jours légers refusés : jusqu'à 0,48. Après 25 jours de pause (16 s tenues avant, 11 s au retour) : reprise à 7 s, aucun échec dans les quatre premières sessions.
  - **Écart avec le tableau de deux semaines du plan :** avec trois sessions d'attente après une baisse, l'étape de l'exemple est franchie au jour 26 au lieu du jour 32.
  - **Choix notables :** passé minuit, l'exercice en cours garde sa date et la suite repart de l'écran de départ du nouveau jour ; le son se débloque à tout toucher pendant la session, car des répétitions n'ont pas de « Démarrer » ; pendant 0,8 s après une tenue finie seule, les touchers sont ignorés ; les essais de la seed (jours 13 et 8) n'ont plus de retour.
  - **Reste à brancher quand t6 sera sur `main` :** option `focus` d'`AppShell`, son format « 20 s » / « 10 rép. » à la place de `amount` dans `session/text.ts`, et un lien vers l'arbre sur l'écran de fin sans objectif.
  - **Pour t5 :** un résultat sans retour, d'une seule série visant le critère, est en général un essai et non une session interrompue ; une saisie sur la fiche sert de point de départ, et relance une étape trop dure si elle dépasse 0.
  - **Lignes proposées pour `CLAUDE.md` :** « Une remote `command` est admise quand l'envoi part sans formulaire (fin de série dans `session.remote.ts`) ; elle ne peut pas rediriger, donc elle rend un statut `signed-out`. » et « `oneSided: true` dans `exercise.json` : l'exercice se fait d'un côté puis de l'autre. »
  - **Après l'intégration :** rien à appliquer à la base de dev. Essayer une vraie session sur iPhone.
- 2026-12-29 — relecture indépendante du code lancée. Point prioritaire : 37 à 41 % de sessions en échec dans la simulation, contre 18 % annoncés par la contre-lecture. Conflit prévu avec t6 sur `lib/format/dates.ts` (les deux ont ajouté 7 lignes) : à régler au rebase, après l'intégration de t6
- 2026-12-29 — relecture indépendante du code : à corriger avant l'intégration (mise de côté de 14 jours, date de la veille, onglet en retard, essai non confirmé, tests manquants), ouvrier relancé. Taux d'échec d'environ 40 % confirmé : les 18 % venaient d'une règle plus stricte et d'un seul athlète. Comptes et validation : rien à redire. Laissé tel quel, à signaler à Jonas : sans réseau, le deuxième exercice attend l'envoi du premier
- 2026-12-29 — t6 est sur `main` (4845939) : rebase et branchements demandés à l'ouvrier (`focus`, formats communs, lien vers l'arbre)
- 2026-12-30 — ouvrier coupé par la limite d'usage le 29 au soir, relancé à la demande de Jonas après le reset ; travail intact
- 2026-12-30 — ouvrier : cinq corrections de la relecture faites, rebase sur `main` (4845939), branchements avec t6 faits. Règle d'échec inchangée.
  - **Tests :** `bun run check && bun run lint && bun run test && bun run api:check && bun run catalog:check` passe (336 tests) ; tous les e2e passent (20). 22 lignes cassées une à une : chacune fait échouer au moins un test. Captures des écrans changés regardées à 375 px, en clair et en sombre (démarrage après retour du réseau : en clair seulement).
  - **Corrections :** après deux jours à 0, l'étape est reproposée dès la session suivante par une série pour se situer, avec le message ; `start()` attend la lecture en cours (5 s au plus) et relit un plan de la veille ; `next` et `retry` relisent le brouillon ; un essai ou une série pour se situer non confirmés rouvrent leur écran de confirmation, car les deux peuvent franchir une étape.
  - **Défaut trouvé en plus :** relire la session depuis une page ouverte échouait toujours (`readPlan` lisait l'adresse de la page, interdit dans une `query`), et les tests unitaires ne le voyaient pas. Corrigé, avec un e2e : page laissée ouverte la nuit, sans réseau, puis connexion expirée.
  - **Conflit :** `apps/web/src/lib/format/dates.ts` : les deux branches ajoutaient `formatDay` ; gardé celui de t6, donc les dates de la session portent l'année.
  - **Branchements :** la barre d'onglets est masquée sur toute la route `/session`, départ et fin compris ; format commun `formatValue`, dont `UNITS` est maintenant exporté ; bouton « Ouvrir l'arbre » sans objectif et sur objectif atteint.
  - **e2e :** la spec de session notait des résultats qui cassaient celle de l'arbre. `scripts/e2e.ts seed` recharge la seed avant chaque test et à la fin.
  - **Pour t5 :** une étape trop dure n'est plus mise de côté, donc rien à « relancer » depuis la fiche.
  - **Ligne proposée pour `CLAUDE.md` :** « Une remote `query` ne peut pas lire `event.url` : pas d'`ownerOf`, lire `locals.user` et rediriger vers une adresse fixe. »
- 2026-12-30 — corrections revérifiées par le relecteur (18 mutations détectées sur 18, `scripts/e2e.ts seed` sûre) : à intégrer tel quel. Intégré sur `main` par avance rapide (neuf commits). Worktree et branche supprimés. Deux petites remarques sur les e2e confiées à t5. Laissé tel quel : données du site effacées en pleine session, séries en mémoire perdues (très rare). Reste à Jonas : une vraie session sur iPhone
