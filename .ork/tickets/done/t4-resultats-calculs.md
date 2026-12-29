---
id: t4
title: "Résultats en base et règles de calcul"
status: done
priority: high
story: doc/story/sport.md
depends_on: [t1]
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [apps/web/prisma, apps/web/src/lib/server/domain, apps/web/src/lib/server/testing, apps/web/src/lib/server/web]
branch: ticket/t4-resultats-calculs
agent:
paused:
created: 2026-12-29
updated: 2026-12-29
---

## Context
La base porte les résultats, les acquis déclarés et l'objectif. Tout le reste se calcule. Voir « Modèle » et « Une session » dans la story, qui donnent chaque règle.

Les données portent leur propriétaire (`doc/decisions.md`). Pas d'API REST pour ces données. La base référence des exercices et des étapes qui vivent dans des fichiers : prévoir le cas d'une référence devenue inconnue sans perdre de données. La règle de dosage elle-même vient avec t7, mais ses champs sont créés ici.

## Done criteria
- [x] Un résultat porte un exercice, une date et ses séries et, s'il vient d'une session, l'objectif du jour, le retour (facile, bien dosé, échec) et si elle était légère.
- [x] On peut créer, modifier et supprimer un résultat, déclarer et retirer un acquis, choisir un seul objectif.
- [x] Franchie, en cours, chemin, courbe et suite de jours sont calculés selon la story, chacun testé avec ses cas limites (propagation, acquis déclaré, tolérance d'un jour, jour en cours).
- [x] Les bornes de la saisie sont définies et testées : date future, valeur nulle, plusieurs résultats le même jour.
- [x] Un exercice retiré ou une étape inconnue ne fait perdre aucun résultat et ne casse aucun calcul.
- [x] Les tests passent.

## Plan
**Idée :** trois tables et des règles pures. Les services lisent la base et passent des données simples aux règles, qui se testent sans base. Rien de calculé n'est enregistré.

1. **`schema.prisma` et une migration `add_results`** (modèles ci-dessous). Migration créée contre la base sandbox du worktree (`DATABASE_URL` surchargée, `migrate dev --create-only`), jamais contre la base de dev.
2. **`domain/time.ts` :** ajouter `addDays(date, n)`, `mondayOf(date)` et la conversion entre `AAAA-MM-JJ` et colonne `DATE`. Hors de ces fonctions, une date de résultat est toujours une chaîne `AAAA-MM-JJ`.
3. **`domain/results/` :** `types.ts`, `limits.ts` (bornes) et `results.service.ts` (créer, modifier, supprimer, lister).
4. **`domain/progress/progress.ts`, pur :** `pathTo`, `stepStates`, `progressCurve`. **`domain/progress/streak.ts`, pur :** `trainingStreak`.
5. **`domain/progress/progress.service.ts` :** objectif, acquis, et une seule lecture d'ensemble, `overview`.
6. **`web/schemas/results.ts` :** schéma Zod de la saisie (date et séries), que t5 et t7 complètent. **`web/services.ts` :** `results` et `progress`, branchés sur le catalogue de l'app, pour que t5, t6 et t7 ne le fassent pas chacun.
7. **Seed :** des résultats et un objectif (voir plus bas). `scripts/sandbox.ts` et `scripts/e2e.ts` ne changent pas.
8. **Docs :** dans la story, les bornes et cas limites retenus remplacent le point « Bornes de la saisie » de « À préciser ». Pour `CLAUDE.md` (la seed ne crée plus seulement un compte), ligne proposée à Jonas, non appliquée.

### Corrections après contre-lecture (font foi sur le reste du plan)
- **Session interrompue :** `feedback` vaut `null` dans `ResultSession`, et veut dire « interrompue ». Aller-retour testé. Pas de changement de schéma.
- **Exercice fait d'un côté à la fois :** une série couvre les deux côtés et vaut le plus faible. Convention écrite dans la story, sans colonne.
- **Rejeu d'un `id` :** supprimé, il reste supprimé et l'appel rend `ConflictError` ; d'un autre compte, erreur sans rien révéler ; deux envois simultanés donnent une seule ligne. Les trois cas testés.
- **Départ de la courbe :** la semaine d'avant le premier gain sur le chemin, pas d'avant le premier résultat quelconque. Sans aucun gain : courbe vide.
- **Objectif du jour (`target`) :** de 1 à 3600, dans `limits.ts`, testé.
- **Seed :** la spec vérifie aussi que `current` n'est pas vide.
- **Borne « aujourd'hui »** du schéma Zod calculée à chaque validation.
- Série à 0 acceptée : « tentée et ratée ». Une série sautée reste absente. Les autres points ◆ sont acceptés.

### Modèles
`prisma validate` passe et le SQL a été généré à blanc, sans base : un type, trois tables, trois index, trois clés étrangères. `User` gagne les relations `results Result[]`, `declaredSteps DeclaredStep[]`, `goal Goal?` : aucune colonne, table `users` inchangée.

```prisma
/// Retour après la dernière série : facile, bien dosé, échec.
enum Feedback {
  easy
  good
  failure

  @@map("feedback")
}

model Result {
  id         String    @id @default(uuid(7)) @db.Uuid
  ownerId    String    @map("owner_id") @db.Uuid
  owner      User      @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  /// Dossier de l'exercice dans la banque : pas de clé étrangère, il peut avoir disparu.
  exerciseId String    @map("exercise_id")
  /// Jour civil, sans heure ni fuseau.
  date       DateTime  @db.Date
  /// Valeur de chaque série, dans l'ordre et dans la mesure de l'exercice.
  sets       Int[]
  /// Objectif du jour par série, si le résultat vient d'une session.
  target     Int?
  feedback   Feedback?
  light      Boolean   @default(false)
  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  deletedAt  DateTime? @map("deleted_at")

  @@index([ownerId, date])
  @@map("results")
}

/// Acquis déclaré. Le retirer pose `deletedAt`, le redéclarer ravive la ligne.
model DeclaredStep {
  id         String    @id @default(uuid(7)) @db.Uuid
  ownerId    String    @map("owner_id") @db.Uuid
  owner      User      @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  stepId     String    @map("step_id")
  declaredOn DateTime  @map("declared_on") @db.Date
  createdAt  DateTime  @default(now()) @map("created_at")
  updatedAt  DateTime  @updatedAt @map("updated_at")
  deletedAt  DateTime? @map("deleted_at")

  @@unique([ownerId, stepId])
  @@map("declared_steps")
}

/// Objectif : une ligne par compte, remplacée sur place, donc sans `deletedAt`.
model Goal {
  id        String   @id @default(uuid(7)) @db.Uuid
  ownerId   String   @unique @map("owner_id") @db.Uuid
  owner     User     @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  stepId    String   @map("step_id")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("goals")
}
```

**Coûteux à défaire, une fois de vrais résultats saisis :**
- *Date sans heure :* l'heure de l'entraînement ne se retrouvera pas ; `created_at` garde celle de la saisie. · 9/10
- *Valeurs entières, sans unité :* l'unité vient de l'exercice, dont la mesure ne change plus. Pas de demi-seconde, comme les critères de l'arbre. · 9/10
- *Séries dans un tableau d'entiers, pas une table :* elles se lisent et s'écrivent toujours ensemble. Une note ou un poids par série demanderait une migration, faisable sans perte. · 8/10
- *Pas d'historique des objectifs ni des déclarations d'acquis :* rien dans la story ne s'en sert. · 8/10
- *Facile à défaire :* la migration n'ajoute que des tables, sans toucher aux données existantes.

### Signatures
```ts
// domain/results
interface ResultSession { target: number; feedback: 'easy' | 'good' | 'failure'; light: boolean }
interface ResultInput { id?: string; exerciseId: string; date: string; sets: number[]; session?: ResultSession }
type ResultChanges = Pick<ResultInput, 'date' | 'sets' | 'session'>; // session absente : inchangée
interface Result { id: string; exerciseId: string; date: string; sets: number[]; session: ResultSession | null; createdAt: Date }

createResultsService(db, catalog): {
  list(ownerId, filter?: { exerciseId?: string }): Promise<Result[]>; // date, puis saisie, la plus récente d'abord
  create(ownerId, input: ResultInput): Promise<Result>;               // même id rejoué : rend l'existant
  update(ownerId, id, changes: ResultChanges): Promise<Result>;
  remove(ownerId, id): Promise<void>;                                 // réussit même si déjà supprimé
}

// domain/progress
interface StepState {
  status: 'passed' | 'current' | 'later';
  best: number;              // meilleure série de l'exercice, 0 sans résultat
  progress: number;          // 0 à 1
  declaredOn: string | null; // non nul : on peut retirer l'acquis
}
interface Progress {
  goal: Step | null;
  path: Step[];                    // chaque étape après celles qu'elle demande ; vide sans objectif
  current: Step[];                 // étapes en cours du chemin
  states: Map<string, StepState>;  // tout l'arbre
  curve: { week: string; value: number }[]; // lundi de la semaine ; maximum : path.length
  streak: number;
}

createProgressService(db, catalog): {
  overview(ownerId, now?: Date): Promise<Progress>;
  chooseGoal(ownerId, stepId): Promise<void>;
  declareStep(ownerId, stepId, now?: Date): Promise<void>;
  retractStep(ownerId, stepId): Promise<void>;
}
```
- **t5 :** `results.*`. **t6 :** `overview` (`states`, `goal`), `chooseGoal`, `declareStep`, `retractStep`. **t8 :** `overview`.
- **t7 :** `overview().current`, `results.list` (dernier objectif, dernier retour), puis `results.create` avec `session`. La série « pour se situer » s'enregistre sans `session`, faute d'objectif du jour. La base accepte aussi un objectif sans retour, si t7 en a besoin pour une session interrompue.

### Cas limites
Ceux marqués ◆ ne sont pas dans la story et se voient à l'écran.

**Saisie**
- **Jour civil :** celui de Zurich (`TIME_ZONE`), même en voyage.
- **Date future :** refusée, par rapport au jour de Zurich. Aujourd'hui et le passé sont admis.
- ◆ **Date la plus ancienne : 2000-01-01.** Sinon une année mal tapée (« 0202 », que le format accepte) donne une courbe de 95 000 semaines. · 8/10
- ◆ **Une série à 0 est acceptée :** elle dit « tentée et ratée », ce que la session doit pouvoir noter. Elle ne franchit rien, mais compte pour la suite de jours (« un jour compte dès qu'une série est notée »). Un champ vide, une valeur négative ou décimale sont refusés. · 7/10
- ◆ **Plafonds : 3600 par série, 20 séries par résultat**, au moins une. Seulement contre les fautes de frappe. · 8/10
- **Plusieurs résultats le même jour, même du même exercice :** permis et gardés séparément. Le jour compte une fois, la meilleure valeur l'emporte.

**Références inconnues**
- ◆ **Exercice retiré ou inconnu :** les anciens résultats restent listés, modifiables, supprimables, et comptent pour la suite de jours. En noter un nouveau est refusé (`NotFoundError`). · 8/10
- ◆ **Objectif visant une étape disparue :** `goal` vaut `null`, comme sans objectif, donc l'accueil mène à l'arbre. La ligne reste : l'objectif revient si l'étape revient. · 8/10
- **Acquis visant une étape disparue :** ignoré dans les calculs, gardé en base. Les étapes franchies seulement grâce à lui ne le sont plus (déjà dit dans la story). Déclarer ou viser une étape inconnue : `NotFoundError`.
- **Résultat ou acquis d'un autre compte :** `NotFoundError`, comme s'il n'existait pas.

**Franchie, acquis**
- **Étape franchie par propagation :** aucune date enregistrée ni rendue, car aucun écran n'en demande. Dans la courbe, elle vaut 1 dès la semaine du résultat qui franchit l'étape suivante, ou dès le début si celle-ci est déclarée.
- **Retirer un acquis :** l'étape reste franchie si une série ou une étape suivante la franchit. Déclarer deux fois garde la première date ; redéclarer après un retrait prend la date du jour.
- ◆ **Objectif déjà franchi :** permis. Le chemin est plein et `current` est vide : à t7 et t8 de proposer de choisir la suite. · 8/10

**Courbe**
- **Semaine :** du lundi au dimanche ; le dernier point est la semaine en cours. Une semaine sans résultat répète la valeur précédente.
- ◆ **Départ :** la semaine d'avant le tout premier résultat, quel que soit l'exercice. Ce premier point ne contient que les acquis déclarés : il montre d'où l'on part, et la courbe a deux points dès le premier jour. Un résultat hors du chemin compte pour le départ, car il peut franchir une étape du chemin par propagation. · 7/10
- **Sans objectif ou sans résultat :** courbe vide, même avec des acquis.

**Suite de jours**
- **Jour en cours vide :** la suite garde sa valeur. Elle ne tombe à 0 que si les deux jours précédents, terminés, sont vides aussi.
- **La tolérance se répète :** un jour sur deux ne casse jamais la suite. C'est la règle de la story prise au mot.

### Seed
Oui, elle doit contenir des résultats, sinon t7 et t8 n'ont rien à montrer et leurs e2e devraient d'abord tout saisir.
- **Résultats :** trois semaines finissant hier, dates relatives au jour du lancement, sur `tuck-l-sit`, `l-sit` et `push-up` (identifiants définitifs depuis t1). Avec un jour toléré, un jour léger, un échec, une saisie sans session et deux résultats le même jour.
- **Objectif :** lu dans `tree.json` importé directement (sans `catalog/index.ts`) : l'étape de `l-sit` au critère le plus haut. t3 peut donc changer les étapes sans casser la seed. Aucun acquis déclaré.
- Le premier lancement reste testé à vide : `first-launch` vide la base.

### Vérification
- **Règles :** specs sans base, avec un petit arbre passé à `buildCatalog` : propagation directe, en chaîne et à travers deux exercices, acquis déclaré puis retiré, étape à deux prérequis, même exercice sur deux étapes, courbe qui ne redescend pas, tolérance, changement d'heure et chacun des cas limites. Les cas principaux de la courbe et de la suite ont déjà été essayés dans un prototype jetable.
- **Services :** specs sur la vraie base : aller-retour exact de la date, rejeu du même `id`, modification, suppression, un seul objectif, deux comptes étanches, références inconnues.
- **Bornes :** specs du schéma (demain, aujourd'hui, 30 février, année 0202, 0, -1, 7,5, champ vide, aucune série, 21 séries).
- **Seed :** la spec existante, plus : l'objectif existe dans l'arbre et `overview` rend une courbe et une suite non vides.

### Risques
- **`Date` de Prisma sur une colonne `DATE` :** un décalage d'un jour est l'erreur classique. Une seule conversion, en UTC, et un test d'aller-retour.
- **`bun run auth:schema`** réécrit `User` et peut retirer les trois relations : à remettre, comme les `@map`.
- **t3 en parallèle :** aucun fichier commun. Si t3 retirait `l-sit` de l'arbre, la spec de la seed échouerait.
- **Tout l'historique est relu à chaque `overview` :** quelques milliers de lignes au bout de plusieurs années, acceptable pour un seul compte.
- **Après l'intégration :** `bun run db:migrate` dans le checkout principal, à faire par Jonas.

## Questions

## Review
`/simplify` : 3 corrections appliquées (courbe calculée en un seul passage sur les résultats, spec de la seed branchée sur le vrai catalogue dans `web/seed.spec.ts` au lieu de le reconstruire, conversion de date répétée dans `time.ts`).
`/code-review` : 1 correction appliquée (rejouer un résultat dont l'exercice a été retiré entre-temps rend l'existant, au lieu d'une erreur).

À regarder :
- [x] apps/web/prisma/schema.prisma:94 · 9/10 · forme des résultats en base, coûteuse à changer une fois de vrais résultats saisis : jour sans heure, séries en tableau d'entiers sans unité.
- [x] apps/web/src/lib/server/web/schemas/results.ts:22 · 7/10 · une série à 0 est acceptée, et un résultat qui n'a que des 0 compte comme un jour entraîné : choix validé au plan, visible dans la suite de jours.
- [x] apps/web/src/lib/server/domain/progress/progress.ts:123 · 8/10 · la courbe commence la semaine d'avant le premier gain sur le chemin : changer d'objectif change donc aussi son point de départ.

Remarques de la revue automatique non corrigées :
- [x] apps/web/src/lib/server/testing/seed.ts:48 · 8/10 · l'objectif de la seed est cherché dans `tree.json` au lieu d'être écrit en dur : gardé comme au plan, car t3 peut encore changer les étapes. À simplifier ensuite si on veut.
- [x] apps/web/src/lib/server/testing/test-catalog.ts:3 · 8/10 · fiches d'exemple proches de celles de `catalog.spec.ts` : un champ obligatoire de plus dans le format demandera deux corrections. Non fusionnées, car t3 travaille dans `catalog/`.

## Log
- 2026-12-29 — créé depuis le découpage de la story sport
- 2026-12-29 — délégation de Jonas en conversation (« avancer et commiter en toute autonomie, faire toutes les revues nécessaires »), pour les tickets t1 à t8 : le chef valide le plan après une contre-lecture par `ork:critic`, tranche les questions, fait relire le diff par un agent indépendant si `review: required`, puis intègre sur `main`. Toujours exclus : push, opération forcée, abandon de modifications non commitées
- 2026-12-29 — ouvrier lancé en PLAN MODE (opus, high)
- 2026-12-29 — plan écrit par l'ouvrier, reporté par le chef (écriture refusée à l'ouvrier). Schéma validé et SQL généré à blanc, règles de la courbe et de la suite essayées dans un prototype jetable ; aucune base touchée. À trancher en priorité, à 7/10 : la série à 0 acceptée et le départ de la courbe
- 2026-12-29 — plan validé par le chef (délégation) après contre-lecture : cinq corrections acceptées. EXECUTION MODE
- 2026-12-29 — ouvrier coupé par la limite d'usage, travail non commité intact dans son worktree ; même ouvrier relancé à 20 h 21
- 2026-12-29 — exécuté en deux commits sur `ticket/t4-resultats-calculs` (519dfbe : modèles, migration, services, règles, schémas, story ; 2bfd6ba : seed). `main` n'avait pas bougé : rebase sans effet, aucun conflit.
  - Tests après rebase : `check`, `lint`, `test` (156 passés), `api:check`, `catalog:check` : verts. E2e complètes : 10 sur 10. La base de test migrée correspond au schéma ; `sandbox:reset` passe.
  - Écarts avec le plan : migration écrite par `prisma migrate diff`, sans aucune base ; `targetSchema` ajouté à `web/schemas/results.ts` pour t7 ; test de la seed contre le vrai catalogue placé dans `web/`, à cause de la règle ESLint de t1. Le worktree du plan avait été nettoyé : recréé au même chemin depuis `main`. Base de dev jamais touchée.
  - Après l'intégration, à faire par Jonas dans le checkout principal : `bun install` n'est pas nécessaire, `bun run db:migrate` oui (migration `20261229182720_add_results`, trois tables ajoutées). Avant cela, dans le checkout principal, le client Prisma généré est périmé
- 2026-12-29 — à soumettre à Jonas, non appliqué. Pour `CLAUDE.md` : (1) « Bac à sable » : « La seed (`testing/seed.ts`) crée le compte `sandbox@proga.local` / `sandbox-proga`, trois semaines de résultats finissant hier et un objectif » ; (2) « Base de test », outils de `testing/` : ajouter « `testCatalog` (petit arbre pour tester les règles), `createTestUser` » ; (3) `bun run auth:schema` : « réappliquer aussi les relations de `User` vers les modèles métier ». Rien pour `.ork/config.md`
- 2026-12-29 — relecture indépendante (28 mutations, calculs à la main, trois fuseaux) : à intégrer tel quel. Intégré sur `main` par avance rapide (519dfbe, 2bfd6ba), sans conflit. Trois tests d'étanchéité entre comptes et la seed : confiés à t3. Worktree et branche supprimés. Reste à Jonas : `bun run db:migrate`
