"""Pompe : pieds fixes, le corps pivote à la cheville."""
import math

NAME = 'pushup'
DURATION = 3.7
KEY = 0      # miniature : bras tendus
CONTACTS = [dict(part='palm', on='floor'), dict(part='forefoot', on='floor')]

WIDTH, BACK, LOW = .30, .10, .215      # demi-écart des mains, recul des mains sous l'épaule, hauteur de l'épaule en bas
TOP, BOTTOM = (0, 14), (0, -12)        # omoplates écartées en haut, serrées en bas


def pose(rig, t):
    V, J = rig.V, rig.J
    k = rig.track([(0, 0), (.4, 0), (1.9, 1), (2.2, 1), (3.4, 0), (3.7, 0)], t)
    foot, toes = rig.foot_at(-70), rig.foot_at(0); ball = V((0, 0, J['toes.L'].z + rig.SOLE)); ankle = ball + foot @ (J['foot.L'] - J['toes.L'])
    hands = rig.flat_hands()

    def body(tilt, clav):
        B = rig.upright(90 - tilt)
        R, p = rig.torso(B, neck=-6, head=-6, clav=clav); rig.legs(R, p, B, B, foot, toes)
        rig.shift(p, V((ankle.x - p['foot.L'].x, 0, ankle.z - p['foot.L'].z))); return R, p

    wrist = rig.palm_height('L', hands['L']); L = rig.arm_length()

    def shoulder_gap(tilt):
        q = body(tilt, TOP)[1]['hum.L']
        return q.z - wrist - math.sqrt((L * .996) ** 2 - (WIDTH - q.y) ** 2 - BACK ** 2)

    high = rig.solve(shoulder_gap, 0, 40); x = body(high, TOP)[1]['hum.L'].x - BACK
    low = rig.solve(lambda tilt: body(tilt, BOTTOM)[1]['hum.L'].z - LOW, -10, 40)
    R, p = body(high + (low - high) * k, (0, TOP[1] + (BOTTOM[1] - TOP[1]) * k))
    rig.arms(R, p, {s: V((x, g * WIDTH, wrist)) for s, g in rig.SIDES}, hands, (-1, .8, .25)); return R, p
