# Story : importer le contenu, une figure pilote d'abord

Statut : plan validé par Jonas le 2026-12-30. Le contenu du handstand est écrit (t21), sa forme reste à relire. Complète [sport.md](sport.md), qui garde les règles du format et de la session.

## Le problème

L'arbre ne mène qu'au L-sit. Les sources ne manquent pas, mais importer beaucoup avant d'avoir vu le résultat obligerait à tout corriger ensuite.

## Décisions de Jonas

- **Une première figure complète avant tout le reste,** pour corriger la forme tant qu'il y a peu de contenu.
- **Les chaînes YouTube de coachs sont une source principale,** Brieuc Le Dantec en particulier.

## Figure pilote : le handstand

Le L-sit a déjà montré que le format tient pour une figure de force. La pilote doit tester ce qu'il ne montre pas :

- une figure d'équilibre (`balance`), que la session traitera à part (t16) ;
- une deuxième figure dans la grille, et des exercices partagés entre deux figures (pompe piquée, gainage creux) ;
- des vidéos comme sources principales ;
- un matériel absent du format : le mur.

Brieuc Le Dantec y détaille cinq étapes avec des durées. L'animation du handstand existe déjà. La figure ne dépend pas du L-sit : on peut la commencer tout de suite.

*Écartée comme pilote :* la planche groupée. Aucun tuto de planche de Brieuc trouvé, elle demande le L-sit, et c'est encore une figure de force. Elle vient juste après.

### Le chemin

Les valeurs et leurs sources sont dans `tree.json`. Ici, seulement les choix, en une seule série comme partout.

- **L'ordre est celui de Brieuc :** position piquée, pieds surélevés, dos au mur, décollé du mur, handstand libre à 10, 20 puis 30 s.
- **Dos au mur, 30 s :** Brieuc le dit dans trois vidéos (A, B, C).
- **Décollé du mur, 15 s :** le seuil le plus bas de Brieuc (B) ; il dit aussi 20 s (A) et 20 à 30 s (C).
- **Handstand libre :** 10 et 30 s viennent de [Fitness Volt](https://fitnessvolt.com/calisthenics/handstand/) ; 20 s suffisent à Brieuc pour passer à la montée en force (C).
- **5 séries dès qu'il faut trouver l'équilibre,** contre 3 ailleurs : c'est de la pratique, en essais courts. Estimation. *4 pour les 10 s libres :* à 5, la fatigue simulée retarde l'étape au-delà des 8 jours que le test de la règle accepte.
- **Renforcement :** pompe piquée, gainage creux et grenouille partout, ventre au mur à partir du dos au mur. Trois progressions de poussée et une d'abdos : c'est peu, mais une figure d'équilibre laisse moins de temps au renforcement.
- **Étirement :** épaules, bras devant, à partir du dos au mur.
- **Domaine :** `balance` pour tout le chemin, la grenouille et le ventre au mur, afin que la figure se lise d'une traite dans l'arbre. La position piquée est pourtant surtout de la force : la session (t16) lui donnera le temps d'une figure d'équilibre.

Sources, d'après leurs transcriptions :
A. [Brieuc Le Dantec, Faire ses premiers équilibres](https://www.youtube.com/watch?v=59ttse_W0gk) ;
B. [Brieuc Le Dantec, Apprendre l'équilibre chez soi](https://www.youtube.com/watch?v=A4x8HDRVvqA) ;
C. [Brieuc Le Dantec, Réussir la montée en force](https://www.youtube.com/watch?v=BlxdYllF2jI) ;
D. [Tom Merrick, The Complete Handstand Guide](https://www.youtube.com/watch?v=2-3wv5kLNnw).

### Choix validés (2026-12-30)

1. **Dos au mur** sur le chemin, comme Brieuc, et ventre au mur en renforcement, pour l'alignement. Tom Merrick commence par le ventre ; Fitness Volt et Steven Low le préfèrent, car le dos au mur laisse cambrer.
2. **La sortie sur le côté est obligatoire** avant le handstand libre, comme chez Fitness Volt. C'est une étape de sécurité, pas de force. La fiche du handstand ne conseille plus de sortir en roulant.
3. **Le mur est un matériel :** `wall` s’ajoute à `equipment`, pour que t19 écarte ces exercices quand il n'y en a pas.

## Les étapes du travail

1. **Contenu du handstand.** Fiches, étapes et `wall`. Sans animation nouvelle.
2. **Relecture de la forme avec Jonas,** dans l'app. Rien d'autre n'est importé avant. À regarder :
   - la fiche : longueur et ton des points d'attention, noms français, lisibilité des sources ;
   - l'arbre : ordre des lignes, liens entre deux figures, nombre d'étapes par figure ;
   - les critères : trop faciles, trop durs, paliers utiles ou non ;
   - après t16 : une vraie session de handstand, en essais courts.
3. **Corrections du format,** appliquées au handstand et au L-sit. La recette ci-dessous est figée ensuite.
4. **Animations du handstand.** Les variantes au mur partent du mouvement existant. Le temps passé dira si les animations suivent chaque figure ou se font à part.
5. **Le reste, une figure par ticket,** dans cet ordre :

| Lot | Figures | Pourquoi là |
| --- | --- | --- |
| 1 | Planche groupée | Réutilise le L-sit et la grenouille |
| 2 | Traction, puis front lever groupé | Ouvre la zone tirage, encore vide |
| 3 | Pistol squat | Ouvre la zone jambes, encore vide |
| 4 | Muscle-up, back lever | Suite du tirage |
| 5 | Pompes en handstand, montée en force, 90 degrés, drapeau | Suite du handstand ; Brieuc a un tuto pour chacune |
| 6 | Planche et front lever complets, V-sit | Longs, et utiles seulement une fois le début franchi |

## La recette d'une figure

1. Lire la transcription de deux ou trois coachs, Brieuc d'abord s'il traite la figure. Situer la figure dans les [tableaux d'Overcoming Gravity](https://docs.google.com/spreadsheets/d/19l4tVfdTJLheLMwZBYqcw1oeEBPRh8mxngqrCz2YnVg/htmlview).
2. Proposer le tableau des étapes, avec les désaccords. Jonas tranche **avant** la rédaction.
3. Réutiliser les exercices de la banque, puis écrire les nouveaux avec nos propres mots. Citer la vidéo, au bon minutage quand un critère en vient.
4. Mettre dans `estimated` tout ce qui n'a pas de source.
5. Lancer `bun run catalog:check`, puis relire dans l'app.

Une dizaine d'exercices nouveaux au plus par figure. Au-delà, la couper en deux.

## Risques

- **Transcriptions automatiques :** elles déforment des mots et parfois des chiffres. Un critère se vérifie dans la vidéo avant d'être écrit.
- **Identifiants :** ils ne changent plus une fois utilisés, car des résultats s'y réfèrent. À relire avant l'intégration.
- **Un seul objectif suivi avant t18 :** choisir le handstand remplace le L-sit.

## Hors périmètre

- Import automatique depuis wger ou free-exercise-db : peu de figures, et des textes à réécrire de toute façon.
- Filtres par domaine et « Chemin seul », que `sport.md` reporte à la deuxième figure : à décider pendant la relecture, une fois la grille à deux figures sous les yeux.
