"""Contrôle anatomique des mouvements : chaque articulation, à chaque image.
python3 check.py [movement.json ...] | --self-test   (tous ceux de exercises/ par défaut ; code de sortie 1 si un mouvement est refusé, ou s'il n'y en a aucun)
Limites larges : elles refusent l'impossible, elles ne jugent pas la technique. Valeurs provisoires, à sourcer."""
import json, math, os, sys, glob, copy
HERE = os.path.dirname(os.path.abspath(__file__)); EXERCISES = os.path.join(HERE, '..', '..', 'exercises'); SK = json.load(open(HERE + '/skeleton.json')); J, PAR, REST, HANDS = SK['joints'], SK['parents'], SK['rest'], SK['hands']

def mul(a, b): w, x, y, z = a; W, X, Y, Z = b; return (w*W - x*X - y*Y - z*Z, w*X + x*W + y*Z - z*Y, w*Y - x*Z + y*W + z*X, w*Z + x*Y - y*X + z*W)
inv = lambda q: (q[0], -q[1], -q[2], -q[3])
def unit(v): n = math.sqrt(sum(x * x for x in v)); return tuple(x / n for x in v)
def rot(q, v): return mul(mul(q, (0, *v)), inv(q))[1:]
dot = lambda a, b: sum(x * y for x, y in zip(a, b)); sub = lambda a, b: tuple(x - y for x, y in zip(a, b)); plus = lambda a, b: tuple(x + y for x, y in zip(a, b))
cross = lambda a, b: (a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0])
deg = lambda s, c: math.degrees(math.atan2(s, c)); asin = lambda x: math.degrees(math.asin(max(-1, min(1, x))))
def torsion(q, a): return (deg(dot(q[1:], a), q[0]) * 2 + 180) % 360 - 180
def axis_quat(deg_, a): h = math.radians(deg_) / 2; return (math.cos(h), *(math.sin(h) * x for x in unit(a)))
FWD, UP, DOWN = (0, -1, 0), (0, 0, 1), (0, 0, -1)      # vers l'avant, le haut, le bas du corps

# (minimum, maximum) en degrés ; positif = mouvement nommé en premier
LIM = {'hanche flexion/extension': (-30, 135), 'hanche écart': (-35, 60), 'hanche rotation': (-60, 60),
       'genou flexion/hyperextension': (-8, 155), 'genou de travers': (-10, 10), 'genou rotation': (-25, 25),
       'cheville pointe/relevé': (-40, 60), 'cheville de travers': (-30, 30), 'cheville rotation': (-35, 35), 'orteils relevés/pliés': (-45, 95),
       'lombaires flexion/extension': (-30, 60), 'lombaires de côté': (-30, 30), 'thorax flexion/extension': (-30, 50), 'thorax de côté': (-35, 35),
       'cou flexion/extension': (-50, 55), 'tête flexion/extension': (-30, 30), 'épaule élévation': (-5, 190), 'bras vers l’arrière': (-200, 65), 'bras croisé devant': (-180, 50),
       'coude flexion/hyperextension': (-10, 155), 'coude de travers': (-20, 20), 'avant-bras pronation/supination': (-95, 95),
       'poignet extension/flexion': (-90, 105), 'poignet de côté': (-45, 45), 'poignet vrillé': (-35, 35)}      # 105 : mains au sol, épaules un peu en avant
MAX_JUMP = 45          # degrés au plus entre deux images : au-delà, l'os a basculé d'un coup
SUPPORTS = {'pushup': ['hand.L', 'hand.R', 'toes.L', 'toes.R'], 'lsit': ['hand.L', 'hand.R'], 'handstand': ['hand.L', 'hand.R']}; MAX_SLIP = .006

def frame(D, i):
    """Rotation de chaque os par rapport à son parent, dans les axes du corps debout ; positions des articulations."""
    rel = {n: mul(mul(REST[n], unit(q)), inv(REST[n])) for n, q in zip(D['bones'], D['rotations'][i])}; W, p = {}, {}
    def pose(n):
        if n in W: return
        q = PAR[n]
        if q: pose(q); W[n] = mul(W[q], rel[n]); p[n] = plus(p[q], rot(W[q], sub(J[n], J[q])))
        else: W[n] = rel[n]; p[n] = plus(J[n], rot(REST[n], D['pelvis'][i]))
    for n in PAR: pose(n)
    return rel, W, p
def angles(rel, W):
    A = {}
    for b, name in (('lumbar', 'lombaires'), ('thorax', 'thorax'), ('neck', 'cou'), ('head', 'tête')):
        v = rot(rel[b], UP); A[name + ' flexion/extension'] = deg(-v[1], v[2])
        if name + ' de côté' in LIM: A[name + ' de côté'] = asin(v[0])
    for s, k in (('L', 1), ('R', -1)):
        t = lambda name, x: A.__setitem__(f'{name} [{s}]', x)
        v = rot(rel['fem.' + s], DOWN); t('hanche flexion/extension', deg(-v[1], -v[2]) if math.hypot(v[1], v[2]) > .2 else 0); t('hanche écart', asin(v[0] * k)); t('hanche rotation', torsion(rel['fem.' + s], UP))
        v = rot(rel['tib.' + s], DOWN); t('genou flexion/hyperextension', deg(v[1], -v[2])); t('genou de travers', asin(v[0])); t('genou rotation', torsion(rel['tib.' + s], UP))
        v = rot(rel['foot.' + s], FWD); t('cheville pointe/relevé', deg(-v[2], -v[1])); t('cheville de travers', asin(v[0])); t('cheville rotation', torsion(rel['foot.' + s], FWD))
        v = rot(rel['toes.' + s], FWD); t('orteils relevés/pliés', deg(v[2], -v[1]))
        u = unit(sub(J['fore.' + s], J['hum.' + s])); v = rot(mul(inv(W['thorax']), W['hum.' + s]), u); t('épaule élévation', math.degrees(math.acos(max(-1, min(1, -v[2]))))); lat = math.hypot(v[1], v[2])
        t('bras vers l’arrière', deg(v[1], -v[2]) if lat > .3 and v[2] < .5 else 0); t('bras croisé devant', asin(-v[0] * k))
        f = unit(sub(FWD, tuple(x * dot(FWD, u) for x in u))); v = rot(rel['fore.' + s], unit(sub(J['hand.' + s], J['fore.' + s]))); t('coude flexion/hyperextension', deg(dot(v, f), dot(v, u))); t('coude de travers', asin(dot(v, cross(u, f))))
        a = unit(sub(J['hand.' + s], J['fore.' + s])); n0 = HANDS['palm.' + s]; w = unit(sub(FWD, tuple(x * dot(FWD, a) for x in a)))      # zéro : pouce vers l'avant, paume vers le corps
        t('avant-bras pronation/supination', (k * (torsion(rel['wrist.' + s], a) + deg(dot(cross(w, n0), a), dot(w, n0))) + 90) % 360 - 180); t('poignet vrillé', torsion(rel['hand.' + s], HANDS['fingers.' + s]))
        h = rot(inv(rel['hand.' + s]), a); n, d = HANDS['palm.' + s], HANDS['fingers.' + s]; t('poignet extension/flexion', deg(dot(h, n), dot(h, d))); t('poignet de côté', asin(dot(h, cross(d, n))))
    return A
def check(D, details=False):
    err, ext, prev, lim = [], {}, None, lambda k: LIM[k.split(' [')[0]]; ap = SUPPORTS.get(D['name']); p0 = None
    if ap is None: err.append('appuis non déclarés dans SUPPORTS')
    for i in range(len(D['rotations'])):
        rel, W, p = frame(D, i); A = angles(rel, W); t = i / D['fps']
        for k, x in A.items(): lo, hi = ext.get(k, ((x, t), (x, t))); ext[k] = (min(lo, (x, t)), max(hi, (x, t)))
        if prev:
            for n in rel:
                q = mul(inv(prev[n]), rel[n]); g = 2 * math.degrees(math.acos(min(1, abs(q[0]))))
                if g > MAX_JUMP: err.append(f'{n} saute de {g:.0f}° à {t:.2f} s')
        prev = rel; p0 = p0 or p
        for n in ap or []:
            g = math.dist(p[n], p0[n])
            if g > MAX_SLIP: err.append(f'{n} devait rester posé, il bouge de {g * 1000:.0f} mm à {t:.2f} s')
        for n, q in p.items():
            if q[2] < -.005: err.append(f'{n} passe sous le sol à {t:.2f} s')
    for k, (lo, hi) in ext.items():
        a, b = lim(k)
        if lo[0] < a: err.append(f'{k} : {lo[0]:.0f}° à {lo[1]:.2f} s, minimum permis {a}°')
        if hi[0] > b: err.append(f'{k} : {hi[0]:.0f}° à {hi[1]:.2f} s, maximum permis {b}°')
    if details:
        for k, (lo, hi) in ext.items(): print(f'    {k:38s} {lo[0]:6.0f} à {hi[0]:4.0f}   permis {lim(k)}')
    return err
def self_test():
    """Casse volontairement un mouvement : chaque défaut doit être refusé pour la bonne raison, et l'original accepté."""
    base = json.load(open(EXERCISES + '/push-up/movement.json')); ok = not check(base); print('  accepté  mouvement d’origine' if ok else '  REFUSÉ   mouvement d’origine')
    X, Z = (1, 0, 0), (0, 0, 1)
    cases = [('pied trop plié', 'foot.L', 90, X, 'cheville'), ('pied trop relevé', 'foot.L', -60, X, 'cheville'), ('pied tourné vers l’arrière', 'foot.R', 180, Z, 'cheville'), ('genou à l’envers', 'tib.R', -30, X, 'genou'), ('genou de travers', 'tib.L', 30, (0, 1, 0), 'genou'),
           ('coude à l’envers', 'fore.L', None, X, 'coude'), ('tête à l’envers', 'head', 90, X, 'tête'), ('cuisse derrière le dos', 'fem.L', 60, X, 'hanche'), ('main retournée', 'hand.R', 180, HANDS['fingers.R'], 'poignet'), ('avant-bras trop tordu', 'wrist.L', 60, sub(J['hand.L'], J['fore.L']), 'avant-bras'), ('buste cassé en arrière', 'lumbar', -60, X, 'lombaires')]
    for name, b, g, a, word in cases:
        D = copy.deepcopy(base); n = D['bones'].index(b); caught = []
        for r in D['rotations']:
            d = mul(mul(REST[b], unit(r[n])), inv(REST[b])); d = inv(d) if g is None else mul(d, axis_quat(g, a)); r[n] = mul(mul(inv(REST[b]), d), REST[b])
        caught = [x for x in check(D) if x.startswith(word)]; ok &= bool(caught); print(f"  {'attrapé ' if caught else 'MANQUÉ  '} {name} → {caught[0] if caught else '-'}")
    for name, i, j, dx, word in (('appui qui glisse', 20, 0, .05, 'posé'), ('corps sous le sol', 20, 1, -.3, 'sol')):
        D = copy.deepcopy(base)
        for q in ([D['pelvis'][i]] if word == 'posé' else D['pelvis']): v = plus(rot(REST['pelvis'], q), (dx, 0, 0) if word == 'posé' else (0, 0, dx)); q[:] = rot(inv(REST['pelvis']), v)
        caught = [x for x in check(D) if word in x]; ok &= bool(caught); print(f"  {'attrapé ' if caught else 'MANQUÉ  '} {name} → {caught[0] if caught else '-'}")
    return ok
if __name__ == '__main__':
    a = sys.argv[1:]
    if '--self-test' in a: sys.exit(not self_test())
    files = [x for x in a if x[0] != '-'] or sorted(glob.glob(EXERCISES + '/*/movement.json')); passed = bool(files)
    if not files: print('REFUSÉ  aucun mouvement dans exercises/')
    for f in files:
        D = json.load(open(f)); e = check(D, '-v' in a); passed &= not e; print(('OK      ' if not e else 'REFUSÉ  ') + f"{os.path.relpath(f)} ({D['name']})"); [print('   -', x) for x in e[:12]]; len(e) > 12 and print(f'   … {len(e) - 12} autres')
    sys.exit(not passed)
