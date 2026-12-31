"""Contrôle des mouvements : chaque articulation et chaque appui, à chaque image.
python3 check.py [movement.json ...] | --self-test   (tous ceux de exercises/ par défaut ; code de sortie 1 si un mouvement est refusé, ou s'il n'y en a aucun)
Les appuis se lisent dans le movement.py voisin (CONTACTS). Il refuse l'impossible et signale (~) ce qui dépasse l'amplitude courante ; il ne juge pas la technique."""
import json, math, os, runpy, sys, glob, copy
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

# D'où viennent les amplitudes. Sauf mention contraire, des moyennes d'adultes en bonne santé.
SOURCES = {
    'cdc': 'CDC, Normal Joint Range of Motion Study (Soucie 2011), passif, 20 à 44 ans, le plus grand de la moyenne des femmes et des hommes : https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html',
    'roaas': 'Roaas et Andersson 1982, passif, hommes de 30 à 40 ans, moyennes et extrêmes : https://doi.org/10.3109/17453678208992202',
    'boone': 'Boone et Azen 1979, actif, hommes de 20 à 54 ans, cité par Roaas',
    'kobayashi': 'Kobayashi 2024, passif, 36 jeunes gymnastes : https://doi.org/10.26603/001c.123475',
    'fan': 'Fan 2019 : https://doi.org/10.1055/s-0038-1676134',
    'nawoczenski': 'Nawoczenski 1999, 33 personnes, montée sur la pointe des pieds (résumé seul lu) : https://doi.org/10.2106/00004623-199903000-00009',
    'pan': 'Pan 2018, revue de 45 études, debout (résumé seul lu) : https://doi.org/10.1016/j.jbiomech.2018.07.041',
    'donti': 'Donti 2020, sportives d’équipe : https://doi.org/10.3390/sports8030028',
    'estimated': 'estimé, sans source'}
# Articulation : amplitude courante (au-delà, signalé), limite (au-delà, refusé), source de l'une, source de l'autre.
# (minimum, maximum) en degrés ; positif = mouvement nommé en premier.
E = 'estimated'
LIM = {'hanche flexion/extension': ((-18, 134), (-35, 150), 'cdc', 'roaas'), 'hanche écart/croisé': ((-31, 41), (-45, 60), 'roaas, boone', 'roaas ; écart : estimated'), 'hanche rotation': ((-44, 44), (-60, 60), 'boone', E),
       'hanche fléchie, genou tendu': ((-180, 92), (-180, 180), 'donti', E),      # jamais refusée à part : des gymnastes y dépassent 140
       'genou flexion/hyperextension': ((-2, 142), (-10, 160), 'cdc', 'roaas'), 'genou de travers': (None, (-10, 10), None, E), 'genou rotation': (None, (-25, 25), None, E),
       'cheville pointe/relevé': ((-14, 62), (-40, 75), 'cdc', 'pointe : kobayashi ; relevé : roaas'), 'cheville de travers': (None, (-30, 30), None, E), 'cheville rotation': ((-28, 28), (-50, 50), 'roaas', 'roaas'),
       'orteils relevés/pliés': ((-45, 58), (-45, 95), 'relevés : nawoczenski ; pliés : estimated', E),
       'lombaires flexion/extension': (None, (-30, 60), None, E), 'lombaires de côté': (None, (-30, 30), None, E), 'thorax flexion/extension': ((-13, 21), (-30, 50), 'pan', E), 'thorax de côté': ((-26, 26), (-35, 35), 'pan', E),
       'cou flexion/extension': (None, (-50, 55), None, E), 'tête flexion/extension': (None, (-30, 30), None, E),
       'épaule élévation': ((-5, 172), (-5, 190), 'cdc', E), 'bras vers l’arrière': (None, (-200, 65), None, E), 'bras croisé devant': (None, (-180, 50), None, E),
       'coude flexion/hyperextension': ((-5, 150), (-10, 155), 'cdc', E), 'coude de travers': (None, (-20, 20), None, E), 'avant-bras pronation/supination': ((-91, 82), (-95, 95), 'cdc', E),
       'poignet extension/flexion': ((-87, 89), (-90, 105), 'kobayashi', E),      # mesuré sans charge : les mains au sol, épaules un peu en avant, le dépassent
       'poignet vers le pouce/le petit doigt': ((-45, 25), (-45, 45), 'fan', E), 'poignet vrillé': (None, (-35, 35), None, E)}
ROUNDING = .5          # une amplitude publiée au degré près n'est pas dépassée pour moins
MAX_JUMP = 45          # degrés au plus entre deux images : au-delà, l'os a basculé d'un coup
MAX_SLIP, MAX_GAP = .006, .005      # mètres : glissement d'un appui fixe, écart entre un appui et sa surface
PARTS = {'palm': ('hand', 'paume'), 'heel': ('foot', 'talon'), 'forefoot': ('toes', 'avant du pied')}      # os porteur et nom ; les points sont dans skeleton.json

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
        v = rot(rel['fem.' + s], DOWN); t('hanche flexion/extension', deg(-v[1], -v[2]) if math.hypot(v[1], v[2]) > .2 else 0); t('hanche écart/croisé', asin(v[0] * k)); t('hanche rotation', torsion(rel['fem.' + s], UP))
        v = rot(rel['tib.' + s], DOWN); t('genou flexion/hyperextension', deg(v[1], -v[2])); t('genou de travers', asin(v[0])); t('genou rotation', torsion(rel['tib.' + s], UP))
        t('hanche fléchie, genou tendu', A[f'hanche flexion/extension [{s}]'] if A[f'genou flexion/hyperextension [{s}]'] < 20 else 0)
        v = rot(rel['foot.' + s], FWD); t('cheville pointe/relevé', deg(-v[2], -v[1])); t('cheville de travers', asin(v[0])); t('cheville rotation', torsion(rel['foot.' + s], FWD))
        v = rot(rel['toes.' + s], FWD); t('orteils relevés/pliés', deg(v[2], -v[1]))
        u = unit(sub(J['fore.' + s], J['hum.' + s])); v = rot(mul(inv(W['thorax']), W['hum.' + s]), u); t('épaule élévation', math.degrees(math.acos(max(-1, min(1, -v[2]))))); lat = math.hypot(v[1], v[2])
        t('bras vers l’arrière', deg(v[1], -v[2]) if lat > .3 and v[2] < .5 else 0); t('bras croisé devant', asin(-v[0] * k))
        f = unit(sub(FWD, tuple(x * dot(FWD, u) for x in u))); v = rot(rel['fore.' + s], unit(sub(J['hand.' + s], J['fore.' + s]))); t('coude flexion/hyperextension', deg(dot(v, f), dot(v, u))); t('coude de travers', asin(dot(v, cross(u, f))))
        a = unit(sub(J['hand.' + s], J['fore.' + s])); n0 = HANDS['palm.' + s]; w = unit(sub(FWD, tuple(x * dot(FWD, a) for x in a)))      # zéro : pouce vers l'avant, paume vers le corps
        t('avant-bras pronation/supination', (k * (torsion(rel['wrist.' + s], a) + deg(dot(cross(w, n0), a), dot(w, n0))) + 90) % 360 - 180); t('poignet vrillé', torsion(rel['hand.' + s], HANDS['fingers.' + s]))
        h = rot(inv(rel['hand.' + s]), a); n, d = HANDS['palm.' + s], HANDS['fingers.' + s]; t('poignet extension/flexion', deg(dot(h, n), dot(h, d))); t('poignet vers le pouce/le petit doigt', asin(k * dot(h, cross(d, n))))
    return A
def describe(folder):
    """Ce que déclare le movement.py d'un exercice, valeurs par défaut comprises. runpy ne laisse pas de __pycache__ dans exercises/."""
    source = os.path.join(folder, 'movement.py')
    return dict(NAME=os.path.basename(folder), BLOCKS=None, CONTACTS=None, KEY=.5) | (runpy.run_path(source) if os.path.exists(source) else {})
def load(movement):
    """Le mouvement, et le movement.py d'à côté."""
    with open(movement) as f: return json.load(f), describe(os.path.dirname(os.path.abspath(movement)))
def check_contact(D, frames, c, side):
    """Défauts d'un appui déclaré : dict(part, on='floor' ou 'block', since, until, slides). La paume et l'avant du pied touchent à plat ; le talon, rond, par son point le plus bas."""
    bone, label = PARTS[c['part']]; bone += '.' + side; name = f'{label} [{side}]'; first, gap, slip, off = None, (0, 0), (0, 0), None
    for i, (_, W, p) in enumerate(frames):
        t = i / D['fps']
        if not c.get('since', 0) <= t <= c.get('until', math.inf): continue
        q = [plus(p[bone], rot(W[bone], sub(x, J[bone]))) for x in SK['contacts'][c['part'] + '.' + side]]
        if c['part'] == 'heel': q = [min(q, key=lambda x: x[2])]
        tops = [0] if c['on'] == 'floor' else [b['position'][2] + b['size'][2] / 2 for b in D.get('blocks', []) if all(abs(x[k] - b['position'][k]) <= b['size'][k] / 2 for x in q for k in (0, 1))]
        if tops: gap = max(gap, (min(max(abs(x[2] - z) for x in q) for z in tops), t))
        elif off is None: off = t
        first = first or q; slip = max(slip, (max(math.dist(x, y) for x, y in zip(q, first)), t))
    err = []
    if first is None: err.append(f'{name} : appui déclaré hors du mouvement')
    if off is not None: err.append(f'{name} : à côté de la cale à {off:.2f} s')
    if gap[0] > MAX_GAP: err.append(f"{name} : ne touche pas {'le sol' if c['on'] == 'floor' else 'la cale'}, écart de {gap[0] * 1000:.0f} mm à {gap[1]:.2f} s")
    if slip[0] > MAX_SLIP and not c.get('slides'): err.append(f'{name} : devait rester posé, il bouge de {slip[0] * 1000:.0f} mm à {slip[1]:.2f} s')
    return err
def check(D, contacts, details=False):
    """Ce qui est refusé, et ce qui est seulement signalé."""
    err, ext, prev = [], {}, None; frames = [frame(D, i) for i in range(len(D['rotations']))]
    if not contacts: err.append('aucun appui déclaré : CONTACTS manque dans movement.py')
    for i, (rel, W, p) in enumerate(frames):
        t = i / D['fps']
        for k, x in angles(rel, W).items(): lo, hi = ext.get(k, ((x, t), (x, t))); ext[k] = (min(lo, (x, t)), max(hi, (x, t)))
        if prev:
            for n in rel:
                q = mul(inv(prev[n]), rel[n]); g = 2 * math.degrees(math.acos(min(1, abs(q[0]))))
                if g > MAX_JUMP: err.append(f'{n} saute de {g:.0f}° à {t:.2f} s')
        prev = rel
        for n, q in p.items():
            if q[2] < -.005: err.append(f'{n} passe sous le sol à {t:.2f} s')
    for c in contacts or []:
        for side in 'LR': err += check_contact(D, frames, c, side)
    over = {}
    for k, (lo, hi) in ext.items():
        name = k.split(' [')[0]; common, (a, b), *sources = LIM[name]; low, high = common or (-math.inf, math.inf)
        if lo[0] < a: err.append(f'{k} : {lo[0]:.0f}° à {lo[1]:.2f} s, minimum permis {a}°')
        elif lo[0] < low - ROUNDING: over[name, low] = min(over.get((name, low), lo), lo)
        if hi[0] > b: err.append(f'{k} : {hi[0]:.0f}° à {hi[1]:.2f} s, maximum permis {b}°')
        elif hi[0] > high + ROUNDING: over[name, high] = max(over.get((name, high), hi), hi)
        if details: print(f'    {k:42s} {lo[0]:6.0f} à {hi[0]:4.0f}   courant {str(common):12s} permis {str((a, b)):12s} sources {sources[0] or '-'} | {sources[1]}')
    return err, [f'{name} : {x:.0f}° à {t:.2f} s, au-delà de l’amplitude courante ({edge}°)' for (name, edge), (x, t) in over.items()]      # le côté le plus ouvert
def report(title, err, warn):
    print(('REFUSÉ  ' if err else 'OK      ') + title); [print('   -', x) for x in err[:12]]; len(err) > 12 and print(f'   … {len(err) - 12} autres'); [print('   ~', x) for x in warn]
def self_test():
    """Casse volontairement un mouvement : chaque défaut doit être refusé pour la bonne raison, et l'original accepté."""
    def expect(name, D, contacts, word):
        caught = [x for x in check(D, contacts)[0] if word in x]; print(f"  {'attrapé ' if caught else 'MANQUÉ  '} {name} → {caught[0] if caught else '-'}"); return bool(caught)
    def turn(D, b, change):      # change : rotation de l'os par rapport à son parent, dans les axes du corps debout -> la nouvelle
        n = D['bones'].index(b)
        for r in D['rotations']: r[n] = mul(mul(inv(REST[b]), change(mul(mul(REST[b], unit(r[n])), inv(REST[b])))), REST[b])
    base, source = load(EXERCISES + '/push-up/movement.json'); contacts = source['CONTACTS']; err, warn = check(base, contacts); ok = not err; print('  accepté  mouvement d’origine' if ok else '  REFUSÉ   mouvement d’origine')
    wrist = [x for x in warn if x.startswith('poignet extension')]; ok &= bool(wrist); print(f"  {'signalé ' if wrist else 'MANQUÉ  '} poignet au-delà de l’amplitude courante → {wrist[0] if wrist else '-'}")
    X, Z = (1, 0, 0), (0, 0, 1)
    cases = [('pied trop plié', 'foot.L', 90, X, 'cheville'), ('pied trop relevé', 'foot.L', -60, X, 'cheville'), ('pied tourné vers l’arrière', 'foot.R', 180, Z, 'cheville'), ('genou à l’envers', 'tib.R', -30, X, 'genou'), ('genou de travers', 'tib.L', 30, (0, 1, 0), 'genou'),
           ('coude à l’envers', 'fore.L', None, X, 'coude'), ('tête à l’envers', 'head', 90, X, 'tête'), ('cuisse derrière le dos', 'fem.L', 60, X, 'hanche'), ('main retournée', 'hand.R', 180, HANDS['fingers.R'], 'poignet'), ('avant-bras trop tordu', 'wrist.L', 60, sub(J['hand.L'], J['fore.L']), 'avant-bras'), ('buste cassé en arrière', 'lumbar', -60, X, 'lombaires')]
    for name, b, g, a, word in cases:
        D = copy.deepcopy(base); turn(D, b, inv if g is None else lambda d: mul(d, axis_quat(g, a)))
        ok &= expect(name, D, contacts, word)
    for name, images, offset, word in (('appui qui glisse', slice(20, 21), (.05, 0, 0), 'posé'), ('corps sous le sol', slice(None), (0, 0, -.3), 'passe sous')):
        D = copy.deepcopy(base)
        for q in D['pelvis'][images]: q[:] = rot(inv(REST['pelvis']), plus(rot(REST['pelvis'], q), offset))
        ok &= expect(name, D, contacts, word)
    ok &= expect('appuis non déclarés', base, None, 'aucun appui')
    base, source = load(EXERCISES + '/foot-supported-l-sit/movement.json'); D = copy.deepcopy(base)
    for s in 'LR': turn(D, 'fem.' + s, lambda d: mul(d, axis_quat(-8, X)))
    ok &= expect('talon levé', D, source['CONTACTS'], 'talon [L] : ne touche pas')
    for name, axis, dx, word in (('main à côté de la cale', 1, .2, 'paume [L] : à côté'), ('main au-dessus de la cale', 2, -.03, 'paume [L] : ne touche pas')):
        D = copy.deepcopy(base)
        for b in D['blocks']: b['position'][axis] += dx
        ok &= expect(name, D, source['CONTACTS'], word)
    return ok
if __name__ == '__main__':
    a = sys.argv[1:]
    if '--self-test' in a: sys.exit(not self_test())
    files = [x for x in a if x[0] != '-'] or sorted(glob.glob(EXERCISES + '/*/movement.json')); passed = bool(files)
    if not files: print('REFUSÉ  aucun mouvement dans exercises/')
    for f in files:
        D, source = load(f); err, warn = check(D, source['CONTACTS'], '-v' in a); passed &= not err; report(f"{os.path.relpath(f)} ({D['name']})", err, warn)
    sys.exit(not passed)
