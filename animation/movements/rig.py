"""Le corps à poser : cinématique, appuis et enregistrement. Se charge dans Blender, avatar.blend ouvert ; chaque pose(rig, t) de exercises/<id>/movement.py reçoit ce module.

Une pose est un couple (R, p) : rotation du monde et position de chaque os. Repère : x vers la tête (pompe) ou vers l'avant, y à gauche, z vers le haut. Mètres et degrés."""
import bpy, json, math, os, sys
import numpy as np
from mathutils import Vector as V, Matrix as M, Quaternion as Q

FPS = 12
arm = bpy.data.objects['skeleton']; BODY = bpy.data.objects['body']
J = {k: V(v) for k, v in json.loads(arm['joints']).items()}
BN = [b.name for b in arm.data.bones]; PAR = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)); FRONT = -Y
SIDES = (('L', 1), ('R', -1))
rad = math.radians

# --- Temps ---
smooth = lambda t: t * t * (3 - 2 * t)
def track(keys, t):
    """Valeur à l'instant t entre des points (instant, valeur), avec départ et arrivée en douceur."""
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1: return a + (b - a) * smooth((t - t0) / (t1 - t0))
    return keys[-1][1]

# --- Orientations ---
def rot(axis, deg): return M.Rotation(rad(deg), 3, axis)
def frame(a, h):
    a = a.normalized(); h = (h - a * h.dot(a)).normalized(); return M((a, h, a.cross(h))).transposed()
def align(a0, h0, a, h): return frame(a, h) @ frame(a0, h0).transposed()
def trunk(up, front):    # rotation qui amène (haut, avant) de repos vers (up, front)
    return align(Z, FRONT, up, front)
def d(deg): return V((math.cos(rad(deg)), 0, math.sin(rad(deg))))      # direction dans le plan de profil : 0 vers l'avant, 90 vers le haut
def upright(deg): return trunk(d(90 - deg), d(-deg))      # buste penché de `deg` vers l'avant
def segment(deg): return trunk(-d(deg), d(deg + 90))      # cuisse ou jambe dirigée vers `deg`
def foot_at(deg): return trunk(d(deg + 90), d(deg))       # pied dont la pointe vise `deg` ; 0 : à plat

# --- Mains et pieds : la surface qui touche ---
BODY_NAMES = json.loads(BODY['muscles'])
def attr(name, kind):
    a = BODY.data.attributes[name].data; v = np.empty(len(a), kind); a.foreach_get('value', v); return v
LAB = attr('muscle', np.int32); CO = np.empty(len(BODY.data.vertices) * 3, np.float32); BODY.data.vertices.foreach_get('co', CO); CO = CO.reshape(-1, 3).astype(float)
SOLE = -float(CO[:, 2].min())       # épaisseur ajoutée sous le pied
HANDV = {}
for s, _ in SIDES:
    co = CO[(LAB == BODY_NAMES.index('hand.' + s)) & ((CO - np.array(J['hand.' + s])) @ np.array((J['fingertips.' + s] - J['hand.' + s]).normalized()) > .012)]
    w, e = np.linalg.eigh(np.cov((co - co.mean(0)).T)); f, n = V(e[:, 2]), V(e[:, 0])
    if f.dot(J['fingertips.' + s] - J['hand.' + s]) < 0: f = -f
    if n.y > 0: n = -n
    HANDV[s] = (co, f, n)
def hand_rot(s, fingers, palm): return align(HANDV[s][1], HANDV[s][2], fingers, palm)
def flat_hands(out=0):
    """Mains à plat, doigts vers l'avant ; `out` les tourne vers l'extérieur (0,25 : 14°)."""
    return {s: hand_rot(s, V((1, g * out, 0)), -Z) for s, g in SIDES}
def palm_height(s, R):   # hauteur du poignet quand la paume repose au sol
    co = HANDV[s][0]; z = (np.array(R) @ (co - np.array(J['hand.' + s])).T)[2]; return -float(np.quantile(z, .01))
def heel_height(s, R):   # hauteur de la cheville quand le talon touche le sol, sans que le pied s'y enfonce
    from check import SK      # les points du contrôle : la pose et lui parlent du même talon
    return -min((R @ (V(q) - J['foot.' + s])).z for part in ('heel.', 'forefoot.') for q in SK['contacts'][part + s])
def top(blocks): return blocks[0]['position'][2] + blocks[0]['size'][2] / 2      # hauteur du dessus des cales

# --- Chaînes ---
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
def arms(R, p, wrists, hands, pole):
    """Bras qui atteignent `wrists`, mains orientées par `hands` ; l'avant-bras prend la torsion."""
    for s, k in SIDES:
        limb(R, p, 'hum', 'fore', 'hand', wrists[s], V((pole[0], k * pole[1], pole[2])), s)
        R['hand.' + s] = hands[s]
        ax = (J['hand.' + s] - J['fore.' + s]).normalized(); q = (R['fore.' + s].transposed() @ hands[s]).to_quaternion()
        t = 2 * math.atan2(V((q.x, q.y, q.z)).dot(ax), q.w); t = (t + math.pi) % (2 * math.pi) - math.pi
        R['wrist.' + s] = R['fore.' + s] @ Q(ax, t).to_matrix()
        p['wrist.' + s] = p['fore.' + s] + R['fore.' + s] @ (J['wrist.' + s] - J['fore.' + s])
def legs(R, p, thigh, shank, foot, toes=None):
    """Rotations du monde données pour la cuisse, la jambe et le pied ; un dictionnaire {'L': …, 'R': …} les distingue par côté."""
    for s, k in SIDES:
        t, h, f, o = (v[s] if isinstance(v, dict) else v for v in (thigh, shank, foot, toes))
        place(R, p, 'fem.' + s, t); place(R, p, 'tib.' + s, h); place(R, p, 'foot.' + s, f); place(R, p, 'toes.' + s, o or f)
def foot_down(R, p, s, x, F):
    """Jambe qui amène au sol un pied orienté par `F`, cheville en `x` et genou vers l'avant."""
    limb(R, p, 'fem', 'tib', 'foot', V((x, p['fem.' + s].y, heel_height(s, F))), V((.3, 0, 1)), s); R['foot.' + s] = F; place(R, p, 'toes.' + s, F)
def leg_on_heel(R, p, s, foot, knee):
    """Jambe visée par son appui : talon posé au sol, devant la hanche, pied incliné de `foot` degrés, genou plié de `knee`.
    C'est l'angle du genou qui est donné, pas l'avancée du talon : près de la jambe tendue, quelques millimètres l'ouvrent d'un coup."""
    place(R, p, 'fem.' + s, M.Identity(3)); hip = p['fem.' + s]; F = foot_at(foot); ankle = heel_height(s, F)
    a, b = (J['tib.' + s] - J['fem.' + s]).length, (J['foot.' + s] - J['tib.' + s]).length; chain = a * a + b * b + 2 * a * b * math.cos(rad(knee))
    if chain < (hip.z - ankle) ** 2: raise ValueError(f'talon hors de portée : hanche à {hip.z:.2f} m, genou plié de {knee:.0f}°')
    foot_down(R, p, s, hip.x + math.sqrt(chain - (hip.z - ankle) ** 2), F)
def planted_foot(R, p, s, x, foot, lift):
    """Pied qui reste posé pendant que le bassin bouge : cheville en `x`, incliné de `foot` degrés. La jambe doit déjà être placée comme en l'air :
    `lift`, de 0 à 1, l'y mène depuis le sol."""
    air = {n: R[f'{n}.{s}'] for n in ('fem', 'tib', 'foot', 'toes')}; foot_down(R, p, s, x, foot_at(foot))
    for n, r in air.items(): place(R, p, f'{n}.{s}', R[f'{n}.{s}'].to_quaternion().slerp(r.to_quaternion(), lift).to_matrix())

# --- Équilibre ---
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
def arm_length(): return (J['fore.L'] - J['hum.L']).length + (J['hand.L'] - J['fore.L']).length
def over_hands(p, hands, surface, wy, lean):
    """Porte le corps sur des bras tendus, inclinés de `lean` ; mains à plat à la hauteur `surface`, poignets en x = 0, y = ±wy."""
    L, q, wz = arm_length(), p['hum.L'], surface + palm_height('L', hands['L']); dx = L * math.sin(rad(lean)); dy = q.y - wy
    shift(p, V((dx - q.x, 0, wz + math.sqrt((L * .9995) ** 2 - dx * dx - dy * dy) - q.z)))
def straight_arms(R, p, hands, surface, wy, pole): arms(R, p, {s: V((0, g * wy, surface + palm_height('L', hands['L']))) for s, g in SIDES}, hands, pole)
def support(build, hands, surface, wy, target, pole, lean_range, free=0):
    """Appui sur les seules mains, bras tendus : l'inclinaison des bras met le centre de gravité en x = target. `free` la relâche."""
    R0, p0 = build()
    def go(lean): R, p = dict(R0), dict(p0); over_hands(p, hands, surface, wy, lean); straight_arms(R, p, hands, surface, wy, pole); return R, p
    return go(solve(lambda l: com(*go(l)).x - target, *lean_range) * (1 - free))

# --- Enregistrement ---
REST = {n: arm.data.bones[n].matrix_local.copy() for n in BN}
def apply(R, p):
    W = {n: M.Translation(p[n]) @ R[n].to_4x4() @ M.Translation(-J[n]) @ REST[n] for n in BN}
    for n in BN:
        b = arm.pose.bones[n]; q = PAR[n]
        b.matrix_basis = (REST[q].inverted() @ REST[n]).inverted() @ W[q].inverted() @ W[n] if q else REST[n].inverted() @ W[n]
def record(name, pose, duration, blocks=None):
    """Le mouvement au format de l'app : position du bassin et rotation des os, à chaque image."""
    rig, pelvis, rotations = sys.modules[__name__], [], []
    for i in range(math.ceil(duration * FPS - 1e-9)):
        apply(*pose(rig, i / FPS)); rotations.append([list(b.matrix_basis.to_quaternion()) for b in arm.pose.bones]); pelvis.append(list(arm.pose.bones['pelvis'].location))
    D = dict(name=name, fps=FPS, bones=BN, pelvis=np.round(np.array(pelvis), 4).tolist(), rotations=np.round(np.array(rotations), 4).tolist())
    return D | dict(blocks=blocks) if blocks else D
