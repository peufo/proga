# Proga

Progresser au poids du corps : une banque d'exercices, et un arbre qui mène aux figures. Voir la [vision](doc/vision.md).

```
apps/
  web/                SvelteKit + Prisma + Better Auth + API Hono (/api/v1)      → apps/web/README.md
packages/
  api-contract/       openapi.json exporté par le web, pour les futurs clients (app Swift)
exercises/            la banque : un dossier par exercice (fiche et mouvement)
tree.json             l'arbre : les étapes et leurs liens
warm-up.json          l'échauffement, commun à toutes les sessions
animation/            avatars et outils des mouvements : Blender et Python        → animation/README.md
doc/                  vision, décisions, stories, maquettes, mise en ligne (deployment.md)
compose.yaml          PostgreSQL de dev (port 5434) ; profil `prod` : l'image de prod en local
compose.prod.yml      pile de production (Dokploy) : app, PostgreSQL, domaine
Dockerfile            image de production de l'app web
```

## Démarrage

Il faut [Bun](https://bun.sh) et Docker. Blender 5.3 ne sert que pour `animation/`.

```sh
bun install
cp apps/web/.env.example apps/web/.env   # renseigner BETTER_AUTH_SECRET (openssl rand -base64 32)
bun run db:start && bun run db:migrate
bun run dev                              # http://localhost:5473 (API : /api/docs)
```

Les ports (5434, 5473, 5474, 4473, 3100) sont choisis pour tourner en même temps que Poj.

## Commandes racine

| Commande                            | Rôle                                                         |
| ----------------------------------- | ------------------------------------------------------------ |
| `bun run dev` / `build`             | app web                                                      |
| `bun run check` / `lint` / `test`   | vérifications et tests du web                                |
| `bun run db:start` / `db:migrate`   | Postgres Docker / migrations Prisma                          |
| `bun run stack:up` / `stack:stop`   | image de prod en local (http://localhost:3100, base `proga`) |
| `bun run release:check`             | essaie `compose.prod.yml` et l'image sur une base vide       |
| `bun run sandbox` / `sandbox:reset` | bac à sable : port 5474, base `proga_sandbox` + seed         |
| `bun run catalog:check`             | contrôle la banque et l'arbre, liste les points de départ    |
| `bun run api:export` / `api:check`  | exporte / vérifie le contrat OpenAPI                         |

## Licence

Les avatars (`animation/`), les mouvements et leurs miniatures (`exercises/*/movement.json` et `thumbnail.json`) sont sous CC BY-SA 4.0, avec leurs crédits : [animation/LICENSE.md](animation/LICENSE.md).
