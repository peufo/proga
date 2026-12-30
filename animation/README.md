# Animation : avatars et mouvements

Tout ce qui produit les animations, hors de l'app. Il faut Blender 5.3 (toujours en arrière-plan, `-b`) ; le contrôle des mouvements n'a besoin que de Python.

```
avatar.blend           corps articulé, source de tout le reste (squelette commun de 25 os)
avatar.glb             le même, allégé (16 000 triangles)
avatar.py              fabrique avatar.blend depuis Écorché
poses.py               les mouvements : pushup, lsit, handstand
movements/             les outils des mouvements ; les fichiers sont dans ../exercises/<id>/movement.json
  export.py            écrit ces fichiers, et refuse un mouvement impossible
  check.py             contrôle anatomique
  thumbnail.py         miniature 2D de la liste des exercices, écrite à côté du mouvement (thumbnail.json)
  skeleton.json        os au repos, lu par check.py (écrit par skeleton.py)
avatars/               ce qui passe dans l'app : un GLB léger et une vignette par avatar
  stickman.py          le bonhomme bâton, avatar par défaut
  glb.py, compact.py   export commun : une pièce par os, sur le squelette commun
  thumbnail.py         la vignette du choix dans les réglages
mannequins/            six avatars en pièces rigides : classic, modern, robot, hero, ninja, toy
styles/                planche des neuf premiers styles, et ses scripts (t_body.py sert aux mannequins)
```

## Commandes

Depuis `animation/` :

```sh
# Un mouvement : poses.py écrit avatar-<nom>.blend (ignoré par git), export.py en tire le JSON
blender -b --factory-startup avatar.blend -P poses.py -- lsit /tmp all 1:0
blender -b avatar-lsit.blend -P movements/export.py -- lsit ../exercises/l-sit/movement.json

# Le contrôle (code de sortie 1 si un mouvement est refusé), et son propre test
python3 movements/check.py
python3 movements/check.py --self-test

# Les miniatures ; export.py écrit déjà celle du mouvement exporté
python3 movements/thumbnail.py

# Les images d'un mannequin
blender -b avatar.blend -P mannequins/mannequins.py -- classic mannequins t,pushup,lsit,handstand

# Les avatars de l'app (20 000 à 30 000 triangles par mannequin), puis une vignette
APP=../apps/web/src/lib/components/animation/avatars
blender -b avatar.blend -P avatars/stickman.py -- $APP/stickman.glb
blender -b avatar.blend -P mannequins/mannequins.py -- classic $APP/classic.glb      # de même robot, ninja et hero
blender -b --factory-startup -P avatars/compact.py -- avatar.glb $APP/anatomical.glb
blender -b --factory-startup -P avatars/thumbnail.py -- $APP/classic.glb $APP/classic.webp
```

Un nouveau mouvement déclare ses appuis au sol dans `SUPPORTS` (`movements/check.py`), sinon il est refusé. Tous les avatars gardent les mêmes proportions : c'est ce qui permet à un mouvement de servir à tous.

Un mouvement refusé par `export.py` ne remplace pas le fichier existant : il est écrit dans le dossier temporaire du système, et son chemin s'affiche avec les défauts.

Un fichier de mouvement contient la position du bassin et la rotation des os (12 images/s) et, au besoin, les cales sous les mains (`blocks` : centre et taille, en mètres, Z vers le haut). `export.py` les reconnaît à leur nom dans la scène, `block`. Le champ `name` est le nom du mouvement dans `poses.py`, pas l'identifiant de l'exercice.

La miniature montre le bonhomme bâton au milieu du mouvement, vu de trois quarts comme dans l'app. Si la position la plus parlante est ailleurs, l'indiquer dans `KEY` (`movements/thumbnail.py`), comme pour la pompe, montrée bras tendus. Le fichier ne contient que des formes : l'app choisit les couleurs.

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
- Sourcer les limites de `check.py`, provisoires.
- Affiner l'épaule levée du corps anatomique.
