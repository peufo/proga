"""Mannequins articulés : un corps en pièces rigides, une par os, posé avec les fichiers de mouvement.
blender -b ../avatar.blend -P mannequins.py -- <variante> <dossier images> [t,pushup,lsit,handstand]
blender -b ../avatar.blend -P mannequins.py -- <variante> <sortie.glb>      (allégé, pour l'app)
Repère de modelage : corps en T, x vers sa gauche, -y vers l'avant, z vers le haut. Mètres."""
import bpy, sys, os, json, math, glob, tempfile
import numpy as np, openvdb as vdb
from mathutils import Vector as V, Matrix as M, Quaternion as Q
a = sys.argv[sys.argv.index('--') + 1:]; KIND, OUT = a[0], a[1]; WHAT = (a[2] if len(a) > 2 else 't,pushup,lsit,handstand').split(',')
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.environ.get('ANIMATION_ROOT', os.path.join(HERE, '..'))

# --- Squelette : pose en T, puis lecture des mouvements ---
argv, tmp = sys.argv, tempfile.mkdtemp(); sys.argv = ['x', tmp + '/t.npz']
exec(open(os.path.join(ROOT, 'styles/t_body.py')).read(), g := {}); sys.argv = argv
Z = np.load(tmp + '/t.npz'); J = {k: np.array(v) for k, v in json.loads(str(Z['J'])).items()}
arm = bpy.data.objects['skeleton']; sc = bpy.context.scene; BONES = [b.name for b in arm.data.bones]
def world():
    bpy.context.view_layer.update(); return {b: arm.pose.bones[b].matrix.copy() for b in BONES}
WT = {k: v.copy() for k, v in world().items()}
HN = np.array([0, -.2425, -.9701]); HV = np.array([0, -.9701, .2425])          # paume et côté du pouce, en T
nm = json.loads(str(Z['names'])); mq = Z['co'][Z['lab'] == nm.index('hand.L')] - J['hand.L']; PALM = float(np.quantile((mq @ HN)[mq[:, 0] > .012], .99)); SOLE = float(Z['co'][:, 2].min())
print('PAUME', PALM, 'SEMELLE', SOLE)
KEYT = {'pushup': 2.05, 'lsit': 4.0, 'handstand': 0}
def motion(kind):
    sys.path.insert(0, os.path.join(ROOT, 'movements')); import check
    D, source = next(m for m in map(check.load, glob.glob(os.path.join(ROOT, '../exercises/*/movement.json'))) if m[0]['name'] == kind)
    if e := check.check(D, source['CONTACTS'])[0]: print('REFUSÉ', kind, *e, sep='\n   - '); sys.stdout.flush(); os._exit(1)
    i = round(KEYT[kind] * D['fps'])
    for n, r in zip(D['bones'], D['rotations'][i]):
        p = arm.pose.bones[n]; p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = Q(r); p.location = (0, 0, 0)
    arm.pose.bones['pelvis'].location = V(D['pelvis'][i]); return world()

# --- Formes ---
X, Y, Zv = np.eye(3)
class S:
    def __init__(s, f, lo, hi): s.f, s.lo, s.hi = f, np.array(lo, float), np.array(hi, float)
    def __add__(s, o): return s.u(o)
    def u(s, o, k=.004): return S(lambda p: smin(s.f(p), o.f(p), k), np.minimum(s.lo, o.lo), np.maximum(s.hi, o.hi))
    def cut(s, o, k=.003): return S(lambda p: -smin(-s.f(p), o.f(p), k), s.lo, s.hi)
    def inter(s, o, k=.002): return S(lambda p: -smin(-s.f(p), -o.f(p), k), s.lo, s.hi)
    def off(s, d): return S(lambda p: s.f(p) - d, s.lo - d, s.hi + d)
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def cone(a, b, ra, rb=None):
    a, b = np.array(a, float), np.array(b, float); rb = ra if rb is None else rb; u = b - a; L = max(u @ u, 1e-9); r = max(ra, rb)
    def f(p):
        q = p - a; t = np.clip(q @ u / L, 0, 1); return np.linalg.norm(q - t[..., None] * u, axis=-1) - (ra + (rb - ra) * t)
    return S(f, np.minimum(a, b) - r, np.maximum(a, b) + r)
def ball(c, r): return cone(c, c, r)
def ell(c, r):
    c, r = np.array(c, float), np.array(r, float)
    def f(p):
        q = p - c; k0 = np.linalg.norm(q / r, axis=-1); return k0 * (k0 - 1) / np.maximum(np.linalg.norm(q / r ** 2, axis=-1), 1e-6)
    return S(f, c - r, c + r)
def box(c, h, r=.005):
    c, h = np.array(c, float), np.array(h, float)
    def f(p):
        q = np.abs(p - c) - h + r; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
    return S(f, c - h, c + h)
def pchip(x, y, q):
    h = np.diff(x); d = np.diff(y) / h; m = np.r_[d[0], [0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(d, d[1:])], d[-1]]
    i = np.clip(np.searchsorted(x, q) - 1, 0, len(h) - 1); t = (q - x[i]) / h[i]
    return (1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1]
def loft(o, ax, up, keys, n=2.2, cap=.016):
    """Tronçon : à chaque abscisse t, une demi-largeur, une demi-épaisseur et un décalage vers `up`."""
    o, ax, up = np.array(o, float), np.array(ax, float), np.array(up, float); ax = ax / np.linalg.norm(ax); up = up - ax * (up @ ax); up /= np.linalg.norm(up); sd = np.cross(up, ax)
    K = np.array([(*k, 0)[:4] for k in keys], float); t0, t1 = K[0, 0], K[-1, 0]; T = np.linspace(t0, t1, 256); C = [pchip(K[:, 0], K[:, i], T) for i in (1, 2, 3)]
    def f(p):
        q = p - o; t = q @ ax; A, B, D = [np.interp(t, T, c) for c in C]; r = (np.abs(q @ sd / A) ** n + np.abs((q @ up - D) / B) ** n + 1e-12) ** (1 / n)
        return -smin(-(r - 1) * np.minimum(A, B), np.minimum(t - t0, t1 - t), cap)
    m = K[:, 1:3].max() + np.abs(K[:, 3]).max(); e = np.abs(ax) * 0 + m; P = np.array([o + ax * t0, o + ax * t1]); return S(f, P.min(0) - e, P.max(0) + e)
def slab(ax, lo, hi):
    ax = np.array(ax, float); return S(lambda p: np.maximum(lo - p @ ax, p @ ax - hi), [0] * 3, [0] * 3)
def front(f2): return S(lambda p: np.maximum(f2(p[..., 0], p[..., 2]), p[..., 1] - .02), [0] * 3, [0] * 3)      # motif 2D projeté de face
def seg2(a, b, ra, rb=None):
    a, b = np.array(a, float), np.array(b, float); u = b - a; L = max(u @ u, 1e-9); rb = ra if rb is None else rb
    def f(x, z):
        t = np.clip(((x - a[0]) * u[0] + (z - a[1]) * u[1]) / L, 0, 1); return np.hypot(x - a[0] - t * u[0], z - a[1] - t * u[1]) - (ra + (rb - ra) * t)
    return f
def sym2(f): return lambda x, z: f(np.abs(x), z)
def any2(*f): return lambda x, z: np.minimum.reduce([g(x, z) for g in f])
def path2(pts, r): return any2(*[seg2(u, v, r) for u, v in zip(pts, pts[1:])])

def mesh(s, h=.003):
    lo = s.lo - 4 * h; n = np.ceil((s.hi + 4 * h - lo) / h).astype(int); ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    d = np.concatenate([s.f(np.stack(np.meshgrid(c, ax[1], ax[2], indexing='ij'), -1)) for c in np.array_split(ax[0], max(1, n[0] // 24))]).astype(np.float32)
    F = 4 * h; g = vdb.FloatGrid(F); g.copyFromArray(np.clip(d, -F, F)); p, q = g.convertToQuads(isovalue=0); p = p * h + lo; q = q.astype(int)
    if not len(q): raise ValueError('forme vide')
    v = p[q]; return p, q if (np.cross(v[:, 0], v[:, 1]) * v[:, 2]).sum() > 0 else q[:, ::-1]
PIECES = []
def obj(name, v, f, m):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], np.asarray(f).tolist()); me.update(); me.shade_smooth(); me.materials.append(m)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def add(bone, s, m, h=.003, soft=2):
    v, f = mesh(s, h)
    for b, k in ([(bone, 1), (bone[:-1] + 'R', -1)] if bone.endswith('.L') else [(bone, 1)]):
        o = obj(bone, v * [k, 1, 1], f[:, ::k], m); PIECES.append((b, o))
        if soft: w = o.modifiers.new('s', 'SMOOTH'); w.iterations = soft; w.factor = .5

# --- Matières ---
GRAIN = {}
hexc = lambda h: tuple(((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4))
def mat(name, rgb, rough=.45, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*hexc(rgb), 1); b.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m
def glow(name, rgb, e=1.6):
    return mat(name, rgb, .4, Emission_Color=(*hexc(rgb), 1), Emission_Strength=e)
def wood(name, light, dark, axis='z', rough=.42, scale=1, coat=.3):
    """Veinage étiré le long de la pièce."""
    GRAIN[name] = light, dark, axis
    m = mat(name, light, rough, Coat_Weight=coat, Coat_Roughness=.25); nt = m.node_tree; n, l = nt.nodes.new, nt.links.new; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED')
    c, mp, no, r = n('ShaderNodeTexCoord'), n('ShaderNodeMapping'), n('ShaderNodeTexNoise'), n('ShaderNodeValToRGB')
    mp.inputs['Scale'].default_value = {'z': (34, 34, 2.2), 'x': (2.2, 34, 34), 'y': (34, 2.2, 34)}[axis]; no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 3; no.inputs['Distortion'].default_value = .6
    e = r.color_ramp.elements; e[0].position, e[1].position = .36, .62; e[0].color = (*hexc(dark), 1); e[1].color = (*hexc(light), 1)
    l(c.outputs['Object'], mp.inputs[0]); l(mp.outputs[0], no.inputs[0]); l(no.outputs[0], r.inputs[0]); l(r.outputs[0], b.inputs['Base Color']); return m

# --- Corps commun ---
P = lambda k: J[k + '.L'] if k + '.L' in J else J[k]
SH, EL, WR, HP, KN, AN = [P(k) for k in ('hum', 'fore', 'hand', 'fem', 'tib', 'foot')]; WA, TH = P('lumbar'), P('thorax'); NE, HE = P('neck'), P('head')
LA, LF = EL[0] - SH[0], WR[0] - EL[0]; FD = np.array([.224, -.975, 0]); FD /= np.linalg.norm(FD); FS = np.array([.975, .224, 0])
R0 = dict(shoulder=.050, elbow=.036, wrist=.025, hip=.060, knee=.045, ankle=.030, waist=.068, neck=.044)
def body(M_, chest=1., waist=1., limb=1., r={}, n=2.3, foot=1., hand=1., cup=.0025, skip=()):
    """Pièces de base. M_ : matière par segment. Renvoie les formes, pour y poser des détails."""
    r = {k: v * limb for k, v in R0.items()} | r; r['wrist'] = min(r['wrist'], PALM - .0005); G = {}; m = lambda *k: next(M_[x] for x in k if x in M_)
    B = {'shoulder': ball(SH, r['shoulder']), 'elbow': ball(EL, r['elbow']), 'wrist': ball(WR, r['wrist']), 'hip': ball(HP, r['hip']), 'knee': ball(KN, r['knee']), 'ankle': ball(AN + [0, 0, .008], r['ankle'])}
    c, w, q = chest, waist, limb
    G['torso'] = loft([0, 0, 0], Zv, Y, [(1.168, .086 * w, .070 * w, .006), (1.215, .112 * (c + w) / 2, .084, .001), (1.290, .142 * c, .099 * c ** .5, -.006), (1.350, .153 * c, .100 * c ** .5, -.004), (1.405, .132 * c, .080, .004), (1.446, .094 * c, .062, .008), (1.482, .054, .050, .010)], n); solid = G['torso']; G['torso'] = solid.cut(B['shoulder'].off(cup))
    G['belly'] = loft([0, 0, 0], Zv, Y, [(1.020, .084 * w, .066 * w, .004), (1.066, .090 * w, .071 * w, .002), (1.122, .084 * w, .067 * w, .005)], n, .012)
    G['pelvis'] = loft([0, 0, 0], Zv, Y, [(.828, .040, .046, .004), (.868, .098, .074, .006), (.920, .124, .086, .006), (.972, .112, .078, .006), (1.008, .086 * w, .068 * w, .006)], n).cut(B['hip'].off(cup))
    G['upper_arm'] = loft(SH, X, Zv, [(.024, .050 * q, .052 * q), (.070, .053 * q, .056 * q, .002), (.150, .045 * q, .048 * q), (LA - .020, .035 * q, .036 * q)], n, .012).cut(B['shoulder'].off(cup)).cut(B['elbow'].off(cup))
    G['forearm'] = loft(EL, X, Zv, [(.018, .036 * q, .036 * q), (.075, .043 * q, .041 * q), (.150, .034 * q, .031 * q), (LF - .014, .026 * q, .022 * q)], n, .010).cut(B['elbow'].off(cup)).cut(B['wrist'].off(cup))
    lt = np.linalg.norm(KN - HP); at = KN - HP; at = at / lt; ls = np.linalg.norm(AN - KN); as_ = (AN - KN) / ls
    G['thigh'] = loft(HP + [.004, 0, 0], at, -Y, [(.030, .066 * q, .072 * q), (.090, .073 * q, .080 * q, .004), (.230, .061 * q, .068 * q, .008), (lt - .024, .045 * q, .048 * q, .004)], n, .014).cut(B['hip'].off(cup)).cut(B['knee'].off(cup))
    G['shin'] = loft(KN, as_, Y, [(.020, .044 * q, .046 * q, -.002), (.105, .051 * q, .056 * q, .010), (.230, .037 * q, .040 * q, .006), (ls - .030, .029 * q, .031 * q, .002)], n, .012).cut(B['knee'].off(cup)).cut(B['ankle'].off(cup))
    # Main plate, doigts serrés : a = vers les doigts, b = vers le pouce, w = vers la paume
    h = hand; at_ = lambda a, b, w: WR + X * a * h + HV * b * h + HN * w; top = PALM - .0135 * h
    H = loft(at_(0, 0, top), X, HN, [(.014, .026 * h, .0135 * h), (.040 * h, .039 * h, .0145 * h), (.088 * h, .042 * h, .0130 * h), (.108 * h, .040 * h, .0110 * h)], 2.6, .008)
    for b, e in ((.030, .166), (.0102, .178), (-.0096, .170), (-.0288, .148)): H = H.u(cone(at_(.085, b * .98, top + .0015), at_(e, b, top + .003), .0110 * h, .0092 * h), .0025)
    H = H.u(cone(at_(.030, .022, top), at_(.062, .050, top + .002), .0145 * h, .0125 * h), .012).u(cone(at_(.062, .050, top + .002), at_(.095, .062, top + .003), .0125 * h, .0100 * h), .004)
    G['hand'] = H.inter(S(lambda p: (p - WR) @ HN - PALM, [0] * 3, [0] * 3), .004).cut(B['wrist'].off(cup))
    # Pied : semelle plate, bout articulé
    fo = AN * [1, 1, 0] + [0, 0, SOLE]; tj = (P('toes') - AN) @ FD; e = foot; keys = [(-.058, .026 * e, .018, .020), (-.035, .034 * e, .034, .030), (.010, .036 * e, .041, .037), (.055, .040 * e, .031, .029), (tj + .004, .046 * e, .023, .022)]
    sole = S(lambda p: SOLE - p[..., 2], [0] * 3, [0] * 3)
    F = loft(fo, FD, Zv, keys, 2.4, .016); toe = loft(fo, FD, Zv, [(tj - .012, .045 * e, .022, .0215), (tj + .030, .046 * e, .019, .0185), (tj + .064, .034 * e, .014, .014)], 2.5, .022); jt = cone(P('toes') + FS * .034 * e, P('toes') - FS * .034 * e, .0205)
    G['foot'] = F.inter(sole, .004).cut(B['ankle'].off(cup)).cut(jt.off(.002)); G['toes'] = toe.inter(sole, .004).cut(S(lambda p: (p - P('toes')) @ FD - .004, [0] * 3, [0] * 3), .002)
    for k, bo in dict(torso='thorax', belly='lumbar', pelvis='pelvis', upper_arm='hum.L', forearm='fore.L', thigh='fem.L', shin='tib.L', hand='hand.L', foot='foot.L', toes='toes.L').items():
        if k not in skip: add(bo, G[k], m(k, 'body' + ('_x' if k in ('upper_arm', 'forearm', 'hand') else ''), 'body'), .0022 if k in ('hand', 'foot', 'toes') else .003)
    j = lambda k: m('j_' + k, 'joint')
    for k, bo in dict(shoulder='hum.L', elbow='fore.L', wrist='hand.L', hip='fem.L', knee='tib.L', ankle='foot.L').items(): add(bo, B[k], j(k), .003, 1)
    add('toes.L', jt, j('toes'), .0025, 1); add('clav.L', cone(P('clav') * [1, 0, 1] + [.03, .012, -.012], SH + [-.01, 0, 0], .034, .042), j('shoulder'), .003, 1)
    for k in (1, -1): add('thorax', solid.off(-.003).inter(ball(SH * [k, 1, 1], r['shoulder'] + .006), .002), j('shoulder'), .003, 1)      # fond de l'emboîture, au ras du buste
    add('lumbar', ell(WA + [0, 0, .008], np.array([1.12, .92, 1]) * r['waist'] * w), j('waist'), .003, 1); add('thorax', ell(TH + [0, 0, .006], np.array([1.12, .92, 1]) * r['waist'] * w), j('waist'), .003, 1)
    G['neck'] = loft([0, 0, 0], Zv, Y, [(1.452, r['neck'] * 1.05, r['neck'] * 1.05, .008), (1.50, r['neck'], r['neck'], .010), (1.580, r['neck'] * .95, r['neck'] * .95, .010)], 2, .008); add('neck', G['neck'], j('neck'), .003, 1)
    G['balls'] = B; return G
HC = np.array([0, .000, 1.624])
def head(w=1., jaw=1., d=1.):      # crâne et mâchoire
    return ell(HC + [0, .004, .012], [.077 * w, .092 * d, .098]).u(loft(HC, -Zv, -Y, [(-.045, .068 * w, .074, .004), (.000, .0745 * w, .080, .006), (.045, .064 * w * jaw, .066, .016), (.080, .043 * w * jaw, .040, .032), (.106, .026 * w * jaw, .022, .042)], 2.2, .030), .012)
def decal(bone, s, f2, m, d=.0022, h=.0016): add(bone, s.off(d).inter(front(f2), .0015), m, h, 1)
def band(bone, s, ax, lo, hi, m, d=.004, h=.0025): add(bone, s.off(d).inter(slab(ax, lo, hi), .003), m, h, 1)
arc = lambda cx, cz, rx, rz, a0, a1, r, n=12: path2([(cx + rx * math.cos(math.radians(t)), cz + rz * math.sin(math.radians(t))) for t in np.linspace(a0, a1, n)], r)
z0 = HC[2]
def nose(s, w=.010, l=.036, p=.012, k=.012):
    return s.u(cone(HC + [0, -.082, .012], HC + [0, -.092 - p * .55, .012 - l], w * .55, w), k)
def eye_sockets(s, d=.010, x=.030, k=.012): return s.cut(ell(HC + [x, -.100, .004], [.021, .017, .014]), k).cut(ell(HC + [-x, -.100, .004], [.021, .017, .014]), k)

CAPE = None
# --- Variantes ---
def classic():
    A = ('E3BF8B', 'C99D63'); J_ = wood('joint', 'A9713F', '87552B'); W = {k: wood('b' + k, *A, k) for k in 'xzy'}
    body(dict(body=W['z'], body_x=W['x'], foot=W['y'], toes=W['y'], joint=J_))
    h = nose(eye_sockets(head()), .010, .038, .012); add('head', h, W['z'], .0022)
    f = mat('ink', '6B4021', .5); decal('head', h, sym2(arc(.030, z0 + .001, .0135, .0070, 200, 340, .0019)), f, .0008); decal('head', h, sym2(arc(.030, z0 + .012, .020, .012, 45, 140, .0021)), f, .0008); decal('head', h, arc(0, z0 - .042, .022, .012, 215, 325, .0019), f, .0008)
def modern():
    N = {k: wood('n' + k, '7A4B2E', '4A2917', k, .35, coat=.5) for k in 'xzy'}; L = {k: wood('l' + k, 'EBD3AC', 'D8B987', k, .4) for k in 'xzy'}; br = mat('brass', 'E2B04E', .28, Metallic=.8)
    G = body(dict(body=N['z'], body_x=N['x'], foot=N['y'], toes=N['y'], forearm=L['x'], shin=L['z'], belly=L['z'], hand=N['x'], joint=br), chest=1.05, waist=.92, n=2.7)
    band('fem.L', G['thigh'], Zv, .500, .507, br, .0012); band('hum.L', G['upper_arm'], X, EL[0] - .045, EL[0] - .039, br, .0012); band('thorax', G['torso'], Zv, 1.205, 1.212, br, .0012)
    h = head(.95, 1.0); h = h.cut(S(lambda p: -(np.abs(p[..., 0]) * .62 - p[..., 1] - .1035 - .10 * np.clip(p[..., 2] - z0 - .012, -1, 0) * -1), [0] * 3, [0] * 3), .006); add('head', h, L['z'], .0022)
    decal('head', h, any2(sym2(arc(.031, z0 - .010, .019, .013, 20, 160, .0024)), path2([(0, z0 + .052), (0, z0 - .030)], .0016), seg2((-.007, z0 - .030), (.007, z0 - .030), .0016)), br, .0010); decal('head', h, seg2((-.013, z0 - .052), (.013, z0 - .052), .0020), br, .0010); band('head', h, Zv, z0 + .052, z0 + .058, br, .0012)
def robot():
    W = mat('shell', 'EEF0F2', .28, Coat_Weight=.5); K = mat('black', '23292E', .35, Metallic=.6); C = glow('cyan', '35D6F2', 2.2); O = mat('orange', 'F2762E', .35, Coat_Weight=.4); g = mat('grey', '9AA5AD', .35, Metallic=.5)
    G = body(dict(body=W, hand=g, joint=K, belly=K, toes=g), chest=1.08, waist=.88, n=3.3, limb=1.03, foot=1.12)
    for b, s, ax, u in (('hum.L', G['upper_arm'], X, SH[0] + .125), ('fore.L', G['forearm'], X, EL[0] + .165), ('fem.L', G['thigh'], Zv, .700), ('tib.L', G['shin'], Zv, .190)): band(b, s, ax, u - .0035, u + .0035, C, .0008)
    band('hum.L', G['upper_arm'], X, SH[0] + .134, SH[0] + .160, O, .0012); band('tib.L', G['shin'], Zv, .142, .180, O, .0012)
    for k, c, r in (('fore.L', EL, .022), ('tib.L', KN, .026)): add(k, cone(c + ([0, -.031, 0] if k[0] == 'f' else [.040, 0, 0]), c + ([0, -.042, 0] if k[0] == 'f' else [.050, 0, 0]), r * .55), O, .002)
    decal('thorax', G['torso'], lambda x, z: np.abs(np.hypot(x, z - 1.335) - .027) - .0035, C, .0016); decal('thorax', G['torso'], lambda x, z: np.hypot(x, z - 1.335) - .017, K, .0016)
    h = head(1.08, 1.25, 1.02); vis = lambda x, z: np.linalg.norm(np.maximum(np.stack([np.abs(x) - .043, np.abs(z - z0 - .006) - .014], -1), 0), axis=-1) - .021
    add('head', h.cut(h.off(.02).cut(h.off(-.003), .001).inter(front(vis), .001), .002), W, .002); add('head', h.off(-.0015).inter(front(lambda x, z: vis(x, z) + .0015), .003), mat('visor', '0B1116', .08, Coat_Weight=1), .002)
    decal('head', h.off(-.0015), sym2(seg2((.030, z0 + .000), (.030, z0 + .013), .0085)), C, .0012); decal('head', h, any2(*[seg2((x, z0 - .066), (x, z0 - .058), .0018) for x in (-.012, -.004, .004, .012)]), K, .0008)
    for k in (1, -1): add('head', cone(HC + [k * .078, .006, .004], HC + [k * .092, .006, .004], .022, .019), O, .002); 
    add('head', cone(HC + [.092, .006, .004], HC + [.092, .012, .120], .0030, .0022), K, .0015); add('head', ball(HC + [.092, .012, .124], .0075), C, .0018)
def hero():
    global CAPE
    b = mat('blue', '2459B5', .38, Coat_Weight=.35); r = mat('red', 'D2302C', .36, Coat_Weight=.35); y = mat('yellow', 'F5BE37', .35, Coat_Weight=.3); pe = wood('skin', 'E6C08E', 'D2A66E'); j = mat('navy', '17397C', .45); n = mat('hair', '23202A', .5, Coat_Weight=.15)
    G = body(dict(body=b, pelvis=r, shin=r, foot=r, toes=r, forearm=r, hand=r, joint=j, j_neck=pe, j_wrist=r, j_ankle=r, j_toes=r), chest=1.16, waist=.96, limb=1.10, hand=1.05, r=dict(neck=.052))
    add('thorax', ell([.062, -.088, 1.335], [.066, .024, .046]).u(ell([-.062, -.088, 1.335], [.066, .024, .046]), .012), b, .003, 6)
    band('pelvis', G['pelvis'], Zv, .962, .990, y, .005); add('pelvis', box([0, -.086, .976], [.021, .010, .019], .006), y, .002)
    band('fore.L', G['forearm'], X, EL[0] + .052, EL[0] + .066, y, .004); band('tib.L', G['shin'], Zv, .372, .388, y, .004)
    bu = G['torso'].u(ell([.062, -.088, 1.335], [.066, .024, .046]).u(ell([-.062, -.088, 1.335], [.066, .024, .046]), .012), .006); cz = 1.338
    ch = lambda dz: sym2(seg2((0, cz + dz + .012), (.024, cz + dz - .008), .0050)); decal('thorax', bu, lambda x, z: np.hypot(x, z - cz) - .047, y, .0030); decal('thorax', bu, lambda x, z: np.hypot(x, z - cz) - .040, r, .0045); decal('thorax', bu, any2(ch(.010), ch(-.010)), y, .0062)
    h = nose(eye_sockets(head(1.03, 1.13), .008), .010, .034, .010); add('head', h, pe, .002)
    hr = ell(HC + [0, .010, .022], [.086, .098, .098]).cut(ell(HC + [0, -.085, -.030], [.070, .070, .078]), .010).cut(slab(Zv, 0, z0 - .025), .010).u(cone(HC + [-.046, -.060, .072], HC + [.026, -.058, .088], .016, .024), .020).u(cone(HC + [.026, -.058, .088], HC + [.060, -.020, .070], .024, .016), .020)
    add('head', hr, n, .0022); add('head', S((lambda c: lambda p: np.minimum.reduce([q.f(p) for q in c]))([cone(u, v, ra, rb) for u, v, ra, rb in (lambda t: [(np.array([.010 + .013 * math.sin(a), -.098 - .004 * i / 8, z0 + .076 - .0052 * i]), np.array([.010 + .013 * math.sin(a2), -.098 - .004 * (i + 1) / 8, z0 + .076 - .0052 * (i + 1)]), .0062 - .0004 * i, .0058 - .0004 * i) for i, (a, a2) in enumerate(zip(t, t[1:]))])(np.linspace(0, 4.4, 9))]), HC + [-.02, -.12, .02], HC + [.04, -.08, .09]), n, .0016)
    bl = mat('white', 'FBFAF6', .2); decal('head', h, sym2(any2(seg2((.0250, z0 + .003), (.0365, z0 + .004), .0078, .0070))), bl, .0012); decal('head', h, sym2(seg2((.0300, z0 + .0030), (.0300, z0 + .0050), .0052)), mat('iris', '1F2A44', .15), .0022)
    decal('head', h, sym2(path2([(.0165, z0 + .0225), (.030, z0 + .0265), (.0455, z0 + .0225)], .0028)), n, .0016); decal('head', h, any2(arc(.002, z0 - .040, .022, .012, 210, 335, .0021)), mat('mouth', '8A4634', .5), .0008)
    CAPE = r
def ninja():
    K = mat('fabric', '2B3038', .75); g = mat('grey', '454D59', .8); r = mat('red', 'C8372D', .6); W = wood('skin', 'E0B981', 'C79A60'); Wx = wood('skin_x', 'E0B981', 'C79A60', 'x'); j = wood('joint', '9C6536', '7A4A24')
    G = body(dict(body=K, hand=Wx, joint=j, belly=g, j_neck=K), chest=1.04, waist=.92, limb=.96)
    band('pelvis', G['pelvis'], Zv, .950, .992, r, .005); add('pelvis', ell([.030, -.090, .970], [.020, .014, .018]), r, .002); [add('pelvis', cone([.032, -.094, .962], [x, -.104, z], .010, .013).inter(slab(Y, -.112, -.090), .003), r, .002) for x, z in ((.050, .880), (.022, .868))]
    for u in np.arange(.060, .19, .022): band('fore.L', G['forearm'], X, EL[0] + u, EL[0] + u + .013, g, .0016)
    for u in np.arange(.130, .36, .030): band('tib.L', G['shin'], Zv, u, u + .018, g, .0016)
    add('thorax', G['torso'].off(.0035).inter(front(any2(seg2((-.075, 1.455), (.058, 1.215), .0085), lambda x, z: np.where(z > 1.335, seg2((.075, 1.455), (0, 1.322), .0085)(x, z), 1.))), .003), g, .0025)
    h = nose(head(.98, .95), .009, .030, .008); slit = lambda x, z: np.linalg.norm(np.maximum(np.stack([np.abs(x) - .046, np.abs(z - z0 - .002) - .006], -1), 0), axis=-1) - .013
    add('head', h.off(-.001), W, .0022); add('head', h.off(.005).cut(front(slit), .004), K, .0022); band('head', h, Zv, z0 + .030, z0 + .052, r, .0085)
    add('head', ell(HC + [0, .104, .041], [.014, .012, .013]), r, .002); [add('head', cone(HC + [0, .108, .040], HC + [x, .165, z], .006, .012).inter(S(lambda p, x=x: np.abs(p[..., 0] - x * np.clip((p[..., 1] - .108) / .057, 0, 1)) - .004, [0] * 3, [0] * 3), .003), r, .0018) for x, z in ((.022, .000), (-.018, -.022))]
    bl = mat('white', 'FBFAF6', .2); decal('head', h, sym2(lambda x, z: np.maximum(seg2((.022, z0 + .001), (.038, z0 + .005), .0066, .0058)(x, z), (z - z0 - .0025) - (x - .02) * .28)), bl, .0008); decal('head', h, sym2(lambda x, z: np.maximum(np.hypot(x - .029, z - z0 - .000) - .0042, (z - z0 - .0025) - (x - .02) * .28)), mat('iris', '1E1A18', .15), .0016)
def toy():
    c = dict(b='3E7CB8', r='E2574C', j='F4C04E', v='4FA58A', o='F3E6CF'); m = {k: mat(k, v, .32, Coat_Weight=.5) for k, v in c.items()}; W = wood('wood', 'EBCB9A', 'D9B27A')
    G = body(dict(body=m['b'], torso=m['j'], belly=m['o'], pelvis=m['b'], hand=W, joint=W, foot=m['r'], toes=m['r']), chest=.98, waist=1.08, limb=1.12, hand=1.08, foot=1.15, n=2.1)
    return m, W
def toy_():
    m, W = toy(); D = {'hum': 'v', 'fore': 'v', 'fem': 'v', 'tib': 'v', 'foot': 'v', 'toes': 'v'}      # côté gauche vert, côté droit rouge
    for b, o in PIECES:
        if b[:-2] in D and o.data.materials[0].name != 'wood': o.data.materials.clear(); o.data.materials.append(m['v'] if b.endswith('L') else m['r'])
    h = ell(HC + [0, 0, .016], [.098, .100, .104]).u(ball(HC + [0, -.102, -.004], .0135), .003); add('head', h, W, .0025); n = mat('black', '2A2320', .15, Coat_Weight=.6)
    decal('head', h, sym2(seg2((.036, z0 + .012), (.036, z0 + .022), .0078)), n, .0020); decal('head', h, arc(0, z0 - .018, .036, .026, 205, 335, .0030, 16), n, .0012); decal('head', h, sym2(lambda x, z: np.hypot(x - .060, z - z0 + .016) - .0115), mat('cheek', 'EE8E77', .5), .0008)
    ca = ell(HC + [0, .004, .030], [.106, .108, .104]).cut(slab(Zv, 0, z0 + .052), .004); add('head', ca, m['b'], .0025); add('head', ell(HC + [0, -.090, .056], [.066, .062, .0075]), m['b'], .0022); add('head', ball(HC + [0, .004, .137], .013), m['r'], .002)
{'classic': classic, 'modern': modern, 'robot': robot, 'hero': hero, 'ninja': ninja, 'toy': toy_}[KIND]()

# --- Cape : une bande qui suit un chemin, bords rabattus vers le dos ---
def cape(kind, W):
    kind = 't' if kind in ('head', 'back', 'hand') else kind
    old = bpy.data.objects.get('cape'); old and bpy.data.objects.remove(old)
    nu, nv = 49, 60; T = W['thorax'] @ WT['thorax'].inverted(); L_ = .92 if kind == 't' else .60; u = np.linspace(-1, 1, nu); v = np.linspace(0, 1, nv)
    U, Q_ = np.meshgrid(u, v); half = .120 + (.155 if kind == 't' else .10) * Q_ ** .8; wave = .016 * Q_ ** .7 * np.cos(U * math.pi * 3.5 + .6)
    x = U * half; y = .098 + .030 * np.sin(np.clip(Q_ * 3, 0, 1) * math.pi / 2) + (.10 * Q_ if kind == 't' else 0) - .070 * U ** 2 * (1 - .5 * Q_) + wave; z = 1.440 - L_ * Q_
    c = np.stack([x, y, z], -1).reshape(-1, 3)
    if kind == 'handstand':          # tête en bas : la cape retombe vers le sol
        s = Q_ * L_; b = .10; fall = np.clip(s - b, 0, None); a0 = np.array(T @ V((0, .098, 1.440))); hz = max(a0[2] - .012, .05); y_ = .0 + .11 * np.sin(np.clip(s / b, 0, 1) * math.pi / 2) + np.clip(fall - hz, 0, None) + wave; zz = a0[2] + .03 * np.sin(np.clip(s / b, 0, 1) * math.pi) - np.clip(fall, 0, hz)
        w = np.stack([a0[0] + y_ - .05 * U ** 2 * (1 - Q_), x, zz], -1).reshape(-1, 3)
    else: w = np.array([T @ V(q) for q in c])
    i = np.arange(nu * nv).reshape(nv, nu); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    o = obj('cape', w, f, CAPE); m = o.modifiers.new('e', 'SOLIDIFY'); m.thickness = .006; m.offset = 0; m = o.modifiers.new('d', 'SUBSURF'); m.levels = m.render_levels = 1

# --- Export pour l'app : les pièces reviennent au repos et s'allègent ---
if OUT.endswith('.glb'):
    sys.path.insert(0, os.path.join(ROOT, 'avatars')); import glb
    FINE = {'head': 24000, 'hand': 22000, 'toes': 14000, 'foot': 14000}; LIGHT = {}
    def light(m):
        g = GRAIN.get(m.name); k = g[:2] if g else m.name
        if k not in LIGHT:
            b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs
            LIGHT[k] = glb.wood(m.name, *k, b['Roughness'].default_value) if g else glb.material(m.name, b['Base Color'].default_value[:3], max(.4, b['Roughness'].default_value), .6 if b['Emission Strength'].default_value > 0 and max(b['Emission Color'].default_value[:3]) > 0 and 'cyan' in m.name else 0)
        return LIGHT[k]
    for b, o in PIECES:
        m = o.data.materials[0]; area = sum(p.area for p in o.data.polygons); glb.lighten(o, FINE.get(b.split('.')[0], 7000) if area > .004 else 40000)
        if m.name in GRAIN: glb.wrap(o.data, GRAIN[m.name][2])
        o.data.materials.clear(); o.data.materials.append(light(m)); o.data.transform(arm.data.bones[b].matrix_local @ WT[b].inverted())
    skin = [(o, b) for b, o in PIECES]
    if CAPE:      # attachée aux épaules, elle suit ensuite la courbe du dos jusqu'au bassin
        cape('back_only', WT); o = bpy.data.objects['cape']; glb.lighten(o, 14000); z = np.array([v.co.z for v in o.data.vertices])
        up, low = np.clip((z - 1.06) / .20, 0, 1), np.clip((1.06 - z) / .16, 0, 1); o.data.materials.clear(); o.data.materials.append(light(CAPE))
        o.data.transform(arm.data.bones['thorax'].matrix_local @ WT['thorax'].inverted()); skin.append((o, {'thorax': up, 'lumbar': 1 - up - low, 'pelvis': low}))
    glb.export(skin, OUT); sys.stdout.flush(); os._exit(0)

# --- Scène ---
for o in list(bpy.data.objects):
    if o.type in ('MESH', 'LIGHT', 'CAMERA', 'FONT') and o not in [x[1] for x in PIECES]: bpy.data.objects.remove(o)
prof = [(-14, 0)] + [(3.0 + 2.5 * math.sin(a), 2.5 - 2.5 * math.cos(a)) for a in np.linspace(0, math.pi / 2, 24)] + [(5.5, 16)]
v = np.array([(x, y, z) for y, z in prof for x in (-30, 30)]); backdrop = obj('backdrop', v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)], mat('floor', 'DFE4E3', 1))
bl = mat('block', '59666C', .7); blocks = []
for k in (1, -1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(.05, k * .25, .10)); o = bpy.context.object; o.scale = (.30, .15, .20); o.data.materials.append(bl); w = o.modifiers.new('b', 'BEVEL'); w.width = .03; w.segments = 3; blocks.append(o)
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.86, .90, .91, 1); bg.inputs[1].default_value = .60
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.sensor_width = 36
rig = bpy.data.objects.new('lights', None); sc.collection.objects.link(rig)
for loc, e, size in (((-3, -4.5, 5), 2.1, .25), ((5, -2, 2.5), .5, .8), ((1.5, 5, 4), .9, .5)):
    l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.angle = size; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.rotation_euler = (-V(loc)).to_track_quat('-Z', 'Y').to_euler(); o.parent = rig
sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 48; sc.view_settings.view_transform = 'Standard'
VIEW = {'hand': ((.80, -.02, 1.40), (1.9, -2.2, 2.6), .42, (700, 500)), 'head': ((0, 0, 1.60), (1.75, -5.6, 1.75), .42, (700, 700)), 'back': ((0, 0, .90), (-2.6, 5.2, 1.45), 2.02, (900, 900)), 't': ((0, 0, .90), (1.75, -5.6, 1.45), 2.02, (1100, 1100)), 'pushup': ((.80, 0, .30), (3.0, 4.6, 1.5), 1.95, (1100, 740)), 'lsit': ((.34, 0, .48), (3.1, 4.4, 1.35), 1.62, (1100, 1000)), 'handstand': ((0, 0, 1.04), (-3.6, 4.0, 1.6), 2.42, (900, 1100))}
for kind in WHAT:
    W = WT if kind in ('t', 'head', 'back', 'hand') else motion(kind)
    for b, o in PIECES: o.matrix_world = W[b] @ WT[b].inverted()
    if CAPE: cape(kind, W)
    for o in blocks: o.hide_render = kind != 'lsit'
    t, e, s, res = VIEW[kind]; t, e = V(t), V(e); cam.location = e; cam.rotation_euler = (t - e).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 36 * (t - e).length / s
    ang = math.atan2(e.y - t.y, e.x - t.x) - math.atan2(-5.6, 1.75); rig.rotation_euler = (0, 0, ang); backdrop.rotation_euler = (0, 0, ang); backdrop.location = (t.x, t.y, SOLE - .002 if kind in ('t', 'head', 'back', 'hand') else 0)
    sc.render.resolution_x, sc.render.resolution_y = res; bpy.context.view_layer.update()
    low = {b: min((o.matrix_world @ V(q.co)).z for q in o.data.vertices) for b, o in PIECES if b[:4] in ('hand', 'toes', 'foot') and len(o.data.vertices) > 1500}
    print('BAS', kind, {k: round(v * 1000, 1) for k, v in low.items() if k.endswith('L')})
    sc.render.filepath = os.path.join(OUT, f'{KIND}-{kind}.png'); bpy.ops.render.render(write_still=True)
print('OK', KIND, sum(len(p.vertices) - 2 for _, o in PIECES for p in o.data.polygons), 'triangles')
