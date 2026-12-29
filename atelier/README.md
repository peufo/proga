# Atelier : avatars et mouvements

Tout ce qui produit les animations, hors de l'app. Il faut Blender 5.3 (toujours en arrière-plan, `-b`) ; le contrôle des mouvements n'a besoin que de Python.

```
avatar.blend           corps articulé, source de tout le reste (squelette commun de 25 os)
avatar.glb             le même, allégé (16 000 triangles)
avatar.py              fabrique avatar.blend depuis Écorché
poses.py               les mouvements : pompe, lsit, handstand
mouvements/            un JSON par mouvement (position du bassin, rotation des os, 12 images/s)
  export.py            écrit ces fichiers, et refuse un mouvement impossible
  verifier.py          contrôle anatomique
  squelette.json       os au repos, lu par verifier.py (écrit par squelette.py)
mannequins/            six avatars en pièces rigides : classique, moderne, robot, heros, ninja, jouet
styles/                planche des neuf premiers styles, et ses scripts (corps_t.py sert aux mannequins)
```

## Commandes

Depuis `atelier/` :

```sh
# Un mouvement : poses.py écrit avatar-<nom>.blend (ignoré par git), export.py en tire le JSON
blender -b --factory-startup avatar.blend -P poses.py -- lsit /tmp tout 1:0
blender -b avatar-lsit.blend -P mouvements/export.py -- lsit mouvements/lsit.json

# Le contrôle (code de sortie 1 si un mouvement est refusé), et son propre test
python3 mouvements/verifier.py
python3 mouvements/verifier.py --essai

# Les images d'un mannequin
blender -b avatar.blend -P mannequins/mannequins.py -- classique mannequins t,pompe,lsit,handstand
```

Un nouveau mouvement déclare ses appuis au sol dans `APPUIS` (`mouvements/verifier.py`), sinon il est refusé. Tous les avatars gardent les mêmes proportions : c'est ce qui permet à un mouvement de servir à tous.

## Refaire l'avatar

`avatar.py` part du modèle Écorché, qui n'est pas versionné ici (14 Mo) : `model/ecorche.glb`, du dépôt [Charleeh/ecorche](https://github.com/Charleeh/ecorche), SHA-256 `9744d3dffced835961104447d23a781ad469588289ce322d84d000e0d498326c`.

```sh
blender -b --factory-startup -P avatar.py -- <ecorche.glb> avatar.blend
```

Licence et crédits : [LICENCE.md](LICENCE.md). Ils accompagnent toujours les avatars.

## Reste à faire

- Alléger les mannequins (0,8 à 1,2 million de triangles) et les exporter en GLB.
- Sourcer les limites de `verifier.py`, provisoires.
- Affiner l'épaule levée du corps anatomique.
