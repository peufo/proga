"""Miniature d'un exercice : le bonhomme bâton en 2D, à une image du mouvement, vu de trois quarts comme dans l'app.
python3 thumbnail.py [movement.json ...]   (tous ceux de exercises/ par défaut ; écrit thumbnail.json à côté, lancé aussi par make.py)
L'instant montré est le milieu, où la position est tenue, ou KEY dans le movement.py voisin, de 0 (début) à 1 (fin).
Des formes sans couleur, du fond vers l'avant, dans un carré de 100 : l'app les teinte selon le thème."""
import glob, json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from check import EXERCISES, J, cross, dot, frame, load, plus, rot, sub, unit

EYE = unit((.57, -.82, .25)); RIGHT = unit(cross((0, 0, 1), EYE)); UP = cross(EYE, RIGHT)      # la vue de player.ts
LINE, HEAD, EDGE = 7, 8.5, 3      # épaisseur du trait, rayon de la tête et marge : les mêmes pour tous, quelle que soit l'échelle
flat = lambda p: (dot(p, RIGHT), dot(p, UP)); scale = lambda v, k: tuple(k * x for x in v)
def middle(a, b): return scale(plus(a, b), .5)

def corners(block):
    return [tuple(c + k * s / 2 for c, k, s in zip(block['position'], (i, j, l), block['size'])) for i in (-1, 1) for j in (-1, 1) for l in (-1, 1)]
def hull(pts):
    """Contour d'une cale : l'enveloppe convexe de ses huit coins."""
    pts = sorted(set(pts)); side = lambda o, a, b: (a[0]-o[0]) * (b[1]-o[1]) - (a[1]-o[1]) * (b[0]-o[0])
    def half(ps):
        h = []
        for p in ps:
            while len(h) > 1 and side(h[-2], h[-1], p) <= 0: h.pop()
            h.append(p)
        return h[:-1]
    return half(pts) + half(pts[::-1])

def thumbnail(D, key=.5):
    n = len(D['rotations']); _, W, p = frame(D, min(n - 1, round(key * n)))
    tip = lambda bone, end, k: plus(p[bone], scale(rot(W[bone], sub(J[end], J[bone])), k))
    hips, shoulders = middle(p['fem.L'], p['fem.R']), middle(p['hum.L'], p['hum.R']); skull = plus(p['head'], rot(W['head'], (0, -.005, .075)))
    arm = lambda s: [shoulders, p['hum.' + s], p['fore.' + s], p['hand.' + s], tip('hand.' + s, 'fingertips.' + s, .6)]
    leg = lambda s: [hips, p['fem.' + s], p['tib.' + s], p['foot.' + s], p['toes.' + s], tip('toes.' + s, 'toe_tips.' + s, .5)]
    depth = lambda q: sum(dot(x, EYE) for x in q[1:]) / (len(q) - 1)
    (far_arm, near_arm), (far_leg, near_leg) = (sorted((limb('L'), limb('R')), key=depth) for limb in (arm, leg))
    blocks = sorted(map(corners, D.get('blocks', [])), key=depth)
    back, front = [b for b in blocks if depth(b) < depth(near_arm) - .15], [b for b in blocks if depth(b) >= depth(near_arm) - .15]
    block = lambda b: ('block', hull([flat(c) for c in b])); line = lambda tone, q: (tone, [flat(x) for x in q])
    parts = [*map(block, back), line('far', far_arm), line('far', far_leg), line('near', near_leg), line('near', [hips, p['lumbar'], p['thorax'], shoulders, p['neck'], skull]), *map(block, front), line('near', near_arm)]
    # Cadrage : tout le dessin dans le carré, centré ; 62 au plus, pour qu'une position ramassée ne soit pas grossie
    h = flat(skull); xs, ys = zip(*(q for _, l in parts for q in l)); room = 100 - 2 * EDGE - 2 * HEAD; k = min(room / max(max(xs) - min(xs), max(ys) - min(ys)), 62)
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2; at = lambda q: (round(50 + (q[0] - cx) * k, 1), round(50 - (q[1] - cy) * k, 1))
    path = lambda tone, l: 'M' + 'L'.join('{:g} {:g}'.format(*at(q)) for q in l) + ('Z' if tone == 'block' else '')
    return dict(line=LINE, parts=[dict(tone=t, path=path(t, l)) for t, l in parts], head=[*at(h), HEAD])

def write(movement):
    D, source = load(movement)
    out = os.path.join(os.path.dirname(os.path.abspath(movement)), 'thumbnail.json')
    with open(out, 'w') as f: json.dump(thumbnail(D, source['KEY']), f, separators=(',', ':'))
    print('MINIATURE', os.path.relpath(out))

if __name__ == '__main__':
    for f in sys.argv[1:] or sorted(glob.glob(EXERCISES + '/*/movement.json')): write(f)
