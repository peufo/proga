"""Construit l'avatar articulé à partir d'Écorché (CC BY-SA 4.0, github.com/Charleeh/ecorche).

blender -b --factory-startup -P avatar.py -- <ecorche.glb> <avatar.blend>

Garde les muscles utiles à l'entraînement, regroupés ; mains, pieds et tête deviennent des formes
simples. Les articulations sont mesurées sur les os. Les pièces sont ensuite fondues en un seul corps
lisse, où chaque sommet connaît le muscle qu'il recouvre. Le résultat reste sous CC BY-SA 4.0.
"""
import bpy, sys, re, json, math
import numpy as np
from mathutils import Vector as V, kdtree

SRC, DST = sys.argv[sys.argv.index("--") + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)

# --- Lecture : nom -> (sommets, triangles) dans le repère du monde ---
parts = {}
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    me = o.data; me.calc_loop_triangles()
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co)
    mw = np.array(o.matrix_world); co = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    tr = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', tr)
    name = o.get('name', o.name); side = {'left': 'L', 'right': 'R'}.get(o.get('side'), 'M')
    base = ' '.join(re.sub(r'\b(left|right)\b', '', name, flags=re.I).split()).lower()
    parts[(base, side)] = (co, tr.reshape(-1, 3), o.get('layer'), o.get('tissue'))
bpy.ops.wm.read_factory_settings(use_empty=True)
P = lambda b, s: parts[(b, s)][0]

# --- Groupes : (motif, segments porteurs, triangles visés par côté) ---
HAND = r'phalanx of .*(finger|thumb)|metacarpal|capitate|hamate|lunate|pisiform|scaphoid|trapezium|trapezoid'
FOOT = r'phalanx of .*toe|metatarsal|calcaneus|cuboid|cuneiform|talus|navicular'
HANDM = r'of hand|pollicis (brevis|)$|opponens pollicis|adductor pollicis|abductor pollicis brevis|flexor pollicis brevis'
FOOTM = r'of foot|hallucis brevis|abductor hallucis|adductor hallucis|flexor digitorum brevis'
SKULL = r'(frontal|parietal|occipital|temporal|sphenoid|zygomatic|nasal|ethmoid) ?bone|^ethmoid|maxilla|mandible|masseter|temporalis'
FACE = r'tooth|sclera|nasal|alar cartilage|orbicularis|frontalis|zygomaticus|risorius|mentalis|depressor|levator labii|nasalis|procerus|pterygoid'
MUSCLES = {
    'trapezius_upper': (r'descending part of trapezius', 'scap clav neck head', 1500),
    'trapezius_middle': (r'transverse part of trapezius', 'scap thorax', 1200),
    'trapezius_lower': (r'ascending part of trapezius', 'scap thorax', 1500),
    'deltoid_anterior': (r'clavicular part of deltoid', 'clav hum', 1500),
    'deltoid_lateral': (r'acromial part of deltoid', 'scap hum', 1200),
    'deltoid_posterior': (r'spinal part of deltoid', 'scap hum', 1500),
    'pectoral': (r'pectoralis major', 'thorax clav hum', 3500),
    'serratus': (r'serratus anterior', 'thorax scap', 3000),
    'latissimus': (r'latissimus dorsi', 'thorax lumbar pelvis scap hum', 4000),
    'teres_major': (r'teres major', 'scap hum', 900),
    'rotator_cuff': (r'infraspinatus|teres minor|supraspinatus', 'scap hum', 1400),
    'rhomboids': (r'rhomboid', 'thorax scap', 900),
    'biceps': (r'biceps brachii|coracobrachialis', 'scap hum fore', 2000),
    'brachialis': (r'brachialis', 'hum fore', 1300),
    'triceps': (r'triceps brachii|anconeus', 'scap hum fore', 3000),
    'forearm_flexors': (r'flexor carpi|pronator teres|palmaris longus|flexor digitorum superficialis|flexor digitorum profundus|flexor pollicis longus', 'hum fore wrist', 3500),
    'forearm_extensors': (r'brachioradialis|extensor carpi|extensor digitorum$|extensor digiti minimi|extensor pollicis|abductor pollicis longus|supinator', 'hum fore wrist', 3500),
    'abdominals': (r'rectus abdominis', 'thorax lumbar pelvis', 2500),
    'obliques': (r'external oblique', 'thorax lumbar pelvis', 9000),
    'lower_back': (r'longissimus|iliocostalis|spinalis thoracis|multifidus lumborum', 'thorax lumbar pelvis neck', 3500),
    'neck': (r'sternocleidomastoid|splenius capitis|levator scapulae|scalenus|sternohyoid', 'thorax clav scap neck head', 3000),
    'gluteus_maximus': (r'gluteus maximus', 'pelvis fem', 1800),
    'gluteus_medius': (r'gluteus medius|gluteus minimus|tensor fasciae latae', 'pelvis fem', 1800),
    'hip_flexors': (r'psoas major|iliacus', 'lumbar pelvis fem', 2000),
    'quadriceps': (r'rectus femoris|vastus', 'pelvis fem tib', 5000),
    'sartorius': (r'sartorius', 'pelvis fem tib', 900),
    'hamstrings': (r'biceps femoris|semimembranosus|semitendinosus', 'pelvis fem tib', 3500),
    'adductors': (r'adductor (longus|magnus|brevis|minimus)|gracilis|pectineus', 'pelvis fem tib', 3000),
    'calves': (r'gastrocnemius|soleus|calcaneal tendon', 'fem tib foot', 3500),
    'leg_anterior': (r'tibialis anterior|fibularis (longus|brevis)|extensor (digitorum|hallucis) longus', 'tib foot', 3000),
}
BONES = {
    'bone_thorax': (r'thoracic vertebra|\brib$|sternum|manubrium|xiphoid|costal cartilage', 'thorax', 9000),
    'bone_lumbar': (r'lumbar vertebra', 'lumbar', 2500),
    'bone_neck': (r'atlas|axis|cervical vertebra', 'neck', 2000),
    'bone_pelvis': (r'hip bone|sacrum', 'pelvis', 4000),
    'bone_clavicle': (r'clavicle', 'clav', 500), 'bone_scapula': (r'scapula$', 'scap', 1500),
    'bone_humerus': (r'humerus', 'hum', 1200), 'bone_forearm': (r'radius|ulna$', 'fore wrist', 1200),
    'bone_femur': (r'femur', 'fem', 1500), 'bone_leg': (r'tibia$|fibula$|patella', 'tib', 1500),
}
SIDED = {'clav', 'scap', 'hum', 'fore', 'wrist', 'hand', 'fem', 'tib', 'foot', 'toes'}

def gather(rx, side, bone=None, veto=None):
    vs, ts, n = [], [], 0
    for (b, s), (co, tr, layer, tissue) in parts.items():
        if s != side or not re.search(rx, b) or (veto and re.search(veto, b)): continue
        if bone is not None and (layer == 'skeleton') != bone: continue
        vs.append(co); ts.append(tr + n); n += len(co)
    return (np.concatenate(vs), np.concatenate(ts)) if vs else None
def both(*g):
    g = [x for x in g if x]; n = 0; vs, ts = [], []
    for v, t in g: vs.append(v); ts.append(t + n); n += len(v)
    return np.concatenate(vs), np.concatenate(ts)

def make(name, geo, target, voxel=None, swell=0):
    me = bpy.data.meshes.new(name); me.from_pydata(geo[0].tolist(), [], geo[1].tolist()); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0003; bpy.ops.object.modifier_apply(modifier='w')
    if swell:    # épaissit avant de refermer la surface : pas de trous dans les os minces
        m = o.modifiers.new('e', 'DISPLACE'); m.strength = swell; m.mid_level = 0; bpy.ops.object.modifier_apply(modifier='e')
    if voxel:
        r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; bpy.ops.object.modifier_apply(modifier='r')
        s = o.modifiers.new('s', 'SMOOTH'); s.iterations = 12; s.factor = .5; bpy.ops.object.modifier_apply(modifier='s')
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > target:
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = target / n; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.shade_smooth(); o.select_set(False)
    return o

objs = {}   # nom -> (objet, segments, est un os)
seg = lambda names, s: [n + '.' + s if n in SIDED else n for n in names.split()]
for s in 'LR':
    for k, (rx, names, t) in MUSCLES.items():
        g = gather(rx, s, False)
        if k == 'biceps': g = gather(rx, s, False, 'femoris')
        if k == 'brachialis': g = gather(r'^brachialis', s, False)
        assert g, k
        if k == 'obliques':     # retire la gaine qui recouvre le grand droit, pour qu'il reste visible
            r = P('rectus abdominis', s); t0 = kdtree.KDTree(len(r))
            for i, c in enumerate(r): t0.insert(c, i)
            t0.balance(); far = np.array([t0.find(c)[2] > .011 for c in g[0]]); g = (g[0], g[1][far[g[1]].all(1)])
        objs[f'{k}.{s}'] = (make(f'{k}.{s}', g, t), seg(names, s), False)
    objs[f'hand.{s}'] = (make(f'hand.{s}', both(gather(HAND, s, True), gather(HANDM, s, False)), 2500, .004, .0035), seg('hand', s), True)
    objs[f'foot.{s}'] = (make(f'foot.{s}', both(gather(FOOT, s, True), gather(FOOTM, s, False)), 2500, .005, .0035), seg('foot toes', s), True)
for k, (rx, names, t) in BONES.items():
    if names.split()[0] in SIDED:
        for s in 'LR': objs[f'{k}.{s}'] = (make(f'{k}.{s}', gather(rx, s, True), t), seg(names, s), True)
    else:
        objs[k] = (make(k, both(*[gather(rx, s, True) for s in 'LRM']), t), [names], True)
objs['head'] = (make('head', both(*[gather(SKULL + '|' + FACE, s) for s in 'LRM']), 4000, .007, .005), ['head'], True)

# --- Articulations, mesurées sur les os (repère : z haut, -y devant, +x gauche) ---
def sphere(pts):
    A = np.c_[2 * pts, np.ones(len(pts))]; c = np.linalg.lstsq(A, (pts ** 2).sum(1), rcond=None)[0]
    return c[:3], math.sqrt(c[3] + (c[:3] ** 2).sum())
def ends(p, frac, top):
    z = p[:, 2]; lim = z.max() - frac * np.ptp(z) if top else z.min() + frac * np.ptp(z)
    q = p[z >= lim] if top else p[z <= lim]; return (q.min(0) + q.max(0)) / 2
J = {}; radii = {}
mid = lambda p: (p.min(0) + p.max(0)) / 2
for s, sg in (('L', 1), ('R', -1)):
    h = P('humerus', s); q = h[h[:, 2] > h[:, 2].max() - .045]; med = np.median(q[:, 0] * sg)
    c, radii['humerus'] = sphere(q[q[:, 0] * sg < med]); J['hum.' + s] = c
    J['fore.' + s] = ends(h, .05, False)
    r = np.r_[P('radius', s), P('ulna', s)]; J['hand.' + s] = ends(r, .06, False)
    f = P('femur', s); q = f[f[:, 2] > f[:, 2].max() - .035]; q = q[q[:, 0] * sg < np.quantile(q[:, 0] * sg, .6)]
    c, radii['femur'] = sphere(q); J['fem.' + s] = c
    J['tib.' + s] = ends(f, .06, False); J['foot.' + s] = mid(P('talus', s))
    mt = np.r_[P('first metatarsal bone', s), P('fifth metatarsal bone', s)]
    J['toes.' + s] = mt[mt[:, 1] < mt[:, 1].min() + .03].mean(0)
    cl = P('clavicle', s); x = cl[:, 0] * sg
    J['clav.' + s] = cl[x < x.min() + .012].mean(0); J['scap.' + s] = cl[x > x.max() - .012].mean(0)
    J['wrist.' + s] = (J['fore.' + s] + J['hand.' + s]) / 2
    hp = gather(HAND, s, True)[0]; J['fingertips.' + s] = hp[hp[:, 2] < hp[:, 2].min() + .01].mean(0)
    fp = gather(FOOT, s, True)[0]; J['toe_tips.' + s] = fp[fp[:, 1] < fp[:, 1].min() + .01].mean(0)
disk = lambda n: mid(P(f'intervertebral disk of {n} vertebra', 'M'))
J['pelvis'] = (J['fem.L'] + J['fem.R']) / 2
J['lumbar'] = disk('fifth lumbar'); 
J['thorax'] = (mid(P('twelfth thoracic vertebra', 'M')) + mid(P('first lumbar vertebra', 'M'))) / 2
J['neck'] = disk('seventh cervical'); J['head'] = mid(P('atlas', 'M'))
J['crown'] = np.array([0, J['head'][1], objs['head'][0].bound_box[1][2]])
for a, b in (('lumbar',) * 2, ('thorax',) * 2, ('neck',) * 2, ('head',) * 2): J[a][0] = 0

PARENT = {'pelvis': None, 'lumbar': 'pelvis', 'thorax': 'lumbar', 'neck': 'thorax', 'head': 'neck'}
TIP = {'pelvis': 'lumbar', 'lumbar': 'thorax', 'thorax': 'neck', 'neck': 'head', 'head': 'crown'}
for s in 'LR':
    for a, p, t in (('clav', 'thorax', 'scap'), ('scap', 'clav.', 'hum'), ('hum', 'scap.', 'fore'), ('fore', 'hum.', 'wrist'),
                    ('wrist', 'fore.', 'hand'), ('hand', 'wrist.', 'fingertips'), ('fem', 'pelvis', 'tib'), ('tib', 'fem.', 'foot'),
                    ('foot', 'tib.', 'toes'), ('toes', 'foot.', 'toe_tips')):
        PARENT[f'{a}.{s}'] = p + s if p.endswith('.') else p; TIP[f'{a}.{s}'] = f'{t}.{s}'
arm = bpy.data.objects.new('skeleton', bpy.data.armatures.new('skeleton')); bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for n, p in PARENT.items():
    b = arm.data.edit_bones.new(n); b.head = J[n]; b.tail = J[TIP[n]]
    if p: b.parent = arm.data.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
arm['joints'] = json.dumps({k: [float(x) for x in v] for k, v in J.items()})

# --- Poids : proximité des os porteurs, puis lissage le long du muscle ---
cloud = {}
def add(segname, geo): cloud.setdefault(segname, []).append(geo)
for k, (rx, names, _) in BONES.items():
    n = names.split()[0]
    for s in ('LR' if n in SIDED else ' '):
        if n == 'fore':
            r = gather(rx, s, True)[0]; m = J['wrist.' + s][2]; add('fore.' + s, r[r[:, 2] > m]); add('wrist.' + s, r[r[:, 2] <= m])
        elif n in SIDED: add(f'{n}.{s}', gather(rx, s, True)[0])
        else:
            for q in 'LRM':
                g = gather(rx, q, True)
                if g: add(n, g[0])
for s in 'LR': add('foot.' + s, gather(FOOT, s, True)[0])
add('head', both(*[gather(SKULL, q) for q in 'LRM'])[0])
trees = {}; WEIGHTS = {}
for n, l in cloud.items():
    p = np.concatenate(l)[::3]; t = kdtree.KDTree(len(p))
    for i, c in enumerate(p): t.insert(c, i)
    t.balance(); trees[n] = t
step = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
for name, (o, segs, isbone) in objs.items():
    me = o.data; n = len(me.vertices); co = np.array([v.co for v in me.vertices]); s = name[-1]
    if name.startswith('bone_forearm'):
        t = step(-co[:, 2], -J['fore.' + s][2], -J['hand.' + s][2]); W = np.c_[1 - t, t]
    elif name.startswith('foot'):
        t = step(-co[:, 1], -J['toes.' + s][1] - .012, -J['toes.' + s][1] + .012); W = np.c_[1 - t, t]
    elif len(segs) == 1: W = np.ones((n, 1))
    else:
        D = np.array([[trees[g].find(c)[2] for g in segs] for c in co])
        W = 1 / (D + .004) ** 3; W /= W.sum(1, keepdims=True)
        E = np.array([e.vertices for e in me.edges]); deg = np.bincount(E.ravel(), minlength=n)[:, None] + 1e-9
        for _ in range(14):
            A = np.zeros_like(W); np.add.at(A, E[:, 0], W[E[:, 1]]); np.add.at(A, E[:, 1], W[E[:, 0]])
            W = .5 * W + .5 * A / deg
        W /= W.sum(1, keepdims=True)
    WEIGHTS[name] = [co, W, segs]

# --- Corps continu ---
import bmesh
TORSO = 'abdominals obliques pectoral trapezius_upper trapezius_middle trapezius_lower lower_back latissimus neck rhomboids'.split()
def cut(name, geo):     # les tendons s'arrêtent au poignet et à la cheville : la main et le pied ont leur propre volume
    lim = J['hand.L'][2] + .012 if name.startswith('forearm') else J['foot.L'][2] + .035 if name.startswith('leg_anterior') else None
    return geo if lim is None else (geo[0], geo[1][(geo[0][geo[1]][:, :, 2] > lim).all(1)])
def geo(o):
    me = o.data; me.calc_loop_triangles(); return np.array([v.co for v in me.vertices]), np.array([t.vertices for t in me.loop_triangles])
def hull(pts, k=1.0):   # remplit une cavité (ventre, bassin, cage) pour ne garder que la surface externe
    c = pts.mean(0); bm = bmesh.new(); [bm.verts.new(c + (p - c) * k) for p in pts[::7]]
    bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.verts.index_update()
    g = np.array([v.co for v in bm.verts]), np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); return g
def blob(c, rad):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    g = np.array([v.co for v in bm.verts]) * rad + c, np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); return g
rib = geo(objs['bone_thorax'][0])[0]; pel = geo(objs['bone_pelvis'][0])[0]
waist = np.r_[rib[rib[:, 2] < rib[:, 2].min() + .10], pel[pel[:, 2] > pel[:, 2].max() - .05]]
fill = [hull(rib, .97), hull(pel, .93), hull(waist, .86), blob(np.array([0, J['neck'][1] - .025, J['neck'][2] + .05]), [.043, .043, .09])]
tips = [P(f'distal phalanx of {f}', 'L') for f in ('thumb', 'index finger', 'middle finger', 'ring finger', 'little finger')]
GEO = {n: cut(n, geo(o)) for n, (o, _, _) in objs.items()}
for n in GEO:           # ne garde que les sommets encore portés par une face
    u = np.zeros(len(GEO[n][0]), bool); u[GEO[n][1].ravel()] = True; WEIGHTS[n].append(u)
extra = [blob(t[t[:, 2] < t[:, 2].min() + .006].mean(0) + [0, 0, .005], [.0062, .0062, .0075]) for t in tips]    # bouts de doigts ronds
extra.append(blob(J['hand.L'] + [-.002, .001, .018], [.029, .0185, .042]))

# Pose de repos : bras écartés de 60°, pour que l'aisselle ne se soude pas au buste
ABD = math.radians(52); ARMS = ('hum', 'fore', 'wrist', 'hand')
def swing(c, s):
    a = -ABD if s == 'L' else ABD; m = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    return (c - J['hum.' + s]) @ m.T + J['hum.' + s]
for n, (c, W, segs, u) in WEIGHTS.items():
    s = n[-1]; w = sum(W[:, j] for j, g in enumerate(segs) if g[:-2] in ARMS)
    if np.ndim(w): WEIGHTS[n][0] = c + (swing(c, s) - c) * w[:, None]
GEO = {n: (WEIGHTS[n][0], GEO[n][1]) for n in GEO}
extra = [(swing(c, 'L'), t) for c, t in extra]
new = {f'{a}.{s}': swing(J[f'{a}.{s}'], s) for a in ('fore', 'wrist', 'hand', 'fingertips') for s in 'LR'}; J.update(new)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for n in PARENT: b = arm.data.edit_bones[n]; b.head = J[n]; b.tail = J[TIP[n]]
bpy.ops.object.mode_set(mode='OBJECT'); arm['joints'] = json.dumps({k: [float(x) for x in v] for k, v in J.items()})
fill += extra + [blob(J['foot.L'] + [0, .022, .075], [.015, .024, .075]), blob(J['neck'] + [.046, -.002, -.012], [.045, .029, .031])]
pieces = [GEO[n] for n, (o, _, _) in objs.items() if not n.endswith('.R') or n[:-2] in TORSO]
g = both(*pieces, *fill)
me = bpy.data.meshes.new('body'); me.from_pydata(g[0].tolist(), [], g[1].tolist()); me.update()
body = bpy.data.objects.new('body', me); bpy.context.scene.collection.objects.link(body)
bpy.context.view_layer.objects.active = body; body.select_set(True)
def mod(kind, **k):
    m = body.modifiers.new('m', kind); [setattr(m, a, b) for a, b in k.items()]; bpy.ops.object.modifier_apply(modifier='m')
mod('DISPLACE', strength=.0035, mid_level=0); mod('REMESH', mode='VOXEL', voxel_size=.0042); mod('SMOOTH', iterations=9, factor=.5)
# moitié gauche en miroir : les deux cuisses ne se soudent jamais, et le corps est symétrique
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(-1, 0, 0), clear_outer=True)
seen, best = set(), []
for v in bm.verts:      # seule la plus grande surface connexe est la peau
    if v in seen: continue
    st, comp = [v], []; seen.add(v)
    while st:
        x = st.pop(); comp.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y not in seen: seen.add(y); st.append(y)
    if len(comp) > len(best): best = comp
keep = set(best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context='VERTS')
for v in bm.verts:
    if abs(v.co.x) < .0004: v.co.x = 0
bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=.0003)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(body.data); bm.free()
mod('SMOOTH', iterations=3, factor=.5); bpy.ops.object.shade_smooth()

# Muscle recouvert et poids : pris sur les pièces les plus proches, puis lissés
me = body.data; n = len(me.vertices); co = np.array([v.co for v in me.vertices])
names = list(objs); ALL = list(PARENT); pts, own, wts = [], [], []
for i, nm in enumerate(names):
    c, W, segs, k = WEIGHTS[nm]
    full = np.zeros((k.sum(), len(ALL))); full[:, [ALL.index(g) for g in segs]] = W[k]
    pts.append(c[k]); own.append(np.full(k.sum(), i)); wts.append(full)
pts, own, wts = map(np.concatenate, (pts, own, wts))
tree = kdtree.KDTree(len(pts)); [tree.insert(p, i) for i, p in enumerate(pts)]; tree.balance()
SHEET = [.008 if nm.startswith('trapezius') else .004 * bool(re.match('latissimus|deltoid|pectoral|abdominals|gluteus_maximus', nm)) for nm in names]   # muscles de surface, prioritaires
W = np.zeros((n, len(ALL))); lab = np.zeros(n, int)
for i, c in enumerate(co):
    near = tree.find_n(c, 14); d = np.array([1 / (q[2] + .002) ** 2 for q in near[:6]]); W[i] = (wts[[q[1] for q in near[:6]]] * d[:, None]).sum(0) / d.sum(); lab[i] = own[min(near, key=lambda q: q[2] - SHEET[own[q[1]]])[1]]
E = np.array([e.vertices for e in me.edges]); deg = np.bincount(E.ravel(), minlength=n)
src, dst = np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]]; order = np.argsort(dst); src = src[order]; off = np.r_[0, np.cumsum(deg)[:-1]]
nb = lambda A: np.add.reduceat(A[src], off, axis=0) / deg.reshape(-1, *[1] * (A.ndim - 1))
for _ in range(16): W = .4 * W + .6 * nb(W)
W[W < .01] = 0; W /= W.sum(1, keepdims=True)
for j, g in enumerate(ALL):
    vg = body.vertex_groups.new(name=g)
    for i in np.nonzero(W[:, j])[0]: vg.add([int(i)], float(W[i, j]), 'REPLACE')
at = me.attributes.new('muscle', 'INT', 'POINT'); at.data.foreach_set('value', lab.astype(np.int32)); body['muscles'] = json.dumps(names)
nor = np.array([v.normal for v in me.vertices]); av = co
for _ in range(5): av = nb(av)
cav = ((av - co) * nor).sum(1)          # > 0 dans les creux, < 0 sur les bosses
for _ in range(2): cav = nb(cav)
at = me.attributes.new('cavity', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.clip(cav / .0012, -1, 1).astype(np.float32))
for o, _, _ in objs.values(): bpy.data.objects.remove(o)
bpy.data.orphans_purge(do_recursive=True)
md = body.modifiers.new('skeleton', 'ARMATURE'); md.object = arm; md.use_deform_preserve_volume = True
# Tronc et épaule en mélange linéaire (l'autre mode gonfle l'aisselle bras levés), membres en volume préservé
lin = body.vertex_groups.new(name='linear'); far = [j for j, g in enumerate(ALL) if g[:-2] in ('fore', 'wrist', 'hand', 'fem', 'tib', 'foot', 'toes')]
for i, x in enumerate(1 - W[:, far].sum(1)):
    if x > .01: lin.add([i], float(x), 'REPLACE')
md = body.modifiers.new('skeleton_linear', 'ARMATURE'); md.object = arm; md.use_deform_preserve_volume = False; md.use_multi_modifier = True; md.vertex_group = 'linear'
c = body.modifiers.new('smoothing', 'CORRECTIVE_SMOOTH'); c.iterations = 12; c.factor = .5; c.use_only_smooth = False
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=DST, compress=True)
print('AVATAR', n, 'sommets;', len(best), 'par moitié; rayons', {k: round(v * 1000, 1) for k, v in radii.items()})
