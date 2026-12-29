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
  skeleton.json        os au repos, lu par check.py (écrit par skeleton.py)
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

# Les images d'un mannequin
blender -b avatar.blend -P mannequins/mannequins.py -- classic mannequins t,pushup,lsit,handstand
```

Un nouveau mouvement déclare ses appuis au sol dans `SUPPORTS` (`movements/check.py`), sinon il est refusé. Tous les avatars gardent les mêmes proportions : c'est ce qui permet à un mouvement de servir à tous.

Un mouvement refusé par `export.py` ne remplace pas le fichier existant : il est écrit dans le dossier temporaire du système, et son chemin s'affiche avec les défauts.

Un fichier de mouvement contient la position du bassin et la rotation des os (12 images/s) et, au besoin, les cales sous les mains (`blocks` : centre et taille, en mètres, Z vers le haut). `export.py` les reconnaît à leur nom dans la scène, `block`. Le champ `name` est le nom du mouvement dans `poses.py`, pas l'identifiant de l'exercice.

## Refaire l'avatar

`avatar.py` part du modèle Écorché, qui n'est pas versionné ici (14 Mo) : `model/ecorche.glb`, du dépôt [Charleeh/ecorche](https://github.com/Charleeh/ecorche), SHA-256 `9744d3dffced835961104447d23a781ad469588289ce322d84d000e0d498326c`.

```sh
blender -b --factory-startup -P avatar.py -- <ecorche.glb> avatar.blend
```

L'app a sa propre copie de l'avatar et de sa licence, car l'image de production ne contient pas `animation/`. Après un changement, depuis la racine :

```sh
cp animation/avatar.glb animation/LICENSE.md apps/web/src/lib/components/animation/
```

Licence et crédits : [LICENSE.md](LICENSE.md). Ils accompagnent toujours les avatars, et les réglages de l'app les reprennent.

## Reste à faire

- Alléger les mannequins (0,8 à 1,2 million de triangles) et les exporter en GLB.
- Sourcer les limites de `check.py`, provisoires.
- Affiner l'épaule levée du corps anatomique.
