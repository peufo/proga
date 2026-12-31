---
id: t26
title: "Polish : en-tête de l'accueil, barre de navigation et barre d'objectif"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t18]
plan_required: true
lane:
review:
model: opus
effort:
zones: [apps/web/src/routes/(app), apps/web/src/lib/components, apps/web/src/lib/server/web, apps/web/src/lib/ui, apps/web/e2e, apps/web/DESIGN.md, doc/story/sport.md]
branch: ticket/t26-home-goal-card
agent: a3ca7289f168257db
paused:
created: 2026-12-31
updated: 2026-12-31
---

## Context
Remarques de Jonas dans le bac à sable, regroupées ici tant qu'elles touchent l'accueil ou la navigation.

1. « Le bouton réglage doit être placé dans la toolbar. Mets sobrement le nom de l'app au lieu de "Aujourd'hui" et la date du jour. » Capture : `.ork/tickets/captures/2026-12-31-accueil-entete.png`. Lecture du chef : la toolbar est la barre du bas (Accueil, Progression, Exercices) ; le titre et la date laissent place au nom de l'app.

2. La barre d'un objectif aligne toutes les étapes à la suite, même celles qui sont parallèles (par exemple « L-sit groupé » et « Levée de jambe assis », toutes deux demandées par « L-sit, une jambe tendue »). Jonas : « Je pense qu'on peut facilement empiler des barres. Ce qui sera plus correct. » Capture : `.ork/tickets/captures/2026-12-31-accueil-barre-objectif.png`.

Principe d'interface de Jonas, écrit dans `apps/web/DESIGN.md` : montrer au lieu d'expliquer, aucun texte qui ne sert pas vraiment.

Jonas, sur la carte d'un objectif : « La hiérarchie n'est pas visuelle. On ne voit pas forcément que "L-sit groupé" est un enfant de l'objectif. Il faudrait revoir ça avec impeccable. » Aujourd'hui, l'objectif et l'étape en cours ont la même vignette, la même taille de titre, la même barre et la même flèche. Capture : `.ork/tickets/captures/2026-12-31-accueil-hierarchie-objectif.png`. À dessiner avec les barres empilées des étapes parallèles : c'est la même carte.

## Done criteria
- [x] Les réglages s'ouvrent depuis la barre du bas, sur toutes les pages qui la montrent, avec l'état actif sur la page des réglages ; l'icône de l'en-tête de l'accueil disparaît.
- [x] L'en-tête de l'accueil montre seulement le nom de l'app, sobrement, sans « Aujourd'hui » ni date.
- [x] Dans la barre d'un objectif, atteint ou non, les étapes parallèles sont empilées et celles qui se suivent restent côte à côte. Le compte d'étapes ne change pas ; le pourcentage suit la barre (voir le critère sur les paliers).
- [x] La barre reste lisible à 375 px sur les chemins du L-sit et du handstand, avec des branches de longueurs différentes.
- [x] La page garde un titre de niveau 1 et des noms accessibles complets.
- [x] `DESIGN.md` et la story sont à jour.
- [x] Vérifié à 375 px, clair et sombre.
- [x] Les tests passent, e2e de l'accueil et des réglages compris
- [x] Sur la carte d'un objectif, on voit sans lire que l'étape en cours appartient à l'objectif, avec une seule étape comme avec plusieurs en parallèle. Forme travaillée avec le skill `impeccable`, sans texte ajouté ; le plan montre deux ou trois formes en maquette, Jonas choisit.
- [x] Un seul palier d'un même exercice se remplit à la fois : les paliers après celui en cours restent vides, et le pourcentage de l'objectif ne les compte plus. Exemple : 12 s de L-sit au palier de 20 s donnent 5 étapes franchies plus 12/20, soit 80 % au lieu de 85 %.
- [x] Le trait qui relie l'objectif à l'étape en cours est discret : plus fin et moins contrasté que dans la maquette, sans cesser de se voir en clair et en sombre.

## Plan

Maquettes : `doc/mockups/home-goal-card.html` (commit 7ce830a ; avant intégration : `/Users/jonasvoisard/dev/proga/.claude/worktrees/agent-a3ca7289f168257db/doc/mockups/home-goal-card.html`). Thème et largeur en haut de la page.
- **A, Branche** : l'étape pend sous la vignette de l'objectif, en retrait.
- **B, Loupe** : la case de la barre s'évase vers l'étape.
- **C, Case ouverte** : l'étape est une case de la barre, grande ouverte.

Recommandation de l'ouvrier : **A** (7/10), la plus directe, la moins haute avec une seule étape (165 px, contre 201 pour B et 171 pour C), indépendante de la forme du chemin. Limite : à 375 px, un nom long passe sur deux lignes.

1. **Place des étapes**, nouveau `lib/server/web/path-bar.ts`, pur, lu par `home.ts`.
   - Colonne : 1 + la plus grande colonne des prérequis.
   - Longueur : l'étape s'étend jusqu'à celle qui la demande. Une branche courte s'allonge donc au lieu de laisser un trou (« Levée de jambe assis » couvre deux colonnes).
   - Voie : celle d'un prérequis si elle est libre, sinon la première libre, les étapes sans attente d'abord.
   - `HomeGoal.parts` devient une liste `{ from, to, lane, progress, tier }` dans l'ordre du chemin. `percent`, `passed` et `total` ne changent pas. L'algorithme tourne déjà dans la maquette.
2. **Barre**, nouveau `home/PathTrack.svelte` (grille CSS, 6 px par voie). `StepTrack` reste la barre d'une seule étape, à l'accueil et dans l'arbre.
3. **Même langage que la jauge de l'arbre (t30).** Un palier est aussi une étape du chemin : mêmes couleurs et même remplissage aux deux endroits.
   - Cases **jointives** (2 px, bords droits) : paliers d'un même exercice.
   - Cases **séparées** (4 px, bouts ronds) : exercices différents.
   - La jauge est ainsi le bout de la barre, à l'identique ; montré en bas de la maquette, sous « Au 2ᵉ palier ». t30 doit reprendre les cases jointives, que la maquette de t29 dessinait séparées.
4. **Carte** (`GoalProgress`, `GoalRow`, `StepRow`) :
   - le drapeau de l'arbre remplace le texte « Objectif : », gardé pour les lecteurs d'écran ;
   - titre de l'objectif plus grand, étape plus petite, sa valeur au bout de sa barre ;
   - « En cours » n'est plus écrit : la place le dit, et le nom accessible de la liste le garde ;
   - les objectifs atteints ont la même barre, sans drapeau ni étape.
5. **Réglages** (`AppShell`) : quatrième onglet « Réglages », actif sur `/settings` et ses crédits. La page des réglages devient un écran racine et perd son retour. L'icône de l'en-tête disparaît ; `IconLink`, sans autre usage, est supprimé.
6. **En-tête** : `<h1>` « Proga » seul, 19 px semi-gras, sans logo. Titre de l'onglet du navigateur : « Accueil · Proga ». `formatToday` et `HomeView.now`, devenus inutiles, sont supprimés.
7. **Tests** :
   - nouveau `path-bar.spec.ts` : L-sit, handstand, branches inégales, trois branches, étape seule, paliers, aucun chevauchement ;
   - specs adaptées : `home`, `GoalProgress`, `ReachedGoals`, `AppShell`, `page.svelte` ;
   - e2e adaptés : `home`, `settings`, `auth`, `first-launch`, `exercises` ;
   - puis la commande de tests complète, et captures à 375 et 1280 px, clair et sombre.
8. **Docs** : `DESIGN.md` et `doc/story/sport.md`, après l'intégration de t28.

Risques :
- **Remplissage des paliers à venir.** Une série de 12 s remplit aussi une part du palier de 30 s, car le pourcentage la compte déjà. La maquette de t29 le laisse vide. Proposition : le remplir aux deux endroits, sinon la barre et la jauge se contredisent. À confirmer pour t30 (7/10).
- **Compte et cartes.** Après t30, « 2/7 » reste le compte des cases, mais plus celui des cartes de l'arbre.
- **Si B** : la voie en cours doit passer en bas de la pile, donc deux voies peuvent s'échanger au fil de la progression ; pas encore fait dans la maquette.
- **Si C** : plus de code, et deux étapes en cours à des rangs éloignés se partagent la largeur.
- **Nom seul ou avec le logo** (`Wordmark`, déjà sur la page de connexion) : nom seul, comme demandé (7/10).

## Questions

- 2026-12-31 — réponse de Jonas : plan validé avec la forme **A, Branche**, « mais en plus discret/subtil ». Et « on ne devrait pas avoir plusieurs paliers qui se remplissent en même temps. Un palier "contient" déjà son prédécesseur » (capture `.ork/tickets/captures/2026-12-31-paliers-remplis-ensemble.png`). Cela remplace la proposition du plan sur le remplissage des paliers à venir, et la phrase « `percent` ne change pas ».

## Review
/simplify : 8 corrections appliquées (placement de la barre plus court, avancement lu dans le domaine par l'accueil et l'arbre, cases dessinées par `StepTrack`, `StepRow` rangé dans `home/`, paramètres inutiles retirés, test allégé).

À voir dans le navigateur, à 375 px, clair et sombre (bac à sable du worktree, http://localhost:5484) :
1. Accueil : « Proga » seul en haut. L-sit (30 s) à 36 %, « L-sit groupé » (11/20 s) relié à la vignette de l'objectif par un trait fin.
2. Étapes parallèles : Progression > Handstand (30 s) > « Viser cette étape », puis « Je sais déjà le faire » sur Handstand dos au mur. L'accueil montre deux étapes en cours (37 %), empilées dans la barre.
3. Un seul palier à la fois : « Je sais déjà le faire » sur L-sit (10 s) donne 71 %. Une série de 12 s sur la fiche L-sit donne 80 %, le palier de 30 s reste vide.
4. Objectif atteint : « Je sais déjà le faire » sur L-sit (30 s) le fait passer dans « Objectifs atteints », à 100 %.
5. Réglages : quatrième onglet, actif sur la page Réglages, sans lien de retour.

- [x] apps/web/src/lib/components/home/GoalProgress.svelte:14 · 7/10 · trait de 1 px en `line-strong`, vu dans les deux thèmes ; « assez discret » est affaire de goût
- [x] apps/web/src/routes/(app)/+page.svelte:107 · 7/10 · « Proga » en petit titre (`text-lg`), sans date
- [x] apps/web/src/lib/server/domain/progress/progress.ts:79 · 9/10 · un palier reste vide tant qu'un palier plus bas du même exercice n'est pas franchi ; des pourcentages peuvent baisser

Remarques de Jonas à la relecture :
- [x] 2026-12-31 — trop d'indentation sous l'objectif : « un petit décalage suffit amplement » (`.ork/tickets/captures/2026-12-31-accueil-decalage-etape.png`)
  - corrigé (dc96869), à valider à l'œil : apps/web/src/lib/components/home/StepRow.svelte:16 · 7/10 · retrait de 24 px au lieu de 74, nom et barre de l'étape alignés sur ceux de l'objectif

Remarques de la revue auto laissées telles quelles :
- [x] apps/web/src/lib/server/web/path-bar.ts:50 · 7/10 · « palier » a deux définitions (lien direct, critère plus bas), sans différence avec l'arbre actuel ; à trancher dans t30
- [x] apps/web/src/lib/server/web/path-bar.ts:28 · 8/10 · calcul du rang en double avec `components/tree/placement.ts` (`depthsOf`)
- [x] apps/web/src/lib/components/home/GoalProgress.svelte:14 · 8/10 · position du trait liée à la taille et à la marge de la vignette dans `GoalRow`
- [x] apps/web/src/lib/components/PageHeader.svelte:30 · 8/10 · option `compact` utilisée par aucune page, déjà avant le ticket

## Log
- 2026-12-31 — créé depuis une remarque de Jonas ; pas lancé tant qu'il envoie d'autres remarques et que t19 est en cours
- 2026-12-31 — barres empilées pour les étapes parallèles ajoutées (Jonas) ; plan demandé, le ticket dépassera 5 fichiers
- 2026-12-31 — hiérarchie de la carte d'objectif ajoutée, remarque de Jonas
- 2026-12-31 — t19 intégré ; ouvrier lancé en PLAN MODE (opus, high), maquettes comprises. Son code attendra t28 : les deux modifient `doc/story/sport.md`
- 2026-12-31 — plan et maquettes rendus, reportés par le chef (écriture refusée à l'ouvrier). Faits avec `impeccable`, relus en images à 375 et 1280 px ; détecteur en mode réduit, contrastes non contrôlés ; « Grand écran » relu en sombre seulement. Avancement inventé, sauf le L-sit à 36 %. Aucun code changé, aucun test lancé
- 2026-12-31 — plan validé par Jonas avec deux corrections (trait discret, un seul palier rempli) ; code à lancer après l'intégration de t28, sur la même branche (ouvrier a3ca7289f168257db s'il est joignable)
- 2026-12-31 — t28 intégré ; même ouvrier relancé en EXECUTION MODE
- 2026-12-31 — DONE (rapport reporté par le chef, écriture refusée à l'ouvrier) : forme A et ses deux corrections, onglet Réglages, en-tête « Proga ». `PageHeader.actions`, `IconLink` et `formatToday` supprimés. Rebasé sur `main`, 3 commits, 837 tests verts ; e2e 80 verts, lancés juste avant le rebase, qui n'ajoute que des documents. Pas de migration, contrat inchangé
- 2026-12-31 — relecture dans le navigateur, écran 1 : décalage à réduire, renvoyé à l'ouvrier
- 2026-12-31 — écran 1 : barre empilée, « Proga » et onglet Réglages validés par Jonas ; reste le décalage
- 2026-12-31 — décalage corrigé (rapport reporté par le chef, écriture refusée à l'ouvrier) ; 837 tests verts, e2e non relancés car seuls des espacements changent. À jour sur `main`, 4 commits
- 2026-12-31 — `main` a avancé (t44) : à rebaser avant la pose, une fois la relecture finie
- 2026-12-31 — écran 1 validé par Jonas, décalage de 24 px compris
- 2026-12-31 — écrans 2 et 3 validés par Jonas, relecture terminée ; remarques de la revue auto cochées par le chef (sans effet visible, « palier » à trancher dans t30). Rebase demandé à l'ouvrier avant la pose
- 2026-12-31 — accord de Jonas pour retirer `animation/avatar-*.blend` de `CLAUDE.md` (reste de t28) : à commiter juste après la pose de cette branche, pour ne pas faire avancer `main` pendant le rebase
- 2026-12-31 — rebasé après t44 sans conflit, 837 tests et 80 e2e verts ; intégré sur `main` par avance rapide (0a639dd) ; worktree et branche supprimés
