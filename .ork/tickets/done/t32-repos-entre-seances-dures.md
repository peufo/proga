---
id: t32
title: "Session : un jour de repos entre deux séances dures"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t26]
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [apps/web/src/lib/server/domain/session, apps/web/src/lib/server/catalog, apps/web/src/routes/(app)/session, doc/story/sport.md]
branch: ticket/t32-repos-seances-dures
agent: a6d08b19404340012
paused:
created: 2026-12-31
updated: 2026-12-31
---

## Context
Deux recherches indépendantes trouvent la même règle : presque toutes les sources laissent un jour entre deux séances dures, surtout pour les figures bras tendus et le tirage. L'app ne le garantit pas aujourd'hui.
- Planche groupée (t31) : FitCraft et Fitness Volt la limitent à trois jours par semaine, avec un jour entre deux. Simonster accepte plus souvent, avec moins de séries.
- Récolte de contenu : `doc/story/figures/README.md`, « Le repos par zone », sur la branche `claude/content-research-a6506b`.

Jonas a validé le principe le 2026-12-31 : un ticket à part, pour toute l'app, sans bloquer la rédaction de la planche groupée.

Aujourd'hui, une session légère existe déjà, et plusieurs objectifs donnent plusieurs sessions au choix, avec une suggérée.

## Done criteria
- [x] La session suggérée ne met pas deux jours de suite la même zone en séance dure ; le plan définit « dure » et « zone ».
- [x] Jonas reste libre de démarrer la session qu'il veut : rien n'est bloqué.
- [x] Avec un seul objectif, il reste toujours une session utile à proposer le lendemain.
- [x] L'interface le montre sans l'expliquer : pas de phrase ajoutée.
- [x] Les simulations du dosage passent, et une nouvelle prouve la règle sur plusieurs semaines.
- [x] La story est à jour, avec les sources.
- [x] Les tests passent

## Plan

**La règle :** le lendemain d'une figure de force faite en séance normale, la session d'une figure de la même zone est proposée légère. Avec plusieurs objectifs, la session suggérée est celle dont la figure attend une séance dure depuis le plus longtemps.

Aucun fichier du projet n'a changé. Chiffres : simulation jetable du vrai code et du vrai arbre, 42 jours, une session par jour, durée proposée par l'app, toujours la session suggérée.

### 1. Aujourd'hui

`lightReason` (`dosage.ts`) propose une session légère après un échec, ou après deux sessions normales. Deux jours durs de suite sont donc permis. `rankGoals` (`reinforcement.ts`) classe les objectifs d'après la zone du renforcement, sans regarder la figure de la veille.

| Objectifs | Même zone dure deux jours de suite | Séances dures par semaine |
| --- | --- | --- |
| L-sit | 7,6 fois en 42 jours | 4,2 |
| Handstand | sans objet (équilibre) : 13 paires de jours durs | 4,7 |
| L-sit et handstand | 1 fois | L-sit 2,9 ; handstand 1,4 |
| Traction et front lever groupé (étapes fictives) | 11 fois | 2,2 chacun |

### 2. Définitions

- **Dure :** une session dont au moins un exercice de la figure a été fait en séance normale (`light: false`), même interrompu ou en essai. Le renforcement et les saisies sur une fiche ne comptent pas.
- **Zone :** le champ `zone` des exercices de la figure (abdos, hanches, poussée, tirage, jambes). Il existe déjà.
- **Équilibre :** une figure de domaine `balance` ne compte pas, ni la veille ni le jour même.
- **Un jour entre deux :** dure lundi, légère mardi, dure mercredi. Le jour civil compte, pas le nombre de sessions.
- **Bras tendus :** pas de champ. La planche est en poussée, les levers en tirage : leur zone les couvre.

### 3. Pourquoi cette règle

- **Session légère :** elle existe déjà, sert aussi avec un seul objectif et garde l'entraînement quotidien voulu par la story.
- **Changer l'ordre des objectifs est nécessaire.** Avec la session légère seule, deux objectifs de même zone se bloquent : traction dure un jour, front lever léger le lendemain, sans fin. Le front lever n'a alors aucune séance dure en 42 jours. Avec le nouvel ordre, sur 78 combinaisons d'un ou deux objectifs, chacun a au moins 1,7 séance dure par semaine (0,3 au pire aujourd'hui).
- **Écarté, passer d'abord à un objectif reposé :** même résultat à une session par jour. À trois par jour, le L-sit tombe à une session sur six.
- **Écarté, un jour sans session :** contraire à « on vise un entraînement chaque jour ».
- **Écarté, un champ « bras tendus » :** à remplir et à sourcer pour chaque fiche, pour un gain faible (question 1).

### 4. À l'écran

Rien de nouveau : « session légère », curseur sur 20 min, moitié moins de séries pour la figure. Les autres sessions restent dessous. Monter le curseur au-dessus de 20 rend la session normale, comme aujourd'hui : rien n'est bloqué, mais deux jours durs de suite redeviennent alors possibles.

### 5. Effet sur la progression

| Séances dures par semaine | Aujourd'hui | Avec la règle |
| --- | --- | --- |
| L-sit seul | 4,2 | 3,5 (un jour sur deux) |
| Handstand seul | 4,7 | 4,7 |
| L-sit et handstand | 2,9 et 1,4 | 2,2 et 2,0 |

- **Vitesse du L-sit :** une étape est franchie en moyenne 3,7 jours après en être capable, contre 3,1 ; 7 au pire dans les deux cas. L'athlète simulé progresse avec le temps, pas avec les séances : l'effet réel de séances en moins n'est pas mesuré.
- **L-sit :** [FitCraft](https://getfitcraft.com/guides/l-sit) conseille trois jours par semaine et admet du travail léger les autres jours. La règle s'en rapproche.
- **Planche et tirage :** un jour entre deux pour [FitCraft](https://getfitcraft.com/guides/planche) ; un jour de pause au moins pour Brieuc en tirage ([2:16](https://www.youtube.com/watch?v=dhV4Ea8JpQs&t=136s)), qui admet les pompes presque chaque jour ([2:41](https://www.youtube.com/watch?v=dhV4Ea8JpQs&t=161s)).
- **Handstand :** les dossiers ne disent rien de sa fréquence. [Breaking Muscle](https://breakingmuscle.com/fitness/how-to-learn-a-handstand-and-fall-less) conseille 5 min chaque jour, plus deux ou trois séances par semaine. [Fitness Volt](https://fitnessvolt.com/calisthenics/handstand/) ne donne pas de fréquence. L'exempter reste donc en partie estimé.
- **Tendons :** une [revue de 2010](https://www.nature.com/nrrheum/journal/v6/n5/full/nrrheum.2010.43.html) évoque une perte de collagène possible sans 24 h de repos. Lue par extraits de recherche seulement, à relire avant de la citer dans la story.

### 6. Données et API

Ni migration, ni changement du contrat, ni champ dans le catalogue : `goalId`, `light`, `zone` et `domain` suffisent. Les anciens résultats comptent aussi.

### 7. Étapes et vérification

1. `reinforcement.ts` : y déplacer `ofFigures` (depuis `plan.ts`), calculer les zones dures depuis la veille, et classer par dernière séance dure de la figure, puis par zone.
2. `dosage.ts` et `plan.ts` : ajouter la raison `rest` à `LightReason`, calculée pour l'objectif de chaque session, donc aussi pour les autres sessions de l'accueil.
3. Tests unitaires : veille et avant-veille, séance légère, équilibre, deux objectifs de même zone, session qui passe minuit, session en cours inchangée, ancien résultat sans objectif.
4. Nouvelle simulation de six semaines dans `choices.simulation.spec.ts`, avec un et deux objectifs : aucune zone dure deux jours de suite, et chaque objectif garde ses séances dures. Des étapes de tirage fictives couvrent le cas de même zone.
5. Adapter les simulations existantes. Essayées sur la copie : « franchie en 8 jours au plus » passe sans changement. Cinq bornes ou ordres sont à revoir : la part d'échecs, qui descend à 20 % pile (deux cas), la part de sessions légères à trois par jour (83 %, car un seul jour sur deux a une séance dure), et le partage entre deux objectifs à trois par jour (deux cas). Un test unitaire de l'ordre des objectifs change aussi.
6. `sport.md` : règle, sources, ordre de la session suggérée, part de sessions légères. Puis la commande de tests complète.

**Risques**
- **Changement de zone sur un même chemin :** le L-sit passe de hanches à abdos entre deux étapes. Le jour où une étape est franchie, la suivante peut donc être dure le lendemain.
- **Domaine des figures à venir :** une figure en `balance` échappe à la règle. La grenouille bras tendus (t31) devrait être en poussée. La montée en force (t36) est validée en `balance` : à revoir dans son ticket.
- **Conflit avec t26 :** peu probable, aucun composant ne change.

## Questions

**1. (2026-12-31) La règle vaut-elle pour toutes les figures de force ?**
- Option A: oui, toutes, par zone (aucun champ à remplir ; le L-sit et les pompes passent aussi à un jour dur sur deux)
- Option B: seulement le tirage et les bras tendus (le L-sit et les pompes gardent leur rythme ; un champ de plus à sourcer sur chaque fiche)
- Recommendation: A, car FitCraft conseille aussi trois jours par semaine pour le L-sit, et la session légère continue de le pratiquer · confidence: 7/10

**2. (2026-12-31) Le handstand et les figures d'équilibre échappent-ils à la règle ?**
- Option A: oui (le handstand garde environ 4,7 séances dures par semaine ; les étapes de force classées en équilibre, comme la position piquée, y échappent aussi)
- Option B: non (un jour dur sur deux, comme le L-sit)
- Recommendation: A, car c'est surtout de la technique et une source conseille d'en faire chaque jour, mais les sources sont minces · confidence: 7/10

**3. (2026-12-31) Le lendemain d'une figure dure, garde-t-on le renforcement de la même zone ?**
- Option A: oui, comme aujourd'hui (après une planche dure, des pompes penchées complètes peuvent suivre le lendemain)
- Option B: non, cette zone est retirée ce jour-là (repos plus net ; sessions parfois plus courtes que la durée choisie, et la même zone de renforcement peut revenir deux fois de suite)
- Recommendation: A, car le dossier de la traction ne demande un jour de repos qu'entre deux figures ; à revoir quand le tirage sera importé · confidence: 6/10

**Réponse de Jonas (2026-12-31) :** plan validé. 1 : A, toutes les figures de force. 2 : A, l'équilibre y échappe. 3 : A, le renforcement de la même zone reste permis le lendemain.

## Review
`/simplify` : 5 corrections appliquées (la raison « repos » calculée au même endroit que les deux autres, et tests allégés). Une remarque reste, en dernière case.

**À voir dans le navigateur**, bac à sable (`sandbox@proga.local`), juste après `bun run sandbox:reset` :
1. Accueil : « session légère » pour le L-sit. C'était déjà le cas avant, à cause de deux sessions normales de suite.
2. Exercices, « L-sit groupé », Résultats : supprimer celui d'avant-hier (9 s · 9 s · 9 s). Il ne reste que la séance dure d'hier.
3. Accueil : toujours « session légère ». Avant ce ticket, c'était une session normale de 40 min.
4. « Ouvrir la session », puis curseur à 30 : le libellé disparaît et la figure reprend ses 3 séries. Rien n'est bloqué.
5. Progression, « Handstand, 30 s », « Viser cette étape », puis Accueil : le handstand est suggéré, en 40 min, et le L-sit reste dessous, en 19 min. Avant, le L-sit passait en premier.

**Ce qui ne se voit pas :** l'alternance sur plusieurs semaines n'est prouvée que par simulation ; un rythme qui ne convient pas ne se sentira qu'à l'usage.

- [x] apps/web/src/lib/server/domain/session/reinforcement.ts:153 · 8/10 · L'objectif suggéré change souvent : celui dont la figure attend une séance dure depuis le plus longtemps passe devant. Avec trois sessions courtes par jour, le même objectif peut revenir cinq fois de suite.
- [x] apps/web/src/lib/server/domain/session/plan.ts:225 · 7/10 · L'équilibre échappe à la règle, comme validé. Conséquence : le handstand peut être dur deux jours de suite, et une séance de handstand n'allège pas une figure de poussée le lendemain.
- [x] apps/web/src/lib/server/domain/session/reinforcement.ts:139 · 9/10 · Remarque de `/simplify` non corrigée : « ce résultat appartient-il à la figure de cet objectif ? » est écrit ici et dans `ofFigures` (`plan.ts`). Les deux diffèrent pour les anciens résultats sans objectif et les objectifs retirés ; les fusionner changerait leur comportement.

## Log
- 2026-12-31 — créé après le plan de t31, principe validé par Jonas ; ouvrier lancé en PLAN MODE (opus, high)
- 2026-12-31 — plan écrit : session légère le lendemain d'une figure dure de même zone, et objectifs classés par dernière séance dure. Simulé sur une copie jetable hors du dépôt, avec bun ; suite complète non lancée, aucun fichier du projet modifié. Trois questions pour Jonas
- 2026-12-31 — plan validé par Jonas ; relancer le même ouvrier en EXECUTION MODE dès que t26 est intégré (les deux modifient `doc/story/sport.md`)
- 2026-12-31 — t26 intégré ; nouvel ouvrier lancé en EXECUTION MODE (opus), sur la branche existante
- 2026-12-31 — règle en place, story et dossiers à jour, simulation de six semaines ajoutée (six cas d'un ou deux objectifs, à une et trois sessions par jour). Elle échoue si l'on retire la session légère ou le nouvel ordre. Deux commits, rebase sur main sans conflit
  - Tests : `bun run check && bun run lint && bun run test && bun run api:check && bun run catalog:check` : tout passe après le rebase, 859 tests. Suite e2e complète : 80 sur 80
  - Navigateur : étapes 1, 2, 3 et 5 vérifiées à la main ; l'étape 4 est couverte par une spec e2e
  - Bornes de simulation modifiées, les autres ne changent pas :
    - part d'échecs, `dosage.simulation.spec.ts` : « plus de 0,2 » devient « 0,2 ou plus ». Mesuré 0,2 pile, car moins de séances dures laissent plus de repos ;
    - sessions légères à trois par jour : moins de 0,55 devient moins de 0,85. Mesuré 0,83 : une séance dure un jour sur deux, donc une session sur six. À une par jour, 0,55 reste (mesuré 0,50) ;
    - part de chaque objectif à trois sessions de 20 min par jour : plus de 0,3 devient plus de 0,25. Mesuré 0,254 pour le handstand : le L-sit garde son tour jusqu'à sa séance dure. Les trois autres cas restent à 0,3 ;
    - même objectif de suite, à trois sessions de 10 min par jour : 4 au plus devient 5 au plus. Mesuré 5, même raison. À une par jour, 4 reste
  - Écarts avec le plan : `ofFigures` reste dans `plan.ts`, le nouvel ordre n'en a pas besoin. Trois specs e2e adaptées, car le handstand est maintenant suggéré avant le L-sit
  - Sources ouvertes ce jour : FitCraft (L-sit, planche) et Breaking Muscle. Pour le tirage, la story renvoie au dossier de la traction ; vidéo non réécoutée. Revue de 2010 non citée
  - Hors des `zones` : `doc/story/figures/README.md` et `pull-up.md` disaient que l'app ne garantissait pas ce repos, corrigé
  - Après l'intégration : ni migration, ni commande à lancer
- 2026-12-31 — écran 1 validé par Jonas : session légère le lendemain d'une seule séance dure
- 2026-12-31 — écran 2 validé par Jonas ; remarque de la revue auto cochée par le chef ; intégré sur `main` par avance rapide (8ca85c5), sans conflit ; worktree et branche supprimés
