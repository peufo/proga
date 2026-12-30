---
id: t12
title: "Accueil : calendrier style GitHub, avec les suites reliées"
status: done
priority: normal
story: doc/story/sport.md
depends_on: []
plan_required: true
lane:
review:
model: opus
effort:
zones: [apps/web/src/lib/components/home, apps/web/src/lib/server/domain/progress, apps/web/src/lib/server/web, apps/web/src/lib/format, apps/web/src/routes/(app)/+page.svelte, apps/web/e2e/home.e2e.ts, DESIGN.md, doc/story/sport.md]
branch: ticket/t12-calendrier-suite
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Remarque de Jonas sur la section « Suite de jours » de l'accueil, qui montre sept ronds pour les sept derniers jours : « Je préfère le calendrier style Github comme fait sur Poj. Les séries peuvent être reliées visuellement par un petit trait, par un fond, ou par une couleur. »

« Séries » désigne ici les suites de jours entraînés, pas les séries d'un exercice.

Capture : .ork/tickets/captures/2026-12-30-suite-de-jours.png

Faits (enquête, code lu, rendu de Poj non regardé) :
- Poj : `apps/web/src/lib/components/ActivityGrid.svelte`, `src/lib/format/activity.ts`. Une colonne par semaine, lundi en haut, cases de 10 px, écart de 3 px, 53 semaines, défilement horizontal calé à droite (environ 24 semaines visibles à 375 px), mois au-dessus, légende « Moins / Plus », bulle au toucher et au survol, flèches au clavier. Aucune suite montrée.
- Proga : `StreakDays.svelte` ne reçoit que sept jours (`date`, `trained`), mais le serveur lit déjà tout l'historique. Le jour toléré et l'appartenance à une suite ne sont pas exposés (`domain/progress/streak.ts`). Couleurs `level-0..3` déjà définies ; `DESIGN.md:175` les destine aux grilles d'activité, l'accent reste réservé à l'action.
- À adapter : `StreakDays.svelte.spec.ts`, `home.spec.ts:94-108`, `streak.spec.ts:64`, `e2e/home.e2e.ts:37-55` (compteur et objectif visibles sans défiler sur un petit téléphone), `DESIGN.md:208`, `doc/story/sport.md` l. 141 et 151.
- Une suite se coupe à l'œil entre dimanche (bas de colonne) et lundi (haut de la suivante).

## Done criteria
- [x] L'accueil montre, à la place des sept ronds, une grille comme celle de Poj : une colonne par semaine, lundi en haut, mois au-dessus, semaine en cours à droite, défilement vers le passé, détail d'un jour au toucher.
- [x] Les jours d'une même suite partagent un fond continu, qui forme un bloc d'une semaine à l'autre. Un jour manqué toléré est une case vide dans le bloc. Un jour isolé n'a pas de fond.
- [x] Plus une case est claire, plus il y a de séries ce jour-là ; aujourd'hui se repère, les jours à venir sont en simple contour.
- [x] Les blocs suivent la même règle que le compteur de la suite, écrite une seule fois dans le domaine.
- [x] Le compteur, la phrase du jour et les états hors réseau ou non envoyé de t8 restent.
- [x] Session, suite et objectif restent visibles comme aujourd'hui sur un petit téléphone, sans débordement ; lisible en clair et en sombre, au clavier et avec un lecteur d'écran.
- [x] Story et `DESIGN.md` à jour. Les tests passent.

## Plan
Essayé dans une copie jetable, à 375 × 667, en clair et en sombre (Chromium, pas d'iPhone).

1. **Règle, une seule fois (`streak.ts`)** : `streaks(dates, today)` groupe les jours entraînés ; deux jours sont dans la même suite s'ils sont séparés d'un jour raté au plus. `trainingStreak` compte la dernière suite, si elle tient encore selon le même test. `recentDays` devient `trainingCalendar`, qui rend par jour `{ date, sets, streak }` : `streak` est le numéro de la suite, du premier au dernier jour entraîné, `null` hors suite ou pour un jour isolé (deux suites différentes peuvent se toucher d'une colonne à l'autre, le fond ne doit pas les joindre). `Progress.streak` reste un nombre ; `week` devient `calendar`, comme dans `HomeStreak`.
2. **Suite en attente** : le bloc s'arrête au dernier jour entraîné. Aujourd'hui sans série, et hier s'il est raté, restent hors du bloc et y entrent à la prochaine série notée.
3. **Période** : 53 semaines fixes, 24 visibles à 375 px. Poids mesuré sur un an simulé : 13 Ko dans la page, 19 Ko à la relecture (1,5 et 3 Ko compressés). Premier jour : même grille presque vide ; section cachée sans objectif ni série, comme aujourd'hui.
4. **Nuances fixes** : rien `line`, 1 à 2 séries `level-1`, 3 à 5 `level-2`, 6 et plus `level-3`. En clair la rampe s'inverse : plus de séries, plus foncé.
5. **Fond** : nouveau token `streak`, `light-dark(oklch(0.9 0.04 186), oklch(0.33 0.045 186))`. `DESIGN.md` est précisé : l'accent reste à l'action, `streak` ne sert qu'à relier les jours d'une suite. Contrastes clair / sombre : fond sur page 1,27 / 1,56 ; `level-1` à `level-3` sur le fond 1,87, 4,15, 10,3 / 2,17, 4,83, 8,9. Aujourd'hui : contour accent tant que rien n'est noté, puis contour encre.
6. **`StreakDays.svelte`** : grille de Poj (cases de 10 px, écart de 3 px, mois, lun./mer./ven., `dir="rtl"`). Le fond déborde de 2 px. Seuls le début et la fin de la suite sont arrondis. Fonctions pures dans `lib/format/activity.ts`.
7. **Détail d'un jour** : remplace la phrase du jour pendant la sélection (« lundi 21 décembre 2026 : 3 séries »). Toucher : la case sous le doigt, écarts compris. Clavier et lecteur d'écran : grille `aria-hidden`, doublée d'un seul `<input type="range">` masqué dont `aria-valuetext` dit le jour. Laissés de Poj : un bouton par jour, bulle, survol, total et légende.
8. **Hauteur** : le titre de l'objectif finit à 553 px (496 aujourd'hui), la barre d'onglets commence à 603. Avec deux exercices : 577, et 605 en session légère. `home.e2e.ts` garde ses assertions et en gagne une, le titre au-dessus de la barre.
9. **Tests** : `streak.spec` (compteur inchangé ; jour toléré ; deux jours ratés séparent ; jour isolé ; suite en attente ; séries additionnées ; lundi en premier, changement d'heure) ; `activity.spec` (seuils, mois, jours à venir) ; `StreakDays.svelte.spec` (textes de t8 ; fond continu dans une colonne et entre semaines ; deux suites voisines non jointes ; aujourd'hui et jours à venir ; toucher ; flèches et `aria-valuetext` ; pas de grille avec `notice`) ; `home.spec` et `progress.service.spec` ; e2e (détail au toucher, défilement, débordement).
10. **Docs** : `DESIGN.md`, `sport.md` l. 147 et 151 seulement.

Risques : une suite à cheval sur dimanche et lundi reste en deux morceaux si elle est courte ; pas de 13 px au toucher, sous les 24 px conseillés ; `level-1` sur le fond sous 3:1, le nombre est donné en texte ; VoiceOver et toucher sur iPhone à essayer par Jonas ; sans légende, le sens des nuances se découvre au toucher.

### Corrections après contre-lecture (elles priment sur le plan)
- **Phrase du jour toujours en place** ; le détail s'affiche sous la grille, seulement pendant la sélection. Sélection retenue par date, effacée au second toucher de la case, au toucher hors de la grille, quand `notice` apparaît ou quand le jour change. Avec des séries non envoyées, le détail d'aujourd'hui ne dit pas « aucune série ».
- **Curseur masqué** hors du conteneur `rtl`, `step="1"`, `max` à aujourd'hui, flèches de Poj (haut et bas un jour, gauche et droite une semaine), case choisie amenée à l'écran, anneau de focus visible sur elle.
- **Le détail explique le fond** : « 3 séries, suite de 19 jours », « jour toléré dans la suite ». Nombre venu du domaine. Pas de légende.
- **Hauteur** : gagner quelques pixels dans la section pour que le titre de l'objectif reste au-dessus de la barre avec deux exercices en session légère. Avec la phrase sur deux lignes en plus, ce cas est accepté.
- **Domaine** : dates après aujourd'hui écartées avant de grouper ; début, fin et jour isolé jugés sur tout l'historique, puis coupe à 53 semaines (suite coupée à gauche : fond gardé, sans arrondi). Case choisie sur `click`, pas `pointerdown`.

## Questions
- 2026-12-30 — à Jonas : relier les jours par un fond, un trait ou une couleur ? Maquette montrée dans la conversation. Recommandation : le fond, 8/10
  - Réponse de Jonas (2026-12-30) : `1`, par un fond

## Review
- `/simplify` : 6 corrections appliquées (règle d'un jour raté partagée avec `lastTrained`, `streaks` non exporté, formats de date dans `dates.ts`, arrondis simplifiés, fond rendu seulement dans une suite, specs sur le vrai `trainingCalendar`)
- `/code-review` : 2 défauts, corrigés et testés (flèches qui sautaient à l'an passé après un toucher hors de la grille, cases qui se chevauchaient avec une grande police)

À regarder :
- [ ] apps/web/src/lib/components/home/StreakCalendar.svelte:97 · 7/10 · toucher un jour, retoucher, faire défiler vers le passé : essayé dans Chromium seulement, à faire sur l'iPhone, où les cases sont petites (13 px)
- [ ] apps/web/src/lib/components/home/StreakCalendar.svelte:145 · 6/10 · un seul curseur masqué remplace les cases pour VoiceOver : `step="1"` est écrit, mais le balayage jour par jour n'est pas vérifié sur iPhone
- [ ] apps/web/src/lib/format/activity.ts:27 · 7/10 · seuils des nuances (1 à 2, 3 à 5, 6 séries et plus) : choix de goût, sans légende

Remarques de la revue auto laissées :
- [ ] apps/web/src/lib/server/web/home.ts:36 · 8/10 · un objet par jour, environ 15 Ko dans la page et 20 Ko à chaque relecture sans compression ; une forme compacte en ferait 3, mais déplacerait de la logique dans le navigateur
- [ ] apps/web/src/lib/components/home/StreakCalendar.svelte:109 · 8/10 · chaque choix réévalue les 370 cases, environ une milliseconde estimée, non mesurée
- [ ] apps/web/src/lib/components/home/StreakCalendar.svelte:139 · 8/10 · `-mb-5` place le détail dans l'espace avant l'objectif : à revoir si cet espace change. Un détail long passe sur deux lignes et descend l'objectif de 16 px, la grille ne bouge pas
- [ ] apps/web/src/lib/server/domain/progress/streak.ts:74 · 8/10 · le domaine rend `null` pour un jour isolé, une règle d'affichage : voulu par le plan et documenté sur le type

## Log
- 2026-12-30 — créé depuis une remarque de Jonas dans l'aperçu ; enquête lancée sur le calendrier de Poj
- 2026-12-30 — enquête finie, faits notés ; maquette des trois liaisons montrée à Jonas
- 2026-12-30 — tranché par Jonas : relier par un fond. Lancé en PLAN MODE (opus, high), car plus de cinq fichiers. Plan validé par le chef après contre-lecture, selon la délégation de Jonas
- 2026-12-30 — plan rendu par l'ouvrier, reporté par le chef (écriture refusée). Essai visuel dans une copie jetable, tests non lancés. Contre-lecture lancée
- 2026-12-30 — contre-lecture : règle, domaine et grille bons, cinq corrections, toutes retenues. Plan validé par le chef selon la délégation de Jonas ; essai montré à Jonas. Ouvrier relancé en EXECUTION MODE
- 2026-12-30 — fait et rebasé sur `main` (f525ba6, t9 compris), sans conflit, un commit. Grille dans `StreakCalendar.svelte`. Écarts au plan : `streak` porte la suite elle-même (début, fin, nombre) au lieu d'un numéro ; `unsent` devient la date du brouillon, pour que le détail du bon jour dise « séries pas encore envoyées »
  - Tests sur le commit final : check, lint, api:check, catalog:check bons ; `test` 521 sur 521 ; e2e 62 sur 62. Les tests des six précisions échouent sans leur correction (vérifié en la retirant)
  - Le worktree d'origine avait été supprimé : travail fait dans `.claude/worktrees/t12-calendrier-suite`. Après sa suppression : `bun run worktree:prune`. Pas de migration
  - Captures (375 × 667 et 375 × 812, clair et sombre) : `/private/tmp/claude-501/s/991103241391/scratchpad/t12/captures/`
- 2026-12-30 — relecture indépendante : « à intégrer tel quel », 6 000 historiques au hasard sans écart. Corrections demandées à l'ouvrier avec le rebase sur 8711f68 : détail d'un jour en partie envoyé, `touch-manipulation` sur la grille, tests manquants (curseur, date du brouillon, retraits entre suites), deux commentaires
  - Laissé : le HTML de la section pèse 74 à 116 Ko sans compression (2,3 à 3,1 Ko en gzip). À la mise en production, compresser les réponses
  - Laissé : à 320 px et texte à 200 %, la page défile de côté à cause du bouton des réglages de l'en-tête, hors de ce ticket
- 2026-12-30 — quatre corrections faites, rebasé sur `main` (8711f68), un seul commit (800c087). Un jour en partie envoyé dit « 3 séries et d'autres à envoyer, suite de 19 jours ». Tests ajoutés pour le curseur, la date du brouillon, chaque retrait et le bord d'aujourd'hui : chacun échoue sans son code ; `touch-manipulation` n'a pas de test, à essayer sur iPhone
  - Conflit : `doc/story/sport.md`, « Accueil » de t12 et « Progression » de t13 gardés
  - Tests sur le commit final : check, lint, api:check, catalog:check bons ; `test` 525 sur 525 ; e2e 62 sur 62
- 2026-12-30 — intégré sur `main` par avance rapide (800c087), corrections relues par le chef. Restent à essayer sur l'iPhone : le toucher des cases, l'absence de zoom, VoiceOver
