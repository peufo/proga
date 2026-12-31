"""L-sit : pieds au sol, position groupée, jambes tendues, et retour. Équilibré sur les mains."""
NAME = 'lsit'
DURATION = 7.5
BLOCKS = [dict(position=[.05, y, .1], size=[.3, .15, .2]) for y in (.25, -.25)]
CONTACTS = [dict(part='palm', on='block')]

T = [0, .5, 1.5, 2.0, 3.1, 5.1, 6.1, 6.6, 7.5]


def pose(rig, t):
    k = lambda *values: rig.track(list(zip(T, values)), t)
    thigh, shank = k(32.5, 32.5, 42, 42, 0, 0, 42, 42, 32.5), k(-88, -88, -112, -112, 0, 0, -112, -112, -88)
    foot = k(-5, -5, -35, -35, 40, 40, -35, -35, -5)      # jambes tendues : pointe de 50°
    lean, press = k(2, 2, 8, 8, 10, 10, 8, 8, 2), k(2, 2, -9, -9, -11, -11, -9, -9, 2)

    def build():
        R, p = rig.torso(rig.upright(lean - 14), lum=10, tho=10, neck=-4, head=-4, clav=(press, 6))
        rig.legs(R, p, rig.segment(thigh), rig.segment(shank), rig.foot_at(foot)); return R, p

    return rig.support(build, rig.flat_hands(.25), rig.top(BLOCKS), .235, .055, (-.6, 1, 0), (-35, 35), free=1 - k(0, 0, 1, 1, 1, 1, 1, 1, 0))
