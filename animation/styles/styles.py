"""Propositions de style : le même corps en T, habillé de neuf façons. Zones colorées = pompe.
blender -b --factory-startup -P styles.py -- <style> <dossier données> <image.png>"""
import bpy, sys, json, math, re
import numpy as np, openvdb as vdb
from mathutils import Vector as V, kdtree
STYLE, DATA, OUT = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
Z = np.load(DATA + '/body.npz'); J = {k: np.array(v) for k, v in json.loads(str(Z['J'])).items()}; NAMES = json.loads(str(Z['names']))
BCO, BTRI, BLAB = Z['co'], Z['tri'], Z['lab']
BNM = np.array([n.split('.')[0] for n in NAMES])[BLAB]      # creux du ventre : rattachés aux muscles voisins
q = ~np.isin(BNM, 'abdominals obliques pectoral serratus latissimus quadriceps adductors sartorius'.split()) & (BCO[:, 1] < .0) & (np.abs(BCO[:, 0]) < .15) & (BCO[:, 2] > .97) & (BCO[:, 2] < 1.30)
BNM[q] = np.where(np.abs(BCO[q, 0]) < .062, 'abdominals', 'obliques')
MAIN, SEC = 'pectoral triceps deltoid_anterior'.split(), 'serratus abdominals obliques'.split()
hexc = lambda h: np.array([((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i+2], 16) > 10 else int(h[i:i+2], 16) / 3295 for i in (0, 2, 4)])
RED, AMB = hexc('E0483A'), hexc('F2A13C')

# --- Champs de distance ---
H = .004; LO = np.array([-.96, -.24, -.06]); N = np.ceil((np.array([.96, .24, 1.98]) - LO) / H).astype(int)
AX = [(LO[i] + H * np.arange(N[i])).astype(np.float32) for i in range(3)]; FAR = .06
class Field:
    def __init__(s, a=None): s.a = np.full(N, FAR, np.float32) if a is None else a
    def add(s, f, lo, hi, k=.02, mode='+'):
        m = k + .03; i0 = [max(0, int((lo[i] - m - LO[i]) / H)) for i in range(3)]; i1 = [min(N[i], int((hi[i] + m - LO[i]) / H) + 2) for i in range(3)]
        sl = tuple(slice(a, b) for a, b in zip(i0, i1)); x, y, z = np.meshgrid(*[AX[i][sl[i]] for i in range(3)], indexing='ij', sparse=True)
        d = np.minimum(f(x, y, z), FAR).astype(np.float32); a = s.a[sl]
        if mode == '-': d = -d; h = np.clip(.5 + .5 * (d - a) / k, 0, 1); s.a[sl] = a + (d - a) * h + k * h * (1 - h)
        else: h = np.clip(.5 + .5 * (a - d) / k, 0, 1); s.a[sl] = a + (d - a) * h - k * h * (1 - h)
        return s
    def cone(s, a, b, ra, rb, k=.02, mode='+', sym=True):
        a, b = np.array(a, float), np.array(b, float); u = b - a; L = max(u @ u, 1e-9); r = max(ra, rb)
        def f(x, y, z):
            t = np.clip(((x - a[0]) * u[0] + (y - a[1]) * u[1] + (z - a[2]) * u[2]) / L, 0, 1)
            return np.sqrt((x - a[0] - t * u[0]) ** 2 + (y - a[1] - t * u[1]) ** 2 + (z - a[2] - t * u[2]) ** 2) - (ra + (rb - ra) * t)
        s.add(f, np.minimum(a, b) - r, np.maximum(a, b) + r, k, mode)
        if sym and (abs(a[0]) > 1e-6 or abs(b[0]) > 1e-6): s.cone(a * [-1, 1, 1], b * [-1, 1, 1], ra, rb, k, mode, False)
        return s
    def ell(s, c, r, k=.02, mode='+', sym=True, rx=0):
        c, r = np.array(c, float), np.array(r, float); ca, sa = math.cos(math.radians(rx)), math.sin(math.radians(rx)); R = r.max()
        def f(x, y, z):
            x, y, z = x - c[0], y - c[1], z - c[2]; y, z = y * ca + z * sa, z * ca - y * sa
            k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
            return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
        s.add(f, c - R, c + R, k, mode)
        if sym and abs(c[0]) > 1e-6: s.ell(c * [-1, 1, 1], r, k, mode, False, rx)
        return s
    def blur(s, n=1):
        for _ in range(n):
            for ax in range(3): s.a = .25 * np.roll(s.a, 1, ax) + .5 * s.a + .25 * np.roll(s.a, -1, ax)
        return s
    def clip(s, z0, z1, k=.01):      # garde z0 < z < z1
        z = AX[2][None, None, :]; s.a = np.maximum(s.a, np.maximum(z0 - z, z - z1)); return s
    def copy(s): return Field(s.a.copy())
    def mesh(s, off=0):
        g = vdb.FloatGrid(FAR); g.copyFromArray(np.clip(s.a - off, -FAR, FAR)); p, q = g.convertToQuads(isovalue=0)
        p = p * H + LO; a, b, c = p[q[:, 0]], p[q[:, 1]], p[q[:, 2]]; return p, q if (np.cross(a, b) * c).sum() > 0 else q[:, ::-1]
def fill(F):       # comble le creux de l'aisselle et du ventre
    F.cone([.105, .030, 1.33], [.095, .012, 1.14], .052, .040, .05); F.ell([0, -.026, 1.12], [.098, .062, .16], .05); return F
def body():
    g = vdb.FloatGrid.createLevelSetFromPolygons(points=((BCO - LO) / H).astype(np.float32), triangles=BTRI.astype(np.uint32), transform=vdb.createLinearTransform(1.0), halfWidth=FAR / H)
    a = np.empty(N, np.float32); g.copyToArray(a); return fill(Field(a * (H if abs(g.background) > 1 else 1)))

# --- Objets et couleurs ---
def mat(name, rgb=None, rough=.5, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    if rgb is None:
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'tint'; nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*rgb, 1)
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m
def obj(name, geo, m, color=None, smooth=True, face=False):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(geo[0]).tolist(), [], np.asarray(geo[1]).tolist()); me.update()
    if color is not None:
        dom = 'FACE' if face else 'POINT'; a = me.attributes.new('tint', 'FLOAT_COLOR', dom); a.data.foreach_set('color', np.c_[color, np.ones(len(color))].astype(np.float32).ravel())
    me.shade_smooth() if smooth else me.shade_flat()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m); return o
_t = None
def cyl(c):
    c = np.asarray(c, float); x = np.abs(c[:, 0]); arm = (x > .175) & (c[:, 2] > 1.2); out = np.empty_like(c)
    t = np.arctan2(c[:, 0], -c[:, 1] - .0); out[:] = np.c_[np.sin(t) * .13, -np.cos(t) * .13, c[:, 2]]
    b = np.arctan2(c[:, 2] - J['hum.L'][2], -c[:, 1] + .004); out[arm] = np.c_[c[:, 0], -np.cos(b) * .05, 1.4 + np.sin(b) * .05][arm]; return out
def zones(co, faces, it=10, sharp=.3, wrap=True):
    """Muscle recouvert, lu sur le corps anatomique au point le plus proche."""
    global _t
    if _t is None:
        _t = kdtree.KDTree(len(BCO) // 2 + 1); S0 = cyl(BCO) if wrap else BCO; [_t.insert(S0[i], i) for i in range(0, len(BCO), 2)]; _t.balance()
    nm = BNM[np.array([_t.find(c)[1] for c in (cyl(co) if wrap else co)])]
    m = np.c_[np.isin(nm, MAIN), np.isin(nm, SEC)].astype(float); f = np.asarray(faces)
    e = np.concatenate([f[:, [i, (i + 1) % f.shape[1]]] for i in range(f.shape[1])]); e = np.r_[e, e[:, ::-1]]; dg = np.bincount(e[:, 0], minlength=len(co))[:, None]
    for _ in range(it): m = .4 * m + .6 * np.stack([np.bincount(e[:, 0], m[e[:, 1], j], len(co)) for j in (0, 1)], 1) / np.maximum(dg, 1)
    return np.clip((m - .5 + sharp / 2) / sharp, 0, 1)
def paint(base, m, red=RED, amb=AMB, s=1):
    base = np.broadcast_to(base, (len(m), 3)); c = base + (amb - base) * m[:, 1:] * s; return c + (red - c) * m[:, :1] * s
def ball(c, r, sub=3):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); v = np.array([x.co for x in bm.verts]) * r + c; f = np.array([[x.index for x in p.verts] for p in bm.faces]); bm.free(); return v, f
def raw():
    P = np.load(DATA + '/pieces.npz'); j = {k: np.array(v) for k, v in json.loads(str(P['J'])).items()}; i = 0
    while f'{i}' in P:
        b, s, layer, tissue = P[f'{i}']; co, w = P[f'{i}v'].astype(float), P[f'{i}w']; c = co.copy()
        if w.max() > 0:       # bras à l'horizontale : rotation progressive autour de l'épaule
            for t, k in (('L', 1), ('R', -1)):
                h, hd = j['hum.' + t], j['hand.' + t]; q = co[:, 0] * k > 0; d = hd - h; A = math.atan2(-d[2], d[0] * k); x = co[q] - h; a = A * w[q]; lin = re.search('latissimus|serratus|pectoralis|teres|trapezius|rhomboid|scapularis|spinatus', b)
                c[q] = np.c_[(x[:, 0] * k * np.cos(a) - x[:, 2] * np.sin(a)) * k, x[:, 1], x[:, 0] * k * np.sin(a) + x[:, 2] * np.cos(a)] + h
                if lin: g = w[q][:, None] ** (1.6 if 'latissimus' in b or 'serratus' in b else 1); f = np.c_[(x[:, 0] * k * math.cos(A) - x[:, 2] * math.sin(A)) * k, x[:, 1], x[:, 0] * k * math.sin(A) + x[:, 2] * math.cos(A)] + h; c[q] = co[q] + (f - co[q]) * g
        yield b, s, layer, tissue, c, P[f'{i}t']; i += 1
RX = {'pectoral': 'pectoralis major', 'triceps': 'triceps brachii|anconeus', 'deltoid_anterior': 'clavicular part of deltoid', 'serratus': 'serratus anterior', 'abdominals': 'rectus abdominis', 'obliques': '(external|internal) (abdominal )?oblique'}
def role(b): return 0 if any(re.search(RX[k], b) for k in MAIN) else 1 if any(re.search(RX[k], b) for k in SEC) else None
def join(l):
    n = 0; v, t = [], []
    for a, b in l: v.append(a); t.append(b + n); n += len(a)
    return np.concatenate(v), np.concatenate(t)

# --- Visage et coiffure communs ---
def head(F, c, r, k=.02):     # c : centre du crâne, r : demi-hauteur
    c = np.array(c, float)
    F.ell(c, [r * .80, r * .92, r], k); F.ell(c + [0, -r * .22, -r * .52], [r * .56, r * .62, r * .56], .05 * r / .11)
    F.ell(c + [r * .80, r * .12, -r * .12], [r * .13, r * .20, r * .26], .012); return F
def mixmat(name, fn):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); fn(nt, o); return m
def toon(name, rgb=None):
    def fn(nt, o):
        n, l = nt.nodes.new, nt.links.new; d = n('ShaderNodeBsdfDiffuse'); s = n('ShaderNodeShaderToRGB'); r = n('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'
        e = r.color_ramp.elements; e[0].color = (.50, .46, .60, 1); e[1].position = .42; e[1].color = (1, 1, 1, 1)
        x = n('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; em = n('ShaderNodeEmission')
        l(d.outputs[0], s.inputs[0]); l(s.outputs[0], r.inputs[0]); l(r.outputs[0], x.inputs[6])
        if rgb is None: a = n('ShaderNodeAttribute'); a.attribute_name = 'tint'; l(a.outputs['Color'], x.inputs[7])
        else: x.inputs[7].default_value = (*rgb, 1)
        l(x.outputs[2], em.inputs[0]); l(em.outputs[0], o.inputs[0])
    return mixmat(name, fn)
def outline(objs, w=.0055):
    ink = mixmat('ink', lambda nt, o: (lambda e: (e.inputs[0].__setattr__('default_value', (.02, .015, .03, 1)), nt.links.new(e.outputs[0], o.inputs[0])))(nt.nodes.new('ShaderNodeEmission')))
    ink.use_backface_culling = True
    for o in objs:
        o.data.materials.append(ink); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = w; m.offset = 1; m.use_flip_normals = True; m.material_offset = 1; m.use_rim = False

L = lambda k: J[k + '.L']; SKIN, HAIR, CLOTH, WHITE, DARK = hexc('E8B796'), hexc('3A2A24'), hexc('2F4A5C'), hexc('F4F1EC'), hexc('1E2326')
def wood():
    w = Field(); k = .001
    w.ell([0, -.005, 1.635], [.070, .080, .102], k); w.cone([0, .004, 1.50], [0, .004, 1.535], .036, .034, k)
    w.cone([.062, 0, 1.352], [.036, 0, 1.272], .088, .076, .02); w.cone([0, 0, 1.352], [0, 0, 1.272], .092, .080, .02); w.cone([.034, .002, 1.112], [.034, .002, 1.090], .058, .057, .035); w.cone([.050, 0, .938], [.062, 0, .905], .072, .068, .035)
    S, E, A, D = L('hum'), L('fore'), L('hand'), L('fingertips'); X = np.array([1, 0, 0])
    w.cone(S + X * .055, E - X * .048, .047, .037, k); w.cone(E + X * .048, A - X * .040, .037, .026, k)
    w.ell(A + X * .078, [.050, .034, .016], k); [w.cone(A + X * .115 + [0, y, 0], A + X * (.185 - abs(y + .008) * .9) + [0, y * 1.2, 0], .0095, .008, k) for y in (-.027, -.009, .009, .027)]; w.cone(A + [.05, -.03, 0], A + [.10, -.062, -.004], .011, .009, k)
    F, T, C = L('fem'), L('tib'), L('foot'); w.cone(F + [.004, 0, -.075], T + [0, 0, .058], .070, .048, k); w.cone(T + [0, 0, -.058], C + [0, 0, .055], .049, .030, k)
    w.ell(C + [.012, -.052, -.034], [.044, .108, .034], k)
    w.a = np.maximum(w.a, -(AX[2][None, None, :] + .002) )
    w.blur(1); p = w.mesh(); wood = hexc('DDB680'); g = np.sin((p[0][:, 1] * 60 + 3 * np.sin(p[0][:, 2] * 9 + p[0][:, 0] * 5)) * 2.2)[:, None]
    obj('wood', p, mat('wood', rough=.42, Coat_Weight=.25), paint(wood * (1 + .06 * g), zones(*p, it=6)))
    b = Field(); [b.cone(c, c, r, r, k) for c, r in ((S + X * .008, .046), (E, .037), (A, .026), (F + [.004, 0, .0], .062), (T, .046), (C + [0, 0, .012], .031), (np.array([0, .004, 1.485]), .040), (np.array([0, 0, 1.180]), .064), (np.array([0, 0, 1.024]), .064))]
    obj('joints', b.mesh(), mat('joint', hexc('A87544'), .45))
def pictogram():
    w = Field(); r = .050; S, E, A, D = L('hum'), L('fore'), L('hand'), L('fingertips'); F, T, C = L('fem'), L('tib'), L('foot'); k = .035
    w.cone([.10, 0, 1.335], [.075, 0, .96], .078, .070, k); w.cone([0, 0, 1.33], [0, 0, .95], .085, .075, k); w.cone(S - [.03, 0, .01], A + [.07, 0, 0], .056, .044, k)
    w.cone(F + [.006, 0, 0], C + [.012, 0, -.004], .074, .048, k); w.cone(C + [.012, -.02, -.012], C + [.022, -.115, -.022], .048, .042, .02)
    w.blur(5); p = w.mesh(); base = hexc('4C6672'); m = mat('p', rough=.55); obj('body', p, m, paint(base, zones(*p, it=14, sharp=.16))); obj('head', ball([0, 0, 1.635], [.108] * 3, 5), mat('t', base, .55))
def storefront():
    w = body(); w.ell([0, -.020, 1.10], [.120, .080, .20], .05); w.blur(34); w.add(lambda x, y, z: 1.500 - z + 0 * x * y, [-.2, -.24, 1.5], [.2, .24, 1.98], .02, '-'); w.cone([0, .012, 1.44], [0, 0, 1.56], .050, .046, .03); w.ell([0, -.012, 1.640], [.074, .092, .112], .025); w.ell([0, -.040, 1.590], [.050, .056, .060], .04)
    w.blur(6); p = w.mesh(); obj('body', p, mat('v', rough=.30, Coat_Weight=.3), paint(hexc('EDEAE4'), zones(*p, it=26, sharp=.35)))
def lowpoly():
    w = body(); w.ell([0, -.020, 1.10], [.115, .076, .19], .05); w.blur(24); w.add(lambda x, y, z: 1.500 - z + 0 * x * y, [-.2, -.24, 1.5], [.2, .24, 1.98], .02, '-'); w.cone([0, .012, 1.44], [0, 0, 1.56], .052, .048, .03); head(w, [0, -.005, 1.632], .112)
    p = w.mesh(); o = obj('body', p, mat('l', rough=.75)); bpy.context.view_layer.objects.active = o; o.select_set(True)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = 2400 / (2 * len(p[1])); d.use_symmetry = True; bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; me.calc_loop_triangles(); co = np.array([v.co for v in me.vertices]); t = np.array([x.vertices for x in me.loop_triangles]); bpy.data.objects.remove(o)
    ce = co[t].mean(1); idx = np.arange(3 * len(ce)).reshape(-1, 3); z = zones(np.abs(ce) * [1, 0, 1] + ce * [0, 1, 0], np.arange(len(ce)).reshape(-1, 1), it=0, sharp=1); rng = np.random.default_rng(3)
    obj('body', (co, t), mat('lp', rough=.8), paint(hexc('D9C3AE'), z) * (1 + .10 * (rng.random((len(ce), 1)) - .5)), smooth=False, face=True); print('TRIANGLES', len(t))
def cartoon(tn=False):
    w = Field(); S, E, A, D = L('hum'), L('fore'), L('hand'), L('fingertips'); F, T, C = L('fem'), L('tib'), L('foot'); k = .035; X = np.array([1, 0, 0])
    w.cone([.078, 0, 1.325], [.040, 0, 1.13], .100, .088, .05); w.cone([.030, 0, 1.12], [.030, 0, .95], .092, .094, .05); w.ell([.066, -.040, 1.325], [.080, .064, .058], .03)
    w.cone([0, .005, 1.42], [0, 0, 1.55], .052, .050, .04); w.cone([.05, .02, 1.435], S, .042, .056, .04); w.ell(S + X * .02, [.075, .066, .070], .03)
    w.cone(S, E, .054, .044, k); w.ell(S + X * .150 + [0, -.006, .012], [.080, .050, .050], .03); w.cone(E, A, .047, .034, k); w.ell(E + X * .075, [.080, .052, .050], .03)
    w.ell(A + X * .068, [.056, .050, .030], .025); [w.cone(A + X * .10 + [0, y, 0], A + X * (l) + [0, y * 1.25, -.004], .0175, .0165, .008) for y, l in ((-.034, .158), (0, .170), (.034, .155))]; w.cone(A + [.045, -.035, 0], A + [.095, -.078, 0], .0185, .0175, .015)
    w.cone(F, T, .084, .053, k); w.cone(T, C + [0, 0, .03], .053, .040, .006); w.ell(T + [.004, .022, -.115], [.056, .056, .100], .03)
    hc = np.array([0, -.005, 1.715]); w.ell(hc, [.150, .148, .150], .03); w.ell(hc + [0, -.030, -.070], [.118, .112, .090], .05); w.ell(hc + [.150, .012, -.030], [.022, .032, .042], .012); w.ell(hc + [0, -.158, -.040], [.022, .020, .018], .012)
    mk = (lambda n, c=None, r=.5: toon(n, c)) if tn else (lambda n, c=None, r=.5: mat(n, c, r)); out = []
    w.blur(4); p = w.mesh(); out.append(obj('body', p, mk('skin', None, .55), paint(SKIN, zones(*p, it=16, sharp=.3), s=.92)))
    h = Field(); h.ell(hc + [0, .022, .030], [.163, .160, .155], .01); h.ell(hc + [0, -.105, -.030], [.128, .100, .098], .02, '-'); h.ell(hc + [.055, -.105, .108], [.075, .050, .040], .02, sym=False); h.ell(hc + [-.050, -.108, .105], [.070, .046, .036], .02, sym=False); h.ell(hc + [0, .02, -.200], [.2, .2, .085], .02, '-')
    out.append(obj('hair', h.mesh(), mk('hair', HAIR, .6)))
    q = Field(); q.cone([.030, 0, 1.07], [.040, 0, .90], .103, .112, .04); q.cone(F + [-.002, 0, .0], F * .62 + T * .38 + [.012, 0, 0], 0.096, .086, .035); gap(q, .775, .010); q.clip(.715, 1.030); q.blur(3); out.append(obj('short', q.mesh(), mk('short', CLOTH, .8)))
    s = Field(); s.ell(C + [.008, -.040, -.012], [.056, .118, .052], .02); s.cone(C + [0, .008, .01], C + [0, .008, .045], .050, .047, .03); s.clip(-.002, .125); out.append(obj('shoes', s.mesh(), mk('shoes', WHITE, .5)))
    s2 = Field(); s2.ell(C + [.008, -.040, -.012], [.061, .124, .058], .02); s2.clip(-.004, .018); out.append(obj('soles', s2.mesh(), mk('soles', RED * .9, .5)))
    eye = mk('eye', DARK, .15); wh = mk('white', WHITE, .2)
    for g in (1, -1):
        e = hc + [g * .052, -.146, -.004]; obj('eye', ball(e, [.0165, .010, .025], 4), eye); obj('highlight', ball(e + [-.005, -.0105, .010], [.0055, .003, .0065]), wh)
        b = Field(); b.cone(e + [-g * .018, -.002, .046], e + [g * .020, .003, .0465], .0062, .0052, .002, sym=False); obj('eyebrow', b.mesh(), mk('eyebrow', HAIR, .6))
    m = Field(); a = [hc + [.042 * t, -.1445 + .014 * t * t, -.090 + .017 * t * t] for t in np.linspace(-1, 1, 9)]; [m.cone(u, v, 0.0052, .0052, .002, sym=False) for u, v in zip(a, a[1:])]; obj('smile', m.mesh(), mk('mouth', hexc('8C3B33'), .6))
    if tn: outline(out)
def gap(q, top, half):     # fente entre les deux jambes du short
    q.add(lambda x, y, z: np.maximum(np.abs(x) - half - .06 * np.maximum(top - z, 0), z - top) + 0 * y, [-.05, -.2, .55], [.05, .2, top], .012, '-')
def athlete(tn=False):
    F0, T0 = L('fem'), L('tib')
    w = body(); w.ell([0, -.022, 1.10], [.118, .082, .20], .05) if tn else 0; w.blur(6 if tn else 3); w.add(lambda x, y, z: 1.490 - z + 0 * x * y, [-.2, -.24, 1.49], [.2, .24, 1.98], .02, '-'); w.cone([0, .014, 1.42], [0, .004, 1.57], .056, .050, .03)
    hc = np.array([0, -.004, 1.634]); w.ell(hc, [.080, .094, .108], .02); w.ell(hc + [0, -.030, -.055], [.060, .064, .062], .04); w.ell(hc + [0, -.066, -.096], [.026, .022, .018], .025)
    w.ell(hc + [.081, .008, -.018], [.010, .020, .028], .008); w.cone(hc + [0, -.094, .006], hc + [0, -.111, -.030], .0080, .0125, .012); w.ell(hc + [.032, -.098, .000], [.022, .014, .014], .014, '-'); w.ell(hc + [0, -.094, -.064], [.022, .009, .0075], .006)
    mk = (lambda n, c=None, r=.5: toon(n, c)) if tn else (lambda n, c=None, r=.5: mat(n, c, r)); out = []
    p = w.mesh(); c = paint(SKIN, zones(*p, it=14, sharp=.35), s=.86); lip = np.exp(-(((p[0] - (hc + [0, -.100, -.064])) / [.020, .02, .0075]) ** 2).sum(1))[:, None]; c = c + (hexc('C27A68') - c) * np.clip(lip * 1.3, 0, 1)
    if not tn: out.append(obj('body', p, mat('skin', None, .52, Subsurface_Weight=.06), c))
    else: out.append(obj('body', p, toon('skin'), c))
    h = Field(); h.ell(hc + [0, .010, .018], [.0885, .098, .103], .01); h.ell(hc + [0, -.080, -.030], [.082, .070, .080], .012, '-'); h.ell(hc + [0, .0, -.120], [.12, .13, .085], .015, '-'); h.ell(hc + [0, -.055, .090], [.064, .046, .030], .02)
    out.append(obj('hair', h.mesh(), mk('hair', HAIR, .65)))
    q = body().blur(24); q.a = q.a - .010; q.cone(F0 + [-.004, .004, .02], F0 * .55 + T0 * .45 + [.004, 0, 0], .086, .082, .03); gap(q, .800, .009); q.clip(.640, 1.000); q.blur(2); out.append(obj('short', q.mesh(), mk('short', CLOTH, .85)))
    for g in (1, -1):
        lid = mk('eyelid', SKIN, .5); e = hc + [g * .031, -.0800, .000]; v, f = ball(e, [.0142] * 3, 4); f = f[(v[f][:, :, 2] > e[2] + .0035).all(1)]; obj('eyelid', (v, f), lid); obj('globe', ball(e, [.0125] * 3, 4), mk('white', WHITE, .2)); obj('iris', ball(e + [0, -.0098, 0], [.0062, .0036, .0066], 4), mk('iris', DARK, .15))
        b = Field(); b.cone(e + [-g * .013, -.0130, .0205], e + [g * .017, -.0050, .0200], .0036, .0028, .002, sym=False); obj('eyebrow', b.mesh(), mk('eyebrow', HAIR, .7))
    if tn: outline(out, .004)
def ecorche():
    G = {0: [], 1: [], 'muscle': [], 'bone': [], 'cartilage': [], 'tooth': [], 'eye': []}
    for b, s, layer, tissue, c, t in raw():
        r = role(b)
        if layer != 'skeleton': G['muscle' if r is None else r].append((c, t))
        else: G[{'bone': 'bone', 'cartilage': 'cartilage', 'tooth': 'tooth', 'eye': 'eye'}[tissue]].append((c, t))
    for k, col, r in ((0, hexc('CF2A22'), .38), (1, hexc('EE9430'), .38), ('muscle', hexc('B98A80'), .45), ('bone', hexc('E9DFC8'), .55), ('cartilage', hexc('D5DCD8'), .45), ('tooth', WHITE, .3), ('eye', WHITE, .1)): obj(str(k), join(G[k]), mat(str(k), col, r))
def xray():
    G = {0: [], 1: [], 'bone': []}
    for b, s, layer, tissue, c, t in raw():
        r = role(b)
        if layer == 'skeleton': G['bone'].append((c, t))
        elif r is not None: G[r].append((c, t))
    obj('bone', join(G['bone']), mat('bone', hexc('F1ECDD'), .5))
    for k, col in ((0, RED), (1, AMB)):
        m = mat(f'm{k}', col, .45, Alpha=.80); m.surface_render_method = 'DITHERED'; obj(f'm{k}', join(G[k]), m)
    Z2 = np.load(DATA + '/body_anatomy.npz'); BCO[:] = Z2['co']; w = body().blur(3); w.a -= .007; p = w.mesh()
    def fn(nt, o):
        n, l = nt.nodes.new, nt.links.new; a, e, x, f = n('ShaderNodeBsdfTransparent'), n('ShaderNodeEmission'), n('ShaderNodeMixShader'), n('ShaderNodeLayerWeight'); f.inputs[0].default_value = .35
        e.inputs[0].default_value = (*hexc('7FB6CE'), 1); mr = n('ShaderNodeMapRange'); mr.inputs[3].default_value = .10; mr.inputs[4].default_value = .85; l(f.outputs['Facing'], mr.inputs[0]); l(mr.outputs[0], x.inputs[0]); l(a.outputs[0], x.inputs[1]); l(e.outputs[0], x.inputs[2]); l(x.outputs[0], o.inputs[0])
    m = mixmat('skin', fn); m.surface_render_method = 'BLENDED'; m.use_transparency_overlap = False; m.use_backface_culling = True; o = obj('skin', p, m); o.visible_shadow = False
{'wood': wood, 'pictogram': pictogram, 'storefront': storefront, 'lowpoly': lowpoly, 'cartoon': cartoon, 'athlete': athlete, 'comic': lambda: athlete(True), 'ecorche': ecorche, 'xray': xray}[STYLE]()

# --- Scène ---
night = STYLE == 'xray'; BG = hexc('16252E') if night else hexc('EEF1F0')
prof = [(-12, 0)] + [(2.0 + 2.5 * math.sin(a), 2.5 - 2.5 * math.cos(a)) for a in np.linspace(0, math.pi / 2, 24)] + [(4.5, 14)]    # fond arrondi, sans horizon
v = np.array([(x, y, z - .003) for y, z in prof for x in (-30, 30)]); fl = obj('backdrop', (v, np.array([(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)])), mat('floor', hexc('DDE3E2'), 1)); fl.hide_render = night
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (*BG, 1); bg.inputs[1].default_value = 1 if night else .55
for loc, e, size in (((-3, -4.5, 5), 2.0, .30), ((5, -2, 2.5), .45, .8), ((1.5, 5, 4), .7, .5)):
    l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.angle = size; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.rotation_euler = (V((0, 0, .9)) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c
t = V((0, 0, .90)); c.location = (1.55, -5.4, 1.45); c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 85; c.data.sensor_width = 36
sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 48; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1100, 1100
try: sc.eevee.use_raytracing = False; sc.eevee.use_shadows = True
except Exception: pass
c.data.lens = 36 * 5.65 / 2.12
sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)
tot = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons); print('OK', STYLE, tot, 'triangles')
