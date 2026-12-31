"""Os au repos et points d'appui, pour check.py et rig.py : blender -b ../avatar.blend -P skeleton.py -- skeleton.json"""
import json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import BODY_NAMES, CO, HANDV, J, LAB, PAR, REST, SIDES, SOLE
r = lambda v: [round(float(x), 6) for x in v]; hands, contacts = {}, {}
for s, k in SIDES:
    # Paume posée à plat, en trois points : la base, sous l'index, sous l'auriculaire
    co, f, n = HANDV[s]; hands['fingers.' + s], hands['palm.' + s] = r(f), r(n)
    thumb = n.cross(f) * k; flat = float(np.quantile((co - np.array(J['hand.' + s])) @ np.array(n), .99))      # hauteur du poignet au-dessus de la paume
    contacts['palm.' + s] = [r(J['hand.' + s] + f * x + thumb * y + n * flat) for x, y in ((.02, 0), (.09, .03), (.085, -.035))]
    # Talon : le point le plus bas pour chaque inclinaison du pied, de la pose à plat à la pointe dressée ; avant du pied : la plante et le bout, à plat
    v = CO[(LAB == BODY_NAMES.index('foot.' + s)) & (CO[:, 1] > J['foot.' + s].y)]; tilt = np.radians(np.arange(0, 91, 5))
    contacts['heel.' + s] = [r(v[i]) for i in dict.fromkeys(int((v @ np.array([0, -math.sin(t), math.cos(t)])).argmin()) for t in tilt)]
    contacts['forefoot.' + s] = [r((J[b + s].x, J[b + s].y, -SOLE)) for b in ('toes.', 'toe_tips.')]
with open(sys.argv[-1], 'w') as f: json.dump(dict(parents=PAR, rest={b: r(m.to_quaternion()) for b, m in REST.items()}, joints={k: r(v) for k, v in J.items()}, hands=hands, contacts=contacts), f, indent=0)
