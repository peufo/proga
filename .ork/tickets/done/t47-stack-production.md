---
id: t47
title: "Production : compose.prod.yml, route de santé et essai de l'image"
status: done
priority: high
story:
depends_on: []
plan_required: false
lane:
review: required
model: opus
effort:
zones: [compose.prod.yml, Dockerfile, package.json, apps/web/src/env.ts, apps/web/src/routes/api/health, apps/web/scripts]
branch: ticket/t47-stack-production
agent: a445ba0e75cc6e6cb
paused:
created: 2026-12-31
updated: 2026-12-31
---

## Context
Première partie de la publication sur https://proga.poj.ch. Le plan est dans t46 (points 2 et 6), validé par Jonas le 2026-12-31 avec des corrections qui l'emportent : `compose.prod.yml` à la racine, pas de dossier `deploy/`, pas de code d'inscription, pas de sauvegarde pour l'instant.

## Done criteria
- [x] `compose.prod.yml`, à la racine, décrit l'app, Postgres et le domaine pour Dokploy (Traefik), sans aucun secret ; il refuse de démarrer si un secret manque.
- [x] `GET /api/health` répond sans connexion : l'état de la base et le commit, ou 503.
- [x] Une commande construit l'image et essaie ce même fichier sur une base vide, en local comme en CI : migrations, santé, données gardées après recréation.
- [x] L'essai ne touche ni la base de dev, ni la stack locale (3100), et nettoie ce qu'il a créé.
- [x] `compose.yaml` et les commandes de développement ne changent pas.
- [x] `CLAUDE.md` décrit la commande.
- [x] Les tests passent

## Plan
Voir `.ork/tickets/t46-publication-dokploy.md`, points 2 et 6, et les corrections dans ses `## Questions`.

## Questions

## Review
**Prouvé par l'essai**, avec la vraie image et le vrai `compose.prod.yml`, sur ce Mac :
- la pile refuse de démarrer si un secret ou la version manque ;
- une base vide reçoit les 6 migrations, puis l'app se déclare saine et annonce le bon commit ;
- un compte créé est retrouvé après recréation des conteneurs ;
- sans la base, l'app répond 503 au lieu de tomber, puis se rétablit seule ;
- après un essai réussi, raté ou interrompu, il ne reste rien, sauf l'image officielle `postgres:18.6`, gardée pour la suite. Les bases de Proga et de Poj n'ont pas été touchées.

**Ne se prouvera qu'en ligne** : l'adresse et le certificat HTTPS (les réglages Traefik suivent le plan, mais aucun Traefik n'a été essayé), l'envoi par Dokploy et le téléchargement de l'image par le serveur.

/simplify : 6 corrections appliquées (délai de santé simplifié, variables, image et adresse lues dans le fichier Compose, contrôles de santé moins fréquents).

- [x] compose.prod.yml:40 · 7/10 · Coupure à chaque mise en ligne : l'app est contrôlée toutes les 10 s, donc le site revient environ 10 s après le démarrage. Contrôler plus souvent raccourcit la coupure, mais occupe un peu le serveur en permanence.
- [x] compose.prod.yml:45 · 7/10 · L'adresse et le HTTPS sont décrits dans ce fichier : ne pas ajouter aussi le domaine dans Dokploy. Les noms `web`, `websecure`, `letsencrypt` et `redirect-to-https@file` sont à comparer à ceux du serveur avant la mise en ligne.
- [x] apps/web/src/lib/server/db/health.ts:13 · 7/10 · Remarque de /simplify, non corrigée : si la base se fige sans s'arrêter, seule la route de santé répond à temps, les pages attendent sans limite. Une limite sur toutes les requêtes changerait le comportement de toute l'app : ticket à part si on la veut.
- [x] apps/web/scripts/release-check.ts:172 · 9/10 · Remarque de /simplify, non corrigée : l'essai compte les migrations sans comparer leur contenu. Le contrôle du commit couvre déjà ce risque.

## Log
- 2026-12-31 — créé depuis le plan de t46 ; ouvrier lancé en EXECUTION MODE (opus)
- 2026-12-31 — `compose.prod.yml`, `GET /api/health`, `BUILD_COMMIT` facultatif, `bun run release:check`, docs. Rebasé sur `main` sans conflit, puis commande de tests complète : verte (862 tests). `release:check` : vert (build compris, puis avec `--tag`) ; échec propre sur image absente, mauvais commit et Ctrl-C. Dockerfile et `compose.yaml` inchangés. Rien à faire chez Jonas après l'intégration (pas de migration)
  - Choix : `name: proga-production` dans le fichier, car sans lui un lancement à la main depuis le dossier `proga` reprendrait le projet et le volume de la base de dev. L'essai remplace `dokploy-network` par un réseau à lui et interdit le téléchargement de l'image, sans modifier le fichier
  - **Pour t46**, en CI : construire avec `--build-arg BUILD_COMMIT=<sha complet>`, charger l'image dans Docker (`load: true`) sous `ghcr.io/peufo/proga:<tag>`, puis `bun run release:check --tag <tag>`, et envoyer ensuite cette même image. Ni `bun install` ni `.env` nécessaires, mais il faut Bun, Docker et le dépôt au commit construit (comparé à `git rev-parse HEAD`)
  - **Pour t46**, script : `${IMAGE_TAG:?}` figure exactement une fois ; `sha-…@sha256:…` est accepté par Compose à cette place. `/api/health` renvoie `{"status":"ok","commit":"<sha complet>"}` en 200, ou `{"status":"database_unavailable",…}` en 503. Vérifier que Dokploy passe bien `-p`, qui l'emporte sur `name:`
- 2026-12-31 — validé par Jonas (coupure d'environ 10 s acceptée) ; noms Traefik à comparer au serveur dans t48 ; les deux remarques de la revue auto cochées par le chef. Intégré sur `main` par avance rapide (3a4da4c), sans conflit ; worktree et branche supprimés
