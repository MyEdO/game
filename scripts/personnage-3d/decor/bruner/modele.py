"""Les décors du Palais von Bruner (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes

TOUR = 2 * math.pi


def volute(g, mat, x, f, z, s, k, r, tours=1.4, n=16):
    """Une volute dans le plan du front, partie vers `s`, de rayon `k`, au jonc de rayon `r`."""
    pts = [(x + s * k * (1 - .82 * i / n) * math.cos(TOUR * tours * i / n), f, z + k * (1 - .82 * i / n) * math.sin(TOUR * tours * i / n)) for i in range(n + 1)]
    g.fus(mat, pts, [(r * (1 - .5 * i / n),) * 2 for i in range(n + 1)], 6)


def lion(g, x, f, z, k, s):
    """Un lion d'or dressé, haut de `k`, tourné vers `s`, sculpté en demi-ronde devant le mur."""
    M, q = "or", lambda u, v, w: (x + s * u * k, f + v * k, z + w * k)
    R = lambda *l: [(a * k, b * k) for a, b in l]
    g.fus(M, [q(-.13, .06, .3), q(-.12, .07, .4), q(-.06, .08, .52), q(0, .09, .64), q(.03, .09, .74)], R((.07, .06), (.11, .085), (.1, .08), (.125, .095), (.09, .07)), 12)
    # la tête sous sa crinière, le mufle, la gueule
    for i in range(11): a = TOUR * i / 11; g.fus(M, [q(.05 + .07 * math.cos(a), .1, .83 + .07 * math.sin(a)), q(.03 + .15 * math.cos(a), .07, .81 + .15 * math.sin(a)), q(.01 + .2 * math.cos(a + .25), .05, .78 + .2 * math.sin(a + .25))], R((.035, .03), (.03, .024), (.004, .004)), 6)
    g.fus(M, [q(.0, .1, .84), q(.06, .125, .85), q(.13, .13, .84), q(.17, .125, .83)], R((.06, .05), (.085, .07), (.055, .045), (.03, .025)), 10)
    g.fus(M, [q(.08, .12, .78), q(.14, .125, .765), q(.165, .12, .775)], R((.03, .03), (.022, .022), (.008, .008)), 7); g.t("noir", *q(.09, .19, .875), [(-.004 * k, .012 * k), (.006 * k, .006 * k)], 7, "f")
    # les pattes : l'une posée sur l'écu, l'autre levée, celles de derrière au sol
    for l, d in ((0, .05), (.14, .14)):
        g.fus(M, [q(.04, d, .66), q(.17, d + .02, .62 + l), q(.26, d + .02, .68 + l), q(.33, d, .67 + l)], R((.05, .045), (.036, .034), (.03, .03), (.042, .03)), 8)
        for c in (-1, 0, 1): g.fus(M, [q(.345, d + .022 * c, .675 + l), q(.38, d + .026 * c, .655 + l)], R((.012, .01), (.002, .002)), 5)
    for p, d in ((0, .04), (-.1, .12)): g.fus(M, [q(-.12 + p * .2, d, .36), q(.02 + p, d + .02, .27), q(-.07 + p, d, .13), q(-.03 + p, d, .035), q(.07 + p, d + .01, .025)], R((.08, .06), (.062, .05), (.035, .035), (.036, .03), (.03, .022)), 9)
    g.fus(M, [q(-.18, .05, .28), q(-.29, .05, .26), q(-.33, .05, .4), q(-.27, .05, .54), q(-.33, .05, .68), q(-.27, .05, .76)], R((.03, .03), (.024, .024), (.02, .02), (.02, .02), (.024, .024), (.045, .035)), 7); g.fus(M, [q(-.27, .05, .76), q(-.22, .05, .83)], R((.045, .035), (.003, .003)), 7)


# les décors
def trone_de_la_douairiere(g):
    """Le fauteuil d'apparat de la douairière : son haut dossier de velours capitonné dans un cadre d'or à volutes, ses accoudoirs, son marchepied."""
    M, V = "or", "velours"; F = -.3
    for s in (-1, 1):
        g.fus(M, [(s * .33, .3, .0), (s * .37, .34, .07), (s * .33, .3, .2), (s * .35, .32, .36), (s * .35, .3, .44)], [(.045, .045), (.05, .05), (.03, .03), (.05, .045), (.04, .04)], 10)
        g.fus(M, [(s * .33, F - .1, .0), (s * .33, F - .02, .2), (s * .33, F, .44)], [(.04, .04), (.032, .032), (.04, .04)], 8)
        # l'accoudoir, sa manchette de velours, sa crosse
        g.fus(M, [(s * .35, .28, .5), (s * .37, .26, .62), (s * .37, .2, .72)], [(.035, .035), (.028, .028), (.034, .034)], 8); g.fus(M, [(s * .36, F + .02, .8), (s * .38, -.05, .76), (s * .38, .2, .745), (s * .38, .29, .72), (s * .38, .32, .67)], [(.03, .03), (.032, .026), (.034, .028), (.04, .036), (.02, .02)], 9)
        g.b(V, s * .38, -.02, .77, .075, .3, .045, .02)
        # le montant du dossier et sa volute
        g.fus(M, [(s * .33, F, .44), (s * .35, F - .02, .9), (s * .36, F - .05, 1.35), (s * .33, F - .07, 1.6)], [(.04, .035), (.036, .032), (.036, .032), (.03, .028)], 8); volute(g, M, s * .3, F - .06, 1.68, s, .085, .022); volute(g, M, s * .13, F - .06, 1.83, -s, .07, .02)
        g.fus(M, [(s * .3, F - .06, 1.6), (s * .2, F - .06, 1.74), (s * .08, F - .06, 1.8), (0, F - .06, 1.82)], [(.026, .024)] * 4, 8)
    g.b(M, 0, 0, .4, .74, .66, .07, .015); g.b(V, 0, .01, .47, .66, .6, .09, .035); g.b(M, 0, F - .015, .56, .64, .05, .06, .01); g.b(M, 0, .335, .33, .56, .03, .07, .01)
    # le dossier capitonné, ses boutons, la galerie de feuilles du sommet
    n, m = 14, 18
    haut = lambda u: 1.6 + .17 * math.cos((u - .5) * math.pi) ** .7 if 0 < u < 1 else 1.6
    creux = lambda u, t: .034 + .02 * abs(math.sin(u * 3 * math.pi + t * 5 * math.pi) * math.sin(u * 3 * math.pi - t * 5 * math.pi)) ** .5
    g.nappe(V, [[(.62 * (i / n - .5), F - .02 - .045 * k / m + creux(i / n, k / m), .62 + (haut(i / n) - .64) * k / m) for i in range(n + 1)] for k in range(m + 1)], (0, -.05, 0))
    for r in range(5):
        for c in range(3 if r % 2 else 2): u = ((c + .5) / 3 if r % 2 else (c + 1) / 3); t = (r + .7) / 5.4; g.t(M, .62 * (u - .5), F - .02 - .045 * t + .034, .62 + (haut(u) - .64) * t, [(0, .012), (.012, .006)], 7, "f")
    for k in range(5): a = (k - 2) * .42; g.fus(M, [(math.sin(a) * .03, F - .05, 1.83), (math.sin(a) * .1, F - .03, 1.83 + math.cos(a) * .08), (math.sin(a) * .15, F - .04, 1.83 + math.cos(a) * .14)], [(.018, .012), (.026, .014), (.003, .003)], 6)
    g.t(V, 0, F - .025, 1.84, [(-.004, .024), (.014, .014)], 9, "f")
    # le marchepied
    g.b("brun", 0, .5, .0, .5, .24, .05, .008); g.b(V, 0, .5, .05, .46, .22, .07, .03)
    for k in range(9): g.t(M, -.2 + .05 * k, .612, .05, [(0, .007), (-.035, .005)], 5)


def tableau_voile(g):
    """Le tableau d'Andreas : dans un cadre d'or trop riche, des formes roses et violettes qui s'enlacent, à demi cachées d'un voile pourpre."""
    F, lx, lz, z0 = -.08, 1.24, 1.5, .95
    g.b("noir", 0, F, z0, lx, .03, lz, .003)
    for s in (-1, 1): g.fus("or", [(s * lx / 2, F + .02, z0), (s * lx / 2, F + .02, z0 + lz)], [(.06, .045)] * 2, 8); g.fus("or", [(-lx / 2, F + .02, z0 + lz / 2 + s * lz / 2), (lx / 2, F + .02, z0 + lz / 2 + s * lz / 2)], [(.06, .045)] * 2, 8)
    for a in (-1, 1):
        for b in (-1, 1): volute(g, "or", a * (lx / 2 - .02), F + .055, z0 + lz / 2 + b * (lz / 2 - .02), -a, .1, .02)
    for k, (mat, r, ph, e) in enumerate((("rose", .4, 0, .02), ("violet", .34, 2.1, .024), ("sang", .27, 4.2, .028), ("rose", .18, 1.2, .032), ("violet", .1, 3.4, .036))):
        pts = [((r * (1 - .02 * i)) * math.cos(ph + .42 * i) * .98 - .05, F + e, z0 + lz / 2 + (r * (1 - .02 * i)) * 1.35 * math.sin(ph + .42 * i)) for i in range(22)]; g.fus(mat, pts, [(.012 + .035 * math.sin(math.pi * i / 21), .008) for i in range(22)], 6)
    g.t("or", -.05, F + .044, z0 + lz / 2, [(0, .05), (.008, .03)], 10, "f"); g.t("noir", -.05, F + .052, z0 + lz / 2, [(0, .02), (.006, .01)], 8, "f")
    # la tringle et le voile, tiré vers la droite
    T = z0 + lz + .1; g.fil("laiton", (-lx / 2 - .1, F + .11, T), (lx / 2 + .1, F + .11, T), .012, 8); [g.t("laiton", s * (lx / 2 + .1), F + .11, T, [(-.02, .012), (0, .026), (.02, .012)], 8, "x") for s in (-1, 1)]
    n, m = 34, 10; gauche = lambda t: -.02 + .22 * t * (1 - .5 * t)
    g.nappe("pourpre", [[(gauche(k / m) + (lx / 2 + .06 - gauche(k / m)) * i / n, F + .11 + .028 * math.sin(i * 1.25 + .6 * k / m), T - .02 - (lz + .04 - .1 * (1 - i / n)) * k / m) for i in range(n + 1)] for k in range(m + 1)], (0, .006, 0))
    for i in range(0, n + 1, 3): g.tore("laiton", "x", gauche(0) + (lx / 2 + .06 - gauche(0)) * i / n, F + .11, T, .02, .004, (10, 4))


def armoiries_aux_lions(g):
    """Les armes d'or de la maison : l'écu couronné entre ses deux lions dressés, sur une console sculptée."""
    F = -.2
    g.b("pierre", 0, F + .1, .0, 2.3, .34, .1, .02); g.b("pierre", 0, F + .06, .1, 2.1, .26, .06, .015)
    ecu = [(-.36, 1.36), (-.18, 1.42), (0, 1.38), (.18, 1.42), (.36, 1.36), (.38, .86), (.28, .52), (0, .26), (-.28, .52), (-.38, .86)]
    g.plaque("or", [(u, F + .02, z) for u, z in ecu], (0, 1, 0), .16, .02); g.plaque("rouge", [(u * .86, F + .182, .82 + (z - .82) * .87) for u, z in ecu], (0, 1, 0), .012, .004)
    # la bande d'or et la pioche des mines
    g.plaque("or", [(-.3, F + .196, 1.2), (-.2, F + .196, 1.28), (.3, F + .196, .62), (.2, F + .196, .52)], (0, 1, 0), .02, .005)
    for x, z in ((.16, 1.08), (-.14, .66)): g.fil("or", (x - .07, F + .21, z - .1), (x + .07, F + .21, z + .1), .014, 7); g.fus("or", [(x - .05, F + .21, z + .13), (x + .055, F + .212, z + .09), (x + .13, F + .21, z - .01)], [(.004, .004), (.022, .016), (.004, .004)], 7)
    # la couronne à cinq fleurons
    g.t("or", 0, F + .12, 1.44, [(0, .21), (.03, .235), (.09, .225), (.11, .24)], 22)
    for k in range(9): a = math.pi * k / 8; c, s = math.cos(a), math.sin(a); g.fus("or", [(.225 * c, F + .12 + .2 * s, 1.54), (.25 * c, F + .12 + .22 * s, 1.62), (.262 * c, F + .12 + .23 * s, 1.66 + .06 * (k % 2 == 0))], [(.03, .012), (.028, .014), (.006, .006)], 6)
    g.t("rouge", 0, F + .12, 1.54, [(0, .2), (.07, .19), (.13, .11), (.15, .02)], 16); g.t("or", 0, F + .12, 1.69, [(0, .02), (.03, .04), (.06, .03), (.08, .008)], 10)
    for s in (-1, 1):
        lion(g, s * .8, F + .04, .16, 1.55, -s)
        volute(g, "or", s * .36, F + .1, .24, s, .1, .028); g.fus("or", [(s * .3, F + .1, .16), (s * .5, F + .12, .2), (s * .72, F + .1, .15), (s * .96, F + .12, .2)], [(.03, .03), (.04, .03), (.03, .03), (.008, .008)], 7)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
