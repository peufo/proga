"""Os au repos, pour check.py : blender -b ../avatar.blend -P skeleton.py -- skeleton.json"""
import bpy, json, sys
import numpy as np
from mathutils import Vector as V
a, B = bpy.data.objects['skeleton'], bpy.data.objects['body']; r = lambda v: [round(float(x), 6) for x in v]
J = {k: V(v) for k, v in json.loads(a['joints']).items()}; names = json.loads(B['muscles'])
lab = np.empty(len(B.data.vertices), np.int32); B.data.attributes['muscle'].data.foreach_get('value', lab); co = np.array([v.co for v in B.data.vertices]); hands = {}
for s in 'LR':      # axe des doigts et normale de la paume, comme dans poses.py
    d = J['fingertips.' + s] - J['hand.' + s]; c = co[(lab == names.index('hand.' + s)) & ((co - np.array(J['hand.' + s])) @ np.array(d.normalized()) > .012)]
    w, e = np.linalg.eigh(np.cov((c - c.mean(0)).T)); f, n = V(e[:, 2]), V(e[:, 0]); hands['fingers.' + s] = r(f if f.dot(d) > 0 else -f); hands['palm.' + s] = r(-n if n.y > 0 else n)
json.dump(dict(parents={b.name: b.parent.name if b.parent else None for b in a.data.bones}, rest={b.name: r(b.matrix_local.to_quaternion()) for b in a.data.bones}, joints={k: r(v) for k, v in J.items()}, hands=hands), open(sys.argv[-1], 'w'), indent=0)
