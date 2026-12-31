"""L-sit, talons au sol : pieds à plat, bassin décollé, les talons glissent jusqu'aux jambes tendues, et retour."""
DURATION = 7.5
BLOCKS = [dict(position=[.05, y, .1], size=[.3, .15, .2]) for y in (.25, -.25)]
CONTACTS = [dict(part='palm', on='block'), dict(part='heel', on='floor', slides=True),
            dict(part='forefoot', on='floor', until=1), dict(part='forefoot', on='floor', since=6.7)]

T = [0, .4, 1.0, 2.8, 5.0, 6.7, 7.2, 7.5]      # pieds à plat, poussée des épaules, talons en avant, tenue, retour


def pose(rig, t):
    k = lambda *values: rig.track(list(zip(T, values)), t)
    press = k(2, 2, -8, -10, -10, -8, 2, 2)      # épaules hautes, puis basses, loin des oreilles
    back, lean = k(-12, -12, -10, -8, -8, -10, -12, -12), k(2, 2, 3, 4, 4, 3, 2, 2)
    foot = k(2, 2, 2, 75, 75, 2, 2, 2)      # à 2°, le talon et l'avant du pied touchent ensemble
    knee = k(118, 118, 116, 2, 2, 116, 118, 118)      # 2° de moins pendant la poussée : les pieds ne bougent pas

    R, p = rig.torso(rig.upright(back), lum=10, tho=10, neck=-4, head=-4, clav=(press, 6))
    hands, height = rig.flat_hands(.25), rig.top(BLOCKS); rig.over_hands(p, hands, height, .235, lean)
    for s, _ in rig.SIDES: rig.leg_on_heel(R, p, s, foot, knee)
    rig.straight_arms(R, p, hands, height, .235, (-.6, 1, 0)); return R, p
