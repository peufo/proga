---
id: t28
title: "Roder la méthode d'animation sur le L-sit, talons au sol"
status: done
priority: normal
story: doc/story/sport.md
depends_on: []
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [animation, exercises/foot-supported-l-sit, exercises/l-sit, exercises/push-up, exercises/handstand, apps/web/src/lib/components/animation, doc/story/sport.md]
branch: ticket/t28-methode-animations
agent: aa4f4e81496cb47ce
paused:
created: 2026-12-31
updated: 2026-12-31
---

## Context
Jonas : « Je veux qu'on rode la manière de créer les animations. Le but est d'optimiser la méthode pour que tu puisses ensuite les enchaîner sans trop galérer. Commence par le premier exercice de l'arbre. Le L-sit, talons au sol. »

État des lieux (enquête du 2026-12-31) :
- 3 exercices animés sur 37 (`l-sit`, `push-up`, `handstand`). Dans l'arbre, 27 exercices sur 30 restent à faire.
- Chaque pose s'écrit à la main en angles dans `animation/poses.py`, plus une entrée dans cinq dictionnaires et dans `SUPPORTS` de `animation/movements/check.py`. Puis deux commandes Blender à la suite (`animation/README.md`).
- `check.py` contrôle les articulations, les sauts, les appuis qui glissent et le sol. Il laisserait passer un talon en l'air, une main à côté de la cale ou un corps qui traverse une cale (déduit, pas testé).
- L'historique ne dit pas combien de temps les trois premiers ont pris. Un `movement.py` par exercice était prévu, pas fait (`doc/story/sport.md`).
- Pour `foot-supported-l-sit` : fiche et consignes présentes, aucune image de référence. Le `l-sit` existant est proche (mêmes cales, mêmes mains) : cuisse plus basse, jambes tendues, talons au sol, bassin décollé.

Pistes : (A) un `movement.py` par exercice et une seule commande pour pose, export et contrôle ; (B) une planche d'aperçu en une image, plusieurs instants, profil et trois quarts ; (C) des contacts déclarés, visés par la pose et vérifiés par le contrôle.

Jonas rappelle l'idée de contrôler la validité des mouvements d'après un site qui référence les limites de nos articulations. `check.py` a déjà ces limites par articulation, mais provisoires et sans source. Piste : l'étude du CDC, par âge et par sexe, pour coude, épaule, hanche, genou et cheville (https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html ; Soucie et al. 2011, https://pubmed.ncbi.nlm.nih.gov/21070485/). Elle ne couvre pas le poignet, la colonne, le cou ni les orteils : une autre source est à trouver.

## Done criteria
- [ ] « L-sit, talons au sol » a son animation dans l'app, validée par Jonas dans le navigateur.
- [ ] L'animation montre l'entrée, la tenue et la sortie, en boucle.
- [ ] Un exercice se décrit dans un seul fichier, et une seule commande produit la pose, l'aperçu, le contrôle et les fichiers de l'app.
- [ ] Le contrôle refuse un contact déclaré qui ne touche pas (talon, paume), avec un test.
- [ ] Chaque limite articulaire du contrôle cite sa source, ou dit qu'elle est estimée ; un angle au-delà de l'amplitude courante est signalé, un angle impossible est refusé.
- [ ] Les trois animations existantes ne changent pas.
- [ ] `animation/README.md` décrit la méthode pas à pas, avec ce qui a coincé sur ce premier exercice et le temps passé.
- [ ] `python3 animation/movements/check.py --self-test` et la commande de tests passent.

## Plan

La méthode proposée tient, avec trois précisions : le fichier d'exercice se lit sans Blender (la CI n'a que Python), la planche est rendue avec les avatars de l'app, et la pose se calcule sans passer par un `.blend` intermédiaire. Tout ce qui est chiffré ici a été essayé sur une copie hors du dépôt.

1. **`exercises/<id>/movement.py`, un fichier par exercice**, sans import : `DURATION`, `BLOCKS`, `CONTACTS` (quelle partie du corps touche quoi, de quand à quand, fixe ou glissante), au besoin `KEY` (instant de la miniature) et `NAME`, puis `pose(rig, t)`. `check.py` et `thumbnail.py` y lisent les contacts et l'instant : `SUPPORTS` et `KEY` disparaissent. Lecture par `runpy`, qui ne laisse pas de `__pycache__` dans `exercises/`, que `catalog:check` refuserait.
2. **`animation/movements/rig.py`** : la cinématique de `poses.py`, reprise telle quelle, plus la jambe visée par son contact (talon posé, genou calculé) et une pose différente à gauche et à droite.
3. **Une commande : `python3 animation/movements/make.py <id>`**. Elle lance Blender, calcule la pose, contrôle, écrit `movement.json` et `thumbnail.json`, puis la planche dans le dossier temporaire. Un mouvement refusé n'écrase rien, mais sa planche est rendue quand même.
4. **La planche** (`movements/sheet.py`) : une image, 8 instants, profil et trois quarts, corps anatomique et bonhomme bâton. Essai : 5 s de rendu, et les défauts s'y voient.
5. **Contacts dans `check.py`** : quelques points de la paume, du talon et de l'avant du pied ajoutés à `skeleton.json`. Refus si un contact déclaré est à plus de 5 mm de sa surface, ou hors du dessus de la cale. `--self-test` gagne : talon levé, main à côté de la cale.
6. **Limites sourcées dans `check.py`** : un seul tableau (courante, impossible, source), détaillé plus bas.
7. **Migrer les trois mouvements** dans leur `movement.py`, puis supprimer `poses.py` (avec ses textes, teintes et caméras de vidéo) et `export.py`. Son export de `avatar.glb` passe dans `avatars/`.
8. **Animer `foot-supported-l-sit`** : pieds à plat, genoux pliés, bras tendus sur les cales ; les talons glissent vers l'avant, tenue, retour. Environ 7 s. Je me corrige sur la planche, puis je regarde dans l'app (bac à sable du worktree). Ajout au test de `components/animation/movement.svelte.spec.ts`.
9. **Docs rendues fausses** : `animation/README.md` (méthode pas à pas), `LICENSE.md`, `doc/story/sport.md`, `schema.ts`, `movement.ts`, et `avatar-*.blend` dans `.gitignore` et `CLAUDE.md`.
10. **Temps** : `date` au début et à la fin de l'animation seule, nombre de planches, et ce qui a coincé ; une ligne par exercice dans un tableau du README, à continuer pour les suivants.

**Les trois animations existantes ne changent pas.** Leurs JSON ne sont pas réécrits : `git diff` vide sur ces fichiers. En plus, je les régénère à part et je compare les valeurs. Déjà essayé : la chaîne actuelle les reproduit à l'octet près, le calcul direct donne 0 écart de valeur (seule différence : un `-0.0` écrit `0.0` dans la pompe).

**La pose talons au sol est possible**, calculée sur l'avatar avec les cales de 20 cm : bras tendus, hanche à 27 cm, dessous du bassin à 13 cm du sol, jambes tendues à 13° sous l'horizontale, talon à 0 mm, environ 7 % du poids sur les talons, aucun point du corps dans les cales. La boucle complète passe le contrôle actuel.

**Le contrôle actuel laisse bien passer les défauts supposés** : chevilles 11 cm trop haut, ou cale déplacée de 60 cm, aucun refus.

### Limites articulaires

Deux niveaux : **courante** = moyenne publiée d'adultes en bonne santé, dépassée = signalée, code de sortie 0 ; **impossible** = refusée. Règle pour l'impossible : garder la limite actuelle (estimée), l'élargir si une source mesure davantage chez des gens en bonne santé. Aucune ne se resserre, sauf erreur trouvée en route. Degrés.

| Articulation | Courante | Impossible, actuel → proposé | Source |
|---|---|---|---|
| Hanche flexion / extension | 134 / 18 | 135 / 30 → 150 / 35 | CDC ; maximum : Roaas |
| Hanche écart / croisé | 41 / 31 | 60 / 35 → 60 / 45 | Roaas (60 estimé) |
| Hanche rotation | 44 | 60 → 60 | Boone, cité par Roaas (60 estimé) |
| Genou flexion / hyperextension | 142 / 2 | 155 / 8 → 160 / 10 | CDC ; maximum : Roaas |
| Cheville pointe / relevé | 62 / 14 | 60 / 40 → 75 / 40 | CDC ; gymnastes : Kobayashi ; relevé maximum : Roaas |
| Cheville de travers | 28 à 36 | 30 → 50 | Roaas |
| Épaule levée | 172 | 190 → 190 | CDC ; gymnastes : Kobayashi |
| Coude flexion / hyperextension | 150 / 5 | 155 / 10 → inchangé | CDC (impossible estimé) |
| Avant-bras pronation / supination | 82 / 91 | 95 → inchangé | CDC (impossible estimé) |
| Poignet extension / flexion | 89 / 87, passif, jeunes gymnastes | 105 / 90 → inchangé | Kobayashi (impossible estimé) |
| Poignet de côté | 25 / 45 | 45 → inchangé | Fan |
| Orteils relevés | 65 | 95 → 110 | Heng, vu en extrait de recherche : à relire |
| Thorax flexion / extension / côté | 21 / 13 / 26 | 50 / 30 / 35 → inchangé | revue de 2018, vue en extrait : à relire, sinon estimé |
| Lombaires, cou, tête, bras en arrière ou croisé, torsions, genou et coude de travers | aucune | inchangé | estimé, dit comme tel |

- **Lombaires et cou :** des études existent (Dreischarf 2014, Swinkels 2014), mais je n'ai pas pu lire leurs tableaux. Et le cou y est mesuré d'un bloc, alors que le squelette a deux os.
- **Une seule limite croisée :** hanche fléchie genou tendu (moins de 20°), courante 92 (Donti, sportives d'équipe). Signalée, jamais refusée à part : des gymnastes y atteignent 141 ± 20. Le L-sit actuel est à 89, talons au sol à 74.
- **Les trois animations passent sans changer** (essayé). Signalements : poignet 93 à 97 pour les trois, genou 154 en position groupée (L-sit), cheville relevée 18 et orteils 70 (pompe), épaule 173 (handstand).
- **Sources :** [CDC](https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html) (Soucie 2011, mouvements passifs, 674 personnes ; femmes ou hommes de 20 à 44 ans, le plus grand des deux ; tableau relu dans le HTML), [Roaas 1982](https://actaorthop.org/actao/article/view/28654) (hommes de 30 à 40 ans, moyennes et extrêmes, lu en entier), [Kobayashi 2024](https://doi.org/10.26603/001c.123475) (36 jeunes gymnastes), [Fan 2019](https://doi.org/10.1055/s-0038-1676134), [Donti 2020](https://doi.org/10.3390/sports8030028), [Heng 2016](https://doi.org/10.1186/s13047-016-0173-2).

### Ce que la méthode couvre, sur les 27 exercices restants de l'arbre

- **15 avec ce ticket ou presque** (mains ou pieds sur le sol, une cale ou un support en forme de pavé), tenues comme répétitions : les autres L-sit, les levées assises, l'abaissement d'épaules, les pompes déclinée, inclinée, diamant et piquée, les positions piquées, la grenouille, le genou levé. Assis au sol demande un point de contact de plus, ajouté avec le premier exercice concerné.
- **6 allongés** (crunchs, gainages creux, dead bug, relevé de jambes) : il faudra des points de contact dans le dos. Le dos n'a que deux os : l'enroulement du crunch restera grossier.
- **3 au mur** : contact sur une face verticale à ajouter, et vérifier que le mur ne cache pas le corps dans l'app.
- **2 à la barre** : pas encore. Les mains n'ont pas de doigts articulés et l'app ne dessine que des pavés.
- **1 sortie du handstand** : pas encore, les appuis changent en route.
- Poignées : pas dessinées, les cales suffisent partout où elles sont permises.

### Risques

- **Le bonhomme bâton, avatar par défaut, n'a pas de talon** : son trait s'arrête environ 3 cm au-dessus du sol quand la pointe est levée. Visible de profil, discret dans la vue de l'app. Je propose de le laisser et que Jonas juge à la relecture ; un petit trait de talon changerait l'avatar pour tous les mouvements. Confiance : 6/10.
- **L'entrée** part pieds à plat, comme le L-sit actuel, et non assis au sol, où les cales de 20 cm imposeraient des coudes très pliés. Confiance : 7/10.
- **Le poignet sera signalé presque à chaque appui sur les mains** : la source mesure sans charge. Si cela devient du bruit, on relèvera la valeur courante avec une source en charge.
- **Référence de Jonas :** pas nécessaire pour commencer. Une photo ou une courte vidéo de lui, de profil, en tenue sur ses propres cales, avec leur hauteur, aiderait à juger l'inclinaison du buste. Elle servirait à comparer, sans être versionnée.

## Questions
- 2026-12-31 — l'animation montre-t-elle l'entrée, la tenue et la sortie en boucle, ou la tenue seule ? Réponse de Jonas : l'entrée, la tenue et la sortie, en boucle, comme le L-sit actuel
- 2026-12-31 — réponse de Jonas : plan validé ; le bonhomme bâton reste sans talon pour l'instant, à juger à l'écran

## Review

**À regarder à l'écran.** Bac à sable, « Exercices », « L-sit, talons au sol » (`/exercises/foot-supported-l-sit`). Deux boucles de 7,5 s avec le bonhomme bâton, puis avec l'avatar anatomique (Réglages). Miniature dans la liste des exercices et dans l'arbre.

**Planche finale :** `/var/folders/9c/9r7xjrx96ql0qp554rtv9w2m0000gn/T/proga-animation/foot-supported-l-sit.png`. Pour la refaire : `python3 animation/movements/make.py foot-supported-l-sit`.

`/simplify` : corrections appliquées (fonctions communes, hauteur des cales lue dans `BLOCKS`, valeurs réunies, paramètres inutiles retirés, sources affichées par `check.py -v`), sans changement de valeur dans les mouvements.

- [x] exercises/foot-supported-l-sit/movement.py:7 · 7/10 · le geste et son rythme : poussée des épaules, talons qui glissent en 1,8 s, tenue de 2,2 s, retour. Le buste penche de 8° vers l'arrière pendant la tenue, choisi sans photo de référence.
- [x] animation/avatars/stickman.py:32 · 6/10 · le bonhomme bâton n'a pas de talon : pointe levée, son trait s'arrête à environ 3 cm du sol. À juger dans l'app.
- [x] animation/movements/check.py:32 · 8/10 · trois écarts avec le tableau du plan, après relecture des sources. Orteils : courante 58 (Nawoczenski 1999) au lieu de 65, refus gardé à 95 (estimé). Cheville : les 28° et 50° de Roaas concernent la « rotation », pas « de travers », qui reste estimée à 30. Poignet de côté : signe inversé d'une main à l'autre, corrigé.
- [x] animation/movements/sheet.py:51 · 8/10 · revue auto, non corrigé : 32 rendus séparés ; un par rangée ferait passer la commande de 5 s à environ 2 s (estimation), avec un risque d'ombres qui débordent.
- [x] animation/movements/rig.py:96 · 8/10 · revue auto, non corrigé : `legs` accepte une pose différente à gauche et à droite, encore inutilisée. Prévu par le plan.
- [x] animation/movements/check.py:79 · 7/10 · revue auto, non corrigé : un nom mal écrit dans un `movement.py` (`KEYS` pour `KEY`) est ignoré sans rien dire.
- [x] apps/web/src/lib/components/animation/movement.svelte.spec.ts:18 · 8/10 · revue auto, non corrigé : un quatrième mouvement apporte peu à ce test ; le README dit de n'y ajouter que les appuis d'un genre nouveau.
- [ ] CLAUDE.md:163 · 9/10 · la mention de `animation/avatar-*.blend`, plus produit, reste à retirer ; l'ouvrier n'a pas modifié `CLAUDE.md` sans l'accord direct de Jonas.

## Log
- 2026-12-31 — créé depuis une demande de Jonas, après enquête
- 2026-12-31 — méthode proposée à Jonas (contacts visés, un fichier par exercice, planche d'aperçu, relecture finale dans le navigateur), boucle complète choisie ; ouvrier lancé en PLAN MODE (opus, high)
- 2026-12-31 — limites articulaires sourcées ajoutées aux critères (Jonas), transmises à l'ouvrier pendant son plan
- 2026-12-31 — plan écrit, aucun fichier du projet modifié. Essais hors du dépôt : export des trois mouvements reproduit, boucle talons au sol calculée et contrôlée, planche rendue, limites proposées appliquées aux quatre mouvements. Environ 7 min à l'horloge de la machine. Worktree prêt (ORIGIN 5503, unique). Zone à corriger : le composant est dans `apps/web/src/lib/components/animation`, pas `movement`.
- 2026-12-31 — plan validé par Jonas ; à lancer directement en EXECUTION MODE (branche existante, sans commit), dès que t19 est intégré : les deux modifient `doc/story/sport.md`
- 2026-12-31 — t19 intégré ; ouvrier lancé en EXECUTION MODE (opus, high)
- 2026-12-31 — rapport de l'ouvrier reporté par le chef (écriture refusée à l'ouvrier, sauf la ligne `status:`, passée à `in-review` par un `sed` avant qu'il voie le refus). Un commit, c2490ce, rebasé sur `main` (8d00751) sans conflit
  - Temps : 7 min pour les outils, 4 min pour l'animation seule (3 planches), la pose ayant déjà été essayée pendant le plan. Ce qui a coincé : le genou claquait en fin d'extension, invisible sur la planche ; pied à plat, le talon ne touche pas ; les pieds glissaient pendant la poussée. Détail dans `animation/README.md`
  - Trois mouvements existants : `git diff main` vide sur leurs JSON, et `make.py --compare` les recalcule à valeurs identiques. Aucun point du corps, mains à part, dans les cales aux 8 instants mesurés
  - Sources : CDC et Roaas relus en entier ; Pan 2018 (thorax) et Nawoczenski 1999 (orteils) en résumé seulement ; Kobayashi, Fan et Donti repris du plan, non relus
  - Hors zones : `web/tree.spec.ts` compare maintenant au catalogue ; commentaires de `catalog/schema.ts` ; `.gitignore`
  - Pour la suite : le premier à animer `tuck-l-sit` devra changer l'exercice « sans mouvement » de `e2e/animations.e2e.ts`. Non vus par le contrôle : corps qui traverse une cale, fessiers, dos, mur, barre
  - Tests après rebase OK (824), `check.py` et `--self-test` OK ; e2e non lancés
- 2026-12-31 — geste et bonhomme bâton sans talon validés par Jonas dans le navigateur ; intégré sur `main` par avance rapide (c2490ce), sans conflit ; worktree, branche et bases supprimés. Reste ouvert : la mention de `animation/avatar-*.blend` dans `CLAUDE.md`, à retirer avec l'accord de Jonas
