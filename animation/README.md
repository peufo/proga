# Animation : avatars et mouvements

Tout ce qui produit les animations, hors de l'app. Il faut Blender 5.3 (toujours en arrière-plan, `-b`) ; le contrôle des mouvements n'a besoin que de Python.

```
avatar.blend           corps articulé, source de tout le reste (squelette commun de 25 os)
avatar.glb             le même, allégé (16 000 triangles)
avatar.py              fabrique avatar.blend depuis Écorché
movements/             les outils des mouvements ; chaque mouvement est dans ../exercises/<id>/
  make.py              la commande : pose, contrôle, fichiers de l'app, planche
  rig.py               le corps à poser, reçu par le movement.py de chaque exercice
  check.py             contrôle de l'anatomie et des appuis, avec ses limites et leurs sources
  sheet.py             la planche d'aperçu
  thumbnail.py         miniature 2D de l'exercice, écrite à côté du mouvement (thumbnail.json)
  skeleton.json        os au repos et points d'appui, lus par check.py et rig.py (écrit par skeleton.py)
avatars/               ce qui passe dans l'app : un GLB léger et une vignette par avatar
  stickman.py          le bonhomme bâton, avatar par défaut
  anatomical.py        le corps anatomique allégé
  glb.py, compact.py   export commun : une pièce par os, sur le squelette commun
  thumbnail.py         la vignette du choix dans les réglages
mannequins/            six avatars en pièces rigides : classic, modern, robot, hero, ninja, toy
styles/                planche des neuf premiers styles, et ses scripts (t_body.py sert aux mannequins)
```

## Animer un exercice

Un exercice se décrit dans un seul fichier, `exercises/<id>/movement.py`. Une seule commande fait le reste :

```sh
python3 animation/movements/make.py <id>          # environ 5 s
python3 animation/movements/make.py <id> 1:3      # la planche entre 1 s et 3 s seulement
```

1. **Lire la fiche** (`exercise.json`) : ce que disent les points d'attention doit se voir. Décider du départ, de la tenue et du retour, qui bouclent. Un exercice fait d'un côté puis de l'autre (`oneSided`) montre les deux dans la même boucle : l'app ne retourne pas le mouvement.
2. **Partir du mouvement le plus proche** et copier son `movement.py`. Il contient :
   - `DURATION`, en secondes, et au besoin `BLOCKS`, les cales (centre et taille en mètres, Z vers le haut) ;
   - `CONTACTS`, ce qui touche quoi : `part` (`palm`, `heel` ou `forefoot`, les deux côtés), `on` (`floor` ou `block`), au besoin `since` et `until` en secondes, et `slides=True` si l'appui glisse exprès ;
   - `pose(rig, t)`, qui rend le corps à l'instant `t` avec les fonctions de [`rig.py`](movements/rig.py) ;
   - au besoin `KEY`, l'instant de la miniature, de 0 à 1 (0,5 par défaut : la tenue doit y être), et `NAME`, réservé aux trois premiers mouvements.
3. **Poser les appuis d'abord**, puis en déduire les articulations : bras tendus sur les mains (`over_hands`), jambe posée sur son talon (`leg_on_heel`), pied qui ne bouge pas puis se décolle (`planted_foot`), équilibre sur les mains (`support`). Un appui visé tombe juste ; des angles réglés à la main, jamais.
4. **Lancer la commande.** Un refus (`-`) se corrige. Un signalement (`~`) se justifie : au-delà de l'amplitude courante, mais possible.
5. **Regarder la planche**, dont le chemin s'affiche : de profil puis de trois quarts comme dans l'app, avec le corps anatomique puis le bonhomme bâton. Chercher un corps qui traverse une cale, un dos ou une nuque raides, un genou qui part du mauvais côté. Le contrôle ne voit rien de tout cela.
6. **Regarder dans l'app** (`bun run sandbox`), en mouvement : une planche ne montre pas un à-coup.
7. **Lancer les tests.** `movement.svelte.spec.ts` vérifie les avatars sur quelques mouvements : n'y ajouter que celui dont les appuis sont d'un genre nouveau. Le premier à animer `jumping-jacks` devra choisir un autre exercice sans mouvement dans `e2e/animations.e2e.ts` et `catalog/index.spec.ts`.
8. **Compléter le tableau** ci-dessous.

Tous les avatars gardent les mêmes proportions : c'est ce qui permet à un mouvement de servir à tous. Un mouvement refusé ne remplace pas le fichier existant : son JSON et sa planche vont dans le dossier temporaire. `movement.json` contient la position du bassin et la rotation des os, à 12 images/s, et les cales.

### Temps passé

L'animation seule, à l'horloge, avec le nombre de planches et ce qui a coincé.

| Exercice | Temps | Planches | Ce qui a coincé |
|---|---|---|---|
| `foot-supported-l-sit` | 4 min, de la première version à l'app (Claude, 2026-12-31) ; sans compter 7 min de plan, où la pose avait déjà été essayée, ni 7 min pour écrire les outils | 3 | le genou qui claque en fin d'extension, le pied à plat, les pieds qui glissent pendant la poussée |
| `tuck-l-sit` et `one-leg-l-sit` | 3 min pour les deux, de la première version à l'app (Claude, 2026-12-31) | 1 et 2 | le bassin partait trop en arrière au départ ; `planted_foot` ajouté à `rig.py` |

Faux départs à ne pas refaire, trouvés sur ce premier exercice :

- **Donner l'angle du genou, pas la distance du talon.** Près de la jambe tendue, quelques millimètres d'avancée ouvrent le genou de 10° : il claquait en une image, sans rien de visible sur la planche. Un tableau des angles image par image l'a montré.
- **Un pied à plat n'a pas le talon au sol** : sur ce corps, le talon est 5 mm plus haut que la plante. À 2° de pointe relevée, les deux touchent.
- **Quand le bassin monte, les pieds glissent** si le genou garde son angle : 2° de moins pendant la poussée les laissent en place.

### Ce que le contrôle ne voit pas

- Un corps qui traverse une cale. Sous le sol, il ne voit que les articulations.
- Un appui sans point connu : fessiers, dos, avant-bras, genoux, et tout ce qui touche un mur ou une barre. Les ajouter dans `skeleton.py` avec le premier exercice concerné.
- Le bonhomme bâton n'a pas de talon : pointe relevée, son trait s'arrête à environ 3 cm du sol.

## Autres commandes

Depuis `animation/` :

```sh
# Le contrôle (code de sortie 1 si un mouvement est refusé), chaque angle avec -v, et son propre test
python3 movements/check.py
python3 movements/check.py --self-test

# Après un changement de rig.py : recalcule tous les mouvements, et dit si l'un change (n'écrit rien)
python3 movements/make.py --compare

# Les miniatures ; make.py écrit déjà celle de l'exercice
python3 movements/thumbnail.py

# Les os au repos et les points d'appui, après un changement de l'avatar
blender -b avatar.blend -P movements/skeleton.py -- movements/skeleton.json

# Les images d'un mannequin
blender -b avatar.blend -P mannequins/mannequins.py -- classic mannequins t,pushup,lsit,handstand

# Les avatars de l'app (20 000 à 30 000 triangles par mannequin), puis une vignette
APP=../apps/web/src/lib/components/animation/avatars
blender -b avatar.blend -P avatars/stickman.py -- $APP/stickman.glb
blender -b avatar.blend -P mannequins/mannequins.py -- classic $APP/classic.glb      # de même robot, ninja et hero
blender -b avatar.blend -P avatars/anatomical.py -- avatar.glb
blender -b --factory-startup -P avatars/compact.py -- avatar.glb $APP/anatomical.glb
blender -b --factory-startup -P avatars/thumbnail.py -- $APP/classic.glb $APP/classic.webp
```

La miniature montre le bonhomme bâton, vu de trois quarts comme dans l'app. Le fichier ne contient que des formes : l'app choisit les couleurs.

## Refaire l'avatar

`avatar.py` part du modèle Écorché, qui n'est pas versionné ici (14 Mo) : `model/ecorche.glb`, du dépôt [Charleeh/ecorche](https://github.com/Charleeh/ecorche), SHA-256 `9744d3dffced835961104447d23a781ad469588289ce322d84d000e0d498326c`.

```sh
blender -b --factory-startup -P avatar.py -- <ecorche.glb> avatar.blend
```

L'app a ses propres fichiers d'avatars et sa copie de la licence, car l'image de production ne contient pas `animation/`. Après un changement, relancer les exports ci-dessus ; pour la licence, depuis la racine :

```sh
cp animation/LICENSE.md apps/web/src/lib/components/animation/
```

Un avatar de plus s'ajoute à `AVATARS` (`apps/web/src/lib/server/domain/settings/avatars.ts`) ; les types signalent les autres endroits à compléter.

Licence et crédits : [LICENSE.md](LICENSE.md). Ils accompagnent toujours les avatars, et la page Crédits de l'app, ouverte depuis les réglages, les reprend.

## Reste à faire

- Un mouvement, donc une miniature, pour les exercices qui n'en ont pas encore.
- Trouver une source pour les limites encore estimées de `check.py` : lombaires, cou, torsions, et la plupart des limites de refus du haut du corps.
- Affiner l'épaule levée du corps anatomique.
