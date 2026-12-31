---
id: t27
title: "Arbre : prendre toute la largeur sur grand écran"
status: done
priority: normal
story: doc/story/sport.md
depends_on: []
plan_required: false
lane:
review:
model: sonnet
effort: medium
zones: [apps/web/src/routes/(app)/tree, apps/web/src/routes/(app)/+layout.svelte, apps/web/src/lib/components/tree]
branch: ticket/t27-arbre-pleine-largeur
agent: a62d7723fbf70a013
paused:
created: 2026-12-31
updated: 2026-12-31
---

## Context
Jonas, dans le bac à sable : « Sur grand écran, laisse l'arbre prendre toute la largeur. »

L'app tient aujourd'hui dans une colonne étroite centrée, quelle que soit la taille de l'écran. L'arbre y défile sur le côté alors qu'il aurait la place de s'afficher.

## Done criteria
- [x] Sur grand écran, la zone de l'arbre occupe toute la largeur de la fenêtre, avec les marges habituelles ; elle ne défile sur le côté que si l'arbre dépasse encore.
- [x] Le titre et les options de la page Progression s'alignent sur le bord gauche de l'arbre.
- [x] La feuille d'une étape garde une largeur lisible.
- [x] Les autres pages gardent leur colonne, et rien ne change à 375 px.
- [x] Vu à 375, 768, 1280 et 1920 px, clair et sombre.
- [x] Les tests passent, e2e de l'arbre compris

## Plan

## Questions

## Review
/simplify : 3 corrections appliquées (une seule disposition des onglets, classes de la colonne écrites une fois, e2e qui vérifie aussi le bord de l'arbre et en-tête de spec à jour)

- [x] apps/web/src/lib/components/AppShell.svelte:49 · 7/10 · sur /tree au-delà de 480 px (voir à 1280 et 1920), la barre d'onglets n'a plus ses bords latéraux et son filet traverse la fenêtre ; les trois onglets restent au centre, à la même place qu'ailleurs.
- [x] apps/web/src/routes/(app)/+layout.svelte:12 · 7/10 · à 1920 px, l'arbre (880 px) reste collé à gauche avec le titre, le reste est vide ; il n'est pas centré. À 768 px il prend toute la largeur et défile encore un peu.

## Log
- 2026-12-31 — créé depuis une remarque de Jonas ; lancé en EXECUTION MODE (sonnet, medium) à côté de t19, dont les zones ne se recoupent pas
- 2026-12-31 — option `wide` d'AppShell pour /tree, échecs d'envoi gardés à 30rem, marges de zone sûre en paysage, DESIGN.md à jour. Vu à 375, 768, 1280 et 1920 px en clair et sombre (feuille d'étape inchangée, `sm:max-w-md`). `bun run check && bun run lint && bun run test && bun run api:check && bun run catalog:check` OK (752 tests), e2e `tree` 13/13 ; rebase sur main sans changement.
- 2026-12-31 — vu et validé par Jonas dans le navigateur (arbre laissé à gauche), intégré sur `main` par avance rapide (de64829), sans conflit ; worktree, branche et bases supprimés
