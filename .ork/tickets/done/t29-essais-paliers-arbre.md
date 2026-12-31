---
id: t29
title: "Arbre : essais visuels pour regrouper les paliers d'un exercice"
status: done
priority: normal
story: doc/story/sport.md
depends_on: []
plan_required: false
lane:
review: required
model: opus
effort: high
zones: [doc/mockups]
branch: ticket/t29-essais-paliers-arbre
agent: a4bc29f50336bb941
paused:
created: 2026-12-31
updated: 2026-12-31
---

## Context
Jonas : « Quand c'est exactement le même exercice avec un nombre de rép. ou une durée différents, on devrait n'afficher qu'une seule carte. Ce ne sont que des paliers du même exo... Et ça alourdit considérablement l'arbre. Je ne sais pas trop comment les paliers pourraient être affichés pour que ça donne bien. Peut-être en empilant des cartes... Faudra faire des essais avec impeccable. »

Capture : `.ork/tickets/captures/2026-12-31-arbre-paliers.png`. Dans l'arbre actuel, le L-sit (10, 20, 30 s) et le handstand (10, 20, 30 s) prennent chacun trois cartes.

Ce ticket ne fait que les essais. Le code de l'arbre suivra dans un autre ticket, une fois la forme choisie.

Principe d'interface de Jonas, dans `apps/web/DESIGN.md` : montrer au lieu d'expliquer, aucun texte qui ne sert pas vraiment.

## Done criteria
- [ ] Une page de maquettes montre 3 ou 4 formes vraiment différentes, dont l'empilement de cartes, faites avec le skill `impeccable`.
- [ ] Chaque forme est montrée dans un morceau réel de l'arbre (chemin du L-sit et du handstand), à 375 px et sur grand écran, clair et sombre, avec les couleurs et composants de l'app.
- [ ] Chaque forme couvre les états : à venir, en cours au 2e palier, tous franchis, objectif sur un palier du milieu, objectif sur le dernier.
- [ ] Chaque forme montre comment on ouvre et choisit un palier, et d'où part un lien quand une autre étape ne demande qu'un palier du milieu.
- [ ] La page dit combien de cartes et de largeur chaque forme économise, et laquelle l'ouvrier recommande, en une phrase.
- [ ] Aucun fichier de l'app ne change.

## Plan

## Questions

## Review

Page : `doc/mockups/tree-tiers.html` (avant intégration : `/Users/jonasvoisard/dev/proga/.claude/worktrees/agent-a4bc29f50336bb941/doc/mockups/tree-tiers.html`). Téléphone ou grand écran, clair ou sombre : en haut de la page.

Sur le chemin des deux figures (aujourd'hui 15 cartes, 880 px) :
- **A, Pile** : 11 cartes, 632 px. Une carte derrière l'autre, celle du palier en cours devant ; la toucher étale les trois. Les paliers de derrière n'ont pas de valeur.
- **B, Jauge** : 11 cartes, 632 px. La carte actuelle, une case par palier et le drapeau sur celle de l'objectif ; la feuille reprend la jauge pour choisir. Seul le palier en cours est chiffré.
- **C, Étages** : 11 cartes, 632 px. Une ligne par palier dans la carte, à toucher directement. Tout est chiffré, mais lignes de 26 px de haut, et trois paliers au plus.
- **D, Stations** : 11 cartes, 756 px. La carte, puis une pastille par palier sur le trait. Le plus lisible, mais deux colonnes par exercice.

Recommandation de l'ouvrier : B, la jauge (7/10).

- [x] doc/mockups/tree-tiers.html:358 · 7/10 · choisir la forme : A, B, C ou D. Réponse de Jonas : **B, la jauge** (code dans t30).
- [x] doc/mockups/tree-tiers.html:327 · 6/10 · dans B, l'objectif se voit à sa place (drapeau) sans sa valeur. À regarder sur le handstand, dont l'objectif est à 20 s alors que la carte affiche « 0/10 s ».

## Log
- 2026-12-31 — créé depuis une remarque de Jonas ; part dès qu'une place d'ouvrier se libère (t19 et t28 en cours)
- 2026-12-31 — ouvrier lancé en EXECUTION MODE (opus, high)
- 2026-12-31 — rapport de l'ouvrier reporté par le chef (écriture refusée à l'ouvrier) : commit 52bafe4, avance rapide sur `main`, une seule page, aucun fichier de l'app. Faite avec impeccable, relue en images à 375 et 1280 px, clair et sombre. Le détecteur d'impeccable tournait en mode réduit : contrastes non contrôlés. Avancement inventé, ainsi que l'étape « L-sit écarté » (aucune étape réelle ne demande un palier du milieu). Arbre entier calculé : 34 → 30 cartes, 880 → 632 px (756 pour D), mais 8 lignes au lieu de 7
- 2026-12-31 — maquettes vues par Jonas dans le navigateur, B (la jauge) choisie ; `main` a avancé, rebase demandé à l'ouvrier avant l'intégration
- 2026-12-31 — rebasé sans conflit, intégré sur `main` par avance rapide (d154271) ; worktree et branche supprimés
