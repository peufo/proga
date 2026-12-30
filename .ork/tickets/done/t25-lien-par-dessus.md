---
id: t25
title: "Arbre : un lien qui monte contourne par le dessus"
status: done
priority: normal
story: doc/story/sport.md
depends_on: []
plan_required: false
lane:
review:
model: sonnet
effort: medium
zones: [apps/web/src/lib/components/tree]
branch: ticket/t25-lien-par-dessus
agent: a02539d7d32fb8d79
paused:
created: 2026-12-30
updated: 2026-12-31
---

## Context
Jonas, pendant la relecture de t18 : « Pourquoi le chemin passe par le dessous au lieu de prendre le chemin le plus court ? » Capture : `.ork/tickets/captures/2026-12-30-arbre-detour.png`.

Le trait de « Levée de jambe assis » à « L-sit, une jambe tendue » contourne la case du milieu par le bas, alors que sa cible est une rangée plus haut.

Enquête : `apps/web/src/lib/components/tree/links.ts` (l. 92-101 et 128) fait passer sous la ligne de départ tout lien dont la ligne est barrée, sans regarder si la cible est plus haut. Passer dessous est voulu quand la cible est sur la même ligne (`links.spec.ts:92`), le cas vers le haut n'a été prévu nulle part. Déjà sur `main`, ne vient pas de t18. Une simulation sur `tree.json` donne un tracé plus court d'environ 158 px, sans case touchée ni croisement, et c'est le seul trait concerné.

## Done criteria
- [x] Quand la ligne est barrée et que la cible est plus haut, le lien passe dans l'espace au-dessus de la ligne de départ, avec un test.
- [x] Aucun lien ne touche une case ni ne se confond avec un autre, y compris sur les arbres aléatoires du test et avec plusieurs objectifs.
- [x] Sur `tree.json`, seul ce trait change ; vu dans l'app à 375 px.
- [x] Les tests passent, e2e de l'arbre compris

## Plan

## Questions

## Review
/simplify : 1 correction appliquée (espace du lien barré calculé une seule fois par lien) ; réutilisation, efficacité et altitude : rien.
- [x] apps/web/src/lib/components/tree/links.ts:85 · 9/10 · un lien barré vers une cible plus haute passe juste au-dessus de sa ligne de départ, même si la cible est plusieurs rangées plus haut ; vu à 375 px avec la seed.

## Log
- 2026-12-30 — créé depuis une remarque de Jonas pendant la relecture de t18, après enquête ; attend l'intégration de t18, qui touche le même dossier
- 2026-12-31 — ouvrier lancé en EXECUTION MODE (sonnet, medium), t18 étant intégré
- 2026-12-31 — lien barré vers le haut tracé au-dessus de la ligne de départ, avec test ; commit 34ab088, rebase sur main sans effet. `bun run check && bun run lint && bun run test && bun run api:check && bun run catalog:check` : ok (752 tests) ; e2e Playwright (filtre `tree`) : 74 passés. Tracés comparés avant/après sur `tree.json` (sans objectif, chaque objectif, chaque paire, avec les deux options) : seul ce trait change, 158 px plus court ; vu dans le bac à sable à 375 px. Rien à faire après intégration.
- 2026-12-31 — vu et validé par Jonas dans le navigateur, intégré sur `main` par avance rapide (34ab088), sans conflit ; worktree, branche et bases supprimés
