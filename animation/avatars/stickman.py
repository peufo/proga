"""Le bonhomme bâton, avatar par défaut : une tête et des traits, d'une articulation à l'autre.
blender -b avatar.blend -P avatars/stickman.py -- <sortie.glb>"""
import bpy, json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import export, material, rgb
OUT = sys.argv[sys.argv.index('--') + 1]
J = {k: np.array(v) for k, v in json.loads(bpy.data.objects['skeleton']['joints']).items()}
RADIUS, HEAD = .026, .112          # le poignet et les orteils sont à 23 mm du sol : plus épais, le trait s'y enfoncerait
INK = material('ink', rgb('2BA89B'), .7); PIECES = []

def capsule(a, b, start, end=None, r=RADIUS, sides=12, rings=3):
    """Trait de a à b. Porté par l'os `start`, ou tendu de `start` à `end` si le trait relie deux os."""
    a, b = np.array(a, float), np.array(b, float); z = b - a; L = np.linalg.norm(z); z = z / L if L else np.array([0, 0, 1.]); x = np.cross(z, [0, 1, 0] if abs(z[1]) < .9 else [1, 0, 0]); x /= np.linalg.norm(x); y = np.cross(z, x)
    lat = np.r_[np.linspace(-math.pi / 2, 0, rings + 1)[1:], np.linspace(0, math.pi / 2, rings + 1)[:-1]]; v, t = [a - z * r], [0]
    for i, l in enumerate(lat):
        e = i >= rings
        for s in np.linspace(0, 2 * math.pi, sides, endpoint=False): v.append((b if e else a) + r * (math.cos(l) * (math.cos(s) * x + math.sin(s) * y) + math.sin(l) * z)); t.append(int(e))
    v.append(b + z * r); t.append(1); n = len(lat); q = lambda i, k: 1 + i * sides + k % sides
    f = [(0, q(0, k + 1), q(0, k)) for k in range(sides)] + [(q(i, k), q(i, k + 1), q(i + 1, k + 1), q(i + 1, k)) for i in range(n - 1) for k in range(sides)] + [(len(v) - 1, q(n - 1, k), q(n - 1, k + 1)) for k in range(sides)]
    me = bpy.data.meshes.new('line'); me.from_pydata([p.tolist() for p in v], [], f); me.update(); me.materials.append(INK); o = bpy.data.objects.new('line', me); bpy.context.scene.collection.objects.link(o)
    t = np.array(t, float); PIECES.append((o, {start: 1 - t, end: t} if end else start))

mid = lambda k: (J[k + '.L'] + J[k + '.R']) / 2
hips = mid('fem'); shoulders = np.array([0, *mid('hum')[1:]]); skull = J['head'] * [0, 1, 1] + [0, -.005, .075]
capsule(hips, J['lumbar'], 'pelvis'); capsule(J['lumbar'], J['thorax'], 'lumbar'); capsule(J['thorax'], shoulders, 'thorax')
capsule(shoulders, J['neck'], 'thorax'); capsule(J['neck'], J['head'], 'neck'); capsule(J['head'], skull, 'head'); capsule(skull, skull + [0, 0, 1e-4], 'head', r=HEAD, sides=28, rings=9)
for s in ('.L', '.R'):
    capsule(shoulders, J['hum' + s], 'thorax', 'scap' + s); capsule(hips, J['fem' + s], 'pelvis')
    for a, b in (('hum', 'fore'), ('fore', 'hand'), ('fem', 'tib'), ('tib', 'foot'), ('foot', 'toes')): capsule(J[a + s], J[b + s], a + s)
    capsule(J['hand' + s], J['hand' + s] + (J['fingertips' + s] - J['hand' + s]) * .5, 'hand' + s, r=.023)
    capsule(J['toes' + s], J['toes' + s] + (J['toe_tips' + s] - J['toes' + s]) * .5, 'toes' + s, r=.023)
export(PIECES, OUT)
