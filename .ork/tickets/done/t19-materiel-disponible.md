---
id: t19
title: "Matériel disponible : réglage par défaut et ajustement du jour"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t15, t16]
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [apps/web/prisma, apps/web/src/lib/server/domain/session, apps/web/src/lib/server/domain/settings, apps/web/src/lib/server/web, apps/web/src/routes/(app)/settings, apps/web/src/routes/(app)/session, apps/web/src/routes/(app)/SessionCard.svelte, apps/web/src/routes/(app)/exercises, apps/web/e2e, doc/story/sport.md]
branch: ticket/t19-materiel-disponible
agent: a582b7d26d929184d
paused:
created: 2026-12-30
updated: 2026-12-31
---

## Context
Jonas : « la question du matériel dispo doit être paramétrable pour adapter les sessions. Il faut un paramétrage par défaut, et la possibilité d'ajuster au quotidien car tous les entraînements n'ont pas lieu au même endroit. »

Faits :
- Chaque exercice dit quel matériel convient (`equipment` : `bar`, `blocks`, `handles`, `support`), un seul de la liste suffit (t15).
- t21 ajoute le mur (`wall`) à cette liste : le réglage et l'ajustement du jour doivent le proposer aussi.
- `Settings` (`apps/web/prisma/schema.prisma`) a une ligne par compte, créée au premier choix d'avatar, avec `avatar` obligatoire. Une colonne de plus demande une migration.
- La durée choisie avec le curseur (t16) vaut déjà pour la journée, sur le téléphone : l'ajustement du matériel suit le même chemin.

## Done criteria
- [ ] Les réglages ont un matériel par défaut, parmi barre, cales, poignées et support stable. Sans choix, tout est disponible.
- [ ] L'écran de départ de la session montre le matériel du jour et permet de l'ajuster, sans changer le réglage par défaut. L'ajustement vaut pour la journée, et la liste se met à jour aussitôt.
- [ ] La session ne propose aucun exercice infaisable avec le matériel du jour, échauffement et souplesse compris.
- [ ] En renforcement, si l'étape en cours d'une progression est infaisable, la session propose l'étape la plus avancée d'avant qui est faisable ; sinon elle saute la progression.
- [ ] Une zone sans aucun exercice faisable laisse sa place à la suivante de la rotation.
- [ ] Si la figure est infaisable, la session le dit et donne son temps au renforcement.
- [ ] Changer de matériel ne touche à aucun résultat, ni aux étapes franchies.
- [ ] La fiche d'un exercice dit quel matériel il faut.
- [ ] La story est à jour.
- [ ] Les tests passent, e2e des réglages et de la session compris

## Plan
Principe : comme pour la durée, le serveur rend tout ce qui est possible et le téléphone choisit, sans réseau. *Rejeté :* recalculer sur le serveur à chaque toucher (réseau obligatoire, accueil faux au premier affichage, matériel à joindre à chaque envoi).

1. **Base.** `Settings` : `missingEquipment String[] @default([])` (ce qui manque : vide = tout disponible, et « rien du tout » reste possible) ; `avatar` devient facultatif, car la ligne peut naître du matériel. Service : `equipmentOf`, `chooseEquipment` ; `avatarOf` rend toujours l'avatar par défaut sans choix.
2. **Réglages.** Section « Matériel », cinq pastilles à cocher (barre, cales, poignées, support stable, mur), enregistrées au toucher comme l'avatar (remote form, `z.array(z.enum(EQUIPMENT)).default([])`). Composant `EquipmentChoice` partagé avec la session, libellés dans `lib/format/equipment.ts`.
3. **Serveur** (`plan.ts`, `reinforcement.ts`). Exercices, échauffement, étirements et `tooHard` portent leur `equipment`. Chaque progression donne ses candidats : étape en cours, puis celles d'avant, la plus avancée d'abord ; dans une zone, le moins récemment travaillé reste devant. La limite de trois exercices de figure passe côté téléphone, après le tri par matériel. Le plan porte le matériel par défaut.
4. **Téléphone** (`selectionOf`, `choices.ts`). Filtre les quatre blocs selon le matériel du jour, garde le premier candidat faisable de chaque progression, puis coupe à la durée. Une zone vide laisse ainsi sa place à la suivante. Ce qui est déjà fait dans la session compte toujours. Figure infaisable : ni temps de figure, ni essais libres, ni « session légère » (le curseur reste à 20), tout va au renforcement.
5. **Ajustement du jour.** Clé locale à part, avec le jour de Zurich et la session : il vaut jusqu'à minuit, et au-delà pour la session déjà commencée. `runner.setEquipment` ; relu à chaque nouvelle session, comme la durée.
6. **Écran de départ.** Pastilles sous le curseur. Figure infaisable : le bloc « Figure » garde une ligne, « L-sit groupé … sans cales ni poignées », sans minutes ni phrase. Si plus rien n'est faisable, on reste sur cet écran pour changer de matériel, au lieu de « Rien à faire pour l'instant » ; la carte de l'accueil y mène aussi.
7. **Accueil, plusieurs objectifs.** La suggérée devient la première, dans l'ordre du serveur, dont la figure est faisable ; si aucune ne l'est, l'ordre ne change pas. « Autres sessions » les garde toutes, figures infaisables en dernier, avec « sans mur » à la place de la figure (« 38 min · poussée · sans mur »). Zone infaisable : la session garde son rang et affiche la zone suivante. Session en cours : elle reste en haut, seule la liste « Nouvelle session » se réordonne.
8. **Fiche d'un exercice.** Section « Matériel » avant les points d'attention, « Cales ou poignées » ; absente si rien n'est nécessaire.
9. **Docs.** Story (statut, « Une session », décision, « Le format »), `DESIGN.md`, commentaires de `choices.ts`, `Settings` et `ToggleChip`.
10. **Preuves.** Voir « Vérification ».

**Vérification, par critère.**
- *Réglages :* specs du service et du schéma, nouveau `e2e/settings.e2e.ts`, et `animations.e2e.ts` pour l'avatar.
- *Ajustement du jour :* `choices.spec`, `runner.svelte.spec`, et `session.e2e.ts` (retirer cales et poignées, recharger, passer au lendemain, réglage inchangé).
- *Rien d'infaisable :* sur la vraie banque, les 32 combinaisons de matériel. Échauffement et souplesse avec un catalogue factice : aucun de leurs exercices ne demande de matériel aujourd'hui.
- *Repli, progression sautée, zone suivante, figure infaisable :* `reinforcement.spec`, `plan.spec`, `choices.spec`, `SessionCard.svelte.spec`, `home.e2e.ts` avec deux objectifs.
- *Aucun résultat touché :* résultats et étapes franchies relus à l'identique après un changement de réglage. L'ajustement, lui, n'écrit rien sur le serveur.
- *Fiche :* `exercises.spec` et `exercises.e2e.ts`.

**Migration, sans la base de dev.**
- *Création :* `prisma migrate diff --from-config-datasource --to-schema … --script`, avec `DATABASE_URL` pointée sur la base bac à sable de ce worktree, jamais `migrate dev`. Le SQL va dans `<horodatage>_add_missing_equipment`, après `20261230212000`.
- *Déjà essayé sur une copie du schéma :* `ADD COLUMN "missing_equipment" TEXT[] DEFAULT ARRAY[]::TEXT[]` et `ALTER COLUMN "avatar" DROP NOT NULL`, rien d'autre. L'avatar choisi reste donc, avec tout le matériel disponible.
- *À vérifier sur le bac à sable :* une ligne `avatar = robot` créée avant, `migrate deploy`, relecture, puis un second `diff` vide.
- Jonas lancera `bun run db:migrate` après l'intégration.

**Faits du ticket corrigés.**
- La durée ne vaut plus pour la journée mais pour la session (une heure si elle n'a pas commencé) : le matériel a besoin de sa propre clé par jour.
- La story dit « un ajustement pour chaque session », le ticket « pour la journée » : je suis le ticket et je corrige la story.
- Le mur sert à trois exercices : je le propose partout, bien que les critères ne le citent pas.
- Sans cales ni poignées, le chemin du L-sit ne garde que la levée de jambe assis. Sans mur, deux étapes du chemin du handstand sont infaisables.

**Choix visibles à valider** (ni le ticket ni la story ne tranchent).
1. Suggestion quand sa figure est infaisable. Option A : passer à la première session dont la figure est faisable (recommandé : on avance vers un objectif) · 7/10. Option B : garder la suggérée, en renforcement seul.
2. Signe « sans cales ni poignées » à la place du dosage : il dit quoi ajouter, en trois mots · 7/10.
3. Si une partie seulement de la figure est infaisable, rien n'est signalé · 7/10.
4. Un type de matériel ajouté plus tard à la banque est disponible d'office, puisqu'on enregistre ce qui manque · 7/10.
5. Changer le réglage par défaut n'annule pas un ajustement déjà fait le même jour · 6/10.
6. « Nouvelle session » depuis l'écran de fin garde la suggestion du serveur, qui ne connaît pas l'ajustement : sa figure peut être infaisable, et c'est affiché. L'accueil, lui, propose la bonne · 6/10.

**Risques.**
- `selectionOf` est au cœur de t16 à t18 : avec tout le matériel, elle doit rendre la même liste qu'avant. Les specs et la simulation actuelles servent de preuve ; seul le test de la limite de trois change de fichier.
- Sans mur, le renforcement du handstand peut reprendre la position piquée, déjà sur son chemin : la règle de la session légère la comptera comme de la figure. Je le laisse, car la distinguer demanderait un champ de plus sur les résultats.
- L'écran de départ gagne sans doute deux rangées de pastilles : à vérifier à 375 px.
- Un autre ticket peut toucher `DESIGN.md` et la story : conflits de texte à composer au rebase.

## Questions
- 2026-12-31 — réponse de Jonas : plan validé, avec les six choix tels que recommandés

## Review

/simplify : 7 corrections appliquées (règle de la file partagée avec la fiche d'exercice, tri de l'accueil et dédoublonnage simplifiés, garde et envoi des réglages, aides de tests mises en commun)

À voir dans le navigateur, à 375 px, avec les données du bac à sable :
- [x] apps/web/src/routes/(app)/session/StartScreen.svelte:113 · 7/10 · Accueil > « Ouvrir la session » : cinq pastilles « Matériel » sur deux rangées sous le curseur. Retirer cales et poignées : le bloc « Figure » ne garde que « L-sit groupé … sans cales ni poignées », sans minutes, et le renforcement s'allonge. Réglages > « Matériel » montre les mêmes pastilles, toujours toutes cochées.
- [x] apps/web/src/routes/(app)/SessionCard.svelte:50 · 7/10 · Progression > Handstand 30 s > « Viser cette étape », puis retirer cales et poignées sur l'écran de départ du L-sit, puis Accueil : la session suggérée passe au handstand, et le L-sit descend dans « Autres sessions » avec « sans cales ni poignées ». Remettre les cales rétablit l'ordre.
- [x] apps/web/prisma/schema.prisma:160 · 9/10 · la migration ajoute `missing_equipment` et rend `avatar` facultatif. Essayée sur le bac à sable avec un avatar déjà choisi, qui reste.

Remarque de Jonas, à corriger :
- [x] apps/web/src/lib/ui/ToggleChip.svelte:24 · 7/10 · corrigé (81f0bda) : un cercle vide remplace la coche, largeur et texte ne bougent plus, ici, dans les réglages et en haut de l'arbre. À revoir par Jonas. Remarque d'origine : décocher une pastille retire la coche, change sa largeur et fait bouger les autres (« Support stable » change de rangée). La largeur doit rester la même, cochée ou non. Captures : `.ork/tickets/captures/2026-12-31-materiel-pastilles-cochees.png` et `2026-12-31-materiel-pastille-decochee.png`

Remarques de la revue auto laissées telles quelles :
- [x] apps/web/src/lib/server/domain/session/plan.ts:348 · 8/10 · le planificateur recopie le matériel par défaut sans s'en servir ; l'ajouter dans le service obligerait à un second type de plan. Gain faible.
- [x] apps/web/src/routes/(app)/session/choices.simulation.spec.ts:174 · 9/10 · des 32 combinaisons simulées, la moitié se valent aujourd'hui (cales et poignées vont ensemble). Gardées, le plan les demande.

## Log
- 2026-12-30 — créé depuis une demande de Jonas pendant t15
- 2026-12-30 — après l'intégration : Jonas lance `bun run db:migrate` dans le checkout principal
- 2026-12-30 — mur ajouté au contexte, d'après t21
- 2026-12-31 — ouvrier lancé en PLAN MODE (opus, high), après l’intégration de t18
- 2026-12-31 — plan écrit, aucun fichier du projet modifié. Worktree prêt sur `ticket/t19-materiel-disponible` (`ORIGIN` 5493, unique) ; SQL de la migration essayé sur son bac à sable. Suite de tests pas lancée
- 2026-12-31 — plan reporté par le chef : l'écriture du ticket a été refusée à l'ouvrier
- 2026-12-31 — plan validé par Jonas, exécution confiée à un nouvel ouvrier (opus, high), le worktree du premier ayant été supprimé
- 2026-12-31 — rapport de l'ouvrier reporté par le chef (écriture refusée à l'ouvrier) : plan suivi, trois commits, rebasé sur `main` (a09d5ad) sans conflit ; commande de tests OK après le rebase, 817 tests ; e2e réglages, session, accueil, exercices et avatar 62 OK avant le rebase, pas relancés après. Avec tout le matériel, listes identiques à l'ancien code sur 124 885 comparaisons simulées. Le cas où plus rien n'est faisable n'est prouvé que par les specs
- 2026-12-31 — À faire par Jonas après l'intégration : `bun run db:migrate` dans le checkout principal, sinon l'accueil, la session et les réglages échouent (colonne absente)
- 2026-12-31 — relecture commencée dans le navigateur (écran 1/2) ; largeur des pastilles à corriger, renvoyée à l'ouvrier
- 2026-12-31 — correction des pastilles reportée par le chef (écriture refusée à l'ouvrier) : commit 81f0bda, `DESIGN.md` à jour, test de largeur ajouté, 818 tests OK, e2e session, réglages et arbre 29 OK ; /simplify pas relancé sur cette correction
- 2026-12-31 — accueil et pastilles validés par Jonas dans le navigateur ; intégré sur `main` par avance rapide (c9e577c, 72d3b26, 59d37e8, 81f0bda), sans conflit ; worktree, branche et bases supprimés. Reste à Jonas : `bun run db:migrate`
