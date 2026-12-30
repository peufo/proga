---
id: t15
title: "Contenu : 15 à 20 exercices de renforcement pour le L-sit"
status: idea
priority: normal
story: doc/story/sport.md
depends_on: [t14]
plan_required: true
lane:
review:
model: opus
effort:
zones: [exercises, tree.json, doc/story/sport.md]
branch:
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Session de 4 à 10 minutes aujourd'hui ; Jonas choisira la durée avec un curseur, de 10 à 80 min par pas de 10, à 40 par défaut. Règles et raisons : `doc/story/sport.md`, « La suite : une session complète ».

Sans ce contenu, la session en blocs (t16) reste presque vide. Il se limite à ce que le L-sit demande : abdos, hanches et poussée. Les zones tirage et jambes viendront avec un objectif qui les demande.

Pistes, à vérifier avec des sources : gainage creux, crunch, relevés de genoux et de jambes ; levées de jambe assis à deux jambes, compressions ; pompes inclinées, pompes, pompes déclinées, appui tendu, dips. Le crunch n'est pas une étape obligatoire du L-sit : il le renforce.

Les exercices sont utilisables sans `movement.json`. Les animations sont hors de ce ticket. Les identifiants et la mesure ne changent plus une fois utilisés.

## Done criteria
- [ ] Le plan donne la liste des exercices, leurs progressions et leurs critères ; Jonas l'a validée avant la rédaction.
- [ ] Au moins 4 ou 5 progressions par zone abdos, hanches et poussée, pour remplir les 20 à 25 minutes de renforcement d'une session de 40 min sans doublon, avec 20 nouveaux exercices au plus ; si les deux ne tiennent pas ensemble, le plan le dit.
- [ ] Chaque progression renforce au moins une étape du L-sit.
- [ ] Tout se fait avec le matériel de Jonas.
- [ ] Chaque valeur a une source, ou figure dans `estimated`.
- [ ] Un échauffement d'environ 5 minutes (`normal`) et sa version de 3 minutes (`short`) sont renseignés.
- [ ] Les tests passent, `catalog:check` compris

## Plan

## Questions
- 2026-12-30 — quel matériel a Jonas : barre de traction, barres parallèles, cales ? (ouverte)

## Review

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
