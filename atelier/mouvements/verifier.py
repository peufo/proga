"""Contrôle anatomique des mouvements : chaque articulation, à chaque image.
python3 verifier.py [pompe.json ...] | --essai   (code de sortie 1 si un mouvement est refusé)
Limites larges : elles refusent l'impossible, elles ne jugent pas la technique. Valeurs provisoires, à sourcer."""
import json, math, os, sys, glob, copy
ICI = os.path.dirname(os.path.abspath(__file__)); SQ = json.load(open(ICI + '/squelette.json')); J, PAR, REP, MAIN = SQ['articulations'], SQ['parents'], SQ['repos'], SQ['mains']

def mul(a, b): w, x, y, z = a; W, X, Y, Z = b; return (w*W - x*X - y*Y - z*Z, w*X + x*W + y*Z - z*Y, w*Y - x*Z + y*W + z*X, w*Z + x*Y - y*X + z*W)
inv = lambda q: (q[0], -q[1], -q[2], -q[3])
def unit(v): n = math.sqrt(sum(x * x for x in v)); return tuple(x / n for x in v)
def rot(q, v): return mul(mul(q, (0, *v)), inv(q))[1:]
dot = lambda a, b: sum(x * y for x, y in zip(a, b)); sub = lambda a, b: tuple(x - y for x, y in zip(a, b)); plus = lambda a, b: tuple(x + y for x, y in zip(a, b))
cross = lambda a, b: (a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0])
deg = lambda s, c: math.degrees(math.atan2(s, c)); asin = lambda x: math.degrees(math.asin(max(-1, min(1, x))))
def torsion(q, a): return (deg(dot(q[1:], a), q[0]) * 2 + 180) % 360 - 180
def axe(deg_, a): h = math.radians(deg_) / 2; return (math.cos(h), *(math.sin(h) * x for x in unit(a)))
AV, HAUT, BAS = (0, -1, 0), (0, 0, 1), (0, 0, -1)      # vers l'avant, le haut, le bas du corps

# (minimum, maximum) en degrés ; positif = mouvement nommé en premier
LIM = {'hanche flexion/extension': (-30, 135), 'hanche écart': (-35, 60), 'hanche rotation': (-60, 60),
       'genou flexion/hyperextension': (-8, 155), 'genou de travers': (-10, 10), 'genou rotation': (-25, 25),
       'cheville pointe/relevé': (-40, 60), 'cheville de travers': (-30, 30), 'cheville rotation': (-35, 35), 'orteils relevés/pliés': (-45, 95),
       'lombaires flexion/extension': (-30, 60), 'lombaires de côté': (-30, 30), 'thorax flexion/extension': (-30, 50), 'thorax de côté': (-35, 35),
       'cou flexion/extension': (-50, 55), 'tête flexion/extension': (-30, 30), 'épaule élévation': (-5, 190), 'bras vers l’arrière': (-200, 65), 'bras croisé devant': (-180, 50),
       'coude flexion/hyperextension': (-10, 155), 'coude de travers': (-20, 20), 'avant-bras pronation/supination': (-95, 95),
       'poignet extension/flexion': (-90, 105), 'poignet de côté': (-45, 45), 'poignet vrillé': (-35, 35)}      # 105 : mains au sol, épaules un peu en avant
SAUT = 45          # degrés au plus entre deux images : au-delà, l'os a basculé d'un coup
APPUIS = {'pompe': ['hand.L', 'hand.R', 'toes.L', 'toes.R'], 'lsit': ['hand.L', 'hand.R'], 'handstand': ['hand.L', 'hand.R']}; GLISSE = .006

def image(D, i):
    """Rotation de chaque os par rapport à son parent, dans les axes du corps debout ; positions des articulations."""
    rel = {n: mul(mul(REP[n], unit(q)), inv(REP[n])) for n, q in zip(D['os'], D['rotations'][i])}; W, p = {}, {}
    def pose(n):
        if n in W: return
        q = PAR[n]
        if q: pose(q); W[n] = mul(W[q], rel[n]); p[n] = plus(p[q], rot(W[q], sub(J[n], J[q])))
        else: W[n] = rel[n]; p[n] = plus(J[n], rot(REP[n], D['bassin'][i]))
    for n in PAR: pose(n)
    return rel, W, p
def angles(rel, W):
    A = {}
    for b, nom in (('lumbar', 'lombaires'), ('thorax', 'thorax'), ('neck', 'cou'), ('head', 'tête')):
        v = rot(rel[b], HAUT); A[nom + ' flexion/extension'] = deg(-v[1], v[2])
        if nom + ' de côté' in LIM: A[nom + ' de côté'] = asin(v[0])
    for s, k in (('L', 1), ('R', -1)):
        t = lambda nom, x: A.__setitem__(f'{nom} [{s}]', x)
        v = rot(rel['fem.' + s], BAS); t('hanche flexion/extension', deg(-v[1], -v[2]) if math.hypot(v[1], v[2]) > .2 else 0); t('hanche écart', asin(v[0] * k)); t('hanche rotation', torsion(rel['fem.' + s], HAUT))
        v = rot(rel['tib.' + s], BAS); t('genou flexion/hyperextension', deg(v[1], -v[2])); t('genou de travers', asin(v[0])); t('genou rotation', torsion(rel['tib.' + s], HAUT))
        v = rot(rel['foot.' + s], AV); t('cheville pointe/relevé', deg(-v[2], -v[1])); t('cheville de travers', asin(v[0])); t('cheville rotation', torsion(rel['foot.' + s], AV))
        v = rot(rel['toes.' + s], AV); t('orteils relevés/pliés', deg(v[2], -v[1]))
        u = unit(sub(J['fore.' + s], J['hum.' + s])); v = rot(mul(inv(W['thorax']), W['hum.' + s]), u); t('épaule élévation', math.degrees(math.acos(max(-1, min(1, -v[2]))))); lat = math.hypot(v[1], v[2])
        t('bras vers l’arrière', deg(v[1], -v[2]) if lat > .3 and v[2] < .5 else 0); t('bras croisé devant', asin(-v[0] * k))
        f = unit(sub(AV, tuple(x * dot(AV, u) for x in u))); v = rot(rel['fore.' + s], unit(sub(J['hand.' + s], J['fore.' + s]))); t('coude flexion/hyperextension', deg(dot(v, f), dot(v, u))); t('coude de travers', asin(dot(v, cross(u, f))))
        a = unit(sub(J['hand.' + s], J['fore.' + s])); n0 = MAIN['paume.' + s]; w = unit(sub(AV, tuple(x * dot(AV, a) for x in a)))      # zéro : pouce vers l'avant, paume vers le corps
        t('avant-bras pronation/supination', (k * (torsion(rel['wrist.' + s], a) + deg(dot(cross(w, n0), a), dot(w, n0))) + 90) % 360 - 180); t('poignet vrillé', torsion(rel['hand.' + s], MAIN['doigts.' + s]))
        h = rot(inv(rel['hand.' + s]), a); n, d = MAIN['paume.' + s], MAIN['doigts.' + s]; t('poignet extension/flexion', deg(dot(h, n), dot(h, d))); t('poignet de côté', asin(dot(h, cross(d, n))))
    return A
def controle(D, details=False):
    err, ext, prec, lim = [], {}, None, lambda k: LIM[k.split(' [')[0]]; ap = APPUIS.get(D['nom']); p0 = None
    if ap is None: err.append('appuis non déclarés dans APPUIS')
    for i in range(len(D['rotations'])):
        rel, W, p = image(D, i); A = angles(rel, W); t = i / D['ips']
        for k, x in A.items(): lo, hi = ext.get(k, ((x, t), (x, t))); ext[k] = (min(lo, (x, t)), max(hi, (x, t)))
        if prec:
            for n in rel:
                q = mul(inv(prec[n]), rel[n]); g = 2 * math.degrees(math.acos(min(1, abs(q[0]))))
                if g > SAUT: err.append(f'{n} saute de {g:.0f}° à {t:.2f} s')
        prec = rel; p0 = p0 or p
        for n in ap or []:
            g = math.dist(p[n], p0[n])
            if g > GLISSE: err.append(f'{n} devait rester posé, il bouge de {g * 1000:.0f} mm à {t:.2f} s')
        for n, q in p.items():
            if q[2] < -.005: err.append(f'{n} passe sous le sol à {t:.2f} s')
    for k, (lo, hi) in ext.items():
        a, b = lim(k)
        if lo[0] < a: err.append(f'{k} : {lo[0]:.0f}° à {lo[1]:.2f} s, minimum permis {a}°')
        if hi[0] > b: err.append(f'{k} : {hi[0]:.0f}° à {hi[1]:.2f} s, maximum permis {b}°')
    if details:
        for k, (lo, hi) in ext.items(): print(f'    {k:38s} {lo[0]:6.0f} à {hi[0]:4.0f}   permis {lim(k)}')
    return err
def essai():
    """Casse volontairement un mouvement : chaque défaut doit être refusé pour la bonne raison, et l'original accepté."""
    base = json.load(open(ICI + '/pompe.json')); ok = not controle(base); print('  accepté  mouvement d’origine' if ok else '  REFUSÉ   mouvement d’origine')
    X, Z = (1, 0, 0), (0, 0, 1)
    cas = [('pied trop plié', 'foot.L', 90, X, 'cheville'), ('pied trop relevé', 'foot.L', -60, X, 'cheville'), ('pied tourné vers l’arrière', 'foot.R', 180, Z, 'cheville'), ('genou à l’envers', 'tib.R', -30, X, 'genou'), ('genou de travers', 'tib.L', 30, (0, 1, 0), 'genou'),
           ('coude à l’envers', 'fore.L', None, X, 'coude'), ('tête à l’envers', 'head', 90, X, 'tête'), ('cuisse derrière le dos', 'fem.L', 60, X, 'hanche'), ('main retournée', 'hand.R', 180, MAIN['doigts.R'], 'poignet'), ('avant-bras trop tordu', 'wrist.L', 60, sub(J['hand.L'], J['fore.L']), 'avant-bras'), ('buste cassé en arrière', 'lumbar', -60, X, 'lombaires')]
    for nom, b, g, a, mot in cas:
        D = copy.deepcopy(base); n = D['os'].index(b); vu = []
        for r in D['rotations']:
            d = mul(mul(REP[b], unit(r[n])), inv(REP[b])); d = inv(d) if g is None else mul(d, axe(g, a)); r[n] = mul(mul(inv(REP[b]), d), REP[b])
        vu = [x for x in controle(D) if x.startswith(mot)]; ok &= bool(vu); print(f"  {'attrapé ' if vu else 'MANQUÉ  '} {nom} → {vu[0] if vu else '-'}")
    for nom, i, j, dx, mot in (('appui qui glisse', 20, 0, .05, 'posé'), ('corps sous le sol', 20, 1, -.3, 'sol')):
        D = copy.deepcopy(base)
        for q in ([D['bassin'][i]] if mot == 'posé' else D['bassin']): v = plus(rot(REP['pelvis'], q), (dx, 0, 0) if mot == 'posé' else (0, 0, dx)); q[:] = rot(inv(REP['pelvis']), v)
        vu = [x for x in controle(D) if mot in x]; ok &= bool(vu); print(f"  {'attrapé ' if vu else 'MANQUÉ  '} {nom} → {vu[0] if vu else '-'}")
    return ok
if __name__ == '__main__':
    a = sys.argv[1:]
    if '--essai' in a: sys.exit(not essai())
    bon = True
    for f in [x for x in a if x[0] != '-'] or [x for x in sorted(glob.glob(ICI + '/*.json')) if not x.endswith('squelette.json')]:
        D = json.load(open(f)); e = controle(D, '-v' in a); bon &= not e; print(('OK      ' if not e else 'REFUSÉ  ') + D['nom']); [print('   -', x) for x in e[:12]]; len(e) > 12 and print(f'   … {len(e) - 12} autres')
    sys.exit(not bon)
