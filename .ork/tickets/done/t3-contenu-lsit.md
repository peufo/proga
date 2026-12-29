---
id: t3
title: "Contenu du chemin du L-sit"
status: done
priority: normal
story: doc/story/sport.md
depends_on: [t1]
plan_required: true
lane:
review: required
model: opus
effort: high
zones: [exercises, tree.json, apps/web/scripts/check-catalog.ts, apps/web/src/lib/server/catalog, animation/movements, .github/workflows/tests.yml]
branch: ticket/t3-contenu-lsit
agent:
paused:
created: 2026-12-29
updated: 2026-12-29
---

## Context
Premier vrai contenu : le L-sit et le chemin qui y mène. Les étapes de la maquette `doc/mockups/sport-tree.html` sont fictives. Le contenu vient de sources reformulées, avec leur lien ; ni vidéo téléchargée ni image reprise. Jonas tranche quand les sources se contredisent.

Le plan est la liste des étapes proposées, avec critère, difficulté, dosage et sources, pour que Jonas la corrige avant l'écriture des fichiers.

## Done criteria
- [x] Chaque étape du chemin a ses sources, son critère, sa difficulté, ses séries, son repos et son cran de progression.
- [x] Chaque exercice a ses métadonnées complètes ; ce qui est estimé, et non sourcé, est signalé comme tel.
- [x] La banque contient aussi, hors de l'arbre, les pompes, le handstand et un ou deux exercices de souplesse.
- [x] Les mouvements déjà faits (L-sit, pompe, handstand) sont reliés à leur exercice.
- [x] Contrôles durcis, dans un commit à part : `check.py` et son `--self-test` dans la CI, avec le dossier affiché à côté du nom ; les règles propres à `check-catalog.ts` testées ; sans source, `estimated` cite tous les champs estimables ; un export refusé ne remplace pas le mouvement existant.
- [x] Le script de contrôle passe.
- [ ] Jonas a relu le contenu. (délégué : relu par un agent, relecture de Jonas à faire après coup)

## Plan
**En bref :** 7 étapes, 2 points de départ, 5 exercices dans l'arbre et 4 hors de l'arbre. Valeurs du jeu d'exemple toutes revues, identifiants d'exercice inchangés. Aucune source ne s'appuie sur un essai qui teste ces critères : ce sont des avis de coachs, et la plus détaillée (FitCraft) le dit elle-même.

### Corrections après contre-lecture et vérification des sources (font foi sur le reste du plan)
- **3 séries sur toutes les étapes.** L'entraînement est quotidien, alors que FitCraft compte trois jours par semaine : 4 séries par jour feraient jusqu'à deux fois son volume.
- **Points d'attention :** « Mains sur des cales ou barres basses stables » en premier pour les quatre exercices d'appui ; « Talons en appui léger, juste assez pour tenir » au lieu de « sans appuyer » ; « Douleur au poignet, au coude ou à l'épaule : arrêter » pour les exercices en appui sur les mains ; une jambe : poser les pieds et souffler entre les deux, changer de jambe de départ à chaque série ; handstand : comment sortir, ou s'aider d'un mur ; étirement de hanche : fessier serré, sans cambrer. Ce qui n'est pas sourcé est marqué estimé.
- **Sources :** `l-sit-3` repose sur Fitness Volt et Antranik (30 s n'est qu'un objectif chez FitCraft). Ne citer de Steven Low que ce qui a réellement été lu. Les étapes citent toutes `difficulty` dans `estimated`.
- **`export.py` :** un mouvement refusé s'écrit dans le dossier temporaire du système, pas dans `exercises/`, où il ferait échouer le build.
- **Contrôle ajouté :** une étape qui en demande une autre du même exercice a un critère plus haut.
- Critères gardés : groupé 20 s, une jambe 10 s. Pas d'essai manuel des refus déjà couverts par les specs.

### Le chemin vers le L-sit
Tenues en secondes, sur cales ou barres basses. « Séries × repos » : repos en secondes. Toutes les difficultés sont **estimées**.

| Étape | Exercice | Après | Critère | Diff. | Séries × repos | Cran | Sources |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `foot-supported-l-sit-1` | L-sit, talons au sol (`foot-supported-l-sit`, nouveau) | départ | 30 s | 1 | 4 × 60 | 2 s | critère A, D (B : 30 s aussi, mais pieds décollés) ; séries A ; repos A ; cran A |
| `seated-leg-lift-1` | Levées de jambe assis (`seated-leg-lift`, nouveau) | départ | 10 rép., jambe la plus faible | 2 | 3 × 60 | 1 rép. | critère et séries A (comptés par jambe) ; repos et cran **estimés** |
| `tuck-l-sit-1` | L-sit groupé (`tuck-l-sit`) | `foot-supported-l-sit-1` | 20 s | 3 | 4 × 60 | 1 s | ordre A, B, C ; critère A, B ; séries A, E ; repos A ; cran A |
| `one-leg-l-sit-1` | L-sit, une jambe tendue (`one-leg-l-sit`, nouveau) | `tuck-l-sit-1`, `seated-leg-lift-1` | 10 s, jambe la plus faible | 4 | 3 × 90 | 1 s | ordre A, B, F ; critère A, B ; séries A (6 tenues, soit 3 par jambe) ; repos A ; cran A |
| `l-sit-1` | L-sit (`l-sit`) | `one-leg-l-sit-1` | 10 s | 5 | 4 × 90 | 1 s | ordre A, B, F ; critère A, B ; séries A ; repos A ; cran A |
| `l-sit-2` | L-sit | `l-sit-1` | 20 s | 6 | 4 × 90 | 1 s | critère A ; séries A, E ; repos A ; cran A |
| `l-sit-3` | L-sit | `l-sit-2` | 30 s | 7 | 4 × 120 | 1 s | critère A, B, C ; séries E ; repos A ; cran A |

**Un côté à la fois** (convention du chef) : une série couvre les deux côtés et vaut le plus faible. 10 s d'un côté et 6 s de l'autre valent 6. Ce que cela change :
- *Critère :* c'est la jambe la plus faible qui doit l'atteindre. A et B comptent déjà ainsi (« par jambe », « côté le plus faible »).
- *Séries :* une série à une jambe fait deux tenues, avec les bras en appui les deux fois. 3 séries donnent les 6 tenues de A ; 4 en feraient 8. Les levées de jambe restent à 3 séries, que A compte déjà par jambe.
- *Repos :* seulement après les deux côtés. 90 s à une jambe, le haut de la fourchette de A (60 à 90 s), car l'effort est double.

**Sources, toutes lues :**
- **A** [FitCraft, L Sit](https://getfitcraft.com/guides/l-sit) (D. Angelino) : étapes, tests d'entrée, séries, repos. Se dit « estimation de coach ».
- **B** [Fitness Volt, L-Sit](https://fitnessvolt.com/l-sit-exercise-guide/) : un seuil par étape, en une seule tenue.
- **C** [Antranik, Floor L-sit](https://antranik.org/l-sit-tutorial/).
- **D** [Experience Life, How to Do the L-Sit](https://experiencelife.lifetime.life/article/how-to-do-the-l-sit/).
- **E** [Steven Low, tableau des tenues](https://stevenlow.org/prilepin-tables-for-bodyweight-strength-isometric-and-eccentric-exercises/) (*Overcoming Gravity*, 2e éd.) : meilleure tenue 10 s → 5 × 7 s ; 20 s → 4 × 14 s ; 30 s → 3 × 20 s.
- **F** [CrossFit, guide du cours de gymnastique, p. 35 du PDF](https://assets.crossfit.com/pdfs/seminars/SMERefs/Gymnastics/GymnasticsCourse_SeminarGuide.pdf) : groupé, une jambe, puis deux. Ordre seulement.

Non lus, donc non cités : GMB et le wiki r/bodyweightfitness (accès refusé), l'article du CrossFit Journal, le livre de Low.

### Où les sources se contredisent, et ce que je propose
1. **Critère.** A demande trois séries (3 × 20 s groupé, 3 × 10 s ensuite), B une seule, C une minute à chaque étape. La story veut une seule bonne série : je garde les durées de A, en une fois.
   - *Groupé, 20 s :* A laisse essayer une jambe dès 15 s, B attend 30 s. D'après E, 3 × 20 s correspond à une meilleure tenue de 30 s : 20 s en une fois est donc plus facile que A. Choisi pour ne pas bloquer trop longtemps. · confidence: 6/10 (sinon 30 s)
   - *Une jambe, 10 s :* B se contente de 5 s, mais A ajoute ensuite une étape à genoux mi-tendus, que je saute. 10 s compense, et c'est la durée que A demande par jambe. · confidence: 6/10 (sinon 5 s)
2. **Repos.** A : 60 s à 2 min. Low : [3 à 7 min](https://stevenlow.org/the-fundamentals-of-bodyweight-strength-training/) pour la force. Je suis A, seule source propre au L-sit et compatible avec une session courte. · confidence: 7/10
3. **S'entraîner chaque jour.** A le déconseille : trois jours par semaine, pour laisser récupérer poignets, coudes et hanches, levées de jambe et étirements restant possibles les autres jours. C cumule au contraire 60 s par jour. La décision de Jonas ne change pas, mais je prends le bas de la fourchette de A (4 à 6 séries). Avec 4 séries tous les jours, on fait 28 tenues par semaine (42 à une jambe, en 3 séries) contre 15 à 18 environ chez A : les jours légers comptent vraiment. · confidence: 6/10 (sinon 3 séries, et 2 à une jambe)

**Étapes écartées :** pied levé en alternance et genoux mi-tendus (A, C), pour rester court ; levée des deux jambes ensemble, que personne ne donne comme prérequis ; L-sit au sol, plus dur, à ajouter après si besoin.

### La progression est-elle réaliste ?
Départ supposé aux deux tiers de la meilleure tenue (A et E), un cran par session « bien dosé ».

| Étape | Meilleure tenue au départ (supposée) | Objectif de départ | Sessions jusqu'à un objectif de 2/3 du critère | Sessions jusqu'à un objectif égal au critère |
| --- | --- | --- | --- | --- |
| Talons au sol | 15 s | 10 s | 5 | 10 |
| Levées de jambe | 6 rép. | 4 rép. | 3 | 6 |
| Groupé | 8 s | 5 s | 8 | 15 |
| Une jambe ; L-sit 10 s | 5 s | 3 s | 4 | 7 |
| L-sit 20 s | 10 s | 7 s | 6 | 13 |
| L-sit 30 s | 20 s | 13 s | 7 | 17 |

C'est un minimum : un échec ne fait pas monter l'objectif. A compte 1 à 4 semaines pour le groupé, 2 à 5 pour une jambe, 3 à 8 pour le L-sit, à trois séances par semaine. Le cran de 1 s reste donc prudent ; 2 s dépasserait la moitié d'un objectif de 3 s.

**À transmettre à t7 :**
- Avec des séries sous le maximum, on n'atteint le critère que tard (dernière colonne), sauf si l'app propose un essai au critère quand l'objectif arrive aux deux tiers. A teste la meilleure tenue toutes les deux semaines.
- Part de la première série pour le premier objectif : deux tiers (A ; E : environ 60 à 70 %).
- Au plus 2 étapes sont en cours, puis une seule à partir de `one-leg-l-sit-1`. Le critère de t7 (« deux ou trois étapes ») n'est pas tenable sur ce chemin.
- Jour léger avec 3 séries (levées de jambe, une jambe) : arrondi à fixer (2 proposé).
- Exercices faits d'un côté à la fois : `one-leg-l-sit`, `seated-leg-lift` et `hip-flexor-stretch`. Le minuteur de repos ne part qu'après les deux côtés. Rien dans les données ne les signale, seuls leurs points d'attention le disent.

### Fiches de la banque
« Muscles estimés » : la source décrit le L-sit complet, pas la variante.

| Exercice | Domaines, mesure | Muscles | Points d'attention | Sources |
| --- | --- | --- | --- | --- |
| `foot-supported-l-sit` | gainage, poussée ; s | triceps, bas des trapèzes, abdominaux (estimés) | Coudes verrouillés · Épaules basses, loin des oreilles · Bassin décollé, talons posés sans appuyer | A, D |
| `seated-leg-lift` | gainage, souplesse ; rép. | fléchisseurs de hanche, abdominaux | Dos droit, jambes tendues, mains au sol à côté des cuisses · Lever un talon de quelques centimètres, marquer un arrêt · Une série : une jambe puis l'autre, sans repos ; noter la plus faible | A, [Gymnastic Bodies](https://www.gymnasticbodies.com/exercises/seated-pike-lift) (muscles, d'après la version à deux jambes) |
| `tuck-l-sit` | inchangés | fléchisseurs de hanche, abdominaux, triceps (estimés) | Coudes verrouillés · Épaules basses, loin des oreilles · Genoux vers la poitrine, pieds décollés | A, B |
| `one-leg-l-sit` | gainage, poussée ; s | fléchisseurs de hanche, abdominaux, quadriceps, triceps (estimés) | Partir groupé, puis tendre une jambe lentement · Jambe à l'horizontale, l'autre genou reste groupé · Une série : une jambe puis l'autre, sans repos ; noter la plus faible | A, B, F |
| `l-sit` | inchangés | fléchisseurs de hanche, abdominaux, quadriceps, triceps, bas des trapèzes | Coudes verrouillés · Épaules basses, loin des oreilles · Jambes tendues, à l'horizontale | A, B |
| `push-up` | inchangés | pectoraux, triceps, deltoïde antérieur, dentelé | Tête, bassin et talons alignés · Coudes à 45° environ du corps · Poitrine presque au sol | [NASM](https://www.nasm.org/resource-center/exercise-library/push-up) |
| `handstand` | inchangés | fléchisseurs du poignet, trapèze supérieur, deltoïde antérieur, triceps | Bras tendus, pousser le sol · Épaules vers les oreilles · Fessiers et abdominaux serrés, sans cambrer · Corriger l'équilibre avec les doigts | [Steven Low, extrait](https://www.artofmanliness.com/strength/fitness/build-ability-full-handstand/) ; [revue sur l'équilibre](https://pmc.ncbi.nlm.nih.gov/articles/PMC12745452/) (muscles : deux études d'électromyographie seulement) |
| `seated-forward-fold`, « Flexion avant assise » (nouveau) | souplesse ; s | ischio-jambiers, bas du dos | Plier depuis les hanches, dos droit · Genoux un peu fléchis si besoin · Tenir environ 30 s | [Patient.info](https://patient.info/video/seated-forward-fold), [Illinois Extension](https://eat-move-save.extension.illinois.edu/move/exercise/forward-fold) (version debout : genoux, 20 à 30 s), [essai de 1997](https://pubmed.ncbi.nlm.nih.gov/9327823/) (résumé : 60 s ne fait pas mieux que 30 s) |
| `hip-flexor-stretch`, « Étirement de l'avant de la hanche » (nouveau) | souplesse ; s | fléchisseurs de hanche | Un genou au sol, l'autre pied devant, angles droits · Avancer un peu le bassin · Tenir 20 à 30 s · Une série : un côté puis l'autre ; noter le plus court | [Illinois Extension](https://eat-move-save.extension.illinois.edu/move/exercise/hip-flexor-stretch) |

Ces deux étirements visent ce qui gêne le L-sit : ischio-jambiers raides (A) et crampes à l'avant de la hanche (C). Les mouvements du L-sit, de la pompe et du handstand sont déjà dans leur dossier : rien à relier. Les autres exercices s'affichent sans animation.

### Étapes de travail
1. **Commit « contrôles durcis » :**
   - *CI :* `python3 animation/movements/check.py`, puis `--self-test`, dans `tests.yml` (Python seul, sans dépendance).
   - *`check.py` :* affiche `l-sit (lsit)`, le dossier puis le nom Blender.
   - *`check-catalog.ts` :* la lecture du disque passe dans `catalog/files.ts` (`checkCatalogFiles(root)`), et le script ne fait plus qu'afficher. `files.spec.ts` la teste sur des dossiers temporaires : fichier hors d'un dossier, fichier imprévu, `exercise.json` absent, JSON cassé, mouvement mal formé, fichier caché ignoré, `movement.py` admis.
   - *`schema.ts` :* sans source, `estimated` doit citer tous les champs estimables (2 pour un exercice, 6 pour une étape). Specs adaptées.
   - *`export.py` :* écrit d'abord `<sortie>.rejected`, contrôle, puis remplace le mouvement seulement s'il est accepté. `animation/README.md` complété.
2. **Commit « contenu » :** les 5 nouveaux dossiers, les 4 fiches existantes, `tree.json`, et une courte section « Le chemin du L-sit » dans `doc/story/sport.md` pour garder les choix ci-dessus (les JSON n'ont pas de place pour une raison).
3. **Vérification :** commande de tests complète et `catalog:check` (points de départ attendus : `foot-supported-l-sit-1` et `seated-leg-lift-1`) ; chaque lien rouvert. Avec Blender (installé) : le L-sit réexporté est identique au fichier versionné ; un mouvement cassé exprès est refusé et l'ancien reste en place. Chaque nouveau refus est essayé à la main.

### Risques
- Les seuils viennent surtout de A et B, deux sites commerciaux. Low, plus solide, confirme les séries et la part des deux tiers, pas les critères.
- `estimated` porte sur un champ entier, et `sources` sur toute l'étape : le détail « quelle source pour quelle valeur » ne vit que dans la story et ce ticket.
- Une fois un résultat noté, les 5 nouveaux identifiants d'exercice et leur mesure ne changent plus.
- Hors des `zones` du ticket : `animation/README.md` et `doc/story/sport.md`. t4 écrit aussi dans la story (convention « un côté à la fois ») : ma section y renvoie sans la répéter, conflit possible mais simple.

## Questions

## Review
`/simplify` : 6 corrections appliquées (contrôle des critères réduit et placé après celui des liens, règle « sourcé ou estimé » en une seule fonction, valeurs d'essai explicites dans une spec, aide commune aux deux specs, export sans aller-retour JSON, chemin complet affiché par `check.py`).
`/code-review` : 1 correction appliquée (erreur de type introduite par `/simplify` dans `schema.ts`). Il a aussi lu le worktree de t4 : sa remarque sur la création rejouée y était déjà corrigée.
Sur la seed et les tests d'étanchéité : `/simplify` : 2 corrections appliquées (préparation d'un test, spec de la seed) ; `/code-review` : `nothing` (le premier passage avait lu le dépôt principal, relancé sur le worktree).

À regarder :
- [x] tree.json:44 · 6/10 · les deux critères qui restent un choix : L-sit groupé 20 s (30 s chez Fitness Volt) et une jambe 10 s (ligne 65, 5 s chez Fitness Volt).
- [x] doc/story/sport.md:159 · 6/10 · 3 séries partout pour un entraînement quotidien, alors que FitCraft déconseille le L-sit chaque jour (poignets, coudes, hanches).
- [x] exercises/handstand/exercise.json:12 · 7/10 · sortie du handstand par la roulade, comme le conseille Steven Low aux débutants ; sinon s'aider d'un mur.

Remarques de la revue automatique non corrigées :
- [x] tree.json:14 · 7/10 · chaque source est recopiée en entier (12 fois pour FitCraft), et des précisions comme « version debout » sont logées dans son titre. Un `sources.json` commun changerait le format posé par t1 : à voir avant la deuxième figure.
- [x] exercises/l-sit/exercise.json:12 · 7/10 · la consigne « Douleur : arrêter » est répétée dans six fiches, comme demandé à la contre-lecture. Une ligne générale dans les écrans (t5, t7) éviterait de l'oublier sur un nouvel exercice.
- [x] apps/web/src/lib/server/testing/seed.ts:26 · 8/10 · les séries et objectifs de la seed sont recopiés de `tree.json` et rien ne signale un écart si l'arbre change. À contrôler avec la règle de dosage quand t7 l'aura écrite, plutôt que de l'écrire deux fois.

## Log
- 2026-12-29 — créé depuis le découpage de la story sport
- 2026-12-29 — délégation de Jonas en conversation (« avancer et commiter en toute autonomie, faire toutes les revues nécessaires »), pour les tickets t1 à t8 : le chef valide le plan après une contre-lecture par `ork:critic`, tranche les questions, fait relire le diff par un agent indépendant si `review: required`, puis intègre sur `main`. Toujours exclus : push, opération forcée, abandon de modifications non commitées
- 2026-12-29 — déplacement des mouvements et cales confiés à ce ticket (plans de t1 et t2)
- 2026-12-29 — le déplacement des mouvements et les cales passent finalement dans t1. Les identifiants d'exercice posés par t1 ne se renomment pas
- 2026-12-29 — reçoit les remarques de la relecture de t1 (contrôles à durcir). Ouvrier lancé en PLAN MODE (opus, high)
- 2026-12-29 — plan écrit par l'ouvrier, reporté par le chef (écriture refusée à l'ouvrier). Sources lues : FitCraft, Fitness Volt, Antranik, Experience Life, Steven Low, CrossFit. GMB et le wiki r/bodyweightfitness : accès refusé, donc non cités. Trois choix à 6/10 : groupé 20 s, une jambe 10 s, 4 séries par jour. Contre-lecture et vérification des sources lancées
- 2026-12-29 — plan corrigé selon la convention du chef (une série = les deux côtés, valeur du plus faible) : L-sit à une jambe ramené de 4 à 3 séries, repos seulement après les deux côtés, points d'attention précisés. Aucun fichier du projet modifié
- 2026-12-29 — sources vérifiées par un agent indépendant. Confirmé : étapes, critères, séries (4 à 6 par séance), repos et cran de FitCraft ; seuils de Fitness Volt ; repos de 3 à 7 min chez Low ; pompe chez NASM. À corriger : FitCraft n'a pas de palier à 30 s pour le L-sit complet (20 à 30 s n'y est qu'un objectif), donc `l-sit-3` repose sur Fitness Volt et Antranik ; les valeurs de Low lues dans une image n'ont pas pu être confirmées, et son texte donne 6 × 7 s et 4 ou 5 × 13 s ; Antranik demande une minute d'affilée pour passer à la suite. Volume de FitCraft : trois jours par semaine, 16 tenues environ, quotidien déconseillé
- 2026-12-29 — plan validé par le chef (délégation) après contre-lecture et vérification des sources. EXECUTION MODE. À signaler à Jonas à la relecture du contenu : 3 séries au lieu de 4, critères groupé 20 s et une jambe 10 s
- 2026-12-29 — ouvrier coupé par la limite d'usage, travail non commité intact dans son worktree ; même ouvrier relancé à 20 h 21
- 2026-12-29 — exécuté en deux commits (9f57f52 contrôles, 97870ee contenu), sur `main` à jour, sans conflit. 9 exercices, 7 étapes, 2 points de départ.
  - Tests après rebase : `check`, `lint`, `test` (93 passés), `api:check`, `catalog:check`, `check.py` et `--self-test` : verts. La CI elle-même n'a pas tourné.
  - Blender : le L-sit réexporté est identique au fichier versionné. Un export refusé (mouvement sans appuis déclarés) laisse l'ancien en place et s'écrit dans le dossier temporaire.
  - Les 14 liens des fiches et de l'arbre répondent. Choix notables : le nombre de séries s'appuie sur Experience Life (2 ou 3) et FitCraft pour `l-sit-3` ; les valeurs de Low lues dans une image ne sont pas citées ; `check.py` affiche le chemin du fichier plutôt que le seul dossier, pour rester juste hors de `exercises/` ; le critère croissant vaut aussi à travers des étapes intermédiaires
  - Hors des `zones` : `apps/web/src/lib/server/testing/catalog.ts` (aide des specs, à ne pas confondre avec `test-catalog.ts` de t4), les README de `animation/` et `apps/web/`, une section de la story. Rien à faire après l'intégration (ni migration, ni dépendance)
- 2026-12-29 — relecture indépendante : contenu et contrôles conformes, aucun conflit avec t4. À corriger : attribution d'Antranik, consignes de base de la fiche une jambe, nombre de séries de FitCraft (relancé) ; puis, après la pose de t4, seed à adapter au nouvel arbre (étape franchie, étape en cours avec historique, 3 séries)
- 2026-12-29 — trois textes corrigés (e063012), sans rebase. Antranik reste une source de `l-sit-3` : page relue, il demande une minute d'affilée pour changer d'étape, mais dit aussi le L-sit au sol maîtrisé « quand on le tient souvent 30 s » avant les variantes plus dures ; la story donne maintenant les deux. Fiche une jambe : coudes et épaules ajoutés, consignes de changement de jambe regroupées. `catalog:check`, `lint` et `test` (93 passés) verts. Reste : rebase et seed de t4, après sa pose
- 2026-12-29 — t4 est sur `main`. Ajouté à ce ticket, dans un commit à part : seed adaptée au nouvel arbre et trois tests d'étanchéité entre comptes
- 2026-12-29 — rebasé sur `main` (c8d1eb1) sans conflit ; les commits deviennent bf6daef, 0bf38e7, 5968f09. Deux commits ajoutés : a15398f (seed) et 15d172a (étanchéité entre comptes).
  - Seed : les deux points de départ atteignent leur critère (il y a 13 et 8 jours), puis le L-sit groupé est en cours, 11 s sur 20, en 3 séries ; objectif `l-sit-3`, suite de 19 jours. Choix : premier objectif aux deux tiers de la première série et une seule série les jours légers, selon les règles prévues pour t7 ; les séries au critère sont notées hors session. Les nouveaux tests d'étanchéité échouent bien quand on retire le filtre visé
  - Tests après rebase : `check`, `lint`, `test` (171 passés), `api:check`, `catalog:check`, `check.py`, `--self-test`, `sandbox:reset` et e2e (10 passés) : verts. Aucune spec e2e ne lit encore les résultats de la seed
  - Après l'intégration : rien de propre à ce ticket ; la migration de t4 (`20261229182720_add_results`) demande `bun run db:migrate` dans le checkout principal si ce n'est pas déjà fait
- 2026-12-29 — intégré sur `main` par avance rapide, sans conflit. Worktree et branche supprimés. Reste à Jonas : relire les critères et le dosage dans `tree.json`, et les fiches de `exercises/`
