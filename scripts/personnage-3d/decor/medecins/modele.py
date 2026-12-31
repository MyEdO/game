"""Les décors de la Guilde des Médecins (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque
close (`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, clous, plateau, tourne

TOUR = 2 * math.pi


# les os
def crane(g, x, f, z, k, incline=0.):
    """Un crâne haut de `k`, son menton à la hauteur `z`, le regard au front."""
    q = lambda u, v, w: (x + u * k, f + (v + incline * (w - .5)) * k, z + w * k)
    # la voûte, d'arrière en avant, puis la face
    g.t("os", *q(0, 0, .67), [(d * k, r * k) for d, r in ((-.46, .06), (-.44, .15), (-.37, .245), (-.25, .315), (-.1, .35), (.06, .345), (.2, .3), (.3, .225), (.36, .12))], 16, "f")
    g.fus("os", [q(0, .2, .6), q(0, .27, .46), q(0, .29, .32), q(0, .29, .25)], [(.24 * k, .15 * k), (.235 * k, .1 * k), (.16 * k, .09 * k), (.13 * k, .075 * k)], 10)
    for s in (-1, 1):
        g.t("ombre", *q(s * .13, .355, .53), [(-.05 * k, .092 * k), (.03 * k, .098 * k), (.04 * k, .08 * k)], 10, "f")
        g.tube("os", [q(s * .225, .33, .53), q(s * .15, .4, .635), q(s * .05, .39, .6)], .03 * k, 5)
        g.tube("os", [q(s * .05, .38, .4), q(s * .2, .36, .4), q(s * .3, .2, .46), q(s * .32, .02, .5)], .032 * k, 5)
        # la branche de la mâchoire
        g.fus("os", [q(s * .27, .02, .44), q(s * .25, .06, .2), q(s * .17, .26, .06), q(s * .05, .36, .04)], [(.03 * k, .06 * k), (.03 * k, .06 * k), (.035 * k, .055 * k), (.04 * k, .055 * k)], 6)
    g.plaque("ombre", [q(-.05, .385, .34), q(.05, .385, .34), q(0, .385, .47)], (0, 1, 0), .01 * k, .001)
    g.fus("os", [q(-.06, .37, .05), q(.06, .37, .05)], [(.045 * k, .05 * k)] * 2, 6)
    for i in range(7):
        a = (i - 3) * .27; X, F = .15 * math.sin(a), .24 + .145 * math.cos(a)
        for w, h in ((.235, -.055), (.11, .05)): g.fus("os", [q(X, F, w), q(X, F + .004, w + h)], [(.02 * k, .014 * k), (.014 * k, .01 * k)], 5)


def os_long(g, p, q, r, tetes=(1.9, 1.7)):
    """Un os long de `p` à `q`, ses deux têtes renflées."""
    m = lambda t: tuple(a + (b - a) * t for a, b in zip(p, q))
    g.fus("os", [m(0), m(.05), m(.16), m(.5), m(.85), m(.95), m(1)], [(r * tetes[0] * .7,) * 2, (r * tetes[0],) * 2, (r * 1.05,) * 2, (r * .82,) * 2, (r,) * 2, (r * tetes[1],) * 2, (r * tetes[1] * .7,) * 2], 7)


def main(g, x, f, z, s, k):
    """Une main ou un pied d'os, qui part de (`x`, `f`, `z`) vers le bas (`k` < 0) ou vers le front (`k` > 0)."""
    for i in range(5):
        u = (i - 2) * .017; l = (.115, .145, .155, .145, .12)[i]
        if k < 0: pts = [(x + u * .6, f, z), (x + u, f + .004, z - l * .5), (x + u * 1.15, f + .014, z - l)]
        else: pts = [(x + u * .7, f - .03, z), (x + u, f + l * .55, z - .02), (x + u * 1.1, f + l * 1.05, z - .032)]
        g.fus("os", pts, [(.0085, .0085), (.0058, .0058), (.0042, .0042)], 5)
        a, b = pts[1:]; g.t("os", *b, [(-.004, .005), (.004, .005)], 5)


def squelette_d_etude(g):
    """Un squelette monté pour l'étude, pendu par le crâne à sa potence de fer, un bras ballant, l'autre retenu par un fil de laiton."""
    # le pied et la potence
    for s in range(3): a = TOUR * s / 3 + math.pi / 2; g.fus("brun", [(0, -.16, .1), (.24 * math.cos(a), -.16 + .2 * math.sin(a) * (1 if math.sin(a) > 0 else .55), .03)], [(.03, .035), (.022, .025)], 6)
    tourne(g, "bois", 0, -.16, .06, .3, .038, 2, 12)
    g.tube("fer", [(0, -.16, .34), (0, -.16, 1.84), (0, -.13, 1.9), (0, -.04, 1.92), (0, .0, 1.89), (0, .0, 1.8)], .011, 8)
    crane(g, 0, .0, 1.56, .225, .06)
    # la colonne, ses vertèbres
    ax = lambda z: -.035 + .03 * math.sin((z - .95) * 5.2)
    for k in range(21):
        z = .955 + .029 * k; r = .026 - .0006 * k
        g.t("os", 0, ax(z), z, [(0, r * .92), (.004, r), (.018, r), (.022, r * .92)], 9)
        g.fus("os", [(0, ax(z) - r * .6, z + .012), (0, ax(z) - r - .028, z + .002)], [(.006, .008), (.003, .005)], 5)
        g.fus("os", [(-.036, ax(z) - .012, z + .012), (.036, ax(z) - .012, z + .012)], [(.004, .004), (.004, .004)], 5)
    # les côtes et le sternum
    for k in range(10):
        z = 1.47 - .032 * k; l = (.075, .105, .125, .136, .142, .145, .143, .138, .13, .12)[k]; p = (.055, .075, .09, .1, .105, .108, .108, .104, .1, .092)[k]
        avant = k < 7
        for s in (-1, 1):
            n = 9; fin = math.pi if avant else math.pi * .72
            pts = [(s * (.014 + (l - .014) * math.sin(fin * i / n) ** .8), ax(z) - .004 + (p + .02) * (1 - math.cos(fin * i / n)) / 2 * 1.55, z - .072 * (i / n) + .02 * math.sin(math.pi * i / n)) for i in range(n + 1)]
            g.fus("os", pts, [(.0052, .008)] * (n + 1), 5)
    g.fus("os", [(0, .125, 1.45), (0, .143, 1.38), (0, .152, 1.24), (0, .148, 1.19)], [(.026, .007), (.019, .006), (.017, .006), (.008, .004)], 6)
    for s in (-1, 1):
        # la clavicule, l'omoplate
        g.fus("os", [(s * .02, .118, 1.462), (s * .09, .1, 1.478), (s * .175, .02, 1.468)], [(.009, .008), (.007, .006), (.01, .007)], 6)
        g.plaque("os", [(s * .06, -.055, 1.44), (s * .165, -.045, 1.45), (s * .15, -.05, 1.38), (s * .085, -.06, 1.27)], (0, -1, 0), .008, .001); g.fus("os", [(s * .065, -.066, 1.4), (s * .175, -.03, 1.465)], [(.006, .009), (.011, .009)], 5)
        # le bassin
        g.fus("os", [(s * .03, -.05, .99), (s * .1, -.05, 1.03), (s * .145, .0, 1.02), (s * .14, .055, .965), (s * .095, .06, .9), (s * .02, .075, .885)], [(.012, .045), (.01, .04), (.011, .035), (.016, .024), (.02, .018), (.012, .016)], 7)
        g.fus("os", [(s * .1, .04, .92), (s * .085, -.005, .84), (s * .045, .045, .85), (s * .02, .072, .88)], [(.013, .013)] * 4, 6)
        # la jambe
        g.fus("os", [(s * .095, .02, .915), (s * .15, .01, .905), (s * .158, .01, .87)], [(.021, .021), (.014, .014), (.018, .018)], 7)
        os_long(g, (s * .155, .01, .89), (s * .1, .025, .495), .0135)
        g.t("os", s * .1, .055, .49, [(0, .014), (.012, .021), (.018, .014)], 8, "f")
        os_long(g, (s * .1, .02, .48), (s * .095, .005, .13), .0125); os_long(g, (s * .13, .0, .465), (s * .12, -.005, .125), .006)
        g.fus("os", [(s * .1, -.055, .1), (s * .1, .0, .12), (s * .102, .05, .105)], [(.02, .02), (.024, .022), (.024, .016)], 7); main(g, s * .104, .06, .1, s, 1)
    g.fus("os", [(0, -.05, 1.0), (0, -.062, .94), (0, -.045, .885), (0, -.03, .86)], [(.04, .014), (.032, .012), (.016, .009), (.007, .006)], 7)
    # les bras : l'un ballant, l'autre plié devant
    os_long(g, (-.19, -.005, 1.45), (-.215, -.01, 1.14), .0115); os_long(g, (-.208, -.005, 1.13), (-.212, .02, .875), .008); os_long(g, (-.225, -.005, 1.13), (-.23, .015, .88), .0065); main(g, -.221, .02, .86, -1, -1)
    os_long(g, (.19, -.005, 1.45), (.225, -.01, 1.14), .0115); os_long(g, (.22, .0, 1.13), (.2, .2, 1.24), .008); os_long(g, (.234, .0, 1.125), (.215, .2, 1.255), .0065)
    for i in range(5): u = (i - 2) * .015; l = (.05, .085, .095, .09, .07)[i]; g.fus("os", [(.207 + u * .6, .205, 1.25), (.205 + u, .215 + l * .3, 1.25 + l * .75), (.205 + u * 1.2, .228 + l * .12, 1.25 + l * 1.4)], [(.008, .008), (.0055, .0055), (.004, .004)], 5)
    g.tube("laiton", [(.21, .2, 1.255), (.12, .06, 1.6), (.02, -.0, 1.86)], .0016, 4)


def planche_anatomique(g):
    """Une grande planche d'anatomie déroulée au mur entre ses deux bâtons : l'écorché, bras ouverts, ses renvois à la plume, deux études."""
    F, L, h0, h1 = -.03, 1.0, .62, 1.98
    for z in (h0, h1):
        g.fil("bois", (-L / 2 - .04, F + .006, z), (L / 2 + .04, F + .006, z), .017, 9)
        for s in (-1, 1): g.t("brun", s * (L / 2 + .045), F + .006, z, [(-.012, .016), (0, .025), (.012, .016)], 9, "x")
    g.tube("fer", [(-.3, F, h1 + .012), (0, F - .004, h1 + .14), (.3, F, h1 + .012)], .003, 4); g.t("fer", 0, F - .012, h1 + .138, [(0, .006), (.03, .006), (.034, .011)], 7, "f")
    n = 10; y = lambda t: F + .006
    g.nappe("papier", [[(L * (i / 6 - .5), y(k / n), h0 + (h1 - h0) * k / n) for i in range(7)] for k in range(n + 1)], (0, .0022, 0))
    p = lambda u, v, e=.0035: (u, y((v - h0) / (h1 - h0)) + e, v)
    poses = []

    def chair(mat, pts, r, e=.0036):
        """Un muscle peint à plat le long de `pts`, ses demi-largeurs `r`, ses bouts en amande, sur les muscles déjà posés."""
        poses.append(mat); e += .0015 * (len(poses) % 5); m = 5; q = []
        for i in range(len(pts) - 1):
            P0, P1, P2, P3 = (pts[max(i - 1, 0)], r[max(i - 1, 0)]), (pts[i], r[i]), (pts[i + 1], r[i + 1]), (pts[min(i + 2, len(pts) - 1)], r[min(i + 2, len(r) - 1)])
            c = lambda a, b, d, f, t: .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - f) * t * t + (3 * b - a - 3 * d + f) * t ** 3)
            q += [tuple(c(*v, t / m) for v in zip((*P0[0], P0[1]), (*P1[0], P1[1]), (*P2[0], P2[1]), (*P3[0], P3[1]))) for t in range(m)]
        q.append((*pts[-1], r[-1]))
        g_, d_ = [], []
        for i, (u, v, l) in enumerate(q):
            (u0, v0, _), (u1, v1, _) = q[max(i - 1, 0)], q[min(i + 1, len(q) - 1)]; n_ = math.hypot(u1 - u0, v1 - v0); nu, nv = -(v1 - v0) / n_, (u1 - u0) / n_
            g_.append((u + nu * l, v + nv * l)); d_.append((u - nu * l, v - nv * l))
        bout = lambda A, B, k: (A[0] + (A[0] - B[0]) * k, A[1] + (A[1] - B[1]) * k)
        contour = [bout(q[0], q[2], .8)] + g_ + [bout(q[-1], q[-3], .8)] + d_[::-1]
        g.plaque(mat, [p(u, v, e) for u, v, *_ in contour], (0, 1, 0), .0014, .0004)
    # l'écorché : la peau pâle d'un seul tenant, puis les muscles
    c = -.06
    for s in (-1, 1):
        chair("sable", [(c + s * .02, 1.7), (c + s * .06, 1.66), (c + s * .062, 1.56), (c + s * .05, 1.45), (c + s * .058, 1.38)], (.03, .068, .066, .054, .058), .0022)
        chair("sable", [(c + s * .09, 1.665), (c + s * .15, 1.62), (c + s * .25, 1.495), (c + s * .335, 1.35), (c + s * .355, 1.29)], (.04, .04, .027, .015, .02), .0022)
        chair("sable", [(c + s * .05, 1.42), (c + s * .06, 1.25), (c + s * .056, 1.07), (c + s * .064, .95), (c + s * .058, .8), (c + s * .075, .765)], (.052, .054, .034, .036, .018, .022), .0022)
    chair("sable", [(c, 1.68), (c, 1.74), (c, 1.8), (c, 1.86), (c, 1.905)], (.03, .032, .05, .052, .024), .0022)
    chair("rouge", [(c, 1.74), (c, 1.79), (c, 1.85), (c, 1.89)], (.02, .042, .045, .022)); chair("os", [(c, 1.735), (c, 1.76)], (.02, .03), .007)
    for s in (-1, 1):
        g.t("noir", *p(c + s * .017, 1.815, .008), [(0, .008), (.002, .008)], 7, "f")
        chair("rouge", [(c + s * .02, 1.71), (c + s * .06, 1.68), (c + s * .1, 1.65)], (.02, .03, .035)); chair("rouge", [(c + s * .05, 1.66), (c + s * .055, 1.58), (c + s * .045, 1.46)], (.05, .056, .036))
        chair("sang", [(c + s * .1, 1.66), (c + s * .16, 1.605), (c + s * .25, 1.495)], (.034, .032, .02)); chair("rouge", [(c + s * .235, 1.515), (c + s * .29, 1.43), (c + s * .335, 1.35)], (.02, .02, .009))
        for i in range(4): g.fil("rouge", p(c + s * .338, 1.35, .005), p(c + s * (.33 + .018 * i), 1.295 + .008 * abs(i - 1.5), .005), .0042, 4)
        chair("sang", [(c + s * .04, 1.46), (c + s * .058, 1.33), (c + s * .062, 1.22), (c + s * .056, 1.07)], (.03, .046, .04, .024)); chair("rouge", [(c + s * .056, 1.08), (c + s * .066, .97), (c + s * .058, .87), (c + s * .058, .78)], (.02, .031, .021, .012))
        chair("rouge", [(c + s * .06, .785), (c + s * .085, .762)], (.012, .016)); g.t("os", *p(c + s * .056, 1.065, .008), [(0, .016), (.003, .012)], 8, "f")
        for k in range(3): g.fil("os", p(c + s * .014, 1.6 - .045 * k, .0095), p(c + s * .06, 1.585 - .045 * k, .0095), .003, 4)
    g.fil("os", p(c, 1.68, .009), p(c, 1.45, .009), .005, 5); chair("rouge", [(c, 1.72), (c, 1.68)], (.02, .026))
    # les renvois à la plume, leurs légendes, deux études au bord
    for (u, v), (a, b) in (((.04, 1.8), (.24, 1.84)), ((.1, 1.6), (.25, 1.66)), ((.0, 1.3), (.22, 1.22)), ((.02, .95), (.2, .92))):
        g.fil("noir", p(c + u, v, .009), p(a, b, .003), .0011, 3)
        for k in range(3): g.fil("noir", p(a + .01, b - .018 * k, .003), p(a + .01 + (.17, .13, .15)[k], b - .018 * k, .003), .0018, 3)
    for k in range(3): g.fil("noir", p(-.36 + .02 * k, 1.93 - .022 * k, .003), p(.36 - .02 * k, 1.93 - .022 * k, .003), .003 - .0007 * k, 3)
    g.t("os", *p(.34, 1.42, .004), [(0, .05), (.004, .04)], 12, "f"); [g.t("noir", *p(.34 + s * .018, 1.425, .008), [(0, .012), (.002, .012)], 8, "f") for s in (-1, 1)]; g.b("os", .34, y(.58) + .005, 1.355, .045, .004, .025, .001)
    chair("sang", [(.34, 1.09), (.352, 1.05), (.345, 1.0)], (.03, .036, .012)); g.tube("rouge", [p(.335, 1.09, .006), p(.33, 1.13, .006), p(.36, 1.14, .006)], .006, 5)


def bocal(g, x, f, z, r, h, verre, dedans, bouchon="cuir"):
    """Un bocal ficelé sous sa coiffe, ce qu'il garde au fond de l'esprit-de-vin."""
    g.t(verre, x, f, z, [(0, r * .9), (h * .04, r), (h * .74, r), (h * .82, r * .78), (h * .9, r * .74), (h * .93, r * .84)], 14)
    g.t(bouchon, x, f, z + h * .9, [(0, r * .87), (h * .06, r * .86), (h * .1, r * .7), (h * .115, r * .3)], 12); g.tore("brun", "z", x, f, z + h * .905, r * .86, r * .05, (12, 4))
    k = r * .62; m = z + h * .36
    if dedans == "organe": g.fus("sang", [(x - k * .3, f, m + k * .9), (x + k * .25, f, m + k * .3), (x, f, m - k * .8)], [(k * .4,) * 2, (k * .8,) * 2, (k * .2,) * 2], 8)
    elif dedans == "crane": crane(g, x, f - r * .05, z + h * .08, r * 1.15)
    elif dedans == "ver": g.tube("os", [(x + k * .7 * math.cos(1.9 * i), f + k * .7 * math.sin(1.9 * i), z + h * (.1 + .055 * i)) for i in range(12)], r * .09, 5)
    elif dedans == "main": [g.fus("os", [(x + (i - 2) * k * .16, f, m - k), (x + (i - 2) * k * .38, f, m + k * (.55 if i in (0, 4) else .95))], [(k * .17,) * 2, (k * .1,) * 2], 5) for i in range(5)]


def vitrine_de_bocaux(g):
    """L'armoire d'étude ouverte : bocaux d'esprit-de-vin, crânes étiquetés, fioles bouchées, traités et pots de sangsues."""
    lx, lf, H = 1.26, .36, 1.98
    for s in (-1, 1): g.b("bois", s * (lx / 2 - .02), 0, .06, .04, lf, H - .14, .006)
    g.b("bois", 0, -lf / 2 + .012, .06, lx - .06, .02, H - .16, .002); g.b("brun", 0, 0, 0, lx + .02, lf + .02, .08, .012)
    g.b("brun", 0, 0, H - .1, lx + .04, lf + .03, .035, .01); g.b("brun", 0, 0, H - .065, lx + .08, lf + .05, .03, .012); g.plaque("brun", [(-.5, .12, H - .035), (.5, .12, H - .035), (.16, .12, H - .005), (-.16, .12, H - .005)], (0, 1, 0), .04, .004)
    zs = (.62, 1.0, 1.4)
    for z in zs: g.b("bois", 0, 0, z, lx - .06, lf - .02, .03, .004); g.b("brun", 0, lf / 2 - .012, z + .002, lx - .08, .014, .026, .003)
    # le bas : deux portes à panneaux
    g.b("bois", 0, 0, .08, lx - .06, lf - .03, .02)
    for s in (-1, 1):
        x = s * .295; g.b("bois", x, lf / 2 - .014, .1, .56, .024, .5, .004)
        for d in (-1, 1): g.b("brun", x + d * .245, lf / 2 + .002, .11, .05, .014, .48, .003); g.b("brun", x, lf / 2 + .002, .335 + d * .21, .44, .014, .05, .003)
        g.t("laiton", s * .05, lf / 2 + .008, .36, [(0, .008), (.012, .012), (.02, .01)], 9, "f")
    g.t("fer", .05, lf / 2 + .008, .3, [(0, .009), (.003, .009)], 8, "f")
    Z = [z + .03 for z in zs]
    # premier rayon : les grands bocaux
    for x, r, h, v, d in ((-.47, .085, .27, "verre", "crane"), (-.26, .075, .29, "ambre", "organe"), (-.07, .07, .24, "verre", "ver"), (.13, .085, .3, "verre", "main"), (.33, .07, .25, "vert", "organe"), (.5, .062, .22, "verre", "ver")): bocal(g, x, .01, Z[0], r, h, v, d)
    # deuxième : crânes, fioles, pot de sangsues
    crane(g, -.46, .02, Z[1], .2); crane(g, -.24, .0, Z[1], .165)
    for x in (-.46, -.24): g.b("papier", x + .02, .13, Z[1] + .002, .07, .002, .035)
    for i, (x, m) in enumerate(((-.06, "vert"), (.02, "ambre"), (.1, "verre"), (.17, "vert"), (-.02, "verre"), (.06, "vert"), (.14, "ambre"))):
        f = .09 if i < 4 else -.05; h = .13 + .03 * (i % 3); r = .03; g.t(m, x, f, Z[1], [(0, r * .9), (h * .1, r), (h * .55, r), (h * .72, r * .4), (h * .95, r * .38), (h, r * .5)], 10); g.t("brun", x, f, Z[1] + h, [(-.01, r * .33), (.018, r * .38)], 7)
    g.t("terre", .38, .01, Z[1], [(0, .07), (.03, .09), (.15, .095), (.19, .07), (.215, .085)], 16); g.t("cuir", .38, .01, Z[1] + .21, [(0, .09), (.012, .085), (.018, .03)], 14); g.tore("brun", "z", .38, .01, Z[1] + .195, .08, .005, (14, 4)); g.b("papier", .38, .106, Z[1] + .07, .075, .003, .045)
    g.t("terre", .53, .02, Z[1], [(0, .035), (.05, .048), (.11, .04), (.12, .048)], 12)
    # troisième : les traités et une boîte d'instruments
    x = -.56
    for i in range(12): e = g.a.uniform(.028, .055); h = g.a.uniform(.22, .3); g.b(("cuir", "brun", "sang")[i % 3], x + e / 2, -.01, Z[2], e - .003, .21, h, .004); g.b("papier", x + e / 2, -.012, Z[2] + .006, e - .016, .21, h - .003); x += e
    for k in range(3): g.b(("brun", "cuir", "brun")[k], .22 + .01 * k, .0, Z[2] + .046 * k, .29 - .03 * k, .21, .042, .005)
    crane(g, .22, .02, Z[2] + .138, .16); g.b("bois", .48, .0, Z[2], .2, .22, .09, .005); g.b("laiton", .48, .114, Z[2] + .05, .03, .006, .03, .002)


def tenue_de_medecin_de_peste(g):
    """La tenue du médecin de peste à sa patère : manteau de cuir ciré, large chapeau, masque au long bec et ses verres, la canne au clou."""
    tourne(g, "bois", 0, -.06, .05, 1.72, .03, 4, 10); g.t("brun", 0, -.06, 0, [(0, .2), (.03, .21), (.05, .16), (.07, .05)], 14)
    g.fus("bois", [(-.24, -.05, 1.47), (-.1, -.05, 1.53), (.1, -.05, 1.53), (.24, -.05, 1.47)], [(.012, .016)] * 4, 6)
    # le manteau : une nappe fermée autour de la patère, ouverte devant
    n, m = 26, 10
    def pan(i, k):
        t = k / m; a = math.pi * .5 + .11 + (TOUR - .22) * i / n; z = 1.5 - 1.36 * t
        rx = (.05, .2, .235, .235, .225, .22, .225, .235, .245, .255, .265)[k]; rf = (.05, .1, .125, .13, .13, .13, .14, .15, .16, .17, .18)[k]
        pli = 1 + .09 * t * math.sin(7 * a + 1.3 * t) + .02 * math.sin(3 * a)
        return (rx * pli * math.cos(a), -.04 + rf * pli * math.sin(a), z + (.035 if k == 1 else 0) * -abs(math.cos(a)) + .015 * t * math.sin(5 * a))
    g.nappe("noir", [[pan(i, k) for i in range(n + 1)] for k in range(m + 1)], (0, -.006, 0))
    # le collet sur les épaules, les manches vides
    g.nappe("cuir", [[((.06, .16, .245, .262)[k] * math.cos(a), -.04 + (.06, .11, .145, .16)[k] * math.sin(a), 1.56 - (0, .035, .12, .2)[k] - .01 * math.sin(6 * a) * k / 3) for a in (math.pi * .5 + .16 + (TOUR - .32) * i / 20 for i in range(21))] for k in range(4)], (0, 0, .008))
    for s in (-1, 1): g.fus("noir", [(s * .22, -.03, 1.42), (s * .262, -.01, 1.2), (s * .262, .03, .98), (s * .25, .05, .84)], [(.055, .06), (.05, .058), (.045, .055), (.058, .066)], 9); g.fus("cuir", [(s * .25, .05, .86), (s * .249, .058, .76), (s * .245, .062, .7)], [(.034, .04), (.036, .045), (.016, .025)], 8)
    for k in range(5): g.t("fer", .045, .1 + .012 * k, 1.28 - .13 * k, [(0, .009), (.006, .007)], 7, "f")
    # le masque et ses verres cerclés
    z = 1.66; g.fus("cuir", [(0, -.13, z), (0, -.09, z + .005), (0, .0, z + .01), (0, .05, z)], [(.06, .08), (.095, .12), (.09, .115), (.055, .07)], 12)
    g.fus("cuir", [(0, .03, z - .005), (0, .1, z - .015), (0, .19, z - .06), (0, .27, z - .125)], [(.052, .06), (.04, .045), (.024, .027), (.006, .008)], 9)
    for s in (-1, 1):
        g.tore("fer", "f", s * .046, .058, z + .032, .027, .006, (14, 5)); g.t("verre", s * .046, .05, z + .032, [(0, .026), (.01, .022)], 12, "f")
        for k in range(5): g.t("fer", s * (.043 - .007 * k), .085 + .032 * k, z - .012 - .017 * k - .002 * k * k, [(0, .004), (.004, .003)], 5, "f")
        g.tube("brun", [(s * .088, .02, z + .01), (s * .1, -.06, z + .01), (s * .07, -.12, z + .01)], .006, 5)
    # le chapeau
    g.nappe("brule", [[(r * (1 + .03 * math.sin(3 * a)) * math.cos(a), -.03 + r * .95 * math.sin(a), z + .1 + .02 * math.cos(2 * a) * (r / .22) ** 2) for a in (TOUR * i / 24 for i in range(25))] for r in (.07, .14, .22)], (0, 0, .01))
    g.t("brule", 0, -.03, z + .1, [(0, .098), (.05, .094), (.11, .085), (.14, .07), (.15, .04)], 18); g.t("cuir", 0, -.03, z + .108, [(0, .1), (.024, .099)], 18)
    # la canne
    g.tube("fer", [(.24, -.02, 1.485), (.29, .03, 1.5), (.3, .05, 1.53)], .006, 5); g.fus("brun", [(.285, .12, .02), (.286, .04, 1.56)], [(.009, .009), (.013, .013)], 8); g.t("fer", .286, .04, 1.55, [(0, .016), (.02, .021), (.035, .014)], 10)


def autel_du_seigneur_de_la_peste(g):
    """L'autel d'un placard : trois crânes en trèfle au fond d'une niche de planches pourries, la coupe où quelque chose fermente, cierges
    fondus, linges souillés, un rat pendu, des champignons."""
    # la niche, ses planches gonflées
    for k in range(5): x = -.36 + .18 * k; g.b("grise", x, -.2 + g.a.uniform(-.004, .004), 0, .17, .022, 1.5 - .07 * abs(k - 2) - g.a.uniform(0, .04), .004)
    for s in (-1, 1): g.fus("brun", [(s * .42, -.13, 0), (s * .425, -.13, .7), (s * .4, -.15, 1.36)], [(.03, .035), (.028, .03), (.022, .026)], 6)
    plateau(g, "grise", 0, .02, .66, .88, .42, 3, .04, .012, .03)
    for x in (-.33, .33): g.fus("brun", [(x, .16, 0), (x * 1.04, .15, .34), (x, .15, .66)], [(.032, .032), (.026, .026), (.032, .032)], 7)
    # les trois ronds du Seigneur de la Peste, peints de sang, un crâne dans chacun
    for x, z in ((0, 1.24), (-.155, .99), (.155, .99)):
        g.tore("sang", "f", x, -.18, z, .128, .013, (22, 5)); crane(g, x, -.13, z - .095, .19); g.tube("sang", [(x + .03, -.182, z - .13), (x + .034, -.181, z - .2), (x + .03, -.182, z - .25)], .006, 5)
    # la coupe de cuivre, ce qui y mijote et déborde
    g.t("cuivre", 0, .07, .7, [(0, .075), (.012, .08), (.03, .03), (.06, .03), (.075, .08), (.11, .13), (.145, .145), (.15, .15), (.142, .135)], 20)
    g.t("vert", 0, .07, .8, [(0, .115), (.035, .135)], 18)
    for x, f, r in ((-.05, .1, .03), (.04, .05, .022), (.06, .11, .015), (-.02, .03, .017)): g.t("vert", x, f, .83, [(0, r), (r * .5, r * .9), (r, r * .4)], 9)
    g.tube("vert", [(.1, .15, .845), (.122, .195, .82), (.115, .205, .74), (.12, .21, .7), (.125, .235, .69), (.13, .237, .58)], .012, 6); g.fus("vert", [(.13, .237, .6), (.13, .237, .52)], [(.012, .012), (.018, .018)], 7)
    # les cierges fondus
    for x, f, h, r in ((-.34, .08, .17, .032), (-.26, .14, .09, .028), (.33, .1, .13, .034), (.26, .16, .06, .026), (-.36, -.04, .23, .03), (.36, -.03, .2, .03)):
        g.t("cire", x, f, .7, [(0, r * 1.9), (.01, r * 1.5), (.03, r), (h, r * .88), (h + .008, r * .6)], 10); [g.tube("cire", [(x + r * .9 * math.cos(a), f + r * .9 * math.sin(a), .7 + h * .95), (x + r * 1.06 * math.cos(a), f + r * 1.06 * math.sin(a), .7 + h * .5), (x + r * 1.1 * math.cos(a), f + r * 1.1 * math.sin(a), .72)], r * .2, 5) for a in (.4, 2.1, 4.)]
        g.flamme(x, f, .708 + h, .042)
    # les linges souillés, le rat pendu par la queue
    g.nappe("jute", [[(-.3 + .1 * i, .02 + .24 * min(1, k / 2) + .004 * k, .706 + .006 * math.sin(3 * i + k) - (.11 * (k - 2) + .03 * math.sin(2.1 * i) if k > 2 else 0)) for i in range(4)] for k in range(6)], (0, .006, .004)); g.t("sang", -.17, .16, .712, [(0, .05), (.004, .035)], 9)
    x, f = .37, .19; g.tube("poil", [(x, f + .01, .66), (x + .008, f + .02, .58), (x, f + .02, .5)], .005, 5); g.fus("poil", [(x, f + .02, .52), (x, f + .025, .46), (x + .005, f + .025, .37), (x + .003, f + .03, .31), (x, f + .045, .265)], [(.012, .012), (.036, .034), (.042, .038), (.026, .024), (.006, .006)], 9)
    for s in (-1, 1): g.t("poil", x + s * .02, f + .03, .31, [(-.003, .012), (.003, .012)], 7, "f"); g.fus("poil", [(x + s * .025, f + .04, .38), (x + s * .036, f + .055, .32)], [(.008, .008), (.004, .004)], 5)
    # au pied : os, seau, champignons
    g.t("brun", -.2, .02, 0, [(0, .11), (.02, .12), (.2, .14), (.205, .125), (.16, .12)], 13); g.t("vert", -.2, .02, .15, [(0, .118), (.012, .11)], 12); g.tore("fer", "z", -.2, .02, .08, .128, .006, (14, 4))
    os_long(g, (.05, .05, .02), (.3, -.02, .025), .013); os_long(g, (.1, -.06, .02), (.25, .09, .045), .012); crane(g, .16, -.08, .03, .15)
    for i in range(11): a = g.a.uniform(0, TOUR); x, f, k = .4 * math.cos(a) * g.a.uniform(.6, 1), -.05 + .17 * math.sin(a), g.a.uniform(.5, 1); g.t("os", x, f, 0, [(0, .008 * k), (.05 * k, .007 * k)], 6); g.t("vegetal", x, f, .045 * k, [(0, .03 * k), (.008 * k, .028 * k), (.022 * k, .014 * k)], 9)


def capitonnage_mural(g):
    """Un pan de cuir matelassé, cloué en losanges sur son châssis : il étouffe ce qui se dit et se crie derrière."""
    L, H, z0, F = 1.9, 2.2, .06, -.05
    for z in (z0, z0 + H - .09): g.b("bois", 0, F, z, L, .06, .09, .006)
    for s in (-1, 1): g.b("bois", s * (L / 2 - .045), F, z0 + .09, .09, .06, H - .18, .006)
    lx, lz = L - .18, H - .18; nx, nz = 6, 8; pas = 6
    def rembourre(u, v):
        a, b = u * nx + v * nz, u * nx - v * nz
        return .012 + .042 * (abs(math.sin(math.pi * a / 2 + .0)) * abs(math.sin(math.pi * b / 2))) ** .5
    g.relief("cuir", 0, F + .0, z0 + .09, lx, lz, lambda u, v: rembourre(u / lx + .5, v / lz), nx * pas + 1, nz * pas + 1)
    pts = [(lx * (i / nx - .5), F + .012, z0 + .09 + lz * j / nz) for i in range(nx + 1) for j in range(nz + 1) if (i + j) % 2 == 0 and 0 < i < nx and 0 < j < nz]
    for x, f, z in pts: g.t("laiton", x, f, z, [(0, .014), (.005, .013), (.009, .006)], 9, "f")
    clous(g, "laiton", [(s * (lx / 2 + .012), F + .031, z0 + .12 + .1 * k) for s in (-1, 1) for k in range(20)] + [(-lx / 2 + .08 * k, F + .031, z) for k in range(22) for z in (z0 + .078, z0 + H - .078)], .009)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
