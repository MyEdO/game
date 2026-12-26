"""Le mobilier de la Chapelle d'Ulric (#7264) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque
close (`geometrie.par_noeuds`), par les gestes de `gestes.py`. Le front regarde le fidèle."""
import math

import geometrie
from gabarit import NOEUD_EMISSIF
from gestes import Gestes, P

TOUR = 2 * math.pi


def tete_de_loup(g, mat, x, f, z, k, sombre="brule", gueule=1.):
    """Une tête de loup, son cou au mur, haute de `k` : le crâne, le museau, la mâchoire entrouverte, les oreilles couchées, la crinière en mèches."""
    q = lambda u, v, w: (x + u * k, f + v * k, z + w * k)
    g.fus(mat, [q(0, 0, .0), q(0, .16, .06), q(0, .34, .1), q(0, .46, .08), q(0, .53, .05)], [(.36 * k, .42 * k), (.34 * k, .4 * k), (.27 * k, .28 * k), (.2 * k, .2 * k), (.12 * k, .12 * k)], 12)
    g.fus(mat, [q(0, .4, .06), q(0, .58, .02), q(0, .76, -.02), q(0, .84, -.03)], [(.17 * k, .13 * k), (.12 * k, .1 * k), (.095 * k, .08 * k), (.05 * k, .05 * k)], 10)
    g.fus(mat, [q(0, .3, -.14), q(0, .52, -.16 - .05 * gueule), q(0, .72, -.17 - .08 * gueule)], [(.13 * k, .07 * k), (.1 * k, .05 * k), (.045 * k, .03 * k)], 9)
    g.fus(sombre, [q(0, .4, -.08), q(0, .6, -.09 - .02 * gueule), q(0, .74, -.1 - .04 * gueule)], [(.1 * k, .05 * k), (.075 * k, .035 * k), (.04 * k, .02 * k)], 8)
    g.fus(sombre, [q(0, .81, .01), q(0, .87, .0)], [(.04 * k, .03 * k), (.02 * k, .02 * k)], 7)
    for s in (-1, 1):
        g.fus(mat, [q(s * .17, .2, .3), q(s * .22, .16, .46), q(s * .24, .12, .6)], [(.09 * k, .05 * k), (.07 * k, .035 * k), (.012 * k, .01 * k)], 6)
        g.fus(mat, [q(s * .06, .5, .14), q(s * .15, .42, .19), q(s * .22, .32, .19)], [(.03 * k, .03 * k), (.05 * k, .035 * k), (.02 * k, .02 * k)], 6)
        g.t(sombre, *q(s * .115, .46, .105), [(0, .028 * k), (.02 * k, .02 * k)], 7, "f")
        for v, w, h in ((.72, -.07, .07), (.66, -.075, .04), (.6, -.08, .035)):
            g.fus(mat, [q(s * .055, v, w), q(s * .055, v + .01, w - h)], [(.016 * k, .016 * k), (.003 * k, .003 * k)], 5)
        for j in range(5):
            a = -.9 + .42 * j; c, d = math.cos(a), math.sin(a)
            g.fus(mat, [q(s * .3 * c, .1, .02 + .34 * d), q(s * .42 * c, .14, .0 + .46 * d), q(s * .5 * c, .06, -.08 + .52 * d)], [(.09 * k, .09 * k), (.06 * k, .06 * k), (.008 * k, .008 * k)], 6)


def flamme_d_ulric(g):
    """La flamme qui ne s'éteint pas : deux marches de pierre, un fût à têtes de loup, sa vasque de fer et ses langues de feu."""
    for r, z, h, mat in ((1.12, 0, .16, "ardoise"), (.84, .16, .16, "granit")):
        g.t(mat, 0, 0, z, [(0, r), (h - .03, r), (h, r - .03)], 8)
    g.t("granit", 0, 0, .32, [(0, .5), (.1, .5), (.16, .4), (.62, .34), (.7, .42), (.78, .46)], 8)
    for k in range(4):
        a = TOUR * (k + .5) / 4; c, s = math.cos(a), math.sin(a)
        g.fus("granit", [(.3 * c, .3 * s, .72), (.44 * c, .44 * s, .78), (.58 * c, .58 * s, .72), (.68 * c, .68 * s, .68)], [(.13, .15), (.13, .13), (.075, .07), (.035, .035)], 8)
        for t in (-1, 1):
            u, v = -s * t, c * t; g.fus("granit", [(.38 * c + .09 * u, .38 * s + .09 * v, .86), (.34 * c + .13 * u, .34 * s + .13 * v, 1.0)], [(.045, .03), (.006, .006)], 5)
            g.fus("brule", [(.5 * c + .062 * u, .5 * s + .062 * v, .8), (.52 * c + .064 * u, .52 * s + .064 * v, .8)], [(.016, .012), (.01, .008)], 5)
    # la vasque
    g.t("fer", 0, 0, 1.08, [(0, .2), (.05, .34), (.16, .56), (.3, .7), (.34, .74), (.38, .74), (.38, .68), (.3, .64)], 20)
    g.tore("fer", "z", 0, 0, 1.44, .73, .035, (24, 6))
    for k in range(8):
        a = TOUR * k / 8; g.t("fer", .74 * math.cos(a), .74 * math.sin(a), 1.41, [(0, .03), (.06, .03), (.1, .012)], 6)
    g.t("cendre", 0, 0, 1.36, [(0, .6), (.05, .6), (.1, .4), (.13, .1)], 14)
    for k in range(9):
        a = g.a.uniform(0, TOUR); r = g.a.uniform(.1, .42); b = a + g.a.uniform(.8, 2.2)
        g.fus("brule", [(r * math.cos(a), r * math.sin(a), 1.47), ((r + .1) * math.cos(b) * .8, (r + .1) * math.sin(b) * .8, 1.56)], [(.05, .05), (.04, .04)], 6)
    # les langues de feu, chacune torse, écartées à mi-hauteur puis rabattues
    feu = g.m[NOEUD_EMISSIF]
    for k in range(17):
        rang = 0 if k == 0 else 1 if k < 7 else 2
        a = TOUR * k / (6 if rang < 2 else 10) + .4 * rang; r = (0, .2, .4)[rang]; h = (1.38, .98, .5)[rang] * g.a.uniform(.72, 1.05); l = (.17, .115, .075)[rang]; t0 = g.a.uniform(0, TOUR)
        pts = []
        for i in range(9):
            t = i / 8; ecart = r * (1 + .55 * math.sin(math.pi * min(1, t * 1.15))) * (1 - .3 * t); tw = .13 * h * math.sin(4.2 * t + t0) * t
            pts.append(P(ecart * math.cos(a) - tw * math.sin(a), ecart * math.sin(a) + tw * math.cos(a), 1.46 + h * t))
        geometrie.fuselee(feu, pts, [(l * w, l * w) for w in (.55, .95, 1., .82, .6, .42, .27, .14, .02)], 9, "flamme")


def tete_de_loup_de_pierre(g):
    """La tête de loup d'une console : la pierre du mur, un anneau de fer entre les crocs."""
    g.b("ardoise", 0, -.2, 1.98, .84, .12, .98, .03); g.b("granit", 0, -.17, 2.05, .7, .12, .84, .03)
    tete_de_loup(g, "pierre", 0, -.12, 2.46, .74)
    g.tore("fer", "x", 0, .34, 2.13, .12, .016, (16, 6))


def depouille_de_loup_blanc(g):
    """Une peau de loup blanc tendue au mur sur sa perche, la tête en haut, les quatre pattes ouvertes."""
    F = -.25; g.fil("bois", (-.62, F + .03, 2.42), (.62, F + .03, 2.42), .022, 7)
    for s in (-1, 1): g.t("fer", s * .5, F, 2.42, [(0, .02), (.05, .014)], 6, "f")
    demi = [(.0, .13), (.06, .3), (.14, .34), (.3, .29), (.5, .27), (.72, .3), (.86, .36), (.95, .3), (1.05, .16), (1.12, .06)]
    grille = []
    for t, l in demi:
        z = 2.42 - 1.18 * t; grille.append([(l * u, F + .05 + .035 * (1 - u * u) + .008 * math.sin(9 * u + 14 * t), z - .04 * abs(u) + .012 * math.sin(11 * u + 6 * t)) for u in [j / 8 - 1 for j in range(17)]])
    g.nappe("blanc-poil", grille, (0, -.018, 0))
    for s in (-1, 1):
        for z, dz in ((2.24, .16), (1.46, -.2)):  # les pattes
            g.fus("blanc-poil", [(s * .24, F + .06, z), (s * .42, F + .055, z + dz * .5), (s * .56, F + .05, z + dz)], [(.1, .022), (.07, .02), (.05, .016)], 8)
            for j in range(3): g.fus("noir", [(s * .58, F + .055, z + dz + .03 * (j - 1)), (s * .63, F + .06, z + dz * 1.12 + .035 * (j - 1))], [(.009, .009), (.002, .002)], 4)
        g.fus("blanc-poil", [(s * .06, F + .12, 2.5), (s * .1, F + .1, 2.57), (s * .125, F + .08, 2.61)], [(.045, .024), (.036, .018), (.008, .008)], 6)
        g.t("noir", s * .045, F + .185, 2.46, [(0, .012), (.01, .008)], 6, "f"); g.fus("ivoire", [(s * .022, F + .2, 2.3), (s * .022, F + .2, 2.265)], [(.007, .007), (.001, .001)], 4)
    g.fus("blanc-poil", [(0, F + .07, 2.52), (0, F + .12, 2.47), (0, F + .17, 2.39), (0, F + .19, 2.32)], [(.13, .08), (.12, .08), (.065, .05), (.04, .03)], 10); g.t("noir", 0, F + .21, 2.325, [(0, .022), (.014, .014)], 7, "f")
    g.fus("blanc-poil", [(0, F + .06, 1.12), (.02, F + .07, .98), (-.02, F + .06, .8), (.0, F + .05, .68)], [(.05, .03), (.065, .035), (.055, .03), (.01, .01)], 8)
    for k in range(150):  # le poil du tour, court et couché vers le bas
        s = 1 if k % 2 else -1; u = g.a.uniform(.02, .985) * (len(demi) - 1); i = int(u); u -= i
        l = demi[i][1] + (demi[i + 1][1] - demi[i][1]) * u; z = 2.42 - 1.18 * (demi[i][0] + (demi[i + 1][0] - demi[i][0]) * u); e = g.a.uniform(.004, .022)
        g.fus("blanc-poil", [(s * l * .85, F + .056, z + .02), (s * l * .98, F + .054, z - .02), (s * (l + e), F + .05, z - g.a.uniform(.05, .075))], [(.03, .008), (.022, .008), (.003, .003)], 5)


def marteaux_du_loup_blanc(g):
    """Deux marteaux de guerre croisés sur leurs crochets, une queue de loup nouée à la croisée."""
    F = -.24
    for s in (-1, 1):
        a, b = (-s * .52, 1.12), (s * .5, 2.3); f = F + .05 + .035 * (s > 0); d = math.hypot(b[0] - a[0], b[1] - a[1]); u = ((b[0] - a[0]) / d, (b[1] - a[1]) / d); n = (-u[1], u[0])
        q = lambda l, w: (a[0] + u[0] * l + n[0] * w, f, a[1] + u[1] * l + n[1] * w)
        g.fil("bois", q(0, 0), q(d, 0), .021, 8); g.fil("cuir", q(.1, 0), q(.42, 0), .026, 8); g.t("laiton", *q(-.0, 0), [(-.03, .03), (.03, .03)], 8, "f")
        g.fus("acier", [q(d - .12, -.2), q(d - .12, -.08), q(d - .12, .08), q(d - .12, .2)], [(.07, .07), (.055, .055), (.055, .055), (.07, .07)], 8); g.fus("acier", [q(d - .12, .2), q(d - .14, .3)], [(.05, .05), (.006, .006)], 6)
        g.fus("fer", [q(d - .2, 0), q(d + .02, 0)], [(.036, .036), (.036, .036)], 8); g.fus("fer", [q(d, 0), q(d + .12, 0)], [(.024, .024), (.004, .004)], 6)
        g.t("fer", s * .17, F - .01, 1.89, [(0, .018), (.12, .012), (.13, .022)], 6, "f")
    g.fus("sel", [(0, F + .12, 1.76), (.02, F + .13, 1.6), (-.02, F + .12, 1.4), (0, F + .1, 1.24)], [(.04, .03), (.065, .045), (.055, .04), (.008, .008)], 8); g.tore("cuir", "z", 0, F + .12, 1.74, .045, .012, (10, 4))


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
