"""L-sit groupé : pieds à plat, épaules qui poussent, pieds décollés et genoux vers la poitrine, et retour."""
DURATION = 6.5
BLOCKS = [dict(position=[.05, y, .1], size=[.3, .15, .2]) for y in (.25, -.25)]
CONTACTS = [dict(part='palm', on='block')] + [dict(part=part, on='floor', **when) for part in ('heel', 'forefoot') for when in (dict(until=1), dict(since=5.7))]

T = [0, .4, 1.0, 1.9, 4.6, 5.7, 6.2, 6.5]      # pieds à plat, poussée des épaules, genoux remontés, tenue, retour


def pose(rig, t):
    k = lambda *values: rig.track(list(zip(T, values)), t)
    press = k(2, 2, -9, -11, -11, -9, 2, 2)      # épaules hautes, puis basses, loin des oreilles
    free, lift = k(.5, .5, .3, 0, 0, .3, .5, .5), k(0, 0, 0, 1, 1, 0, 0, 0)

    def build():
        R, p = rig.torso(rig.upright(-10), lum=12, tho=10, neck=-5, head=-5, clav=(press, 6))
        rig.legs(R, p, rig.segment(52), rig.segment(-88), rig.foot_at(-20)); return R, p

    R, p = rig.support(build, rig.flat_hands(.25), rig.top(BLOCKS), .235, .055, (-.6, 1, 0), (-35, 35), free=free)
    for s, _ in rig.SIDES: rig.planted_foot(R, p, s, .385, 2, lift)
    return R, p
