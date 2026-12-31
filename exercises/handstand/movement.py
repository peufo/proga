"""Handstand : tenue bras tendus, avec un léger balancement. Le dos regarde vers +x, comme les doigts."""
import math

DURATION = 6
CONTACTS = [dict(part='palm', on='floor')]


def pose(rig, t):
    B = rig.upright(180)

    def build():
        R, p = rig.torso(B, lum=2, tho=0, neck=-8, head=-10, clav=(30, -5), scap=(8, 5, 10))
        rig.legs(R, p, B, B, rig.foot_at(130)); return R, p      # pointe de 50°

    hands = rig.flat_hands(.12)
    return rig.support(build, hands, 0, .19, .055 + .004 * math.sin(t * math.tau / 3), (-.1, 1, 0), (-35, 35))
