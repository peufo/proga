---
docs_dir: doc/
test_command: bun run check && bun run lint && bun run test && bun run api:check && bun run catalog:check
integration_branch: main
max_parallel: 2
auto_review: [/simplify]
review: per-ticket
---

## Plan required when

- le ticket touche `schema.prisma` ou une migration ;
- le ticket modifie le contrat OpenAPI (route ou schéma Zod exposé) ;
- le ticket touche l'auth ou les droits d'accès (session, inscription, `guards.ts`) ;
- le ticket touche les outils qui créent, vident ou suppriment des bases (`apps/web/src/lib/server/testing/`, `apps/web/scripts/{sandbox,worktree,e2e}.ts`) ;
- le ticket touche la CI, le Dockerfile ou `compose.yaml` ;
- le ticket touchera probablement plus de 5 fichiers.

## Review required when

- le ticket touche l'auth ou les droits d'accès (session, inscription, `guards.ts`) ;
- le ticket touche une migration ;
- le ticket touche les outils qui créent, vident ou suppriment des bases (`apps/web/src/lib/server/testing/`, `apps/web/scripts/{sandbox,worktree,e2e}.ts`) ;
- le ticket touche la CI, le Dockerfile ou `compose.yaml` ;
- le diff supprime ou transforme des données existantes.

## Ask before

## No need to ask

- enchaîner les tickets `ready` bien définis dès que les zones et `max_parallel` le permettent.
- en relecture guidée, cocher sans les présenter les points évidents (comportement attendu, sans risque ni choix à faire). Ne présenter que ceux qui demandent un vrai avis.
- intégrer un ticket dès sa relecture terminée, sans demander. Ne déranger le développeur que pour un conflit de logique métier (deux intentions qui se contredisent), pas pour un conflit textuel.
- reprendre le même ouvrier, sans demander, dès qu'une limite d'usage qui l'avait coupé est réinitialisée.

## Notes

- **Parallélisme :** chaque worktree a ses propres bases (`proga_test_wt_<slug>`, `proga_sandbox_wt_<slug>`) et ses ports (5483, 5493…), écrits par `bun run worktree:setup`. Restent partagés : la base de dev (`db:migrate`), Postgres 5434 et la stack Docker (3100). Après chaque suppression de worktree, le chef lance `bun run worktree:prune` dans le checkout principal. `worktree:setup` choisit son port sans verrou : ne pas le lancer dans deux worktrees au même instant.
- **Conventions de git, des worktrees et de l'intégration :** voir `CLAUDE.md`.
- **Tickets clos :** un ticket `done` est toujours commité : le nettoyage (worktree, prune) se fait avant le commit de clôture, et toute ligne ajoutée plus tard à son journal est commitée aussitôt.
