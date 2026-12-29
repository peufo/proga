# Story : une banque d'exercices et un grand arbre

Statut : en idéation depuis le 2026-12-28. Maquettes : [arbre-sport.html](../maquettes/arbre-sport.html) (l'arbre, à relire) et [navigation-sport.html](../maquettes/navigation-sport.html) (première version, quand le sport devait vivre dans Poj à côté des cartes ; ses données et son programme sont fictifs).

## Le besoin

Jonas veut s'entraîner (calisthénie, exercice physique) en visant une compétence et en voyant les étapes qui y mènent, un peu comme dans un jeu vidéo.

Les applications existantes y ajoutent des défis et des programmes qui relèvent plus du marketing que du suivi.

## Décisions de Jonas (2026-12-28 et 2026-12-29)

- **Usage personnel, pour tester.** Comptes multiples, droits et contributions de tous sont écartés pour l'instant. L'architecture doit seulement permettre d'y passer plus tard.
- **La banque d'exercices et l'arbre sont deux choses séparées.** On ajoute et on modifie des exercices d'un côté, on manipule l'arbre de l'autre.
- **Un seul grand arbre, pas plusieurs.** La racine est l'exercice le plus accessible, par exemple marcher ; les feuilles sont les figures les plus techniques ; les branches se relient entre elles.
- **L'arbre s'affiche en grille à deux axes.** De haut en bas, les exercices par catégorie, triés pour que les relations soient cohérentes. Vers la droite, plus difficile. Pas de zoom : les exercices restent visibles, quitte à tronquer et à faire défiler. Une carte libre à zoomer a été essayée et écartée (« c'est le bordel »).
- **Un exercice est un dossier**, avec les fichiers qui produisent son rendu et toutes ses métadonnées.
- **Le rendu est une animation jouée sur l'appareil**, avec un avatar au choix. Voir « Les animations » plus bas.
- **Notre propre catalogue d'exercices**, au poids du corps et orienté calisthénie (handstand, L-sit, planche), fondé à terme sur une recherche approfondie de la littérature scientifique. [free-exercise-db](https://github.com/yuhonas/free-exercise-db) est trop léger et peu adapté.
- **Le sport se planifie à jours fixes** (par exemple lundi, mercredi, vendredi). Un jour sans séance prévue affiche « rien de prévu » : l'état du jour se calcule sans ambiguïté, et un jour de repos ne ressemble pas à un oubli. *Rejeté :* un nombre de séances par semaine, qui ne distingue pas le repos de l'oubli.
- **« Fait » veut dire que la séance prévue est terminée.** Une coche pour aujourd'hui seulement, calculée. Les jours passés montrent l'activité réelle, sans réussite ni échec.
- **Ne pas construire une encyclopédie.** On prend du contenu à diverses sources, on l'ajuste, et on juge le résultat.

## Modèle proposé, à valider

| Donnée | Contenu | Où |
| --- | --- | --- |
| **Exercice** | nom, famille, mesure (secondes ou répétitions), muscles, points d'attention, sources, mouvement. Ne sait rien de l'arbre. | un dossier versionné |
| **Arbre** | un seul, fait d'étapes. Une étape a son propre identifiant, un exercice, un critère, une difficulté, les étapes d'avant, et peut être facultative. | base, modifié dans l'app |
| **Résultat** | un exercice, une date, une valeur. Jamais rattaché à une étape. | base |
| **Objectif** | une étape. Un seul suivi à la fois. | base |

Le reste se calcule, sans être enregistré :

- **franchie :** le meilleur résultat atteint le critère ;
- **en cours :** toutes les étapes obligatoires juste avant sont franchies ;
- **chemin :** l'étape visée et toutes les étapes obligatoires qui y mènent. « L'arbre de la planche » n'est donc rien d'autre que son chemin ;
- **courbe :** la somme, sur le chemin, de l'avancement de chaque étape (résultat divisé par critère, 1 au plus), semaine par semaine ;
- **catégorie :** la famille de l'exercice (tirage, gainage, poussée, équilibre, souplesse, jambes) ;
- **colonne :** la difficulté de l'étape, repoussée au besoin pour rester à droite de ce qu'elle demande ;
- **ligne :** calculée d'après la catégorie et les liens. Aucune coordonnée enregistrée.

Conséquences, vérifiées dans la maquette :

- Retirer, insérer ou remplacer une étape ne touche à aucun résultat. En revanche, la courbe passée se recalcule avec le nouvel arbre.
- Un même exercice peut servir deux fois, avec deux critères (équilibre libre 10 s, puis 30 s). C'est pour cela que l'étape a son propre identifiant.
- C'est en réalité un graphe : une étape peut en demander plusieurs, y compris d'autres catégories (la planche groupée demande le L-sit et la grenouille). Les boucles sont empêchées à la saisie, et toute étape reste reliée au départ.

### La grille

- Une progression tient sur une ligne : une étape se place à la suite de celle qu'elle demande, si elles sont de la même catégorie.
- Les lignes d'une catégorie sont ordonnées pour raccourcir les liens. Deux courtes progressions peuvent partager une ligne.
- L'ordre des catégories (tirage, gainage, poussée, équilibre, souplesse, jambes) est fixe. Parmi les 720 ordres possibles, c'est celui qui raccourcit le plus les liens de l'exemple.
- L'onglet s'ouvre sur les étapes en cours. « Chemin seul » ne garde que ce qui mène à l'objectif.
- Limite : au format téléphone, trois niveaux tiennent en largeur. Un lien entre deux catégories éloignées sort donc de l'écran ; « Chemin seul » en raccourcit une partie.
- « Marcher » n'est pas un vrai prérequis de tout : il sert de départ commun, déjà franchi par tout le monde.

### Le dossier d'un exercice

```
exercices/
  planche-groupee/
    exercice.json     métadonnées, validées par un schéma
    mouvement.py      positions, source lue par Blender
    mouvement.json    généré, le seul fichier de rendu lu par l'app
avatars/              communs à tous les exercices, sur le même squelette
```

- Le nom du dossier est l'identifiant de l'exercice : il ne change plus une fois utilisé.
- L'avatar et Blender restent hors du dossier : un mouvement sert à tous les avatars.
- Un exercice sans mouvement reste utilisable : le rendu peut arriver après.

### Ajouter un exercice

Hors de l'app, en créant son dossier avec Claude. L'app lit la banque et ne l'écrit pas : une seule source, et Blender est de toute façon nécessaire. À revoir pour une application à plusieurs utilisateurs.

## Les animations

Produites dans l'[atelier](../../atelier/), pas encore jouées dans un navigateur ni sur iOS.

- Un fichier d'avatar (GLB) et un petit fichier de mouvement par exercice, sur un squelette commun de 25 os, au lieu de vidéos. L'avatar, le décor et la vue deviennent des choix.
- *Mesuré :* avatar allégé 521 Ko (16 000 triangles), mouvement 2 à 8 Ko compressé, contre 245 à 541 Ko par vidéo.
- **L'utilisateur choisit son avatar dans une liste** (décision du 2026-12-29). Premiers avatars : [six mannequins articulés](../../atelier/mannequins/planche.png), tous aux mêmes proportions pour que chaque mouvement serve à tous. Ils comptent 0,8 à 1,2 million de triangles : ils restent à alléger et à exporter en GLB.
- **La mise en évidence des muscles est laissée de côté** pour l'instant.
- **Contrôle :** [`verifier.py`](../../atelier/mouvements/verifier.py) refuse à l'export une articulation hors limites, un os qui bascule d'un coup, un appui qui glisse ou une articulation sous le sol. Il ne juge pas la technique. Ses limites sont provisoires, à sourcer.

## La page « Aujourd'hui », proposition à confirmer

- L'état du jour et l'action à faire : fait, à faire, ou rien de prévu.
- **Séance décalée :** une séance faite un autre jour remplace la prochaine prévue. Une séance manquée ne s'accumule pas.
- La courbe de l'objectif, puis une grille d'activité par jour. Poj a déjà ces deux composants (`ProgressCurve.svelte`, `ActivityGrid.svelte`), à adapter le moment venu, ainsi que la barre d'onglets de son `AppShell`.

## Sources

- On lit les transcriptions et les pages, on reformule, on garde le lien. Ni vidéo téléchargée, ni image reprise (proposition).
- Essai sur [How To Full Planche, 10 Steps](https://www.youtube.com/watch?v=OmKfROtB45Q) (Chris Heria) : la transcription se lit sans téléchargement et donne des prérequis, dix étapes et un critère chiffré pour la plupart. Les images n'ont pas été analysées.
- Les coachs ne seront pas d'accord entre eux : Jonas tranche.

## Questions ouvertes

- **Contenu d'une séance :** la maquette prend les étapes en cours du chemin et un exercice d'entretien. Ce n'est pas un programme.
- **Critère :** un seul bon résultat suffit-il, ou faut-il le confirmer (plusieurs séries, plusieurs séances) ?
- **Catégories :** ces six familles conviennent-elles ? Un exercice n'en a qu'une, même à la frontière (la planche est dans la poussée).
- **Difficulté :** qui fixe le niveau d'une étape, et sur quelle échelle ? Ceux de la maquette sont estimés par Claude. Comparer deux catégories (un niveau 7 en jambes et en tirage) reste approximatif.
- **Par où commencer le vrai contenu :** quelle figure, et à quel niveau Jonas en est-il ?
- **Règle de passage :** la [Recommended Routine](https://redditbwf.github.io/wiki/recommended_routine.html) propose 3 séries de 5 à 8 répétitions, puis une variante plus dure. Sans licence trouvée : reprendre la règle, pas le texte.
- **Réseau :** la saisie d'une séance doit-elle fonctionner hors ligne ?

## Hors périmètre

- Contributions, modération, publication, éditeur d'exercices dans l'app.
- Connecteur Claude, dans la première version.
- Défis, badges, séries et records de régularité.
