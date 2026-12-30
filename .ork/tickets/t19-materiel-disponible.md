---
id: t19
title: "Matériel disponible : réglage par défaut et ajustement du jour"
status: ready
priority: normal
story: doc/story/sport.md
depends_on: [t15, t16]
plan_required: true
lane:
review: required
model: opus
effort:
zones: [apps/web/prisma, apps/web/src/lib/server/domain/session, apps/web/src/lib/server/domain/settings, apps/web/src/lib/server/web, apps/web/src/routes/(app)/settings, apps/web/src/routes/(app)/session, apps/web/src/routes/(app)/SessionCard.svelte, apps/web/src/routes/(app)/exercises, apps/web/e2e, doc/story/sport.md]
branch:
agent:
paused:
created: 2026-12-30
updated: 2026-12-30
---

## Context
Jonas : « la question du matériel dispo doit être paramétrable pour adapter les sessions. Il faut un paramétrage par défaut, et la possibilité d'ajuster au quotidien car tous les entraînements n'ont pas lieu au même endroit. »

Faits :
- Chaque exercice dit quel matériel convient (`equipment` : `bar`, `blocks`, `handles`, `support`), un seul de la liste suffit (t15).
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

## Questions

## Review

## Log
- 2026-12-30 — créé depuis une demande de Jonas pendant t15
- 2026-12-30 — après l'intégration : Jonas lance `bun run db:migrate` dans le checkout principal
