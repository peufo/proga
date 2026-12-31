# Proga — web (`apps/web`)

App SvelteKit full-stack (Bun, TypeScript strict) qui expose aussi une API REST versionnée. Voir le [README racine](../../README.md) pour la vue d'ensemble.

Les commandes ci-dessous se lancent depuis `apps/web` (les plus courantes existent aussi à la racine).

**Stack** : SvelteKit 3 · PostgreSQL + Prisma 7 · Better Auth (email/mot de passe + `bearer`) · Hono + `@hono/zod-openapi` · Vitest · Playwright.

## Structure

```
prisma/
  schema.prisma          schéma unique : modèles d'auth + modèles métier
  migrations/            migrations SQL (commitées)
prisma.config.ts         config de la CLI Prisma (URL de la base, chemins)
src/env.ts               variables d'environnement déclarées pour SvelteKit
src/hooks.server.ts      Better Auth : sert /api/auth/*, met la session dans event.locals
src/lib/server/
  domain/                logique métier en TS pur (aucun import SvelteKit ni Hono)
  catalog/               banque d'exercices et arbre : schémas, règles, et le catalogue de l'app
  db/                    singleton PrismaClient ; generated/ = client généré (ignoré par git)
  auth-config.ts         options Better Auth partagées (plugin bearer)
  auth.ts                instance Better Auth de l'app (+ sveltekitCookies)
  web/                   gardes, services et schémas des pages
  testing/               outils de test et de bac à sable (base jetable, seed) ; interdit en prod
  api/                   app Hono (basePath /api)
    index.ts             OpenAPI, doc, gestion d'erreurs, montage de /v1
    auth-docs.ts         endpoints Better Auth documentés dans le contrat (pour les clients mobiles)
    middleware/          requireAuth (cookie ou Bearer)
    v1/                  routes versionnées + schémas Zod
scripts/export-openapi.ts  export du contrat vers packages/api-contract/openapi.json
scripts/check-catalog.ts   contrôle de la banque et de l'arbre, aussi lancé avant le build
scripts/sandbox.ts         bac à sable : reset, seed, serveur de dev sur la base proga_sandbox
scripts/release-check.ts   essai de l'image et de compose.prod.yml sur une base vide
scripts/deploy.ts          mise en ligne par l'API de Dokploy, lancée par la CI (doc/deployment.md)
src/routes/
  api/health/            état de la base et commit, sans connexion (hors contrat)
  api/[...path]/         délègue toutes les méthodes HTTP à l'app Hono
  (auth)/                /login, /register
  (app)/                 pages authentifiées (accueil, /settings)
```

**Règle** : les `load` / remote functions et les routes API sont de fines couches (validation → appel `domain/` → sérialisation). Toute logique métier vit dans `domain/`. Les services reçoivent le client Prisma en paramètre (`createAccountsService(db)`), ce qui les rend testables.

### Banque d'exercices et arbre

`exercises/<id>/exercise.json`, `exercises/<id>/movement.json` et `thumbnail.json` (facultatifs, toujours ensemble), `tree.json` et `warm-up.json` sont à la racine du dépôt. Vite les embarque au build : rien n'est lu sur le disque en production.

- Format : `src/lib/server/catalog/schema.ts`. `bun run catalog:check` le contrôle (`catalog/files.ts`), avec les liens de l'arbre.
- `catalog/index.ts` (le catalogue de l'app) a besoin de Vite : il est réservé à la couche web par ESLint. Le domaine reçoit un `Catalog` en paramètre, et ses tests en fabriquent un avec `buildCatalog`.
- `movementUrl` est l'adresse d'un fichier statique, lisible sans connexion.
- En dev, un nouveau dossier d'exercice peut n'apparaître qu'après un redémarrage.

### Conventions du schéma (pensées pour une future synchro hors ligne)

- `id String @id @default(uuid(7)) @db.Uuid` : UUID v7 généré côté serveur, mais un id fourni par le client est accepté.
- `createdAt`, `updatedAt @updatedAt`, suppression logique via `deletedAt`.
- Tables et colonnes en snake_case via `@@map` / `@map`.
- Mutations idempotentes : un `POST` rejoué avec le même `id` renvoie l'existant (200), `PUT /{id}` crée ou remplace, `DELETE` réussit aussi sur une ressource déjà supprimée.

## Démarrage

```sh
cp .env.example .env        # puis renseigner BETTER_AUTH_SECRET (openssl rand -base64 32)
bun install                 # lance aussi `prisma generate`
bun run db:start            # Postgres dans Docker (compose.yaml à la racine), port 5434
bun run db:migrate          # applique les migrations et régénère le client
bun run dev
```

## Commandes

| Commande                                      | Rôle                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------------- |
| `bun run dev`                                 | serveur de dev                                                            |
| `bun run db:start`                            | démarre Postgres (Docker)                                                 |
| `bun run db:migrate -- --name <nom>`          | crée/applique une migration après modification du schéma, puis `generate` |
| `bun run db:deploy`                           | applique les migrations (CI / prod)                                       |
| `bun run start`                               | prod : `prisma migrate deploy`, puis le serveur adapter-node (`build/`)   |
| `bun run db:generate`                         | régénère le client Prisma                                                 |
| `bun run db:reset`                            | recrée la base de dev                                                     |
| `bun run db:studio`                           | Prisma Studio                                                             |
| `bun run auth:schema`                         | régénère les modèles d'auth dans `schema.prisma` (CLI Better Auth)        |
| `bun run sandbox`                             | `sandbox:reset`, puis l'app sur le port 5474 branchée sur `proga_sandbox` |
| `bun run sandbox:reset`                       | recrée la base `proga_sandbox` (migrations) et charge la seed             |
| `bun run sandbox:seed`                        | recharge seulement la seed du bac à sable                                 |
| `bun run test:unit -- --run`                  | tests Vitest                                                              |
| `bun run test:unit -- --run --project server` | tests serveur uniquement (services du domaine)                            |
| `bun run check` / `bun run lint`              | vérification des types / lint                                             |
| `bun run catalog:check`                       | contrôle la banque et l'arbre, liste les points de départ                 |
| `bun run api:export`                          | exporte le contrat OpenAPI vers `packages/api-contract/openapi.json`      |
| `bun run api:check`                           | échoue si le contrat versionné n'est plus à jour (à lancer en CI)         |

> **`auth:schema`** réécrit les modèles d'auth avec les conventions de Better Auth (camelCase, `gen_random_uuid()`). Après l'avoir lancé, il faut remettre les `@map` / `@@map` en snake_case et `@default(uuid(7))`, ainsi que les relations de `User` vers les modèles métier (voir le diff), puis lancer `db:migrate`.

Les tests du domaine tournent contre une vraie base PostgreSQL (`DATABASE_URL_TEST`) : la base est créée si besoin et les migrations y sont appliquées automatiquement (`vitest.global-setup.ts`). Chaque spec obtient son client par `useTestDatabase()` (`src/lib/server/testing/db.ts`), qui vide toutes les tables avant chaque test.

### Bac à sable

`bun run sandbox` lance l'app sur [localhost:5474](http://localhost:5474) avec une base dédiée, `proga_sandbox` (`DATABASE_URL_SANDBOX`), recréée à chaque lancement. La base de dev et le `.env` ne sont pas touchés.

- Compte : `sandbox@proga.local` / `sandbox-proga`.
- Seed (`src/lib/server/testing/seed.ts`) : ce compte, trois semaines de résultats finissant hier, et un objectif.
- Garde-fou : la remise à zéro et la seed refusent toute base autre que `proga_sandbox` ou `proga_test` (et leurs variantes de worktree `_wt_<slug>`), ainsi que `DATABASE_URL`.

## API

- Base : `/api/v1`
- Spécification OpenAPI 3.1 : [`/api/openapi.json`](http://localhost:5473/api/openapi.json)
- Documentation interactive (Scalar) : [`/api/docs`](http://localhost:5473/api/docs)
- Authentification : cookie de session (web) **ou** `Authorization: Bearer <token>` (mobile).
- Erreurs : `{ "error": "unauthorized" | "not_found" | "conflict" | "validation_error", ... }` avec 401 / 404 / 409 / 422.

### Appeler l'API avec un token bearer

Les routes d'auth de Better Auth sont sous `/api/auth/*`. Le token de session est renvoyé dans le header `set-auth-token` :

```sh
BASE=http://localhost:5473

# Inscription (une fois : le premier compte ferme l'inscription)
curl -X POST $BASE/api/auth/sign-up/email -H 'content-type: application/json' -H "origin: $BASE" \
  -d '{"name":"Ada","email":"ada@example.com","password":"motdepasse123"}'

# Connexion → récupérer le token
TOKEN=$(curl -si -X POST $BASE/api/auth/sign-in/email -H 'content-type: application/json' -H "origin: $BASE" \
  -d '{"email":"ada@example.com","password":"motdepasse123"}' \
  | grep -i '^set-auth-token:' | cut -d' ' -f2 | tr -d '\r')

# Utiliser le token
curl $BASE/api/v1/me -H "Authorization: Bearer $TOKEN"
```

Côté mobile : stocker le token dans le Keychain et l'envoyer dans le header `Authorization` à chaque requête.
