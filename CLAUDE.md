# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Monorepo contenant :

- `apps/web` : SvelteKit 3, qui porte aussi l'API REST ;
- `packages/api-contract/openapi.json` : le contrat versionné de cette API, pour une future app Swift ;
- `animation/` : avatars et mouvements des exercices (Blender et Python, hors de l'app), voir `animation/README.md`.

Dans un `exercises/<id>/exercise.json`, `oneSided: true` veut dire que l'exercice se fait d'un côté puis de l'autre. Dans `tree.json`, `requires` cite les étapes obligatoires et `reinforcedBy` celles qui aident sans l'être.

La base technique vient de Poj (`../poj`), une app de flashcards du même auteur. Le sujet et les décisions sont dans `doc/` : `vision.md`, `decisions.md`, `story/sport.md`.

La documentation, les commentaires et les textes affichés sont en français. Tout le reste est en anglais : dossiers, fichiers, identifiants, clés JSON, options de commande.

## Commandes

Depuis la racine (délèguent à `@proga/web` via `bun --filter`) :

```sh
bun run dev                 # démarre Postgres si besoin, puis http://localhost:5473 (docs API : /api/docs)
bun run check               # svelte-check (types)
bun run lint                # prettier --check + eslint
bun run test                # Vitest : projets "client" (navigateur) et "server" (node)
bun run db:start            # Postgres Docker (compose.yaml racine), port 5434
bun run db:migrate          # prisma migrate dev
bun run stack:up            # image de prod en local (profil Compose `prod`), http://localhost:3100
bun run stack:stop          # arrête app et proxy (jamais `docker compose down` : il arrête aussi db)
bun run release:check       # essaie compose.prod.yml sur une base vide avec l'image du dossier (plusieurs minutes)
bun run sandbox             # Postgres si besoin, sandbox:reset, puis l'app sur http://localhost:5474 branchée sur proga_sandbox
bun run sandbox:reset       # recrée proga_sandbox (migrations) et charge la seed
bun run sandbox:seed        # recharge seulement la seed (vide d'abord toutes les tables)
bun run worktree:setup      # dans un worktree : bases et ports propres, écrits dans son apps/web/.env
bun run worktree:prune      # supprime les bases des worktrees disparus et des lancements e2e interrompus
bun run api:export          # régénère packages/api-contract/openapi.json
bun run api:check           # échoue si le contrat versionné est obsolète
```

Depuis `apps/web`, pour un test ciblé :

```sh
bunx vitest --run --project server                                  # tests serveur seulement
bunx vitest --run src/lib/server/domain/time.spec.ts
bunx playwright test --workers=1                                    # e2e (build + preview, plusieurs minutes)
```

- **Base de test :** les tests serveur tournent contre une vraie base PostgreSQL, désignée par `DATABASE_URL_TEST` (`proga_test`, ou `proga_test_wt_<slug>` dans un worktree).
  - `vitest.global-setup.ts` la crée si besoin, y applique les migrations en attente (`migrate deploy` est sauté si tout est à jour), puis transmet l'URL aux tests via `inject('databaseUrl')`.
  - Les specs passent par `src/lib/server/testing/` : `useTestDatabase()` (client Prisma, toutes les tables vidées avant chaque test), `createTestAuth` (Better Auth minimal), `fieldErrors` (messages d'un schéma). Ce dossier est interdit au code de prod (règle ESLint).
  - Le projet `server` tourne un fichier à la fois et sans isolation (`isolate: false`) : pas d'état global ni de `vi.mock` dans les specs serveur.
- **Bac à sable :** base `proga_sandbox` (`DATABASE_URL_SANDBOX`, ou `proga_sandbox_wt_<slug>` dans un worktree), jamais la base de dev. La seed (`testing/seed.ts`) crée le compte `sandbox@proga.local` / `sandbox-proga`. Les outils destructifs refusent toute base autre que `proga_sandbox` / `proga_test`, leurs variantes `_wt_<slug>` et les bases e2e `proga_e2e_<pid>`, ainsi que `DATABASE_URL`.
- **Tests e2e (`apps/web/e2e/*.e2e.ts`) :** chaque lancement de Playwright a sa base jetable `proga_e2e_<pid>` (pid du lanceur), sur le serveur de `DATABASE_URL_TEST`.
  - Playwright démarre le serveur de preview **avant** `globalSetup` : c'est sa commande qui prépare la base (`scripts/e2e.ts prepare` : création, migrations, seed du bac à sable), puis lance build et preview avec cette base en `DATABASE_URL`. `e2e/global-teardown.ts` la supprime à la fin ; celle d'un lancement interrompu part avec `worktree:prune`.
  - Les specs tournent avec JavaScript (le fonctionnement sans JavaScript n'est pas un objectif) : `open()` attend le démarrage de l'app, sinon l'envoi part en rechargeant la page.
  - Le projet Playwright `first-launch` (`e2e/first-launch.e2e.ts`, création du compte) vide la base (`scripts/e2e.ts empty`) : il dépend du projet `app` et passe donc après tous les autres specs. Pour le lancer seul : `--project=first-launch --no-deps`.
- **Projet `client` :** il a besoin du Chromium de Playwright (`bunx playwright install chromium`).

## Architecture web (`apps/web`)

### Couches

`src/lib/server/domain/` contient toute la logique métier. C'est du TS pur :

- aucun import de SvelteKit (`$app/*`) ni de Hono ;
- les imports venant de Prisma sont des imports de **types** uniquement ;
- les services sont des fabriques qui reçoivent le client Prisma (`createAccountsService(db)`). Les tests leur passent leur propre `PrismaClient`.

Les `load`, les remote functions et les handlers Hono sont de fines couches : validation, puis appel au domaine, puis sérialisation. Les erreurs du domaine (`NotFoundError`, `ConflictError`) sont traduites en 404 et 409 par `api.onError`.

### Formulaires (remote functions)

Il n'y a aucune form action : tous les formulaires, auth comprise, sont des remote forms.

- **Où :** un `*.remote.ts` à côté de la page (`form(schéma, fn)`), avec un schéma Zod de `lib/server/web/schemas/`. La fonction lit l'utilisateur et les paramètres par `getRequestEvent()` (`ownerOf`), appelle le service, puis redirige ou renvoie un résultat. Une erreur du domaine devient une erreur du formulaire par `invalid(issue.champ('…') | '…')` ; `fail()` y est interdit. Un formulaire partagé par plusieurs pages vit dans `lib/remote/`.
- **Retour standard :** `SubmitButton` (envoi en cours), `FormIssues` (erreur globale) et `FormSuccess` (succès sans redirection) dans `lib/components/form/` ; `TextField` / `SelectField` avec `field={form.fields.x}` (nom et erreur du champ) dans `lib/ui/`.
- **Typage de bout en bout :** pas d'`any` sur `fields` ni sur `result` ; un résultat se lit en le discriminant (`'x' in result`).
- **JavaScript requis :** pas de repli serveur pour les étapes en deux temps.
- **Envoi :** par défaut, un envoi réussi vide le formulaire et recharge les données de la page. Pour garder la saisie, passer par `form.enhance(async ({ submit }) => { await submit(); })` ; `submit().updates()` évite le rechargement.
- **Plusieurs formulaires du même remote form dans la page :** `form.for(clé)`, une instance par clé.
- **Champs :** tout champ nommé d'un remote form vient de `form.fields.x.as(…)` (ou du `field` de `TextField`), sinon l'envoi échoue côté client (`form_field_unbound`). Un champ hors schéma (identifiant caché pour les gestionnaires de mots de passe) reste sans `name`. Une même instance ne s'attache qu'à un seul `<form>`.
- **Envoi sans formulaire :** une remote `command` est admise quand l'envoi part sans formulaire (fin de série dans `session.remote.ts`). Elle ne peut pas rediriger : sans connexion, elle rend un statut `signed-out`.
- **Lecture :** une remote `query` ne peut pas lire `event.url`. Pas d'`ownerOf` : lire `locals.user` et rediriger vers une adresse fixe.

### Validation (Zod 4)

- **Une seule bibliothèque, une seule forme :** Zod 4 classique, toujours `import * as z from 'zod'`. `import { z }` (qui embarque toutes les locales dans le bundle client), `zod/mini`, les sous-chemins `zod/*` et le `z` de `@hono/zod-openapi` sont refusés par ESLint. L'extension `.openapi()` est chargée par `api/schemas.ts` (`import '@hono/zod-openapi'`).
- **Chaque point d'entrée a son schéma :**
  - formulaires et paramètres des `load` : `src/lib/server/web/schemas/<domaine>.ts` (un `z.object` par formulaire, avec les noms des champs) ;
  - API : les schémas des `createRoute`.
- **Qui valide quoi :** le schéma valide la forme à la frontière (types, champs obligatoires, longueurs, formats, listes). Le domaine ne la revalide pas : il ne garde que les règles qui dépendent de l'état de la base (existence, unicité, version). Les bornes métier restent des constantes du domaine (`PASSWORD_MIN_LENGTH`…), importées par les schémas.
- **Schémas prêts pour les remote functions** (`form(schema, fn)`) : ils lisent l'objet que SvelteKit tire du formulaire. Un champ absent n'y figure pas, un nombre arrive en `number` (champ `n:`), et un booléen doit être optionnel (`z.boolean().default(false)`), car une case non cochée n'est pas envoyée.
- **Messages en français :** chaque règle visible par l'utilisateur porte son message explicite. `hooks.server.ts` règle `z.config(z.locales.fr())` pour les autres (types invalides, API).

### Typage

- **Réglages :** `strict` et `noUncheckedIndexedAccess` dans `apps/web/tsconfig.json` (un accès indexé `t[i]`, `record[clé]` est typé `T | undefined`), et `@typescript-eslint/no-non-null-assertion` en erreur. Les specs suivent les mêmes règles.
- **Garder un accès plutôt que l'affirmer :** déstructuration suivie d'une garde (`const [first] = items; if (!first) …`), `Map.get` testé, `?.` avec un repli explicite dans l'affichage. Dans une spec : `assert.exists(x)` de Vitest, `toMatchObject`.
- **Interdits :** `!` et les casts (`as T`) qui ne servent qu'à faire taire le compilateur ; si l'absence est impossible, une erreur explicite le dit.

### Requêtes et authentification

- **`hooks.server.ts` :**
  - appelle `auth.api.getSession()`, qui accepte un cookie **ou** un `Authorization: Bearer`, grâce au plugin `bearer` ;
  - remplit `event.locals.user` et `event.locals.session` ;
  - `svelteKitHandler` sert `/api/auth/*` (Better Auth) avant le routage.
- **`GET /api/health` :** route SvelteKit à part (`src/routes/api/health/`), sans connexion et hors contrat : état de la base et `BUILD_COMMIT`, ou 503.
- **Le reste de `/api/*` :** `src/routes/api/[...path]/+server.ts` appelle `api.fetch(request, { locals })`.
- **Côté Hono :** le middleware `requireAuth` réutilise `c.env.locals`. Il ne rappelle `getSession` que si ces `locals` sont absents (app montée seule).
- **App Hono :** `api/index.ts` (basePath `/api`), avec les routes versionnées dans `api/v1/`. Toute sous-app se crée avec `createApp()` (`api/factory.ts`), qui partage le `defaultHook` : erreur 422 `validation_error`.

### Contrat OpenAPI

La spec est construite à partir des `createRoute` et des schémas Zod de `@hono/zod-openapi`.

- **`operationId` :** chaque route doit avoir un `operationId` stable. Il deviendra le nom de la méthode dans le client Swift.
- **Schémas plats :** éviter `.extend()` sur un schéma déjà nommé avec `.openapi('X')`. Il est exporté en `allOf`, ce qui donne des types Swift illisibles.
- **Endpoints d'auth :** ceux de Better Auth sont _documentés_ dans `api/auth-docs.ts` (`registerPath`) pour que les clients mobiles les génèrent. Le basePath `/api` est ajouté automatiquement : déclarer `/auth/...`.
- **Export :** `scripts/export-openapi.ts` charge le module de l'API via un serveur Vite en `middlewareMode` (`ssrLoadModule`). C'est nécessaire pour que `$app/*` et `#lib/*` soient résolus.
- **Après toute modification d'une route ou d'un schéma :** `bun run api:export`, puis commiter `openapi.json` avec le changement.

### Pièges SvelteKit 3

- **Versions :** `@sveltejs/kit` et `@sveltejs/adapter-node` sont épinglés en version exacte dans `apps/web/package.json`. Les pièges ci-dessous sont à revérifier à chaque montée de version.
- **Alias `#lib/*` :** il passe par le champ `imports` du package.json. Il ne fait **aucune** résolution d'extension ni d'`index` implicite. Écrire le chemin complet en `.js` : `import { db } from '#lib/server/db/index.js'`. Le `.ts` est refusé à cause de `rewriteRelativeImportExtensions`.
- **Types de hooks :** `Handle` s'importe depuis `@sveltejs/kit/hooks`, pas `@sveltejs/kit`.
- **Variables d'environnement :** elles sont déclarées dans `src/env.ts` (`defineEnvVars`) et lues via `$app/env/private`. `DATABASE_URL_TEST` et `DATABASE_URL_SANDBOX` n'y figurent pas : Vitest et `scripts/sandbox.ts` les lisent via `process.env`.
  - Elles sont validées dès l'analyse des routes de `vite build` : le Dockerfile passe des valeurs factices.
- **CSRF des formulaires :** la vérification du kit refuse tout envoi de formulaire sans `Origin` identique, et n'admet pas d'exception par chemin. Elle ne tourne qu'en production : les tests unitaires (`auth.handler` direct) ne voient pas ce genre de blocage. Un futur serveur OAuth devra la contourner, voir `handleCsrf` dans Poj.
- **adapter-node ne lit pas `ORIGIN` :** il déduit l'URL des requêtes de l'en-tête `Host` et suppose HTTPS (sauf `PROTOCOL_HEADER`). Si elle ne correspond pas à `ORIGIN`, les formulaires répondent 403 et `/api/auth/*` 404.

### Prisma 7 et Better Auth

- **Configuration Prisma :**
  - la CLI lit `prisma.config.ts` (URL de la base), pas le schéma ;
  - le générateur est `prisma-client`, avec sortie dans `src/lib/server/db/generated/` (ignoré par git, produit par `prepare` / `db:generate`) ;
  - le client passe par l'adaptateur `PrismaPg` ;
  - les paquets `prisma`, `@prisma/client` et `@prisma/adapter-pg` sont épinglés en 7.10.1 : la 8 est une version majeure, à monter à part.
  - `prisma` et `dotenv` (lu par `prisma.config.ts`) sont des `dependencies` : l'image de prod lance `prisma migrate deploy` au démarrage, sans les dépendances de dev.
- **Conventions de schéma** (pensées pour une future synchro hors ligne) :
  - `id String @id @default(uuid(7)) @db.Uuid`, et un id fourni par le client est accepté ;
  - `createdAt` et `updatedAt`, avec suppression logique via `deletedAt` ;
  - tables et colonnes en snake_case via `@@map` / `@map` ;
  - mutations idempotentes : un `POST` rejoué avec le même `id` renvoie l'existant, `PUT` crée ou remplace, `DELETE` réussit même si c'est déjà supprimé.
- **`bun run auth:schema` (depuis `apps/web`) :** la CLI Better Auth réécrit les modèles d'auth dans `schema.prisma` avec ses propres conventions. Il faut ensuite réappliquer les `@map`/`@@map` en snake_case et `@default(uuid(7))`, puis lancer `db:migrate`.
- **`auth.ts` :** le plugin `sveltekitCookies` doit rester le dernier du tableau `plugins`.
- **Paquets Better Auth :** `better-auth` et `auth` (la CLI) sont épinglés à la même version exacte.
- **Cookies :** préfixe `proga` (`COOKIE_PREFIX`), car les cookies de `localhost` sont communs à tous les ports : avec le nom par défaut, Poj et Proga se déconnecteraient l'une l'autre.
- **Un seul compte :** `signUpHooks` ferme l'inscription dès que le compte existe.

## Environnement local

- **Base de dev :** Postgres Docker exposé sur **5434** (le 5433 est celui de Poj, le 5432 d'un Postgres natif). Projet Compose `proga`.
- **Ports :** ils découlent tous d'`ORIGIN` (`vite.config.ts`, `playwright.config.ts`, `scripts/sandbox.ts`). Le dev prend le port d'`ORIGIN`, le bac à sable ce port + 1 et le preview ce port − 1000. Le checkout principal garde donc 5473, 5474 et 4473. Un port déjà pris fait échouer le lancement (`strictPort`).
- **Fichier d'environnement :** `apps/web/.env`, modèle dans `apps/web/.env.example`.
- **Déploiement :** https://proga.poj.ch, étapes et retour arrière dans `doc/deployment.md`. Première mise en ligne pas encore faite, aucune sauvegarde de la base.
  - Un push sur `main` lance `.github/workflows/publish.yml` : tests, image essayée puis envoyée sur GHCR, tag `production` déplacé vers elle, mise en ligne demandée à Dokploy (`apps/web/scripts/deploy.ts`). Pousser `main`, c'est donc publier.
  - Dokploy lit `compose.prod.yml` (app, Postgres, domaine Traefik) sur `main`, sans Autodeploy. Ses secrets sont nommés dans son en-tête, jamais écrits.
  - Le dépôt et les journaux de la CI sont publics : `deploy.ts` n'affiche jamais une réponse de Dokploy. Ses tests passent par un faux serveur local : ne jamais le lancer à la main vers le vrai.
  - Workflows : actions épinglées par sha complet, droits minimaux par job, jamais `pull_request_target`.
  - `bun run release:check` construit l'image et essaie ce fichier : secrets exigés, migrations, santé, compte gardé après recréation, 503 sans la base. `--tag <tag>` essaie une image `ghcr.io/peufo/proga:<tag>` déjà présente, qui doit porter le commit courant.
  - Chaque essai a son projet Docker (`proga-check-<id>`), sans port publié, et le supprime à la fin.
  - Les commandes `docker compose -f compose.prod.yml` ne se lancent pas à la main en local.
- **`.env` racine** (modèle `.env.example`) : il ne sert qu'à la stack Docker locale (port 3100).

## Git, worktrees et intégration

- **Branche de travail :** `main`, dans le checkout principal. Le travail long tourne dans des worktrees (`.claude/worktrees/`).
- **Historique linéaire :** on rebase sur `main`, puis on pose par avance rapide. Jamais de commit de merge. Rien n'est poussé sans demande explicite.
- **Commits :**
  - message en anglais, en minuscules, à l'impératif, sans préfixe de scope (`add accounts service`) ;
  - pas de trailer `Co-Authored-By` ;
  - jamais de sorties de build ni d'état d'outils (`build/`, `test-results/`).
- **Préparer un worktree :** `bun install`, puis `bun run worktree:setup`, puis `bun --filter @proga/web db:generate` (le `prepare` de `bun install` échoue sans `.env`).
  - `worktree:setup` copie `apps/web/.env` depuis le checkout principal s'il manque. Il y écrit ensuite les bases du worktree (`proga_test_wt_<slug>`, `proga_sandbox_wt_<slug>`, d'après le nom du dossier) et un `ORIGIN` libre parmi 5483, 5493…, qu'aucun autre worktree n'utilise. On peut le relancer sans risque.
  - 5473, 5474 et 4473 restent réservés au checkout principal. Dans un worktree, Vite, le bac à sable et les tests refusent un `.env` non isolé et renvoient vers `worktree:setup`.
  - Restent partagés : la base de dev (`DATABASE_URL`, donc `db:migrate`), Postgres 5434 et la stack Docker (port 3100, une seule à la fois).
  - Dans un worktree, `bun run dev` écrit donc dans la base de dev : y préférer `bun run sandbox`, et ne jamais lancer `db:reset`, qui la vide.
  - Les cookies de `localhost` sont communs à tous les worktrees : se connecter dans l'un peut déconnecter l'autre.
  - `.claude/launch.json` fige les ports 5473 et 5474, ceux du checkout principal : il ne convient pas à un worktree.
- **Fichiers générés, jamais fusionnés à la main :**
  - `packages/api-contract/openapi.json` : résoudre d'abord les routes et les schémas Zod, prendre n'importe quel côté du JSON, puis `bun run api:export` ;
  - `bun.lock` : composer `package.json`, prendre le lock de `main`, puis `bun install`.
- **Migrations :** si `main` et le worktree ont chacun ajouté une migration, le rebase ne signale aucun conflit. Il faut alors vérifier que l'ordre des horodatages correspond à l'ordre d'application voulu. Un conflit dans `schema.prisma` se compose en gardant les conventions (`@map` snake_case, `uuid(7)`, `deletedAt`).
- **Vérifications supplémentaires selon les zones touchées :**
  - **`animation/`** : `python3 animation/movements/check.py`, et `--self-test` si le contrôle lui-même a changé ;
  - **e2e Playwright** (`e2e/*.e2e.ts`, preview sur le port 4473, ou 4483, 4493… dans un worktree) : seulement si une spec couvre une zone où deux changements de comportement ont été fusionnés. Vérifier d'abord `lsof -i :<port du preview>` : un preview déjà lancé fait échouer Playwright (port occupé). Lancer ensuite `bunx playwright test --workers=1 --reporter=list <spec>` depuis `apps/web`.
- **Chaque checkout a sa base de test**, et chaque test vide les tables. Deux suites lancées en même temps depuis le même checkout produisent des échecs aléatoires : en cas d'échec inexplicable, vérifier `pgrep -fl vitest`. Une migration testée dans un worktree ne reste appliquée qu'à sa propre base.
- **Après la suppression d'un worktree :** lancer `bun run worktree:prune`, depuis n'importe quel checkout. Il supprime les bases `proga_*_wt_*` dont le worktree n'apparaît plus dans `git worktree list`, et les bases `proga_e2e_<pid>` dont le lanceur Playwright ne tourne plus.
- **Après l'intégration d'une migration :** lancer `bun run db:migrate` dans le checkout principal pour la base de dev. C'est à Jonas de le faire.
