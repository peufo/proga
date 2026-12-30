---
id: t15
title: "Contenu : 15 à 20 exercices de renforcement pour le L-sit"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t14]
plan_required: true
lane:
review:
model: opus
effort:
zones: [exercises, tree.json, doc/story/sport.md]
branch: ticket/t15-contenu-renforcement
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
- [x] Le plan donne la liste des exercices, leurs progressions et leurs critères ; Jonas l'a validée avant la rédaction.
- [x] Au moins 4 ou 5 progressions par zone abdos, hanches et poussée, pour remplir les 20 à 25 minutes de renforcement d'une session de 40 min sans doublon, avec 20 nouveaux exercices au plus ; si les deux ne tiennent pas ensemble, le plan le dit.
- [x] Chaque progression renforce au moins une étape du L-sit.
- [x] Tout se fait avec le matériel de Jonas, et chaque fiche dit lequel il faut.
- [x] Chaque valeur a une source, ou figure dans `estimated`.
- [x] Un échauffement d'environ 5 minutes (`normal`) et sa version de 3 minutes (`short`) sont renseignés.
- [x] Les tests passent, `catalog:check` compris

## Plan
Validé par Jonas le 2026-12-30. 20 nouveaux exercices, 13 progressions ; critère = une seule série. `*` : estimé. Les autres valeurs se confirment sur la page source, sinon elles vont dans `estimated`.

- **Abdos :** gainage creux groupé 20 s → gainage creux 45 s ; crunch 20* ; crunch inversé 15* ; relevé de genoux suspendu 10* → relevé de jambes suspendu 10 ; dead bug 15 par côté.
- **Hanches :** levée de jambe assis (existe) → levée des deux jambes assis 15 ; levée assise jambes écartées 10* ; relevé de jambes allongé 15* ; genou levé debout, tenu 30 s* par côté.
- **Poussée :** pompe inclinée 15* → pompe 15* → pompe déclinée 12* ; pompe → pompe piquée 10 ; pompe → pompe diamant 10* ; abaissement d'épaules sur cales, bras tendus 15*.
- **Échauffement (5 min / 3 min) :** jumping jacks 90 / 60 s, cercles de poignets 60 / 45 s, pompes scapulaires 60 / 30 s, balancés de jambe 90 / 45 s.
- **Durées estimées par zone,** des deux tiers du critère au critère : abdos 27 à 31 min, hanches 19 à 22, poussée 22 à 25.
- **Limite connue :** tant que la pompe n'est pas franchie, trois progressions de poussée proposent le même exercice.

## Questions
- 2026-12-30 — Jonas a aussi des poignées (pompes, L-sit). Le matériel requis est inscrit sur chaque exercice (`equipment`) ; le réglage et le filtre sont dans t19
- 2026-12-30 — quel matériel a Jonas : barre de traction, barres parallèles, cales ? Jonas : une barre de traction et des cales

## Review
- `/simplify` pas lancé
- [ ] tree.json · 6/10 · les critères estimés (`estimated`) sont à ajuster à l'usage ; les cercles de poignets n'ont aucune source

## Log
- 2026-12-30 — créé depuis l'idéation avec Jonas sur la session complète
- 2026-12-30 — pris en session. Matériel : barre de traction et cales, donc pas de dips aux barres parallèles
- 2026-12-30 — liste validée par Jonas
- 2026-12-30 — `equipment` ajouté au format des exercices, à la demande de Jonas
- 2026-12-30 — intégré sur `main` par avance rapide (`e07d7af`), après rebase sans conflit. check, lint, 596 tests, api:check, catalog:check et 65 e2e verts. Aucune migration
