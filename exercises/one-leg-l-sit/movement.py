"""L-sit, une jambe tendue : pieds à plat, position groupée, une jambe tendue à l'horizontale, et retour ; puis l'autre jambe."""
SIDE = 7.5      # secondes par jambe
DURATION = 2 * SIDE
KEY = 4.2 / DURATION      # miniature : première jambe tendue
BLOCKS = [dict(position=[.05, y, .1], size=[.3, .15, .2]) for y in (.25, -.25)]
CONTACTS = [dict(part='palm', on='block')] + [dict(part=part, on='floor', **when) for part in ('heel', 'forefoot')
            for when in (dict(until=.8), dict(since=6.8, until=SIDE + .8), dict(since=SIDE + 6.8))]

T = [0, .3, .8, 1.6, 6, 6.8, 7.2, 7.5]      # pieds à plat, poussée des épaules, groupé, retour
LEG = [(0, 0), (1.9, 0), (3.5, 1), (5.1, 1), (5.9, 0)]      # la jambe se tend, tient, revient


def pose(rig, t):
    k = lambda *values: rig.track(list(zip(T, values)), t % SIDE)
    press = k(2, 2, -9, -11, -11, -9, 2, 2)      # épaules hautes, puis basses, loin des oreilles
    free, lift = k(.5, .5, .3, 0, 0, .3, .5, .5), k(0, 0, 0, 1, 1, 0, 0, 0)
    straight = rig.track(LEG, t % SIDE); out = {s: straight if (s == 'R') == (t < SIDE) else 0 for s, _ in rig.SIDES}
    leg = lambda bone, tucked, extended: {s: bone(tucked + (extended - tucked) * x) for s, x in out.items()}

    def build():
        R, p = rig.torso(rig.upright(-10), lum=12, tho=10, neck=-5, head=-5, clav=(press, 6))
        rig.legs(R, p, leg(rig.segment, 52, 0), leg(rig.segment, -88, 0), leg(rig.foot_at, -20, 40)); return R, p      # jambe tendue : pointe de 50°

    R, p = rig.support(build, rig.flat_hands(.25), rig.top(BLOCKS), .235, .055, (-.6, 1, 0), (-35, 35), free=free)
    for s, _ in rig.SIDES: rig.planted_foot(R, p, s, .385, 2, lift)
    return R, p
