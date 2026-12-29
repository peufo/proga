---
id: t1
title: "Format de la banque d'exercices et de l'arbre"
status: done
priority: high
story: doc/story/sport.md
depends_on: []
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [exercises, tree.json, animation/movements, apps/web/src/lib/server/catalog, apps/web/scripts, apps/web/vite.config.ts, .github/workflows/tests.yml]
branch: ticket/t1-format-banque-arbre
agent:
paused:
created: 2026-12-29
updated: 2026-12-29
---

## Context
La banque d'exercices et l'arbre sont des fichiers versionnés, séparés l'un de l'autre. L'app les lit sans les écrire. Tout le reste de la première version en dépend.

Voir dans la story : « Modèle », « Le dossier d'un exercice », « Une session » (séries, repos et cran de chaque étape) et « À préciser dans les tickets ».

À savoir : l'image de production ne contient aujourd'hui ni `animation/` ni un dossier à la racine. Les mouvements existants sont dans `animation/movements/*.json`, générés depuis `animation/poses.py`. L'emplacement exact des fichiers est à proposer dans le plan. Le ticket t2 travaille en parallèle sur la lecture de l'animation : ne pas toucher à l'avatar ni au lecteur.

## Done criteria
- [x] Un exercice est un dossier avec ses métadonnées validées par un schéma : nom, domaine principal, domaines secondaires, mesure, muscles, points d'attention, sources, mouvement facultatif, et un marqueur pour le retirer sans supprimer son dossier.
- [x] L'arbre est un seul fichier d'étapes : identifiant, exercice, critère, difficulté de 1 à 10, étapes d'avant, séries, repos, cran de progression, sources. Pas d'étape facultative.
- [x] Un script de contrôle refuse les boucles, les références inconnues, les domaines hors liste et les fichiers invalides, et liste les points de départ. Il tourne dans la CI.
- [x] L'app lit la banque et l'arbre en dev, en test et dans l'image de production.
- [x] Un petit jeu d'exemple valide permet de tester ; le vrai contenu vient avec t3.
- [x] Les tests passent.

## Plan
**Idée :** Vite embarque les fichiers dans le serveur au moment du build. Rien à lire sur le disque en production, donc rien à copier dans l'image finale.

1. **Fichiers, à la racine du dépôt :** `exercises/<id>/exercise.json`, `exercises/<id>/movement.json` (facultatif, sa présence suffit) et `tree.json`, à part de la banque. Le nom du dossier est l'identifiant de l'exercice.
2. **`catalog/schema.ts` :** schémas Zod stricts (clé inconnue refusée), dont celui du mouvement (forme et longueurs seulement ; l'anatomie reste à `check.py`). Domaines, dans l'ordre de la grille : `pull`, `core`, `push`, `balance`, `mobility`, `legs`.
3. **`catalog/catalog.ts` :** `buildCatalog(exercices, arbre)`, pur et sans Vite. Il rend `{ exercises, steps }` (deux `Map` par identifiant), ou une seule erreur qui liste tous les problèmes : boucle (avec son trajet), exercice ou étape inconnus, identifiant en double ou mal formé, étape sur un exercice retiré. `startingSteps()` donne les points de départ.
4. **`catalog/index.ts` :** le catalogue de l'app, lu par `import.meta.glob` (exercices) et un import direct (`tree.json`). Chaque exercice y gagne `movementUrl: string | null`, l'adresse d'un fichier statique que t5 charge et passe au lecteur de t2.
5. **Branchements :** `hooks.server.ts` importe le catalogue, donc le serveur refuse de démarrer si la banque est invalide. `vite.config.ts` autorise le serveur de dev à servir `exercises/` (`server.fs.allow`), sinon les mouvements peuvent répondre 403.
6. **`scripts/check-catalog.ts`** (`bun run catalog:check`, à la racine et dans `apps/web`) : lit le disque, appelle `buildCatalog`, valide les mouvements, refuse un dossier sans `exercise.json` ou un fichier imprévu (`movement.py` est admis), puis liste les points de départ. Code 1 au moindre problème. Une étape de plus dans `tests.yml`.
7. **Jeu d'exemple :** trois exercices (`tuck-l-sit`, `l-sit`, et `push-up` hors de l'arbre) et trois étapes, dont deux sur le même exercice. Valeurs marquées comme estimées ; t3 les remplace, identifiants compris, puisqu'aucun résultat ne s'y réfère encore.
8. **Docker : ni le Dockerfile ni `.dockerignore` ne changent.** `COPY . .` prend déjà `exercises/` et `tree.json` à l'étape de build, et l'image finale reçoit `build/`, qui les contient.
9. **Docs :** README racine et `apps/web/README.md`, le point « Emplacement » de la story, et `CLAUDE.md` (deux ou trois lignes, à valider).

### Corrections après contre-lecture (font foi sur les étapes ci-dessus)
- **t1 déplace les trois mouvements** vers `exercises/{l-sit,push-up,handstand}/movement.json` ; `handstand` rejoint le jeu d'exemple. `name` reste le nom Blender, pas l'identifiant de l'exercice.
- **`check.py`** lit le nouvel emplacement, auto-test compris, et échoue s'il ne trouve aucun mouvement. **`export.py`** écrit lui-même les cales (`blocks`). `animation/README.md` à jour.
- **Identifiants d'exercice du jeu d'exemple définitifs** dès maintenant : t3 corrige les valeurs et ajoute, sans renommer. **Identifiants d'étape neutres** (`tuck-l-sit-1`), sans le critère dedans.
- **Les tests de règles** passent leurs propres données à `buildCatalog`, pas la vraie banque.
- **`catalog:check` tourne avant `vite build`** dans le script `build` : une banque invalide arrête le build, pas le démarrage après migration. Pas d'import dans `hooks.server.ts`.
- **Frontière :** `catalog.ts` et `schema.ts` sont purs. `catalog/index.ts` (Vite) ne s'importe que depuis la couche web, jamais depuis `domain/` ni la seed (Bun n'a pas `import.meta.glob`) : règle ESLint. Les services reçoivent le catalogue en paramètre.
- `estimated` n'accepte que des noms de champs existants. Le refus d'un fichier imprévu ignore les fichiers cachés.
- `CLAUDE.md` n'est pas modifié : lignes proposées à Jonas à la fin.

### Format
`exercises/tuck-l-sit/exercise.json` (`measure` : `seconds` ou `reps` ; `"retired": true` pour retirer l'exercice, absent sinon) :

```json
{
	"name": "L-sit groupé",
	"domain": "core",
	"secondaryDomains": ["push"],
	"measure": "seconds",
	"muscles": ["abdominaux", "fléchisseurs de hanche", "triceps"],
	"cues": ["Bras tendus", "Épaules basses"],
	"sources": [{ "title": "Titre de la page", "url": "https://example.com" }],
	"estimated": ["muscles"]
}
```

`tree.json` (`criterion` et `increment` dans la mesure de l'exercice, `rest` en secondes, `requires` vide pour un point de départ ; tous ces nombres sont des entiers) :

```json
{
	"steps": [
		{
			"id": "tuck-l-sit-1",
			"exercise": "tuck-l-sit",
			"criterion": 10,
			"difficulty": 3,
			"requires": [],
			"sets": 4,
			"rest": 90,
			"increment": 1,
			"sources": [],
			"estimated": ["criterion", "difficulty", "sets", "rest", "increment"]
		}
	]
}
```

`estimated` : la liste des champs estimés et non sourcés, que t3 doit signaler. `sources` ne peut être vide que si `estimated` est rempli.

`movement.json` : le JSON actuel (`name`, `fps`, `bones`, `pelvis`, `rotations`), plus `blocks`, facultatif, pour les cales. En mètres, dans le repère de Blender (Z vers le haut), `position` étant le centre. Pour le L-sit, d'après `poses.py` :

```json
"blocks": [
	{ "position": [0.05, 0.25, 0.1], "size": [0.3, 0.15, 0.2] },
	{ "position": [0.05, -0.25, 0.1], "size": [0.3, 0.15, 0.2] }
]
```

Dans le mouvement et pas dans `exercise.json`, car la place des cales dépend de celle des mains. `export.py` doit les écrire lui-même : un ajout à la main disparaîtrait au prochain export. · confidence: 9/10

### Vérification
- **Schémas et règles :** un test par refus (boucle, références, domaine, identifiants, exercice retiré, clé inconnue, cale mal formée) et un catalogue valide. Une spec charge `catalog/index.ts` : elle échoue si la vraie banque est invalide.
- **Script :** lancé sur le jeu d'exemple, puis avec une boucle et un domaine inconnu introduits à la main : code 1 attendu.
- **Dev et image :** avec une route d'essai et `lsit.json` copié dans `exercises/l-sit/`, non commités. En dev, la route et le mouvement répondent. Pour l'image : `docker build -t proga-t1 .`, puis `docker run --rm -p 3199:3000 … proga-t1 node build` (ni base, ni migration, ni port 3100), et les deux mêmes requêtes.

**Déjà essayé** dans une copie jetable sans `animation/`, mais pas encore avec Docker : types sans erreur ; lecture en dev, sous Vitest, et avec `node build` une fois les fichiers sources retirés ; mouvement du L-sit servi en 5 Ko compressés au lieu de 65 ; serveur qui ne démarre pas si le catalogue lève une erreur.

### Risques
- **Une banque invalide n'arrête pas le build de l'image**, seulement le démarrage, tant qu'aucune page ne l'importe. La CI l'attrape avant.
- **En dev,** un nouveau dossier d'exercice peut n'apparaître qu'après un redémarrage.
- **Les mouvements sont des fichiers statiques, lisibles sans connexion.** Rien de personnel dedans.
- **Déplacement des trois mouvements vers `exercises/<id>/movement.json`, et cales dans `export.py` :** t3 par défaut (zones à étendre à `animation/movements/` et `animation/README.md`, `check.py` à adapter). Si t2 ne s'exécute qu'après l'intégration de t1, mieux vaut que t1 s'en charge.

## Questions

## Review
`/simplify` : 1 correction appliquée (frontière ESLint du catalogue réduite à un seul bloc, qui nomme les dossiers interdits).
`/code-review` : 1 correction appliquée (`mannequins.py` lisait encore l'ancien emplacement des mouvements ; relancé avec Blender sur les trois poses).

À regarder :
- [x] exercises/tuck-l-sit/exercise.json:1 · 8/10 · les quatre identifiants (`tuck-l-sit`, `l-sit`, `push-up`, `handstand`) et leur mesure (secondes, sauf `push-up` en répétitions) ne changeront plus dès qu'un résultat s'y réfère.
- [x] apps/web/src/lib/server/catalog/catalog.ts:96 · 8/10 · une étape sur un exercice retiré est refusée : pour retirer un exercice, il faut d'abord l'enlever de l'arbre.

Remarques de la revue automatique non corrigées :
- [x] apps/web/src/lib/server/catalog/schema.ts:31 · 7/10 · sans source, `estimated` doit seulement être non vide : une étape peut donc oublier d'y citer un champ estimé. Règle du plan validé ; la durcir obligerait à citer tous les champs.
- [x] apps/web/src/lib/server/catalog/schema.ts:92 · 7/10 · rien ne vérifie qu'un mouvement est dans le bon dossier : `name` garde le nom Blender (`lsit`), différent de l'identifiant (`l-sit`), comme décidé à la contre-lecture.
- [x] .github/workflows/tests.yml:51 · 7/10 · la CI ne lance pas `animation/movements/check.py` : un `movement.json` modifié à la main n'y serait contrôlé que sur sa forme. `export.py` le contrôle à chaque export.

## Log
- 2026-12-29 — créé depuis le découpage de la story sport
- 2026-12-29 — ouvrier lancé en PLAN MODE (opus, high)
- 2026-12-29 — délégation de Jonas en conversation (« avancer et commiter en toute autonomie, faire toutes les revues nécessaires »), pour les tickets t1 à t8 : le chef valide le plan après une contre-lecture par `ork:critic`, tranche les questions, fait relire le diff par un agent indépendant si `review: required`, puis intègre sur `main`. Toujours exclus : push, opération forcée, abandon de modifications non commitées
- 2026-12-29 — plan écrit par l'ouvrier, reporté ici par le chef (écriture refusée à l'ouvrier). Approche essayée dans une copie jetable ; aucun fichier du projet modifié. À trancher : qui déplace les mouvements, le champ `estimated`, le refus d'une étape sur un exercice retiré, les lignes de `CLAUDE.md`
- 2026-12-29 — plan validé par le chef (délégation) après contre-lecture : cinq corrections acceptées. EXECUTION MODE
- 2026-12-29 — exécuté en trois commits, rebasé sur `main` (4fa4dfc) sans conflit textuel : mouvements déplacés dans `exercises/` et cales écrites par `export.py`, puis schémas, règles, script, catalogue de l'app et jeu d'exemple, puis page d'essai et specs de t2 branchées sur la banque (copies supprimées, copie de `LICENSE.md` remise à jour).
  - Tests après rebase : `check`, `lint`, `test` (81 passés), `api:check`, `catalog:check` : verts. `check.py` et `--self-test` : verts. E2e `animations` : 5 sur 5.
  - Blender : les trois mouvements réexportés sont identiques aux fichiers versionnés ; seul le L-sit gagne `blocks`.
  - Script essayé avec une boucle, un domaine inconnu, une cale mal formée, un JSON cassé et des fichiers imprévus : code 1 à chaque fois, et `bun run build` s'arrête.
  - Image de production, avant le rebase et avec une route d'essai non commitée : catalogue lu, trois mouvements servis à l'identique (1 à 5 Ko compressés). Après le rebase : build de l'image refait, sans relancer le serveur. Images et conteneur d'essai supprimés.
  - Le worktree de la phase de plan avait disparu : recréé au même chemin, depuis `main`. Une correction de plus que le plan : `mannequins.py`.
  - `CLAUDE.md` non modifié : lignes proposées dans le rapport. Rien à faire après l'intégration (ni migration, ni dépendance)
- 2026-12-29 — à soumettre à Jonas, non appliqué. Pour `CLAUDE.md` : (1) liste du monorepo : « `exercises/` et `tree.json` : la banque d'exercices (un dossier par exercice) et l'arbre, embarqués dans l'app au build » ; (2) Commandes : « `bun run catalog:check` : contrôle la banque et l'arbre, liste les points de départ (lancé aussi avant le build) » ; (3) Couches : « Catalogue (`src/lib/server/catalog/`) : `catalog.ts` et `schema.ts` sont purs. `catalog/index.ts` a besoin de Vite et ne s'importe que depuis la couche web (règle ESLint) ; le domaine reçoit un `Catalog` en paramètre » ; (4) Vérifications : « `animation/` ou `exercises/*/movement.json` : `python3 animation/movements/check.py` ». Pour `.ork/config.md` : `&& bun run catalog:check` dans `test_command`
- 2026-12-29 — relecture indépendante du diff lancée par le chef (`review: required`)
- 2026-12-29 — relecture indépendante : à intégrer tel quel. Intégré sur `main` par avance rapide (78b3fdc, 06d6f42, bfe9537), sans conflit. Remarques reportées : contrôles à durcir dans t3, preuve par e2e dans t5. Worktree et branche supprimés
