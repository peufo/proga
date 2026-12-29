"""Met l'avatar en mouvement et le rend.

blender -b avatar.blend -P poses.py -- pushup|lsit|handstand <dossier> [instants en s, ou "all"] [début:fin d'images]

Repère : x vers la tête (pompe) ou vers l'avant, y à gauche, z vers le haut. Mètres et degrés.
"""
import bpy, sys, json, math, os
import numpy as np
from mathutils import Vector as V, Matrix as M, Quaternion as Q

a = sys.argv[sys.argv.index("--") + 1:]
NAME, OUT, WHEN = a[0], a[1], a[2] if len(a) > 2 else 'all'
RANGE = [int(x) for x in a[3].split(':')] if len(a) > 3 else None
FPS = 24
arm = bpy.data.objects['skeleton']
J = {k: V(v) for k, v in json.loads(arm['joints']).items()}
BN = [b.name for b in arm.data.bones]; PAR = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)); FRONT = -Y
SIDES = (('L', 1), ('R', -1))
rad = math.radians

smooth = lambda t: t * t * (3 - 2 * t)
def track(keys, t):
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1: return a + (b - a) * smooth((t - t0) / (t1 - t0))
    return keys[-1][1]
def rot(axis, deg): return M.Rotation(rad(deg), 3, axis)
def frame(a, h):
    a = a.normalized(); h = (h - a * h.dot(a)).normalized(); return M((a, h, a.cross(h))).transposed()
def align(a0, h0, a, h): return frame(a, h) @ frame(a0, h0).transposed()
def trunk(up, front):    # rotation qui amène (haut, avant) de repos vers (up, front)
    return align(Z, FRONT, up, front)
def d(deg): return V((math.cos(rad(deg)), 0, math.sin(rad(deg))))

BODY = bpy.data.objects['body']; NAMES = json.loads(BODY['muscles'])
def attr(name, kind):
    a = BODY.data.attributes[name].data; v = np.empty(len(a), kind); a.foreach_get('value', v); return v
LAB = attr('muscle', np.int32); CO = np.array([v.co for v in BODY.data.vertices])
SOLE = -float(CO[:, 2].min())       # épaisseur ajoutée sous le pied
HANDV = {}
for s, _ in SIDES:
    co = CO[(LAB == NAMES.index('hand.' + s)) & ((CO - np.array(J['hand.' + s])) @ np.array((J['fingertips.' + s] - J['hand.' + s]).normalized()) > .012)]
    w, e = np.linalg.eigh(np.cov((co - co.mean(0)).T)); f, n = V(e[:, 2]), V(e[:, 0])
    if f.dot(J['fingertips.' + s] - J['hand.' + s]) < 0: f = -f
    if n.y > 0: n = -n
    HANDV[s] = (co, f, n)
def hand_rot(s, fingers, palm): return align(HANDV[s][1], HANDV[s][2], fingers, palm)
def palm_height(s, R):   # hauteur du poignet quand la paume repose au sol
    co = HANDV[s][0]; z = (np.array(R) @ (co - np.array(J['hand.' + s])).T)[2]; return -float(np.quantile(z, .01))

def place(R, p, n, Rn):
    q = PAR[n]; R[n] = Rn; p[n] = p[q] + R[q] @ (J[n] - J[q])
def torso(root, lum=0, tho=0, neck=0, head=0, clav=(0, 0), scap=(0, 0, 0)):
    """Flexions en degrés (positives vers l'avant). clav = (élévation, protraction),
    scap = (sonnette latérale, bascule postérieure, rotation interne), par rapport au segment parent."""
    R, p = {'pelvis': root}, {'pelvis': V((0, 0, 0))}
    for n, f in (('lumbar', lum), ('thorax', tho), ('neck', neck), ('head', head)):
        place(R, p, n, R[PAR[n]] @ rot(X, f))
    for s, k in SIDES:
        place(R, p, 'clav.' + s, R['thorax'] @ rot(Z, -k * clav[1]) @ rot(Y, -k * clav[0]))
        place(R, p, 'scap.' + s, R['clav.' + s] @ rot(Z, -k * scap[2]) @ rot(Y, -k * scap[0]) @ rot(X, scap[1]))
        place(R, p, 'hum.' + s, M.Identity(3))
    return R, p
def shift(p, v):
    for n in p: p[n] = p[n] + v
def limb(R, p, up, lo, end, target, pole, s):
    """Segment à deux os ; `pole` : côté vers lequel pointe l'articulation du milieu."""
    U, L, En = (f'{n}.{s}' for n in (up, lo, end))
    a, b = (J[L] - J[U]).length, (J[En] - J[L]).length
    S = p[U]; v = target - S; D = min(v.length, (a + b) * .99999); u = v.normalized()
    x = (a * a - b * b + D * D) / (2 * D); q = (pole - u * pole.dot(u)).normalized()
    E = S + u * x + q * math.sqrt(max(a * a - x * x, 0)); W = S + u * D
    sg = 1 if up == 'hum' else -1            # le coude plie vers l'avant, le genou vers l'arrière
    h0 = (J[L] - J[U]).cross(FRONT * sg); h = (E - S).cross(-q)
    R[U] = align(J[L] - J[U], h0, E - S, h); R[L] = align(J[En] - J[L], h0, W - E, h)
    p[L], p[En] = E, W
twist = {}
def arms(R, p, wrists, hands, pole):
    for s, k in SIDES:
        limb(R, p, 'hum', 'fore', 'hand', wrists[s], V((pole[0], k * pole[1], pole[2])), s)
        R['hand.' + s] = hands[s]
        ax = (J['hand.' + s] - J['fore.' + s]).normalized(); q = (R['fore.' + s].transposed() @ hands[s]).to_quaternion()
        t = 2 * math.atan2(V((q.x, q.y, q.z)).dot(ax), q.w); t = (t + math.pi) % (2 * math.pi) - math.pi
        twist[s] = math.degrees(t)
        R['wrist.' + s] = R['fore.' + s] @ Q(ax, t).to_matrix()
        p['wrist.' + s] = p['fore.' + s] + R['fore.' + s] @ (J['wrist.' + s] - J['fore.' + s])
def legs(R, p, thigh, shank, foot, toes=None, spread=0):
    """Rotations du monde données pour la cuisse, la jambe et le pied."""
    for s, k in SIDES:
        place(R, p, 'fem.' + s, rot(X, k * spread) @ thigh if spread else thigh)
        place(R, p, 'tib.' + s, shank); place(R, p, 'foot.' + s, foot); place(R, p, 'toes.' + s, toes or foot)

MASS = [('head', 'crown', 'head', .5, .081)] + [(f'{a}.{s}', f'{b}.{s}', f'{a}.{s}', f, m) for s in 'LR' for a, b, f, m in
        (('hum', 'fore', .436, .028), ('fore', 'hand', .43, .016), ('hand', 'fingertips', .4, .006),
         ('fem', 'tib', .433, .1), ('tib', 'foot', .433, .0465), ('foot', 'toe_tips', .4, .0145))]
def com(R, p):
    c = V((0, 0, 0)); m = 0
    for a, b, sg, f, w in MASS:
        c += (p[a] + R[sg] @ ((J[b] - J[a]) * f)) * w; m += w
    for a, b, w in (('pelvis', 'lumbar', .142), ('lumbar', 'thorax', .139), ('thorax', 'neck', .216)):
        c += (p[a] + R[a] @ ((J[b] - J[a]) * .5)) * w; m += w
    return c / m
def solve(f, lo, hi):    # racine de f, croissante ou non
    s = f(lo) > 0
    for _ in range(45):
        mid = (lo + hi) / 2
        if (f(mid) > 0) == s: lo = mid
        else: hi = mid
    return (lo + hi) / 2

# --- Pompe : pied fixe, le corps pivote à la cheville ---
def pushup(t, cfg=dict(y=.30, back=.10, low=.215, pole=(-1, .8, .25))):
    k = track([(0, 0), (.4, 0), (1.9, 1), (2.2, 1), (3.4, 0), (3.7, 0)], t)
    foot = trunk(V((-math.cos(rad(20)), 0, -math.sin(rad(20)))) * -1, V((math.sin(rad(20)), 0, -math.cos(rad(20)))))
    toes = trunk(Z, X); ball = V((0, 0, J['toes.L'].z + SOLE)); ank = ball + foot @ (J['foot.L'] - J['toes.L'])
    hands = {s: hand_rot(s, X, -Z) for s, _ in SIDES}
    def body(th, c):
        B = trunk(d(th), d(th - 90))
        R, p = torso(B, neck=-6, head=-6, clav=c); legs(R, p, B, B, foot, toes)
        shift(p, V((ank.x - p['foot.L'].x, 0, ank.z - p['foot.L'].z))); return R, p
    TOP, LOW = (0, 14), (0, -12)
    pz = palm_height('L', hands['L']); L = (J['fore.L'] - J['hum.L']).length + (J['hand.L'] - J['fore.L']).length
    def topz(th):
        _, p = body(th, TOP); q = p['hum.L']
        return q.z - pz - math.sqrt((L * .996) ** 2 - (cfg['y'] - q.y) ** 2 - cfg['back'] ** 2)
    th1 = solve(topz, 0, 40); hx = body(th1, TOP)[1]['hum.L'].x - cfg['back']
    th0 = solve(lambda th: body(th, LOW)[1]['hum.L'].z - cfg['low'], -10, 40)
    R, p = body(th1 + (th0 - th1) * k, (0, 14 - 26 * k))
    arms(R, p, {s: V((hx, g * cfg['y'], pz)) for s, g in SIDES}, hands, cfg['pole']); return R, p

# --- Appui bras tendus, équilibré sur les mains ---
def support(build, hands, wz, wy, target, pole, lean_range, free=0):
    L = (J['fore.L'] - J['hum.L']).length + (J['hand.L'] - J['fore.L']).length
    def go(lean):
        R, p = build(); q = p['hum.L']; dx = L * math.sin(rad(lean)); dy = q.y - wy
        shift(p, V((dx - q.x, 0, wz + math.sqrt((L * .9995) ** 2 - dx * dx - dy * dy) - q.z)))
        arms(R, p, {s: V((0, g * wy, wz)) for s, g in SIDES}, hands, pole); return R, p
    return go(solve(lambda l: com(*go(l)).x - target, *lean_range) * (1 - free))

BLOCK = .20
def lsit(t):
    T = [0, .5, 1.5, 2.0, 3.1, 5.1, 6.1, 6.6, 7.5]; k = lambda *v: track(list(zip(T, v)), t)
    thigh, shank, foot = k(32.5, 32.5, 42, 42, 0, 0, 42, 42, 32.5), k(-88, -88, -112, -112, 0, 0, -112, -112, -88), k(-5, -5, -35, -35, 40, 40, -35, -35, -5)      # jambes tendues : pointe de 50°
    lean, dep = k(2, 2, 8, 8, 10, 10, 8, 8, 2), k(2, 2, -9, -9, -11, -11, -9, -9, 2)
    seg = lambda deg: trunk(-d(deg), d(deg + 90))
    up = lambda deg: trunk(V((math.sin(rad(deg)), 0, math.cos(rad(deg)))), d(-deg))
    def build():
        R, p = torso(up(lean - 14), lum=10, tho=10, neck=-4, head=-4, clav=(dep, 6))
        legs(R, p, seg(thigh), seg(shank), trunk(d(foot + 90), d(foot))); return R, p
    hands = {s: hand_rot(s, V((1, g * .25, 0)), -Z) for s, g in SIDES}
    return support(build, hands, BLOCK + palm_height('L', hands['L']), .235, .055, (-.6, 1, 0), (-35, 35), free=1 - k(0, 0, 1, 1, 1, 1, 1, 1, 0))

def handstand(t):
    # Le dos regarde vers +x, comme les doigts.
    B = trunk(-Z, -X)
    def build():
        R, p = torso(B, lum=2, tho=0, neck=-8, head=-10, clav=(30, -5), scap=(8, 5, 10))
        F = trunk(d(180 + 40), d(180 - 50)); legs(R, p, B, B, F); return R, p      # pointe de 50°
    hands = {s: hand_rot(s, V((1, g * .12, 0)), -Z) for s, g in SIDES}
    return support(build, hands, palm_height('L', hands['L']), .19, .055 + .004 * math.sin(t * math.tau / 3), (-.1, 1, 0), (-35, 35))

POSE, DUR, KEY = {'pushup': (pushup, 3.7, (0, 2)), 'lsit': (lsit, 7.5, (0, 1.75, 4)), 'handstand': (handstand, 6, (0,))}[NAME]

ARMN = [b for b in BN]
REST = {n: arm.data.bones[n].matrix_local.copy() for n in BN}
def apply(R, p, fr=None):
    W = {n: M.Translation(p[n]) @ R[n].to_4x4() @ M.Translation(-J[n]) @ REST[n] for n in BN}
    for n in BN:
        b = arm.pose.bones[n]; q = PAR[n]
        b.matrix_basis = (REST[q].inverted() @ REST[n]).inverted() @ W[q].inverted() @ W[n] if q else REST[n].inverted() @ W[n]
        if fr is not None:
            for c in ('location', 'rotation_quaternion'): b.keyframe_insert(c, frame=fr)

# --- Contrôles ---
def ang(u, v): return math.degrees(u.angle(v))
def check(t):
    R, p = POSE(t); c = com(R, p); s = 'L'; ua = p['fore.L'] - p['hum.L']; fa = p['hand.L'] - p['fore.L']
    r = dict(t=t, elbow=180 - ang(ua, fa), arm_torso=ang(ua, p['pelvis'] - p['neck']), forearm_vert=ang(-fa, Z), pronation=twist['L'],
             hip=180 - ang(p['tib.L'] - p['fem.L'], p['lumbar'] - p['pelvis']) , com_vs_wrist_mm=(c.x - p['hand.L'].x) * 1000)
    if NAME == 'pushup': r['hands_load_pct'] = 100 * (c.x) / (p['hand.L'].x + .05)
    print('POSE', json.dumps({k: round(v, 1) for k, v in r.items()}))

# --- Scène ---
sc = bpy.context.scene
def mat(name, rgb, rough=.55, alpha=1):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; return m
FLOOR, BLOCK_MAT = mat('floor', (.80, .82, .82), .9), mat('block', (.16, .20, .21), .7)
ROLES = {'pushup': ('pectoral triceps deltoid_anterior', 'serratus abdominals obliques'),
         'lsit': ('hip_flexors quadriceps abdominals triceps', 'trapezius_lower latissimus pectoral obliques'),
         'handstand': ('deltoid_anterior deltoid_lateral trapezius_upper triceps serratus', 'trapezius_middle trapezius_lower forearm_flexors abdominals obliques gluteus_maximus')}[NAME]
# Teinte par sommet : muscles principaux et secondaires, bords adoucis, creux légèrement ombrés
me = BODY.data; E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
deg = np.bincount(E.ravel(), minlength=len(CO))[:, None]
ids = lambda k: np.isin(LAB, [i for i, n in enumerate(NAMES) if n.split('.')[0] in ROLES[k].split()])
mask = np.c_[ids(0), ids(1)].astype(float)
for _ in range(14):
    m = np.zeros_like(mask); np.add.at(m, E[:, 0], mask[E[:, 1]]); np.add.at(m, E[:, 1], mask[E[:, 0]]); mask = .4 * mask + .6 * m / deg
mask = np.clip((mask - .35) / .3, 0, 1); cav = attr('cavity', np.float32)[:, None]
SKIN, MAIN, SEC = np.array([(.80, .62, .52), (.78, .075, .06), (.95, .42, .07)])
rgb = SKIN + (SEC - SKIN) * mask[:, 1:]; rgb = rgb + (MAIN - rgb) * mask[:, :1]
rgb = np.clip(rgb * (1 - .42 * np.clip(cav, 0, 1) + .06 * np.clip(-cav, 0, 1)), 0, 1)
at = me.attributes.new('tint', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[rgb, np.ones(len(rgb))].astype(np.float32).ravel())
skin = mat('skin', (1, 1, 1), .48); nt = skin.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'tint'; nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
b.inputs['Coat Weight'].default_value = .15; b.inputs['Coat Roughness'].default_value = .4
me.materials.clear(); me.materials.append(skin)
print('SURFACE', {n: int((LAB == i).sum()) for i, n in enumerate(NAMES) if n.endswith('L') and n.split('.')[0] in ' '.join(ROLES).split()})
bpy.ops.mesh.primitive_plane_add(size=300); bpy.context.object.data.materials.append(FLOOR)
if NAME == 'lsit':
    for g in (1, -1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(.05, g * .25, BLOCK / 2)); o = bpy.context.object; o.name = 'block'      # export.py les reconnaît à ce nom
        o.scale = (.30, .15, BLOCK); o.data.materials.append(BLOCK_MAT)
HX = POSE(0)[1]['hand.L'].x
VIEW = {'pushup': [((.85, 0, .36), (2.6, 4.2, 1.64), 2.1), ((.85, 0, .22), (4.6, 2.2, .5), 1.6)],
        'lsit': [((.38, 0, .46), (2.7, 4.4, 1.21), 1.95), ((.1, 0, .55), (-3.4, 3.6, 1.6), 1.5)],
        'handstand': [((0, 0, .95), (-3.4, 3.8, 1.5), 2.35), ((0, 0, .95), (4, 3.2, 1.5), 2.35)]}[NAME]
CLOSE = {'pushup': [((HX, .28, .1), (HX + 1.5, 2.2, .9), .5), ((.05, .08, .08), (-1.6, 2, .7), .5)],
         'lsit': [((.03, .24, .28), (1.8, 2, 1.1), .5), ((0, 0, .85), (2, 2.4, 1.3), .7)],
         'handstand': [((.03, .19, .08), (2, 1.6, .9), .5), ((0, 0, .55), (2.4, 3, .8), .9), ((0, 0, .55), (-2.4, 3, .8), .9)]}[NAME] if WHEN != 'all' else []
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
def look(v):
    t, e, s = V(v[0]), V(v[1]), v[2]; cam.location = e; cam.rotation_euler = (t - e).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = s
CUES = {'pushup': ('Pompe', ['Tête, bassin et talons alignés', 'Coudes vers l’arrière, à 45° environ', 'Omoplates libres : serrées en bas, écartées en haut'],
                  ['pectoraux, triceps, deltoïde antérieur'], ['dentelé, abdominaux, obliques']),
        'lsit': ('L-sit', ['Coudes verrouillés', 'Épaules basses, loin des oreilles', 'Jambes tendues, à l’horizontale'],
                 ['fléchisseurs de hanche, quadriceps,', 'abdominaux, triceps'], ['trapèze inférieur, grand dorsal,', 'pectoraux, obliques']),
        'handstand': ('Handstand', ['Bras tendus, pousser le sol', 'Épaules vers les oreilles', 'Côtes rentrées, fessiers serrés'],
                      ['deltoïdes, trapèze supérieur, triceps, dentelé'], ['abdominaux, obliques, fessiers, avant-bras'])}[NAME]
def labels(scale, ratio):
    w, h = (scale, scale / ratio) if ratio > 1 else (scale * ratio, scale); u = min(w / 2.1, h / 1.5)
    ink = {k: mat('text_' + k, c, 1) for k, c in dict(n=(.02, .03, .03), p=(.55, .01, .01), s=(.50, .17, .01)).items()}
    def text(body, y, size, m):
        c = bpy.data.curves.new('text', 'FONT'); c.body = body; c.size = size * u; c.materials.append(ink[m])
        o = bpy.data.objects.new('text', c); sc.collection.objects.link(o); o.parent = cam; o.location = (-w / 2 + .08 * u, y, -1); o.visible_shadow = False
    y = h / 2 - .15 * u; text(CUES[0], y, .11, 'n')
    for i, c in enumerate(CUES[1]): text('–  ' + c, y - (.10 + i * .068) * u, .048, 'n')
    rows = [('Principaux : ' + CUES[2][0], 'p')] + [(c, 'p') for c in CUES[2][1:]] + [('Secondaires : ' + CUES[3][0], 's')] + [(c, 's') for c in CUES[3][1:]]
    for i, (c, m) in enumerate(reversed(rows)): text(c, -h / 2 + (.07 + i * .062) * u, .045, m)
tgt = V(VIEW[0][0])
for loc, e, size in (((2, 4, 6), 2.2, .25), ((-5, 3, 3), .7, .6)):
    l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.angle = size; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (tgt - V(loc)).to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new('world'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.9, .93, .93, 1); bg.inputs[1].default_value = .55
sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 16; sc.view_settings.view_transform = 'Standard'
sc.render.fps = FPS; sc.render.image_settings.file_format = 'PNG'
sc.render.resolution_x, sc.render.resolution_y = (960, 720) if NAME != 'handstand' else (720, 900)

def surface():
    dg = bpy.context.evaluated_depsgraph_get(); e = BODY.evaluated_get(dg); m = e.to_mesh()
    c = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', c); e.to_mesh_clear(); c = c.reshape(-1, 3)
    return c, np.linalg.norm(c[E[:, 0]] - c[E[:, 1]], axis=1)
L0 = surface()[1]; GOOD = L0 > .001
labels(VIEW[0][2], sc.render.resolution_x / sc.render.resolution_y)
for t in KEY:
    check(t); apply(*POSE(t)); bpy.context.view_layer.update(); c, l = surface(); k = (l / L0)[GOOD]; far = E[GOOD][(k > 2.5) | (k < .25)][:, 0]
    z = np.unique([NAMES[i].split('.')[0] for i in LAB[far]], return_counts=True)
    print('ETIREMENT', t, 'point bas mm', round(c[:, 2].min() * 1000, 1), '; p1/p99', np.round(np.quantile(k, [.01, .99]), 2).tolist(), '; excès', dict(sorted(zip(z[0].tolist(), z[1].tolist()), key=lambda x: -x[1])[:6]))
if WHEN != 'all':
    for t in map(float, WHEN.split(',')):
        apply(*POSE(t)); bpy.context.view_layer.update()
        for i, v in enumerate(VIEW + CLOSE):
            look(v); sc.render.filepath = os.path.join(OUT, f'{NAME}_t{t:g}_v{i}.png'); bpy.ops.render.render(write_still=True)
else:
    N = round(DUR * FPS); lo, hi = RANGE or (1, N); look(VIEW[0])
    for f in range(1, N + 1): apply(*POSE((f - 1) / FPS), f)
    sc.frame_start, sc.frame_end = 1, N
    if lo == 1:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), f'avatar-{NAME}.blend'), compress=True, copy=True)
    for f in range(lo, hi + 1):
        sc.frame_set(f)
        if NAME == 'handstand':      # tour complet autour du corps
            t, e, z = VIEW[0]; q = rot(Z, 360 * (f - 1) / N) @ V((e[0], e[1], 0)); look((t, (q.x, q.y, e[2]), z))
        sc.render.filepath = os.path.join(OUT, f'{NAME}_{f:04d}.png'); bpy.ops.render.render(write_still=True)
