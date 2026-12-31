"""Le château (#7264) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

from mathutils import Vector

import geometrie
from geometrie import coque
from gestes import Gestes, P
from maille import tour


# la Tour de Magnus
def buffet_a_la_carafe(g):
    """Un buffet d'angle à deux corps : verres et vases sur ses tablettes, la carafe taillée au milieu, le bois noirci autour d'elle."""
    coin = lambda l: [(-l, l * .5), (-l, l * .14), (0, -l * .74 + .02), (l, l * .14), (l, l * .5)]
    def etage(mat, z, h, l, ch=.004):
        coque(g.m[mat], [[P(x, f - .06, q) for x, f in coin(l)] for q in (z, z + h)], mat)
    etage("bois", 0, .08, .62); etage("bois", .08, .8, .58); etage("bois", .88, .05, .64)
    for s in (-1, 1):
        g.b("bois", s * .28, .24, .16, .5, .03, .64)
        g.b("bois", s * .28, .262, .24, .34, .02, .48, .006)
        g.t("laiton", s * .06, .27, .5, [(0, .02), (.03, .026)], 7, "f")
        g.b("bois", s * .58, .2, .93, .07, .09, 1.1)
        g.plaque("bois", [(s * .57, .0, .93), (0, -.44, .93), (0, -.44, 2.02), (s * .57, .0, 2.02)], (-s * .44, .57, 0), .02)
    for z in (1.34, 1.72):
        etage("bois", z, .028, .57)
    etage("bois", 2.0, .06, .62); etage("bois", 2.06, .05, .67)
    for s in (-1, 1):
        g.plaque("brule", [(s * .36, -.13, .95), (s * .01, -.405, .95), (s * .01, -.405, 1.33), (s * .3, -.18, 1.3)], (-s * .44, .57, 0), .012)
    etage("brule", .931, .004, .3)
    # la carafe : pied, panse à facettes, col, bouchon
    g.t("verre", 0, .06, .936, [(0, .1), (.02, .11), (.05, .07), (.1, .13), (.17, .15), (.24, .11), (.28, .045), (.36, .04), (.38, .06)], 8)
    g.t("verre", 0, .06, 1.316, [(0, .025), (.02, .02), (.05, .045), (.08, .03)], 6)
    coupe = [(0, .032), (.004, .031), (.009, .012), (.014, .006), (.055, .005), (.064, .013), (.074, .026), (.09, .033), (.12, .034), (.12, .032), (.09, .031), (.075, .023), (.068, .008)]
    for x, f, z in ((-.42, .1, .935), (-.32, .14, .935), (.34, .12, .935), (-.44, .1, 1.368), (-.34, .12, 1.368), (-.24, .1, 1.368), (.2, .12, 1.368), (.3, .1, 1.368), (-.4, .1, 1.748), (-.28, .12, 1.748)):
        g.t("verre", x, f, z, coupe, 16)
    vase = lambda mat, x, f, z, h, r: g.t(mat, x, f, z, [(0, r * .5), (h * .03, r * .54), (h * .06, r * .5), (h * .14, r * .7), (h * .26, r * .92), (h * .38, r), (h * .5, r * .95), (h * .62, r * .76), (h * .74, r * .5), (h * .84, r * .38), (h * .92, r * .42), (h, r * .62), (h, r * .54), (h * .9, r * .32)], 22)
    vase("faience", .43, .08, .935, .3, .075); vase("ambre", 0, .08, 1.368, .28, .08); vase("faience", .42, .08, 1.368, .24, .065); vase("faience", .1, .08, 1.748, .22, .07); vase("ambre", .34, .1, 1.748, .2, .06)


def table_du_caporal(g):
    """Une petite table ronde dressée d'argenterie pour deux, une chaise en place, l'autre tirée loin de la table."""
    g.t("bois", -.1, 0, .71, [(0, .5), (.012, .52), (.04, .52)], 18)
    g.t("bois", -.1, 0, 0, [(.08, .06), (.2, .05), (.38, .085), (.56, .05), (.71, .12)], 9)
    for k in range(3):
        d = 2 * math.pi * k / 3 + .4
        g.fus("bois", [(-.1, 0, .16), (-.1 + .2 * math.cos(d), .2 * math.sin(d), .11), (-.1 + .4 * math.cos(d), .4 * math.sin(d), .03)], [(.035, .045), (.03, .035), (.035, .03)], 6)
    g.chaise("bois", -.82, 0, 3, "velours"); g.chaise("bois", .95, .22, 1, "velours")
    z = .75
    for s in (-1, 1):
        x = -.1 + s * .3
        g.t("argent", x, 0, z, [(0, .1), (.006, .13), (.016, .135)], 14)
        for d, l, e in ((-.17, .19, .012), (.17, .2, .014), (.2, .18, .01)):
            g.b("argent", x, d, z, l, e, .006); g.b("argent", x - s * (l / 2 - .02), d, z, .05, e * 2.1, .008)
        g.t("argent", x - s * .14, .2 * s, z, [(0, .035), (.01, .036), (.018, .008), (.07, .008), (.085, .035), (.14, .042)], 9)
        g.nappe("papier", [[(x - .05, s * .3 - .04, z + .002), (x + .05, s * .3 - .04, z + .002)], [(x - .05, s * .3 + .04, z + .012), (x + .05, s * .3 + .04, z + .012)]], (0, 0, .006))
    g.t("argent", -.1, .02, z, [(0, .07), (.01, .075), (.02, .02), (.06, .015), (.08, .02)], 10)
    for k in (-1, 0, 1):
        if k:
            g.tube("argent", [(-.1, .02, z + .07), (-.1 + k * .06, .02, z + .1), (-.1 + k * .1, .02, z + .15)], .008, 5)
        g.bougie(-.1 + k * .1, .02, z + (.15 if k else .08), .14, .014)
    g.t("argent", -.1, -.28, z, [(0, .09), (.03, .13), (.07, .14), (.1, .12), (.13, .05), (.15, .02), (.165, .025)], 12)


def tapis_au_verre_brise(g):
    """Un tapis à médaillon, le vin renversé en flaque et le verre éclaté dessus."""
    g.b("bleu", 0, 0, 0, 2.5, 1.7, .008)
    for retrait, z, mat in ((.08, .0085, "or"), (.13, .0095, "bleu"), (.36, .0105, "ecru"), (.42, .0115, "bleu")):
        g.b(mat, 0, 0, z - .002, 2.5 - 2 * retrait, 1.7 - 2 * retrait, .0035)
    for k, mat, z in ((.36, "or", .0135), (.28, "ecru", .0145), (.18, "bleu", .0155)):
        g.plaque(mat, [(-k * 1.5, 0, z), (0, -k, z), (k * 1.5, 0, z), (0, k, z)], (0, 0, 1), .0015, .0005)
    for s in (-1, 1):
        for j in range(26):
            g.b("ecru", s * 1.27, -.82 + j * 1.64 / 25, 0, .06, .018, .006)
    r = [.2, .27, .17, .24, .3, .19, .22, .33, .2, .16, .26, .21]
    g.plaque("sang", [(.3 + 1.35 * q * math.cos(2 * math.pi * j / 12), .12 + q * math.sin(2 * math.pi * j / 12), .017) for j, q in enumerate(r)], (0, 0, 1), .002, .0006)
    for x, f, q in ((.78, .02, .04), (.86, .2, .025), (-.1, .3, .035), (.02, -.24, .03)):
        g.t("sang", x, f, .017, [(0, q), (.002, q * .8)], 7)
    g.t("verre", .42, .1, .02, [(0, .034), (.006, .034), (.012, .006), (.07, .005)], 7, "x")
    for _ in range(16):
        x, f, k, d = .32 + g.a.uniform(-.34, .34), .1 + g.a.uniform(-.26, .26), g.a.uniform(.012, .035), g.a.uniform(0, 6.28)
        g.plaque("verre", [(x + k * math.cos(d + t), f + k * math.sin(d + t), .02) for t in (0, 1.9, 3.7)], (.3, .2, 1), .005, .001)


def vitre_percee(g):
    """La baie du caporal : une ogive, un soleil de verre peint au tympan, douze carreaux plombés, le trou fondu de la taille d'une pomme."""
    l, h0, h1 = .62, 1.45, 2.55
    arc = [(l * math.cos(t), h0 + (h1 - h0) * math.sin(t) ** .92) for t in (math.pi * k / 14 for k in range(15))]
    dehors = [(l, .42), *arc, (-l, .42)]
    n = len(dehors)
    grand = [((x * 1.2), .3 if z < .5 else h0 + (z - h0) * 1.13 if z > h0 else z) for x, z in dehors]
    for k in range(n - 1):
        (a, b), (c, d), (e, f), (i, j) = dehors[k], dehors[k + 1], grand[k + 1], grand[k]
        g.plaque("granit", [(a, 0, b), (c, 0, d), (e, 0, f), (i, 0, j)], (0, 1, 0), .13, .008)
    g.b("granit", 0, .08, .28, 1.62, .2, .15, .01)
    # le trou, au carreau du milieu : la vitre se découpe en éventail autour de lui
    tx, tz, r = .06, 1.12, .05
    cx = lambda i: -l + 2 * l * i / 4
    cz = lambda j: .43 + (h0 - .43) * j / 4
    for i in range(4):
        for j in range(4):
            x0, x1, z0, z1 = cx(i) + .01, cx(i + 1) - .01, cz(j) + .01, cz(j + 1) - .01
            if x0 < tx < x1 and z0 < tz < z1:
                k = 12
                for q in range(k):
                    pts = []
                    for t in (2 * math.pi * q / k, 2 * math.pi * (q + 1) / k):
                        u, v = math.cos(t), math.sin(t)
                        m = min((x1 - tx) / u if u > 1e-6 else (x0 - tx) / u if u < -1e-6 else 9, (z1 - tz) / v if v > 1e-6 else (z0 - tz) / v if v < -1e-6 else 9)
                        pts.append(((tx + r * u, tz + r * v), (tx + m * u, tz + m * v)))
                    (a, b), (c, d) = pts
                    g.plaque("verre", [(a[0], .05, a[1]), (b[0], .05, b[1]), (d[0], .05, d[1]), (c[0], .05, c[1])], (0, 1, 0), .012, .001)
                    if q % 2:
                        g.fil("noir", (a[0], .066, a[1]), ((a[0] + b[0] * 1.6) / 2.6, .066, (a[1] + b[1] * 1.6) / 2.6), .0025, 3)
                g.tore("noir", "f", tx, .058, tz, r, .009, (14, 5))
            else:
                g.b("verre", (x0 + x1) / 2, .056, z0, x1 - x0, .012, z1 - z0)
    for i in range(5):
        g.b("fer", cx(i), .058, .43, .022, .03, h0 - .43)
    for j in range(5):
        g.b("fer", 0, .058, cz(j) - .011, 2 * l, .03, .022)
    g.plaque("email", [(x * 1.05, .05, h0 + (z - h0) * 1.05) for x, z in arc], (0, 1, 0), .01)
    g.t("or", 0, .06, h0 + .42, [(0, .16), (.014, .15)], 16, "f")
    for k in range(12):
        t = 2 * math.pi * k / 12
        for (da, ra), (db, rb) in (((-.16, .17), (0, .34 if k % 2 else .27)),):
            g.plaque("or", [(ra * math.cos(t - .16), .06, h0 + .42 + ra * math.sin(t - .16)), (rb * math.cos(t + .12), .06, h0 + .42 + rb * math.sin(t + .12)), (ra * math.cos(t + .2), .06, h0 + .42 + ra * math.sin(t + .2))], (0, 1, 0), .012, .001)
    g.tore("fer", "f", 0, .066, h0 + .42, .355, .01, (24, 4))


def poisson(g, x, f, z, k, debout=True, s=1):
    """Un brochet de longueur `k`, pendu la tête en bas ou couché vers `s`."""
    pts = [(0, .02), (.12, .055), (.35, .07), (.6, .06), (.8, .03), (.9, .02)]
    place = (lambda t: (x, f, z - t * k)) if debout else (lambda t: (x + s * t * k, f, z + .1 * k * math.sin(t * 3)))
    g.fus("ecaille", [place(1 - t) if debout else place(t) for t, _ in pts], [(r * k * .7, r * k) for _, r in pts], 7)
    q = place(.02) if debout else place(.98)
    if debout:
        g.plaque("ecaille", [(q[0] - .006, q[1], q[2] - .1 * k), (q[0] - .09 * k, q[1], q[2] + .06 * k), (q[0], q[1], q[2]), (q[0] + .09 * k, q[1], q[2] + .06 * k), (q[0] + .006, q[1], q[2] - .1 * k)], (0, 1, 0), .008, .001)
    else:
        g.plaque("ecaille", [(q[0] - s * .1 * k, q[1], q[2]), (q[0] + s * .05 * k, q[1], q[2] + .08 * k), (q[0] + s * .01 * k, q[1], q[2]), (q[0] + s * .05 * k, q[1], q[2] - .07 * k)], (0, 1, 0), .008, .001)


def caque_de_brochets(g):
    """Une caque ouverte pleine de sel et de brochets, une perche où d'autres sèchent."""
    g.t("bois", -.5, .1, 0, [(0, .3), (.2, .35), (.42, .36), (.64, .35), (.86, .31), (.86, .27), (.78, .27)], 12)
    for t in (.1, .3, .56, .78):
        g.tore("fer", "z", -.5, .1, t, .335 + .03 * math.sin(math.pi * t / .86), .012, (12, 3))
    g.t("sel", -.5, .1, .74, [(0, .29), (.05, .27), (.08, .12)], 10)
    for k in range(6):
        t = 1.05 * k
        x, f = -.5 + .15 * math.cos(t), .1 + .15 * math.sin(t)
        g.fus("ecaille", [(x, f, .7), (x + .02, f, .88), (x + .05 * math.cos(t), f + .05 * math.sin(t), 1.0), (x + .08 * math.cos(t), f + .08 * math.sin(t), 1.07)], [(.04, .055), (.045, .06), (.03, .035), (.008, .012)], 7)
    for s in (0, 1):
        x = -.12 + s * .92
        g.b("bois", x, -.12, 0, .07, .07, 1.72, .01); g.b("bois", x, -.12, 0, .09, .56, .07, .01)
    g.fil("bois", (-.2, -.12, 1.66), (.88, -.12, 1.66), .026, 7)
    for k in range(5):
        x = .04 + .15 * k
        g.fil("corde", (x, -.12, 1.67), (x, -.12, 1.5), .006, 4)
        poisson(g, x, -.12, 1.5, .66 + .08 * (k % 2))
    g.b("bois", .4, .2, 0, .62, .36, .2); g.t("sel", .4, .2, .2, [(0, .15), (.05, .12), (.09, .03)], 9)
    poisson(g, .14, .3, .28, .5, False)


def treuil_a_contrepoids(g):
    """Le treuil des nains : un tambour entre deux grandes roues dentées, ses leviers, deux contrepoids de granit au bout des câbles."""
    for s in (-1, 1):
        for d in (-1, 1):
            g.fus("bois", [(s * .95, d * .62, 0), (s * .95, d * .1, 1.32)], [(.08, .08)] * 2, 4)
        g.b("bois", s * .95, 0, 0, .2, 1.5, .12, .02); g.b("bois", s * .95, 0, 1.18, .2, .36, .26, .03)
        g.b("bois", s * .95, 0, 1.4, .16, .16, 1.0, .02)
        g.t("bronze", s * .72, 0, 1.24, [(-.05, .52), (-.045, .56), (.045, .56), (.05, .52)], 20, "x")
        for k in range(20):
            t = 2 * math.pi * k / 20
            g.b("bronze", s * .72, .59 * math.cos(t), 1.2 + .59 * math.sin(t), .08, .08, .08)
        g.t("fer", s * .72, 0, 1.24, [(-.08, .16), (.08, .16)], 8, "x")
        g.t("fer", s * 1.06, 0, 1.24, [(0, .06), (.1, .06)], 8, "x")
    g.b("bois", 0, 0, 2.32, 2.2, .2, .16, .02)
    g.t("bois", 0, 0, 1.24, [(-.66, .2), (.66, .2)], 12, "x")
    for k in range(9):
        g.tore("corde", "x", -.36 + .09 * k, 0, 1.24, .215, .03, (14, 4))
    for s in (-1, 1):
        x, z = s * .36, .62 + .33 * s
        g.t("bronze", x, 0, 2.18, [(-.05, .13), (-.02, .1), (.02, .1), (.05, .13)], 12, "x")
        g.fil("corde", (x, .11, 2.2), (x, .55, z + .28), .022, 5); g.fil("corde", (x, -.1, 2.2), (x, -.2, 1.3), .022, 5)
        g.b("granit", x, .55, z - .28, .42, .42, .5, .05); g.b("fer", x, .55, z - .1, .44, .44, .05); g.b("fer", x, .55, z + .06, .44, .44, .05)
        g.tore("fer", "f", x, .55, z + .26, .06, .016, (10, 4))
    for k, t in enumerate((-.5, .1, .7)):
        x = -.42 + .42 * k
        g.b("fer", x, .82, 0, .1, .12, .14, .01); g.fil("fer", (x, .82, .1), (x, .82 + .22 * math.sin(t), .1 + .82 * math.cos(t)), .022, 6)
        g.t("bronze", x, .82 + .22 * math.sin(t), .1 + .82 * math.cos(t), [(-.03, .03), (0, .042), (.03, .03)], 7)


def piece_en_revision(g):
    """Un fût de bronze démonté sur deux chevalets, son écouvillon, son refouloir et son seau."""
    for s in (-1, 1):
        x = s * .62
        for d in (-1, 1):
            g.fus("bois", [(x + d * .12, d * .34, 0), (x, d * .12, .6)], [(.04, .04)] * 2, 4)
        g.b("bois", x, 0, .56, .14, .62, .1, .01); g.b("bois", x, -.2, .66, .14, .12, .1); g.b("bois", x, .2, .66, .14, .12, .1)
    g.t("bronze", 0, 0, .84, [(-1.08, .05), (-1.04, .075), (-.98, .05), (-.95, .2), (-.86, .215), (-.84, .19), (-.4, .18), (-.38, .2), (-.32, .2), (-.3, .165), (.3, .15), (.32, .17), (.38, .17), (.4, .145),
                              (.96, .125), (.99, .16), (1.08, .165), (1.1, .14), (1.1, .07), (.9, .07)], 16, "x")
    for d in (-1, 1):
        g.t("bronze", -.05, d * .15, .84, [(0, .055), (.13 * d, .055)], 8, "f")
        g.tube("bronze", [(-.24, d * .05, 1.0), (-.18, d * .05, 1.07), (-.06, d * .05, 1.07), (0, d * .05, .99)], .018, 6)
    g.fil("bois", (-1.05, .5, .02), (.75, .5, .02), .016, 6); g.t("jute", .85, .5, .07, [(-.12, .05), (-.09, .07), (.1, .07), (.13, .05)], 9, "x")
    g.fil("bois", (-.9, .62, .02), (.7, .62, .02), .016, 6); g.t("bois", .76, .62, .062, [(-.08, .055), (.06, .055)], 9, "x")
    g.t("bois", 0, .34, 0, [(0, .13), (.24, .16), (.24, .14), (.2, .14)], 11); g.tore("fer", "z", 0, .34, .08, .145, .01, (12, 3)); g.tore("fer", "z", 0, .34, .19, .157, .01, (12, 3))
    g.tube("corde", [(-.15, .34, .23), (-.1, .34, .36), (0, .34, .41), (.1, .34, .36), (.15, .34, .23)], .01, 5)
    g.nappe("jute", [[(.2, -.17, .98), (.44, -.17, .98)], [(.2, 0, 1.022), (.44, 0, 1.015)], [(.2, .175, .9), (.44, .175, .9)], [(.2, .19, .66), (.46, .2, .62)]], (0, .012, .006))


def pile_de_boulets(g):
    """Une pyramide de boulets dans son cadre, un boutefeu et un calibre contre elle."""
    r = .085
    for s in (-1, 1):
        g.b("bois", s * .43, 0, 0, .06, .92, .1, .01); g.b("bois", 0, s * .43, 0, .8, .06, .1, .01)
    boule = [(r * -math.cos(math.pi * k / 6), r * math.sin(math.pi * k / 6)) for k in range(1, 6)]
    for n in range(4):
        cote = 4 - n
        for i in range(cote):
            for j in range(cote):
                g.t("fer", (i - (cote - 1) / 2) * 2 * r, (j - (cote - 1) / 2) * 2 * r, r + n * r * 1.42, boule, 8)
    g.fil("bois", (.52, .1, 0), (.36, -.3, 1.2), .016, 6); g.tube("corde", [(.36, -.3, 1.16), (.4, -.26, 1.1), (.36, -.3, 1.02), (.42, -.28, .92), (.46, -.2, .8)], .012, 4)
    g.tore("fer", "x", -.5, .25, .13, .1, .012, (14, 4)); g.fil("fer", (-.5, .25, .22), (-.5, .16, .5), .012, 5)


def barils_de_poudre(g):
    """Des barils de poudre sur leur caillebotis, bandés de rouge, une toile sur les hauts et deux seaux de sable."""
    for f in (-.36, 0, .36):
        g.b("bois", 0, f, 0, 1.4, .12, .08, .01)
    for x, f, z in ((-.44, -.2, .08), (0, -.2, .08), (.44, -.2, .08), (-.44, .22, .08), (0, .22, .08), (-.22, 0, .62), (.22, -.08, .62)):
        g.tonneau(x, f, z, .2, .53); g.t("rouge", x, f, z + .2, [(0, .203), (.13, .203)], 12)
        g.t("bois", x, f, z + .5, [(0, .165), (.02, .165)], 10)
    g.nappe("jute", [[(-.52, .3, .9), (-.2, .33, .8), (.1, .3, .88), (.48, .29, .76)], [(-.46, .22, 1.16), (-.2, .23, 1.17), (.2, .22, 1.165), (.46, .2, 1.17)], [(-.46, -.22, 1.17), (-.2, -.24, 1.175), (.2, -.31, 1.165), (.46, -.31, 1.17)], [(-.5, -.3, .8), (-.2, -.34, .9), (.2, -.39, .84), (.48, -.4, .78)]], (0, 0, .014))
    for x, f in ((.5, .3), (.62, .02)):
        g.t("bois", x, f, .08, [(0, .1), (.2, .13), (.2, .11), (.16, .11)], 10); g.tore("fer", "z", x, f, .2, .118, .008, (10, 3))
        g.tube("fer", [(x - .12, f, .28), (x, f, .4), (x + .12, f, .28)], .008, 4)


def arbalete(g, x, f, z, s=1):
    """Une arbalète pendue au mur par son étrier, l'arc en haut."""
    g.fus("brun", [(x, f, z - .62), (x, f + .01, z - .4), (x, f, z), (x, f, z + .1)], [(.03, .045), (.024, .035), (.022, .03), (.026, .03)], 6)
    arc = [(x + u, f + .02, z + .06 - 1.1 * u * u) for u in (-.25, -.15, 0, .15, .25)]
    g.tube("fer", arc, .014, 5); g.tube("corde", [arc[0], (x, f + .045, z - .2), arc[-1]], .005, 4)
    g.tore("fer", "f", x, f, z + .15, .045, .008, (10, 4)); g.t("fer", x, f + .03, z - .2, [(0, .022), (.02, .022)], 7, "f")
    g.tube("fer", [(x, f + .03, z - .3), (x, f + .06, z - .36), (x, f + .055, z - .48)], .007, 4)


def ratelier_d_arbaletes(g):
    """Un râtelier mural : quatre arbalètes, leurs carquois et une manne de carreaux."""
    for z in (.98, 1.78):
        g.b("bois", 0, -.2, z, 2.3, .05, .12, .01)
    for s in (-1, 0, 1):
        g.b("bois", s * 1.08, -.215, .3, .09, .04, 1.72, .01)
    for k in range(4):
        x = -.84 + .56 * k
        g.fil("bois", (x, -.18, 1.84), (x, -.06, 1.87), .014, 6); arbalete(g, x, -.1, 1.72)
    for x in (-.56, 0, .56):
        g.t("cuir", x, -.12, .62, [(0, .05), (.03, .06), (.36, .07), (.36, .06), (.32, .06)], 8)
        for j in range(5):
            t = 1.25 * j
            g.fil("bois", (x + .03 * math.cos(t), -.12 + .03 * math.sin(t), .68), (x + .036 * math.cos(t), -.12 + .036 * math.sin(t), 1.07), .005, 4)
            g.t("fer", x + .036 * math.cos(t), -.12 + .036 * math.sin(t), 1.06, [(0, .01), (.03, .004)], 4)
    g.t("bois", 0, .04, 0, [(0, .16), (.26, .2), (.26, .18), (.05, .15)], 10)
    for j in range(12):
        t, q = 2.4 * j, .04 + .008 * j
        g.fil("brun", (q * math.cos(t), .04 + q * math.sin(t), .06), (q * 1.5 * math.cos(t), .04 + q * 1.5 * math.sin(t), .42), .006, 4)


def ratelier_de_hallebardes(g):
    """Cinq hallebardes debout dans leur râtelier, leurs rubans aux couleurs de la ville."""
    g.b("bois", 0, 0, 0, 1.9, .5, .1, .02); g.b("bois", 0, -.02, .1, 1.7, .3, .06, .01); g.b("bois", 0, -.1, 1.3, 1.9, .07, .1, .01)
    for s in (-1, 1):
        g.b("bois", s * .9, -.1, .1, .09, .09, 1.32, .015)
    for k in range(5):
        x, f = -.68 + .34 * k, .0
        g.fil("brun", (x, f + .06, .12), (x, f, 2.2), .019, 7)
        g.plaque("acier", [(x + .02, f - .004, 2.02), (x + .06, f - .004, 2.0), (x + .22, f - .004, 1.9), (x + .26, f - .004, 2.08), (x + .22, f - .004, 2.27), (x + .06, f - .004, 2.15), (x + .02, f - .004, 2.14)], (0, 1, 0), .012, .003)
        g.plaque("acier", [(x - .02, f - .004, 2.05), (x - .2, f - .004, 2.0), (x - .02, f - .004, 2.12)], (0, 1, 0), .012, .003)
        g.t("acier", x, f, 2.16, [(0, .026), (.05, .016), (.1, .024), (.44, .003)], 4)
        g.nappe("rouge" if k % 2 else "bleu", [[(x - .02, f + .03, 2.0), (x + .03, f + .03, 2.0)], [(x - .07, f + .05, 1.86), (x - .01, f + .06, 1.84)], [(x - .03, f + .05, 1.7), (x + .02, f + .04, 1.72)]], (0, .008, 0))


def harnais_de_la_reiksgard(g):
    """Le harnais complet d'un chevalier de la Reiksgard sur son mannequin : plates ceintes d'or, crâne et laurier, panache, espadon et écu."""
    g.t("bois", 0, 0, 0, [(0, .3), (.05, .3), (.07, .06)], 12); g.fil("bois", (0, 0, .05), (0, 0, 1.6), .035, 8)
    for s in (-1, 1):
        x = s * .13
        g.t("acier", x, .02, .1, [(0, .07), (.05, .075), (.3, .065), (.38, .08), (.46, .09), (.54, .08), (.78, .1)], 10)
        g.t("or", x, .02, .5, [(0, .092), (.04, .098), (.08, .092)], 10); g.fus("acier", [(x, -.02, .07), (x, .1, .06), (x, .24, .035)], [(.06, .07), (.055, .05), (.02, .02)], 7)
        g.nappe("acier", [[(x - .13, .15, .96), (x + .11, .16, .96)], [(x - .14, .19, .82), (x + .12, .2, .82)], [(x - .09, .18, .7), (x + .08, .19, .7)]], (0, .012, 0))
        # épaulière, bras, gantelet
        for z, r in ((1.42, .14), (1.36, .125), (1.3, .11)):
            g.t("acier", s * .27, 0, z, [(-.05, r), (0, r * .96), (.05, r * .7), (.07, r * .3)], 10)
        g.tore("or", "z", s * .27, 0, 1.375, .14, .008, (12, 3))
        g.fus("acier", [(s * .31, 0, 1.34), (s * .35, .02, 1.12), (s * .34, .08, .96), (s * .3, .16, .86)], [(.06, .06), (.065, .065), (.055, .055), (.05, .06)], 8)
        g.t("acier", s * .3, .17, .8, [(0, .05), (.06, .07), (.1, .05)], 8)
    g.t("ecru", 0, 0, .8, [(0, .24), (.16, .2), (.24, .18)], 14)
    g.t("acier", 0, .01, .98, [(0, .19), (.06, .17), (.12, .2), (.3, .24), (.42, .22), (.5, .12), (.54, .1)], 14)
    g.t("cuir", 0, .01, 1.0, [(0, .178), (.05, .178)], 14); g.t("or", 0, .185, 1.02, [(0, .035), (.02, .03)], 8, "f")
    g.t("or", 0, .22, 1.27, [(0, .055), (.025, .05), (.035, .03)], 10, "f")
    for s in (-1, 1):
        g.t("cuir", s * .018, .252, 1.28, [(0, .012), (.006, .01)], 6, "f")
        g.tube("or", [(s * .02, .23, 1.17), (s * .09, .22, 1.22), (s * .11, .21, 1.31), (s * .07, .22, 1.38)], .014, 5)
    g.t("acier", 0, .01, 1.53, [(0, .12), (.05, .135), (.14, .135), (.21, .1), (.24, .04)], 14)
    g.plaque("acier", [(-.12, .1, 1.6), (0, .22, 1.56), (.12, .1, 1.6), (.11, .1, 1.68), (0, .19, 1.7), (-.11, .1, 1.68)], (0, 0, 1), .03, .004)
    g.b("cuir", 0, .13, 1.635, .17, .02, .014); g.tore("or", "z", 0, .01, 1.7, .128, .01, (14, 4))
    g.fus("plume", [(0, -.02, 1.76), (0, -.1, 1.92), (0, -.24, 1.9), (0, -.32, 1.72), (0, -.33, 1.52)], [(.02, .02), (.05, .045), (.065, .05), (.05, .04), (.012, .012)], 7)
    # l'espadon et l'écu au pied
    g.plaque("acier", [(.44, .1, .02), (.475, .1, .1), (.47, .1, 1.05), (.41, .1, 1.05), (.405, .1, .1)], (0, 1, 0), .014, .004)
    g.b("or", .44, .107, 1.05, .28, .03, .03, .006); g.fil("cuir", (.44, .107, 1.08), (.44, .107, 1.32), .016, 6); g.t("or", .44, .107, 1.31, [(0, .025), (.03, .035), (.06, .02)], 7)
    ecu = [(-.62, .72), (-.24, .72), (-.24, .44), (-.31, .24), (-.43, .1), (-.55, .24), (-.62, .44)]
    g.plaque("rouge", [(x, .22 - (z - .4) * .22, z) for x, z in ecu], (0, 1, .22), .02, .004)
    g.signe("or", ((-.45, -.5), (.45, -.5), (.5, .1), (.3, .6), (0, .75), (-.3, .6), (-.5, .1)), -.43, .24, .46, .11, .015)


def table_aux_soldats_de_plomb(g):
    """La table du maréchal Sieber : une bataille en miniature, deux armées de plomb de part et d'autre d'une colline et d'un moulin."""
    g.table("bois", 0, 0, 1.7, 1.05, .82, tourne=True)
    g.b("vegetal", 0, 0, .82, 1.6, .95, .02)
    for x, f, r, h in ((-.35, -.2, .22, .07), (.3, .22, .26, .09), (.62, -.28, .14, .05)):
        g.t("vegetal", x, f, .838, [(0, r), (h * .5, r * .8), (h, r * .35)], 11)
    g.nappe("terre", [[(-.8, .06, .838), (-.8, .13, .838)], [(-.2, .02, .838), (-.2, .1, .838)], [(.1, -.12, .838), (.12, -.04, .838)], [(.8, -.1, .838), (.8, -.02, .838)]], (0, 0, .005))
    homme = lambda x, f, mat: (g.t("argent", x, f, .84, [(0, .013), (.004, .013), (.008, .005), (.03, .009), (.036, .004), (.045, .007), (.05, .002)], 5), g.b(mat, x + .008, f, .87, .012, .003, .012))
    for i in range(7):
        for j in range(3):
            homme(-.66 + .06 * i, .28 + .055 * j, "rouge"); homme(-.12 + .06 * i, -.4 + .055 * j, "bleu")
    for i in range(4):
        x = -.62 + .09 * i
        for s, x0, mat in ((1, x, "rouge"), (-1, .2 + .09 * i, "bleu")):
            f = -.02 * s + (.18 if s > 0 else -.2)
            g.b("argent", x0, f, .862, .05, .014, .018); g.fil("argent", (x0 - .018, f, .84), (x0 - .018, f, .865), .004, 4); g.fil("argent", (x0 + .018, f, .84), (x0 + .018, f, .865), .004, 4)
            g.t("argent", x0, f, .88, [(0, .008), (.025, .009), (.036, .005), (.045, .002)], 5); g.b(mat, x0 + .02, f, .9, .014, .003, .016)
    g.b("bois", .62, -.28, .885, .06, .06, .1, .006)
    for k in range(4):
        t = math.pi * k / 2 + .5
        g.fil("bois", (.62, -.245, .96), (.62 + .08 * math.cos(t), -.245, .96 + .08 * math.sin(t)), .006, 4)
    for x, f, mat in ((-.72, .42, "rouge"), (.46, -.42, "bleu")):
        g.fil("bois", (x, f, .84), (x, f, 1.02), .004, 4); g.nappe(mat, [[(x, f, .95), (x, f, 1.02)], [(x + .05, f + .01, .95), (x + .05, f + .01, 1.02)], [(x + .1, f, .955), (x + .1, f, 1.015)]], (0, .004, 0))
    g.fil("bois", (-.2, .46, .85), (.75, .42, .85), .008, 5)


def table_a_dessin(g):
    """Une table à dessin inclinée : la coupe d'une bombarde, règle, compas, plume et rouleaux."""
    n = Vector((0, .42, .9))
    pente = lambda x, t, e=0: (x, .38 - .72 * t + e * .42, .82 + .34 * t + e * .9)
    for s in (-1, 1):
        g.fus("bois", [(s * .62, .4, 0), (s * .62, -.3, 1.1)], [(.035, .05)] * 2, 4); g.fus("bois", [(s * .62, -.42, 0), (s * .62, .34, .8)], [(.035, .05)] * 2, 4)
    g.fil("bois", (-.62, 0, .5), (.62, 0, .5), .025, 6)
    g.plaque("bois", [pente(-.75, 0), pente(.75, 0), pente(.75, 1), pente(-.75, 1)], tuple(n), .035, .004)
    g.plaque("bois", [pente(-.75, 0, .035), pente(.75, 0, .035), pente(.75, .04, .035), pente(-.75, .04, .035)], tuple(n), .03, .003)
    g.plaque("papier", [pente(-.6, .1, .036), pente(.5, .1, .036), pente(.5, .94, .036), pente(-.6, .94, .036)], tuple(n), .003, .0008)
    trait = lambda pts, r=.004: g.tube("noir", [pente(x, t, .04) for x, t in pts], r, 3)
    trait([(-.5, .62), (-.44, .7), (-.1, .7), (-.08, .66), (.36, .64), (.4, .67), (.4, .43), (.36, .46), (-.08, .44), (-.1, .4), (-.44, .4), (-.5, .48), (-.5, .62)])
    trait([(-.4, .57), (.4, .57)], .003); trait([(-.4, .53), (.4, .53)], .003); trait([(-.4, .57), (-.4, .53)], .003)
    for x in (-.5, -.1, .4):
        trait([(x, .26), (x, .36)], .002)
    trait([(-.5, .28), (.4, .28)], .002)
    for k in range(4):
        trait([(-.5, .86 - .03 * k), (-.2 - .04 * k, .86 - .03 * k)], .002)
    p, q = pente(.58, .2, .04), pente(.7, .5, .04)
    g.fil("laiton", p, (.62, .02, 1.16), .007, 4); g.fil("laiton", q, (.62, .02, 1.16), .007, 4); g.t("laiton", .62, .02, 1.15, [(0, .014), (.03, .01)], 6)
    g.plaque("bois", [pente(-.3, .12, .04), pente(.45, .17, .04), pente(.45, .21, .04), pente(-.3, .16, .04)], tuple(n), .008, .002)
    g.t("cuir", -.98, .1, 0, [(0, .13), (.4, .15), (.4, .135), (.3, .13)], 10)
    for k in range(6):
        t = 1.05 * k
        g.fil("papier", (-.98 + .05 * math.cos(t), .1 + .05 * math.sin(t), .04), (-.98 + .1 * math.cos(t), .1 + .1 * math.sin(t), .62 + .05 * (k % 3)), .024, 7)
    g.b("fer", .66, -.32, 1.16, .05, .05, .07, .008)


def corne_a_soufflet(g):
    """L'embouchure de la grande corne : le pavillon qui sort par le mur, ses cercles de bronze et le soufflet à bascule qui la fait sonner."""
    g.fus("ivoire", [(-1.5, 0, 1.75), (-.9, 0, 1.62), (-.3, .02, 1.4), (.15, .04, 1.2), (.42, .05, 1.08)], [(.34, .34), (.26, .26), (.17, .17), (.09, .09), (.05, .05)], 12)
    for x, z, r in ((-1.2, 1.69, .33), (-.6, 1.52, .235), (0, 1.27, .14)):
        g.t("bronze", x, .01, z, [(-.05, r), (-.03, r + .02), (.03, r + .01), (.05, r - .015)], 14, "x")
    for x, z in ((-1.2, 1.36), (-.3, 1.24)):
        for d in (-1, 1):
            g.fus("bois", [(x, d * .42, 0), (x, d * .16, z)], [(.05, .05)] * 2, 4)
        g.b("bois", x, 0, z - .08, .12, .5, .1, .01)
    g.tube("bronze", [(.4, .05, 1.09), (.55, .05, 1.0), (.62, .05, .82)], .045, 8)
    g.b("bois", .95, .05, .3, 1.1, .62, .06, .01); g.pieds("bois", .95, .05, .96, .5, .3, .09)
    for k in range(5):
        r = .27 + .05 * (k % 2)
        z = .36 + .07 * k
        g.b("cuir", .95, .05, z, 1.62 * r + .1, 2 * r, .072, .06)
    g.b("bois", .95, .05, .7, 1.06, .6, .05, .01); g.b("fer", .95, .05, .75, .3, .3, .12, .02)
    g.fil("bois", (.35, -.36, 1.3), (1.62, -.36, 1.05), .03, 6); g.b("bois", .95, -.38, 0, .1, .1, 1.24, .01); g.fil("fer", (.55, -.34, 1.26), (.6, .0, .74), .012, 4)


# la forteresse de Roche Noire

def cheminee_monumentale(g):
    """L'immense cheminée du Grand Hall, vide et éteinte : des piédroits à colonnes, un manteau à l'écu au cerf fendu, des cendres froides."""
    g.b("granit", 0, -.45, 0, 4.6, .3, 2.6); g.b("ardoise", 0, 0, 0, 5, 1.3, .12, .02)
    for s in (-1, 1):
        g.b("granit", s * 2, -.1, .12, .7, 1, 2.05, .03)
        g.b("ardoise", s * 1.98, .44, .12, .5, .34, .26, .03)
        g.t("ardoise", s * 1.98, .44, .38, [(0, .17), (.05, .19), (.1, .14), (1.4, .125), (1.45, .18), (1.52, .15), (1.6, .22)], 12)
        g.b("ardoise", s * 1.98, .42, 1.96, .54, .42, .22, .04)
        for k in range(5):
            g.b("ardoise" if k % 2 else "granit", s * 1.655, .1, .12 + .41 * k, .05, .62 if k % 2 else .5, .39, .01)
    g.b("ardoise", 0, .08, 2.16, 4.7, 1.12, .34, .03); g.b("granit", 0, .1, 2.5, 4.9, 1.2, .14, .04)
    bas, haut = 2.64, 4.5
    coque(g.m["granit"], [[P(sx * l, f, z) for sx, f in ((-1, -.6), (1, -.6), (1, a), (-1, a))] for z, l, a in ((bas, 2.15, .52), (3.4, 1.75, .2), (haut, 1.45, .0))], "granit")
    g.b("ardoise", 0, -.25, haut, 3.1, .7, .14, .04)
    # l'écu fendu au cerf blanc sur la hotte
    incline = lambda x, z, e=0: (x, .53 - (z - bas) * .4 + e, z)
    g.plaque("argent", [incline(x, z) for x, z in ((-.62, 4.0), (.62, 4.0), (.62, 3.3), (.42, 2.95), (0, 2.7), (-.42, 2.95), (-.62, 3.3))], (0, 1, .4), .05, .01)
    g.plaque("nuit", [incline(x, z, .05) for x, z in ((-.55, 3.94), (.55, 3.94), (.55, 3.32), (.37, 3.0), (0, 2.78), (-.37, 3.0), (-.55, 3.32))], (0, 1, .4), .03, .005)
    k = .5
    g.plaque("argent", [incline(u * k, 3.42 + v * k, .085) for u, v in g.D["CERF"]], (0, 1, .4), .025, .003)
    for branche in g.D["BOIS_DU_CERF"]:
        g.tube("argent", [incline(u * k, 3.42 + v * k, .1) for u, v in branche], .014, 4)
    g.tube("ardoise", [incline(-.5, 3.2, .1), incline(-.1, 3.5, .115), incline(.05, 3.42, .115), incline(.52, 3.8, .1)], .014, 3)
    for s in (-1, 1):
        g.ramure("argent", s * 1.2, .2, 2.72, .62, .2)
        # les chenets et leur tas de cendre froide
        g.b("fer", s * .55, .3, .12, .07, .07, .5, .01); g.t("fer", s * .55, .3, .6, [(0, .04), (.05, .07), (.11, .03)], 8); g.b("fer", s * .55, 0, .2, .05, .66, .05); g.b("fer", s * .55, .32, .12, .26, .05, .05)
    g.t("cendre", .1, .02, .12, [(0, .62), (.05, .5), (.1, .2)], 14)
    for x, f, l, d in ((-.2, .06, .5, .3), (.35, -.05, .4, -.5), (.1, .18, .3, 1.2)):
        g.fus("brun", [(x - l / 2 * math.cos(d), f - l / 2 * math.sin(d), .2), (x + l / 2 * math.cos(d), f + l / 2 * math.sin(d), .23)], [(.05, .05), (.03, .03)], 6)


def queue(t):
    """Le bord d'une bannière à queue d'aronde : ce qu'il remonte à la part `t` de sa largeur."""
    return .42 * (1 - abs(2 * t - 1))


def banniere_d_altdorf(g):
    """Une haute bannière mi-partie de rouge et de bleu, frangée d'or, son lion couronné réduit à la couronne et au griffon."""
    g.fil("bois", (-.78, .02, 3.42), (.78, .02, 3.42), .03, 8)
    for s in (-1, 1):
        g.t("or", s * .78, .02, 3.42, [(-.05, .03), (0, .055), (.05, .03)], 8, "x")
        g.tube("or", [(s * .5, .02, 3.45), (0, -.04, 3.66)], .008, 4)
    for x0, x1, mat in ((-.68, 0, "rouge"), (0, .68, "bleu")):
        g.drape(mat, x0, x1, .0, 3.4, .5, .03, 3, .014, 4, lambda t, d=x0: queue(t / 2 + (.5 if d == 0 else 0)))
    for s in (-1, 1):
        g.b("or", s * .66, .035, .56, .05, .012, 2.86)
    # une couronne et un écu d'or au milieu
    couronne = ((-1, -.5), (1, -.5), (1.12, .55), (.55, .05), (0, .75), (-.55, .05), (-1.12, .55))
    g.signe("or", couronne, 0, .035, 2.7, .22, .014)
    g.signe("or", g.D["COMETE"][0], 0, .035, 1.95, .42, .014)


def bannieres_arrachees(g):
    """Les bannières argent et bleues des Jungfreud, arrachées et jetées en tas, leurs hampes brisées, l'écu au cerf fendu."""
    tas = lambda mat, c, l, p, h, d: g.nappe(mat, [[(c[0] + l * (i / 5 - .5) * math.cos(d) - p * (j / 6 - .5) * math.sin(d), c[1] + l * (i / 5 - .5) * math.sin(d) + p * (j / 6 - .5) * math.cos(d),
                                             max(.004, h * math.sin(math.pi * i / 5) * math.sin(math.pi * j / 6) * (1.15 if (i + j) % 2 else .75))) for j in range(7)] for i in range(6)], (0, 0, .014))
    tas("nuit", (-.3, 0), 1.6, 1.0, .34, .2); tas("argent", (.45, .1), 1.2, .8, .26, -.5); tas("nuit", (.2, -.2), 1.0, .7, .46, .9); tas("ecru", (-.5, .28), .7, .4, .16, -.2)
    for p, q, r in (((-1.05, .3, .04), (.35, -.25, .5), .024), ((.4, -.24, .52), (.62, -.3, .42), .02), ((-.4, -.5, .04), (1.0, .2, .36), .024), ((.2, .5, .03), (1.05, .42, .03), .024)):
        g.fil("bois", p, q, r, 7)
    g.t("argent", -1.05, .3, .04, [(-.05, .01), (0, .04), (.09, .004)], 6, "x")
    c = lambda x, z, e=0: (-.35 + x, .42 + e - z * .3, .32 + z)
    for bout, dx in ((((-.34, .3), (.02, .32), (-.06, .1), (.03, -.02), (-.05, -.18), (0, -.42), (-.22, -.26), (-.34, 0)), 0), (((.06, .3), (.34, .3), (.34, 0), (.22, -.26), (.04, -.4), (0, -.18), (.08, -.02), (-.01, .1)), .05)):
        g.plaque("nuit", [c(x + dx, z) for x, z in bout], (0, 1, .3), .03, .004)
    g.plaque("argent", [c(u * .28, v * .28 - .02, .034) for u, v in g.D["CERF"]], (0, 1, .3), .012, .002)
    for branche in g.D["BOIS_DU_CERF"]:
        g.tube("argent", [c(u * .28, v * .28 - .02, .042) for u, v in branche], .009, 4)


def trone_ducal(g):
    """Le trône ducal sur ses deux degrés : dossier d'ardoise au cerf d'argent, deux bois de cerf pour cimier, le manteau d'Altdorf jeté dessus."""
    g.b("ardoise", 0, 0, 0, 2.4, 1.9, .18, .03); g.b("ardoise", 0, -.2, .18, 1.8, 1.4, .18, .03)
    z = .36
    g.b("bois", 0, -.3, z, .96, .8, .42, .03); g.b("rouge", 0, -.26, z + .42, .8, .68, .08, .03)
    for s in (-1, 1):
        g.b("bois", s * .46, -.3, z, .14, .84, .74, .02); g.b("bois", s * .46, -.26, z + .7, .17, .9, .07, .02)
        g.t("argent", s * .46, .16, z + .74, [(-.05, .05), (0, .075), (.05, .05)], 9, "f")
        g.b("bois", s * .46, -.665, z, .15, .15, 2.05, .02); g.t("argent", s * .46, -.66, z + 2.05, [(0, .05), (.06, .08), (.13, .05), (.2, .01)], 8)
        g.b("bois", s * .46, .08, z - .0, .16, .1, .1, .02)
    g.b("bois", 0, -.68, z + .42, .8, .1, 1.55); g.plaque("bois", [(-.42, -.73, z + 1.95), (.42, -.73, z + 1.95), (.28, -.73, z + 2.2), (0, -.73, z + 2.42), (-.28, -.73, z + 2.2)], (0, 1, 0), .1, .01)
    g.b("nuit", 0, -.625, z + .55, .64, .02, 1.3, .004); g.cerf("argent", 0, -.612, z + 1.2, .5, .025)
    g.ramure("ivoire", 0, -.66, z + 2.3, .85, .15)
    # le manteau rouge jeté sur l'accoudoir, son galon d'or
    g.nappe("rouge", [[(.36, -.5, z + .55), (.36, .0, z + .54)], [(.4, -.54, z + .81), (.4, .04, z + .8)], [(.55, -.54, z + .8), (.55, .06, z + .79)], [(.6, -.56, z + .4), (.61, .1, z + .36)], [(.66, -.5, z + .04), (.7, .14, z - .08)]], (.018, 0, .012))
    g.nappe("or", [[(.69, .09, z - .06), (.71, .17, z - .08)], [(.63, .05, z + .38), (.64, .12, z + .36)]], (.012, 0, 0))


def table_de_siege(g):
    """La table de guerre : Ubersreik en relief, son fleuve, son pont, ses murs, Roche Noire en ardoise, et les drapeaux des deux garnisons."""
    g.table("bois", 0, 0, 3.0, 1.8, .86, .07, .13, True)
    g.b("papier", 0, 0, .86, 2.8, 1.62, .012)
    z = .872
    for x, f, r, h in ((-1.15, -.55, .24, .05), (1.1, -.5, .3, .07), (-1.1, .5, .22, .04), (1.2, .55, .2, .05)):
        g.t("vegetal", x, f, z - .002, [(0, r), (h, r * .5)], 10)
    g.nappe("email", [[(-.12 + .1 * math.sin(2.2 * v), v, z), (.14 + .1 * math.sin(2.2 * v), v, z)] for v in (-.8, -.4, 0, .4, .8)], (0, 0, .006))
    for k in range(3):
        g.b("ardoise", -.13 + .14 * k, .02, z, .03, .1, .05)
    g.b("ardoise", .01, .02, z + .04, .5, .08, .02)
    mur = [(1.0 * math.cos(t) * (1 + .06 * math.sin(3 * t)), .68 * math.sin(t)) for t in (2 * math.pi * k / 18 for k in range(18))]
    for k, ((x, f), (u, v)) in enumerate(zip(mur, mur[1:] + mur[:1])):
        g.plaque("ardoise", [(x, f, z), (u, v, z), (u, v, z + .06), (x, f, z + .06)], (f - v, u - x, 0), .02, .002)
        if k % 2:
            g.t("ardoise", x, f, z, [(0, .035), (.1, .035), (.15, .004)], 7)
    # les quartiers en pâtés de maisons
    for k in range(34):
        t, q = 2.4 * k, .16 + .13 * math.sqrt(k)
        x, f = q * 1.15 * math.cos(t), q * .72 * math.sin(t)
        if abs(x - .02) < .2 or (x < -.36 and f < -.12) or (.45 < x < .75 and -.35 < f < -.05):
            continue
        l, p, h = g.a.uniform(.05, .1), g.a.uniform(.04, .07), g.a.uniform(.03, .05)
        g.b("terre", x, f, z, l, p, h * .5)
        coque(g.m["terre"], [[P(x + s * l / 2, f - p / 2, z + h * .5), P(x + s * l / 2, f + p / 2, z + h * .5), P(x + s * l / 2, f, z + h)] for s in (-1, 1)], "terre")
    g.b("ardoise", -.56, -.3, z, .24, .16, .16, .02); g.b("ardoise", -.56, -.3, z + .16, .14, .1, .14, .01)
    for s, d in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        g.t("ardoise", -.56 + s * .12, -.3 + d * .08, z, [(0, .03), (.24, .03), (.33, .003)], 7)
    g.t("ardoise", .6, -.2, z, [(0, .05), (.3, .042), (.32, .06), (.36, .06), (.4, .004)], 8)
    for x, f, mat in ((-.56, -.05, "rouge"), (-.3, -.3, "rouge"), (-.7, .3, "rouge"), (.35, .4, "rouge"), (.6, -.05, "bleu"), (.72, -.3, "bleu"), (-1.15, -.55, "bleu")):
        g.fil("bois", (x, f, z), (x, f, z + .3), .006, 4); g.plaque(mat, [(x, f, z + .3), (x + .12, f, z + .255), (x, f, z + .21)], (0, 1, 0), .006, .001)
    g.fil("bois", (.5, .72, z + .01), (1.35, .3, z + .01), .009, 5)


def carte_au_mur(g):
    """Une grande carte peinte de la ville et de ses alentours dans son cadre, piquée d'épingles rouges."""
    z0, z1, f = 1.0, 2.3, -.07
    g.b("papier", 0, f, z0, 1.9, .02, z1 - z0)
    for s in (-1, 1):
        g.b("bois", s * .98, f + .01, z0 - .08, .08, .07, z1 - z0 + .16, .01); g.b("bois", 0, f + .01, (z0 - .08) if s < 0 else z1, 1.88, .066, .08, .01)
    au = lambda x, z, d=.012: (x, f + d, 1.65 + z)
    plan = lambda pts, mat, e=.003, d=.01: g.plaque(mat, [au(x, z, d) for x, z in pts], (0, 1, 0), e, .0006)
    trait = lambda pts, r=.0035, mat="noir": g.tube(mat, [au(x, z) for x, z in pts], r, 4)
    cours = lambda z: .06 * math.sin(4.2 * z + .6) + .035 * math.sin(9 * z)
    # la rivière et ses rives, ses deux îles
    zs = [-.645 + 1.29 * k / 22 for k in range(23)]; large = lambda z: .055 + .02 * math.sin(6 * z + 1)
    plan([(cours(z) - large(z), z) for z in zs] + [(cours(z) + large(z), z) for z in reversed(zs)], "email")
    for c in (-1, 1): trait([(cours(z) + c * large(z), z) for z in zs], .003)
    for z, l in ((.16, .06), (-.13, .045)): plan([(cours(z) + .018 * math.cos(t), z + l * math.sin(t)) for t in (2 * math.pi * k / 10 for k in range(10))], "papier", .004)
    # l'enceinte, ses tours, ses portes, et les îlots de maisons entre ses rues
    mur = lambda t: (.4 * (1 + .07 * math.sin(3 * t + 1)) * math.cos(t), .37 * (1 + .06 * math.sin(2 * t)) * math.sin(t))
    trait([mur(2 * math.pi * k / 40) for k in range(41)], .0065)
    for k in range(14):
        x, z = mur(2 * math.pi * k / 14); plan([(x + .017 * math.cos(t), z + .017 * math.sin(t)) for t in (2 * math.pi * i / 8 for i in range(8))], "noir", .006)
    for i in range(-8, 9):
        for j in range(-8, 9):
            x, z = .046 * i + .012 * math.sin(3 * j), .043 * j + .01 * math.sin(2 * i)
            if (x / .36) ** 2 + (z / .33) ** 2 > .86 or abs(x - cours(z)) < large(z) + .024 or i % 4 == 1 and j % 3 == 0: continue
            u, v, w = g.a.uniform(.011, .018), g.a.uniform(.009, .015), g.a.uniform(-.5, .5)
            plan([(x + a * math.cos(w) - b * math.sin(w), z + a * math.sin(w) + b * math.cos(w)) for a, b in ((-u, -v), (u, -v), (u, v), (-u, v))], ("rouge", "bois", "rouge", "noir")[g.a.randrange(4)], .003)
    # les routes, les bois, les collines, les champs
    for pts in (((-.94, .12), (-.8, .07), (-.62, .09), (-.41, .02)), ((.41, .06), (.58, .1), (.72, .06), (.94, .17)), ((.27, -.29), (.38, -.42), (.52, -.47), (.62, -.64)), ((-.25, .31), (-.36, .45), (-.34, .64))): trait(pts, .0045, "bois")
    for x, z, n in ((-.72, .42, 15), (.7, .43, 17), (.76, -.33, 12), (-.66, -.3, 9)):
        for k in range(n):
            t, r = 2.4 * k, .034 * math.sqrt(k); a, b = x + 1.35 * r * math.cos(t), z + r * math.sin(t)
            trait([(a, b - .028), (a, b)], .0025); plan([(a - .015, b - .008), (a + .015, b - .008), (a + .009, b + .012), (a, b + .026), (a - .009, b + .012)], "vegetal", .004)
    for x, z in ((-.82, -.02), (-.7, -.05), (.58, -.1), (.7, -.07), (.86, .0)): trait([(x + .055 * math.cos(t), z + .04 * math.sin(t)) for t in (math.pi * k / 7 for k in range(8))], .003)
    # la rose des vents, le cartouche et l'échelle
    for k in range(8):
        t, l = 2 * math.pi * k / 8, (.085, .045)[k % 2]; c, d = math.cos(t), math.sin(t)
        plan([(.8 + l * c, -.53 + l * d), (.8 - .013 * d, -.53 + .013 * c), (.8 + .013 * d, -.53 - .013 * c)], ("rouge", "noir")[k % 2], .003 + .001 * (k % 2))
    trait([(-.93, -.62), (-.45, -.62), (-.45, -.47), (-.93, -.47), (-.93, -.62)], .004)
    for z, l in ((-.51, .36), (-.54, .3), (-.57, .4)): trait([(-.69 - l / 2 + l * k / 24, z + .007 * math.sin(k * 2.3)) for k in range(25)], .0025)
    trait([(-.94, -.64), (.94, -.64), (.94, .64), (-.94, .64), (-.94, -.64)], .003)
    for x, z in ((-.24, .16), (-.12, -.12), (.2, .2), (.24, -.1), (-.6, .06), (.6, .12)):
        g.t("rouge", x, f + .012, 1.65 + z, [(0, .003), (.018, .003), (.02, .01), (.03, .012), (.036, .006)], 9, "f")


def trophee_de_cerf(g):
    """Un massacre de cerf à douze cors sur son écu de bois."""
    g.plaque("bois", [(x, -.4, z) for x, z in ((-.24, 1.92), (.24, 1.92), (.26, 1.6), (.16, 1.34), (0, 1.2), (-.16, 1.34), (-.26, 1.6))], (0, 1, 0), .05, .01)
    g.tete_de_cerf(0, -.35, 1.72, .62)


def malles_et_draps(g):
    """Des meubles sous leurs draps, une malle sanglée, un cadre retourné contre elle : ce qu'une famille chassée a laissé."""
    def housse(x, f, lx, lf, profil, plis=13):
        """Un drap sur un meuble : des anneaux de la tête au sol, ses plis en gouttières qui s'ouvrent vers le bas."""
        anneaux, n, s = [], plis * 6, g.a.uniform(0, 6)
        for z, k, creux in profil:
            rang = []
            for t in (2 * math.pi * j / n for j in range(n)):
                c, d = math.cos(t), math.sin(t); r = (abs(c) ** 5 + abs(d) ** 5) ** -.2
                o = 1 + creux * (.6 * math.sin(plis * t + s + .5 * math.sin(3 * t)) + .4 * math.sin(2 * plis * t + 2 * s)) - creux * .4
                rang.append(P(x + lx / 2 * k * r * c * o, f + lf / 2 * k * r * d * o, z + (.012 * math.sin(4 * t + s) if z else 0)))
            anneaux.append(rang)
        coque(g.m["drap"], anneaux, "drap")
    housse(-.75, -.1, .82, .8, ((0, 1.04, .13), (.12, 1, .1), (.35, .96, .06), (.58, .93, .02), (.64, .9, .006), (.665, .8, 0), (.668, .3, 0)))
    housse(-.75, -.4, .8, .3, ((.6, 1, .06), (.85, .97, .04), (1.05, .95, .015), (1.11, .88, 0), (1.12, .4, 0)))
    housse(.3, -.3, .9, .5, ((0, 1.05, .12), (.15, 1, .09), (.7, .96, .06), (1.25, .94, .03), (1.54, .92, .008), (1.6, .84, 0), (1.615, .3, 0)))
    g.coffre(.55, .32, 0, .9, .5, .5)
    for s in (-.24, .24):
        g.nappe("cuir", [[(.55 + s - .03, .58, .02), (.55 + s + .03, .58, .02)], [(.55 + s - .03, .585, .33), (.55 + s + .03, .585, .33)], [(.55 + s - .03, .5, .47), (.55 + s + .03, .5, .47)], [(.55 + s - .03, .32, .515), (.55 + s + .03, .32, .515)]], (0, .01, .006))
    cadre = lambda x, z: (-.55 + x, .46 - z * .18, .02 + z)
    for (a, b), (c, d) in (((-.34, 0), (.34, .07)), ((-.34, .78), (.34, .85)), ((-.34, .07), (-.27, .78)), ((.27, .07), (.34, .78))):
        g.plaque("or", [cadre(a, b), cadre(c, b), cadre(c, d), cadre(a, d)], (0, 1, .18), .035, .005)
    g.plaque("bois", [cadre(-.28, .06), cadre(.28, .06), cadre(.28, .79), cadre(-.28, .79)], (0, 1, .18), .015, .002)


def coffre_des_taxes(g):
    """Les taxes du duché, qui s'entassent : un grand coffre bardé de fer ouvert sur l'or, des sacs scellés, le registre et la balance."""
    lx, lf, h = 1.3, .7, .56
    x0 = -.25
    for s in (-1, 1):
        g.b("bois", x0 + s * (lx / 2 - .03), -.1, 0, .06, lf - .12, h); g.b("bois", x0, -.1 + s * (lf / 2 - .03), 0, lx, .06, h)
    g.b("bois", x0, -.1, .01, lx - .12, lf - .12, .05)
    for s in (-.42, -.14, .14, .42):
        g.b("fer", x0 + s * lx, -.1 + lf / 2 + .005, 0, .07, .014, h); g.plaque("fer", [(x0 + s * lx - .035, -.47, h + .02), (x0 + s * lx + .035, -.47, h + .02), (x0 + s * lx + .035, -.62, h + .62), (x0 + s * lx - .035, -.62, h + .62)], (0, 1, .25), .06, .004)
    for z in (.02, h - .08):
        g.b("fer", x0, -.1 + lf / 2 + .008, z, lx + .02, .014, .07)
    g.plaque("bois", [(x0 - lx / 2, -.46, h), (x0 + lx / 2, -.46, h), (x0 + lx / 2, -.62, h + .64), (x0 - lx / 2, -.62, h + .64)], (0, 1, .25), .05, .006)
    g.b("fer", x0, .275, h - .24, .16, .03, .2, .01)
    g.nappe("or", [[(x0 + .58 * (2 * j / 6 - 1), -.1 + .29 * (2 * i / 4 - 1), h - .12 + .16 * math.sin(math.pi * i / 4) * math.sin(math.pi * j / 6)) for j in range(7)] for i in range(5)], (0, 0, -.06))
    piece = [(0, .022), (.007, .022)]
    for _ in range(46):
        t, q = g.a.uniform(0, 6.28), math.sqrt(g.a.random())
        g.t("or", x0 + .5 * q * math.cos(t), -.1 + .24 * q * math.sin(t), h + .045 - .13 * q * q + g.a.uniform(-.01, .012), piece, 6)
    for x, f, r, k in ((.62, .1, .19, .46), (.66, -.3, .17, .42), (.86, -.1, .16, .4), (-1.05, .1, .15, .38)):
        g.sac("jute", x, f, 0, r, k); g.t("fer", x, f, k * .76, [(0, r * .32), (.02, r * .32)], 8)
    for x, f in ((.3, .4), (.36, .44), (.42, .38), (.48, .46), (.36, .36)):
        g.t("or", x, f, 0, piece, 7)
    # le registre sur un tabouret, la balance à côté
    g.t("bois", -.95, .42, .5, [(0, .2), (.04, .2)], 10)
    for k in range(3):
        t = 2.1 * k + .3
        g.fil("bois", (-.95 + .1 * math.cos(t), .42 + .1 * math.sin(t), .5), (-.95 + .18 * math.cos(t), .42 + .18 * math.sin(t), 0), .02, 5)
    for s in (-1, 1):
        g.nappe("papier", [[(-1.0, .3, .56), (-1.0, .5, .56)], [(-1.0 + s * .06, .3, .585), (-1.0 + s * .06, .5, .585)], [(-1.0 + s * .14, .3, .56), (-1.0 + s * .14, .5, .56)]], (0, 0, .008))
    g.t("laiton", -.8, .5, .54, [(0, .03), (.01, .008), (.2, .006), (.21, .01)], 7); g.fil("laiton", (-.88, .5, .73), (-.72, .5, .75), .004, 4)
    for x, z in ((-.88, .73), (-.72, .75)):
        g.t("laiton", x, .5, z - .11, [(0, .01), (.012, .034)], 8); g.fil("laiton", (x, .5, z), (x, .5, z - .1), .002, 3)


def lit_de_dispensaire(g):
    """Un lit d'hôpital étroit, son drap rabattu taché, sa table de chevet, ses bandes et sa cuvette."""
    g.pieds("bois", -.15, 0, .86, 1.86, .4, .07); g.b("bois", -.15, 0, .3, .92, 1.94, .1, .01); g.b("bois", -.15, -.98, .3, .92, .05, .6, .01)
    g.b("drap", -.15, 0, .4, .88, 1.88, .14, .05); g.b("ecru", -.15, -.72, .54, .6, .34, .1, .06)
    g.nappe("drap", [[(-.15 + .47 * (2 * j / 6 - 1), f, .56 + .03 * math.sin(3 * j + 4 * f) - (.18 if j in (0, 6) else 0)) for j in range(7)] for f in (-.35, 0, .4, .8, .93)], (0, 0, .02))
    g.nappe("ecru", [[(-.15 + .46 * (2 * j / 6 - 1), f, .59 + .02 * math.sin(3 * j) - (.16 if j in (0, 6) else 0)) for j in range(7)] for f in (-.46, -.3, -.16)], (0, 0, .02))
    g.t("sang", -.05, .3, .6, [(0, .1), (.012, .07)], 9); g.t("sang", .08, .12, .6, [(0, .05), (.012, .03)], 7)
    g.b("bois", .58, -.7, 0, .42, .42, .66, .01); g.b("bois", .58, -.7, .66, .48, .48, .03, .006)
    g.t("verre", .48, -.8, .69, [(0, .04), (.1, .045), (.13, .016), (.17, .018)], 8); g.t("verre", .56, -.84, .69, [(0, .03), (.08, .034), (.1, .012), (.13, .014)], 8)
    for x, f, z in ((.66, -.62, .69), (.7, -.7, .69), (.67, -.66, .745)):
        g.t("ecru", x, f, z, [(0, .035), (.055, .035)], 9)
    g.t("terre", .58, -.2, 0, [(0, .12), (.03, .16), (.1, .2), (.1, .185), (.04, .14)], 12); g.t("sang", .58, -.2, .05, [(0, .15), (.006, .15)], 10)


def table_de_chirurgien(g):
    """La table du chirurgien d'armée : ses sangles, sa scie, ses couteaux rangés, sa cuvette et un seau."""
    g.table("bois", 0, -.05, 1.9, .72, .84, .06, .1)
    g.nappe("drap", [[(x, f, .902 if abs(f + .05) < .37 else .7) for f in (-.44, -.4, -.2, .1, .3, .34)] for x in (-.9, -.5, -.1, .3)], (0, 0, .008))
    g.b("drap", -.76, -.05, .905, .26, .4, .08, .04)
    g.t("sang", -.2, 0, .908, [(0, .16), (.006, .12)], 10); g.t("sang", .1, -.12, .908, [(0, .07), (.006, .05)], 8)
    for x in (-.45, .2):
        g.nappe("cuir", [[(x - .03, .345, .62), (x + .03, .345, .62)], [(x - .03, .34, .9), (x + .03, .34, .9)], [(x - .03, .2, .925), (x + .03, .2, .925)], [(x - .03, -.05, .925), (x + .03, -.05, .925)]], (0, .01, .008))
        g.b("acier", x, .1, .925, .08, .05, .014)
    g.b("cuir", .62, .04, .84, .46, .46, .012)
    for k, (l, e) in enumerate(((.24, .018), (.2, .016), (.26, .03), (.16, .012))):
        f = .2 - .09 * k
        g.b("acier", .54, f, .854, l, e, .006); g.b("bois", .54 + l / 2 + .05, f, .852, .1, .022, .016)
    g.plaque("acier", [(.46, -.16, .856), (.76, -.16, .856), (.76, -.2, .856), (.46, -.26, .856)], (0, 0, 1), .006, .001); g.tube("bois", [(.76, -.14, .86), (.84, -.14, .86), (.84, -.24, .86), (.76, -.24, .86)], .014, 5)
    g.t("cuivre", .3, -.24, .84, [(0, .08), (.02, .1), (.07, .15), (.07, .14), (.03, .1)], 13)
    for x in (.84, .76):
        g.t("vert", x, .26, .84, [(0, .035), (.1, .038), (.13, .013), (.18, .015)], 8)
    g.t("bois", -.6, .5, 0, [(0, .14), (.28, .17), (.28, .15), (.22, .15)], 11); g.t("sang", -.6, .5, .2, [(0, .15), (.02, .15)], 10)


def pupitre_de_copiste(g):
    """Un pupitre de copiste : le livre enchaîné ouvert, la plume dans l'encrier, un chandelier et le tabouret."""
    g.b("bois", 0, -.2, 0, .8, .5, .06, .01); g.b("bois", 0, -.2, .06, .7, .4, .84); g.b("bois", 0, .012, .16, .56, .02, .6, .008)
    pente = lambda x, t, e=0: (x, .14 - .62 * t + e * .4, .92 + .27 * t + e * .92)
    n = (0, .4, .92)
    coque(g.m["bois"], [[P(s * .42, .12, .9), P(s * .42, -.48, .9), P(s * .42, -.48, 1.17), P(s * .42, .12, .91)] for s in (-1, 1)], "bois")
    g.plaque("bois", [pente(-.45, 0), pente(.45, 0), pente(.45, .05), pente(-.45, .05)], n, .045, .004)
    for s in (-1, 1):
        g.plaque("cuir", [pente(0, .1), pente(s * .32, .1), pente(s * .32, .8), pente(0, .8)], n, .012, .002)
        g.nappe("papier", [[pente(s * x, .12, e), pente(s * x, .78, e)] for x, e in ((.005, .014), (.06, .05), (.18, .04), (.3, .016))], tuple(.008 * c for c in n))
        for k in range(8):
            t = .7 - .07 * k
            g.fil("noir", pente(s * .06, t, .06), pente(s * .26, t, .038), .0022, 3)
    g.b("fer", .4, -.35, 1.12, .03, .03, .04)
    for k in range(9):
        g.tore("fer", "xf"[k % 2], .41 - .012 * k, -.33 + .03 * k, 1.13 - .012 * k - .02 * math.sin(math.pi * k / 8), .018, .004, (7, 3))
    g.b("bois", 0, -.46, 1.17, .86, .14, .03, .006)
    g.t("noir", .28, -.46, 1.2, [(0, .03), (.05, .032), (.06, .018)], 8); g.fus("plume", [(.28, -.46, 1.25), (.34, -.47, 1.4), (.44, -.48, 1.52)], [(.004, .004), (.024, .008), (.004, .004)], 5)
    g.bougie(-.3, -.46, 1.2, .16, .02)
    g.t("bois", 0, .5, .48, [(0, .19), (.045, .19)], 12)
    for k in range(4):
        t = math.pi / 4 + k * math.pi / 2
        g.fil("bois", (.11 * math.cos(t), .5 + .11 * math.sin(t), .48), (.17 * math.cos(t), .5 + .17 * math.sin(t), 0), .02, 5)


def grande_bibliotheque(g):
    """Une bibliothèque de chêne à cinq rayons pleins, ses livres de cuir, ses rouleaux, un globe de poche, et son échelle."""
    l, h = 2.4, 3.1
    g.b("bois", 0, -.2, 0, l, .5, .16, .02); g.b("bois", 0, -.42, .16, l, .04, h - .3)
    for x in (-l / 2 + .04, 0, l / 2 - .04):
        g.b("bois", x, -.2, .16, .07, .44, h - .3)
    g.b("bois", 0, -.18, h - .14, l + .06, .52, .08, .02); g.b("bois", 0, -.18, h - .06, l + .16, .58, .06, .03)
    for r in range(5):
        z = .16 + .56 * r
        g.b("bois", 0, -.2, z, l - .08, .42, .04)
        for cote in (-1, 1):
            x, fin = (-l / 2 + .1, -.05) if cote < 0 else (.05, l / 2 - .1)
            if (r, cote) == (2, 1):
                for i in range(5):
                    for j in range(3 - i // 2 % 2):
                        g.fil("papier", (.14 + .1 * i, -.38, z + .09 + .09 * j), (.14 + .1 * i, -.02, z + .09 + .09 * j), .04, 6)
                x = .72
            while x < fin:
                e, k = g.a.uniform(.045, .1), g.a.uniform(.28, .44)
                if x + e > fin:
                    break
                if g.a.random() < .08:
                    x += g.a.uniform(.08, .16); continue
                mat = g.a.choice(("cuir", "cuir", "rouge", "bleu", "jade", "bois"))
                g.b(mat, x + e / 2, -.19 + g.a.uniform(-.015, .015), z + .04, e - .004, .27, k)
                x += e
    for s in (-1, 1):
        g.fil("bois", (.6 + s * .2, .34, 0), (.6 + s * .18, .06, 2.7), .028, 6)
    for k in range(8):
        t = (k + .7) / 8.4
        g.fil("bois", (.41, .34 - .28 * t, 2.7 * t), (.79, .34 - .28 * t, 2.7 * t), .018, 5)
    g.fil("fer", (-1.1, .07, 2.62), (1.1, .07, 2.62), .016, 6)


def globe_celeste(g):
    """Un grand globe céleste : ses étoiles et leurs figures d'or, son méridien et son anneau de laiton, sur un socle de bois."""
    c, r = 1.12, .56
    g.t("bois", 0, 0, 0, [(0, .42), (.06, .44), (.1, .36), (.14, .12), (.22, .09), (.3, .14), (.36, .08), (.42, .1)], 14)
    for k in range(4):
        t = math.pi / 4 + k * math.pi / 2
        g.tube("bois", [(.08 * math.cos(t), .08 * math.sin(t), .4), (.42 * math.cos(t), .42 * math.sin(t), .56), (.66 * math.cos(t), .66 * math.sin(t), .84), (.68 * math.cos(t), .68 * math.sin(t), 1.08)], .03, 6)
    g.t("nuit", 0, 0, c, [(-r * math.cos(math.pi * k / 12), r * math.sin(math.pi * k / 12)) for k in range(1, 12)], 22)
    tour(g.m["bois"], [(0, .6), (0, .74), (.05, .74), (.05, .6)], "z", (0, 0, 1.09), 24, "bois", ferme=True)
    g.tore("laiton", "f", 0, 0, c, .63, .022, (28, 5)); g.fil("laiton", (0, 0, c - .64), (0, 0, c + .68), .018, 6); g.t("laiton", 0, 0, c + .64, [(0, .03), (.03, .05), (.07, .02)], 8)
    s = lambda u, v, q=r + .004: (q * math.cos(v) * math.cos(u), q * math.cos(v) * math.sin(u), c + q * math.sin(v))
    for figure in (((.2, .5), (.5, .62), (.8, .5), (1.05, .3), (.8, .2), (.55, .3), (.8, .5)), ((1.5, .1), (1.75, .35), (2.0, .1), (2.3, .3), (2.5, .02)), ((1.2, -.5), (1.5, -.3), (1.9, -.35), (1.8, -.6), (1.4, -.7), (1.2, -.5)),
                   ((.2, -.2), (.5, -.35), (.8, -.15), (.6, .05)), ((2.6, .6), (2.9, .4), (3.2, .55), (3.0, .8)), ((3.6, .1), (3.9, .3), (4.3, .2), (4.5, -.1)), ((4.9, .5), (5.2, .3), (5.6, .5)), ((5.0, -.3), (5.4, -.5), (5.9, -.3))):
        pts = [s(*q) for q in figure]
        g.tube("or", pts, .004, 3)
        for p in pts:
            x, f, z = p
            g.t("or", x, f, z - .011, [(0, .006), (.011, .013), (.022, .006)], 5)
    for _ in range(26):
        x, f, z = s(g.a.uniform(0, 6.28), g.a.uniform(-1, 1.1)); g.t("or", x, f, z - .006, [(0, .003), (.006, .007), (.012, .003)], 4)


def lunette_astronomique(g):
    """Une longue lunette de laiton gainée de cuir sur son trépied."""
    for k in range(3):
        t = 2 * math.pi * k / 3 + .5
        g.fus("bois", [(.6 * math.cos(t), .6 * math.sin(t), 0), (.32 * math.cos(t), .32 * math.sin(t), .62), (.05 * math.cos(t), .05 * math.sin(t), 1.22)], [(.03, .03), (.028, .028), (.034, .034)], 6)
        u = t + 2 * math.pi / 3
        g.fil("laiton", (.32 * math.cos(t), .32 * math.sin(t), .62), (.32 * math.cos(u), .32 * math.sin(u), .62), .008, 4)
    g.t("laiton", 0, 0, 1.18, [(0, .06), (.06, .08), (.1, .04), (.2, .035)], 10)
    d = Vector((0, .86, .51)).normalized()
    p = lambda s: (0, d.y * s, 1.42 + d.z * s)
    for a, b, r, mat in ((-.9, -.84, .05, "laiton"), (-.84, -.5, .034, "laiton"), (-.5, -.46, .06, "laiton"), (-.46, .1, .052, "cuir"), (.1, .15, .074, "laiton"), (.15, .86, .066, "cuir"), (.86, .98, .082, "laiton")):
        g.fil(mat, p(a), p(b), r, 12)
    for s in (-1, 1):
        g.b("laiton", s * .075, 0, 1.34, .02, .06, .14, .006)
    g.fil("laiton", (-.1, 0, 1.42), (.1, 0, 1.42), .014, 6)


def puits_d_oubliette(g):
    """La bouche d'une oubliette : une margelle au ras du sol, la grille ouverte sur le noir, et la chaîne du treuil qui y descend."""
    for k in range(14):
        t0, t1 = 2 * math.pi * k / 14 + .012, 2 * math.pi * (k + 1) / 14 - .012
        coque(g.m["granit"], [[P(q * math.cos(t), q * math.sin(t), z) for t, q in ((t0, .68), (t0, .98), (t1, .98), (t1, .68))] for z in (0, .22 + .02 * (k % 3))], "granit")
    g.t("noir", 0, 0, 0, [(0, .69), (.02, .69)], 20)
    g.tore("fer", "z", 0, 0, .27, .7, .03, (20, 5))
    for k in range(-3, 4):
        x = .19 * k
        l = math.sqrt(.7 ** 2 - x * x)
        g.fil("fer", (x, -l, .27), (x, l, .27), .018, 5)
        if k % 2 == 0:
            g.fil("fer", (-l, x, .29), (l, x, .29), .018, 5)
    for s in (-1, 1):
        g.b("bois", s * .92, -.5, 0, .14, .14, 2.05, .02); g.fus("bois", [(s * .92, -.05, .25), (s * .92, -.45, 1.0)], [(.045, .045)] * 2, 4)
    g.t("bois", 0, -.5, 1.5, [(-.86, .12), (.86, .12)], 10, "x"); g.b("bois", 0, -.5, 2.0, 2.0, .16, .12, .02)
    for k in range(5):
        g.tore("corde", "x", -.12 + .06 * k, -.5, 1.5, .135, .024, (12, 4))
    for k in range(4):
        t = math.pi * k / 2 + .3
        g.fil("bois", (.98, -.5, 1.5), (.98, -.5 + .34 * math.cos(t), 1.5 + .34 * math.sin(t)), .022, 5)
    g.fil("corde", (0, -.38, 1.48), (0, -.12, .52), .018, 5)
    for k in range(5):
        g.tore("fer", "xf"[k % 2], 0, -.12, .5 - .055 * k, .036, .01, (8, 4))


def chevalet_de_question(g):
    """Le chevalet des oubliettes : un bâti long, deux rouleaux à leviers, ses cordes et ses bracelets de cuir."""
    for s in (-1, 1):
        g.b("bois", 0, s * .4, .56, 2.4, .1, .14, .015)
        for d in (-1, 1):
            g.b("bois", d * 1.06, s * .4, 0, .12, .12, .9, .015)
        g.t("bois", s * 1.06, 0, .78, [(-.5, .085), (.5, .085)], 10, "f")
        for k in range(4):
            t = math.pi * k / 4 + .3
            for v in (-1, 1):
                g.fil("bois", (s * 1.06 + v * .06 * math.cos(t), .56, .78 + v * .06 * math.sin(t)), (s * 1.06 + v * .26 * math.cos(t), .56, .78 + v * .26 * math.sin(t)), .018, 5)
        for d in (-1, 1):
            g.fil("corde", (s * .98, d * .2, .84), (s * .62, d * .18, .76), .012, 5); g.tore("cuir", "x", s * .58, d * .18, .77, .055, .016, (10, 4))
        g.t("fer", s * 1.06, .5, .78, [(0, .11), (.03, .11)], 12, "f")
    for k in range(9):
        g.b("bois", -.88 + .22 * k, 0, .66, .15, .74, .035, .006)
    g.fil("fer", (.3, .62, .02), (1.0, .7, .02), .018, 5)


def clavecin(g):
    """Le clavecin de la salle de musique : caisse noire à filets d'or, couvercle peint levé, clavier d'ivoire, partitions et banquette."""
    forme = [(-.5, .7), (.5, .7), (.5, .1), (.42, -.4), (.2, -.85), (-.1, -1.2), (-.36, -1.35), (-.5, -1.35)]
    coque(g.m["noir"], [[P(x, f, z) for x, f in forme] for z in (.62, .86)], "noir")
    for a, b in zip(forme, forme[1:] + forme[:1]):
        g.fil("or", (*a, .64), (*b, .64), .008, 4); g.fil("or", (*a, .85), (*b, .85), .008, 4)
    g.b("noir", 0, .78, .62, 1.0, .18, .08)
    for k in range(26):
        g.b("ivoire", -.45 + .0346 * k + .017, .77, .7, .032, .17, .018)
        if k % 7 not in (2, 6):
            g.b("noir", -.45 + .0346 * (k + 1), .73, .715, .016, .1, .016)
    plat = [(x * .93, f * .95 - .02) for x, f in forme]
    coque(g.m["brun"], [[P(x, f, z) for x, f in plat] for z in (.86, .868)], "brun")
    for k in range(9):
        x = -.4 + .09 * k
        g.fil("or", (x, .5, .875), (x, -1.2 + max(0, x + .3) * 1.4, .875), .0025, 3)
    # le couvercle, charnière à gauche, levé
    leve = lambda x, f, e=0: (-.5 + (x + .5) * .5 - e * .86, f, .87 + (x + .5) * .87 + e * .5)
    g.plaque("noir", [leve(x, f) for x, f in forme], (.87, 0, -.5), .03, .004)
    g.plaque("brun", [leve(x * .9 - .02, f * .92, -.035) for x, f in forme], (.87, 0, -.5), .006, .001)
    g.fil("noir", (.4, -.3, .87), leve(.3, -.3, -.02), .012, 5)
    for x, f in ((-.42, .62), (.42, .62), (-.38, -.5), (.24, -.4), (-.38, -1.2)):
        g.t("noir", x, f, 0, [(0, .03), (.04, .045), (.1, .025), (.3, .05), (.5, .03), (.56, .055), (.62, .055)], 8)
    g.plaque("noir", [(-.3, .42, .87), (.3, .42, .87), (.3, .3, 1.12), (-.3, .3, 1.12)], (0, 1, .4), .015, .002)
    for x in (-.14, .13):
        g.plaque("papier", [(x - .12, .44, .9), (x + .12, .44, .9), (x + .12, .34, 1.12), (x - .12, .34, 1.12)], (0, 1, .4), .004, .001)
    g.b("noir", 0, 1.28, .4, .7, .34, .06, .01); g.b("velours", 0, 1.28, .46, .66, .3, .06, .03); g.pieds("noir", 0, 1.28, .6, .24, .4, .05)


def baignoire_au_drap(g):
    """Les bains du général : une cuve de bois garnie d'un drap, pleine, ses seaux, son marchepied et le linge sur un chevalet."""
    n = 24
    def anneau(l, p, z, creux=0):
        return [P(-.2 + l * math.cos(t) * (1 + creux * (j % 2)), p * math.sin(t) * (1 + creux * (j % 2)), z) for j, t in enumerate(2 * math.pi * j / n for j in range(n))]
    coque(g.m["bois"], [anneau(.78, .5, 0), anneau(.86, .57, .62), anneau(.8, .51, .62), anneau(.74, .46, .3)], "bois")
    for z in (.1, .46):
        k = .78 + .08 * z / .62
        g.tube("fer", [(-.2 + (k + .008) * math.cos(t), (k - .28 + .008) * math.sin(t), z) for t in (2 * math.pi * j / 24 for j in range(25))], .013, 4)
    coque(g.m["drap"], [anneau(.9, .61, .34, .03), anneau(.89, .6, .55, .02), anneau(.87, .58, .65), anneau(.79, .5, .66), anneau(.76, .48, .5), anneau(.7, .42, .4)], "drap")
    coque(g.m["eau"], [anneau(.77, .485, .46), anneau(.77, .485, .52)], "eau")
    g.b("bois", -.2, .82, 0, .6, .34, .05, .01); g.b("bois", -.2, .82, .18, .6, .34, .04, .01)
    for s in (-1, 1):
        g.b("bois", -.2 + s * .27, .82, .0, .04, .32, .2)
    for x, f in ((.95, .5), (1.12, .16)):
        g.t("cuivre", x, f, 0, [(0, .11), (.24, .15), (.24, .135), (.18, .13)], 12); g.tube("fer", [(x - .14, f, .23), (x, f, .4), (x + .14, f, .23)], .009, 5); g.t("eau", x, f, .17, [(0, .13), (.02, .13)], 11)
    for x in (.7, 1.3):
        for d in (-1, 1):
            g.fus("bois", [(x, -.5 + d * .2, 0), (x, -.5, 1.05)], [(.02, .02)] * 2, 5)
    g.fil("bois", (.62, -.5, 1.05), (1.38, -.5, 1.05), .022, 6)
    g.nappe("ecru", [[(x, -.26, .42), (x, -.45, 1.06), (x, -.5, 1.085), (x, -.55, 1.06), (x, -.74, .5)] for x in (.72, .9, 1.06, 1.26)], (0, 0, .014))


def rayonnage_a_linge(g):
    """Un rayonnage de lingerie : draps pliés, couvertures, et deux mannes d'osier pleines."""
    for x in (-.96, 0, .96):
        g.b("bois", x, -.2, 0, .06, .48, 2.0, .008)
    for k in range(4):
        z = .5 + .48 * k
        g.b("bois", 0, -.2, z, 1.96, .48, .035)
        for cote in (-1, 1):
            for j in range(2):
                if z > 1.9:
                    break
                x, y = cote * .48 + (j - .5) * .42, z + .035
                for q in range(g.a.randint(3, 5)):
                    e = g.a.uniform(.05, .075)
                    g.b(g.a.choice(("drap", "drap", "ecru", "bleu")), x + g.a.uniform(-.012, .012), -.18 + g.a.uniform(-.01, .01), y, .37, .38, e - .004, .02); y += e
    for x in (-.5, .5):
        g.t("jute", x, -.06, 0, [(0, .2), (.3, .27), (.3, .25), (.2, .22)], 12)
        for z in (.1, .2, .3):
            g.tore("jute", "z", x, -.06, z, .2 + .07 * z / .3, .014, (12, 4))
        g.t("drap", x, -.06, .22, [(0, .2), (.1, .23), (.18, .14), (.21, .05)], 9)


def dragon(g, mat, x, f, z, h):
    """Un montant de lit sculpté : un fût torsadé qui finit en tête de dragon."""
    pas = 16
    g.tube(mat, [(x + .035 * math.cos(4 * math.pi * k / pas), f + .035 * math.sin(4 * math.pi * k / pas), z + h * k / pas) for k in range(pas + 1)], .045, 6)
    g.tube(mat, [(x - .035 * math.cos(4 * math.pi * k / pas), f - .035 * math.sin(4 * math.pi * k / pas), z + h * k / pas) for k in range(pas + 1)], .04, 6)
    g.fus(mat, [(x, f, z + h - .3), (x, f + .06, z + h - .16), (x, f + .16, z + h - .12), (x, f + .27, z + h - .18)], [(.05, .06), (.06, .075), (.045, .05), (.02, .02)], 7)
    for d in (-1, 1):
        g.fus(mat, [(x + d * .03, f + .04, z + h - .1), (x + d * .06, f - .02, z + h - .0), (x + d * .07, f - .08, z + h + .02)], [(.014, .014), (.01, .01), (.003, .003)], 4)


def lit_a_baldaquin(g):
    """Le lit à baldaquin : montants en dragons, chevet sculpté, ciel de velours frangé d'or et rideaux noués."""
    lx, lf = 1.9, 2.2
    g.b("bois", 0, 0, .2, lx, lf, .22, .02); g.pieds("bois", 0, 0, lx - .1, lf - .1, .2, .14)
    g.b("ecru", 0, .02, .42, lx - .12, lf - .1, .24, .08)
    g.b("bois", 0, -lf / 2 + .03, .42, lx, .07, .8, .01); g.plaque("bois", [(-.8, -lf / 2, 1.2), (.8, -lf / 2, 1.2), (.62, -lf / 2, 1.45), (.24, -lf / 2, 1.5), (0, -lf / 2, 1.68), (-.24, -lf / 2, 1.5), (-.62, -lf / 2, 1.45)], (0, 1, 0), .07, .01)
    g.t("or", 0, -lf / 2 + .07, 1.38, [(0, .1), (.02, .09), (.03, .04)], 12, "f")
    for s in (-1, 1):
        g.b("drap", s * .45, -.78, .64, .7, .42, .15, .08)
        for d in (-1, 1):
            dragon(g, "bois", s * (lx / 2 - .03), d * (lf / 2 - .06), .1, 2.35)
        # les rideaux noués au chevet
        x = s * (lx / 2 - .02)
        coque(g.m["velours"], [[P(x + a * k, -.72 + b * k, z) for a, b in ((-.05, -.26), (.05, -.26), (.05, .26), (-.05, .26))] for z, k in ((2.42, 1), (1.7, .6), (1.3, .3), (1.24, .3), (.8, .55), (.22, .7))], "velours")
        g.tore("or", "z", x, -.72, 1.27, .07, .014, (10, 4))
    g.nappe("velours", [[(.96 * (2 * j / 8 - 1), f, .7 - (.36 if j in (0, 8) else 0) + .014 * math.sin(2 * j + 5 * f)) for j in range(9)] for f in (-.44, 0, .5, .98, 1.1)] , (0, 0, .03))
    g.nappe("ecru", [[(.95 * (2 * j / 8 - 1), f, .735 - (.3 if j in (0, 8) else 0)) for j in range(9)] for f in (-.56, -.4, -.26)], (0, 0, .024))
    g.b("bois", 0, 0, 2.44, lx + .1, lf + .06, .12, .02); g.b("velours", 0, 0, 2.4, lx - .1, lf - .1, .04)
    for u in (-1, 1):
        g.drape("velours", -lx / 2, lx / 2, u * (lf / 2 + .02), 2.46, 2.18, .012, 8, .012, 4, lambda t: .05 * abs(math.sin(8 * math.pi * t)))
        g.b("or", 0, u * (lf / 2 + .03), 2.44, lx + .02, .014, .04)
    for s in (-1, 1):
        g.nappe("velours", [[(s * (lx / 2 + .03), f, 2.46), (s * (lx / 2 + .035), f, 2.2 + .04 * (k % 2))] for k, f in enumerate(-lf / 2 + lf * j / 12 for j in range(13))], (.012, 0, 0))


def lit_de_camp(g):
    """Le lit pliant d'un officier en campagne, sa couverture roulée, sa cantine ferrée et son manteau."""
    for d in (-1, 0, 1):
        for s in (-1, 1):
            g.fus("bois", [(-.2 + s * .38, d * .8, 0), (-.2 - s * .36, d * .8, .46)], [(.022, .03)] * 2, 4)
    for s in (-1, 1):
        g.fil("bois", (-.2 + s * .38, -.95, .46), (-.2 + s * .38, .95, .46), .026, 6)
    g.nappe("jute", [[(-.2 + .38 * (2 * j / 4 - 1), f, .47 - .05 * math.sin(math.pi * j / 4)) for j in range(5)] for f in (-.92, 0, .92)], (0, 0, .014))
    g.b("ecru", -.2, -.7, .44, .5, .32, .1, .05); g.nappe("rouge", [[(-.2 + .42 * (2 * j / 5 - 1), f, .5 - (.12 if j in (0, 5) else 0) + .02 * math.sin(2 * j + f * 5)) for j in range(6)] for f in (-.3, .1, .5, .88)], (0, 0, .025))
    g.coffre(.62, .3, 0, .4, .8, .46); g.b("fer", .62, .3, .3, .42, .82, .03)
    g.t("cuir", .62, .3, .52, [(-.32, .05), (-.3, .075), (.3, .075), (.32, .05)], 9, "f")


# le Grauer Palast et la chapelle

def viole(g, x, f, z, k, couche=False):
    """Une viole de gambe appuyée, haute de `k`."""
    caisse = ((-.16, 0), (.16, 0), (.2, .1), (.12, .22), (.12, .28), (.17, .38), (.1, .48), (-.1, .48), (-.17, .38), (-.12, .28), (-.12, .22), (-.2, .1))
    g.plaque("brun", [(x + u * k, f - v * k * .22, z + v * k) for u, v in caisse], (0, 1, .22), .1 * k, .008)
    g.plaque("bois", [(x - .02 * k, f + .1 * k - .1 * k, z + .46 * k), (x + .02 * k, f - .1 * k, z + .46 * k), (x + .016 * k, f - .22 * k, z + 1.0 * k), (x - .016 * k, f - .22 * k, z + 1.0 * k)], (0, 1, .22), .03, .003)
    for d in (-1, 0, 1):
        g.fil("corde", (x + d * .012 * k, f + .1 * k + .008, z + .06 * k), (x + d * .008 * k, f - .17 * k, z + .96 * k), .0018, 3)


def estrade_des_musiciens(g):
    """L'estrade des musiciens, que nul ne monte plus : une harpe, deux violes, un luth sur sa chaise, leurs pupitres et leurs partitions."""
    g.b("bois", 0, 0, 0, 3.2, 2.0, .28, .02); g.b("velours", 0, 0, .28, 3.1, 1.9, .012); g.b("bois", 0, 1.1, 0, 1.2, .3, .14, .01)
    z = .29
    # la harpe
    g.fus("brun", [(1.05, -.55, z + .02), (1.25, -.55, z + .55), (1.38, -.55, z + 1.1)], [(.12, .12), (.09, .09), (.05, .05)], 7)
    g.tube("brun", [(1.38, -.55, z + 1.12), (1.15, -.55, z + 1.32), (.9, -.55, z + 1.24), (.72, -.55, z + 1.42)], .035, 7); g.tube("brun", [(.74, -.55, z + 1.42), (.62, -.55, z + .9), (.8, -.55, z + .3), (1.02, -.55, z + .04)], .034, 7)
    for k in range(10):
        t = k / 9
        g.fil("laiton", (1.1 + .24 * t, -.55, z + .3 + .75 * t), (.78 + .5 * t, -.55, z + 1.36 - .12 * t + .03 * math.sin(5 * t)), .003, 3)
    for x, f, s in ((-.95, -.35, 0), (-.1, -.55, 0), (.65, .3, 0)):
        g.b("bois", x, f, z + .4, .42, .4, .035, .006); g.pieds("bois", x, f, .34, .32, z + .4, .04)
        g.b("bois", x, f - .18, z + .44, .4, .035, .5, .006)
    viole(g, -.95, .0, z, 1.15); viole(g, -.38, -.25, z, 1.0)
    # le luth sur la chaise de droite
    g.fus("brun", [(.52, .32, z + .47), (.6, .32, z + .5), (.72, .32, z + .5), (.82, .32, z + .47)], [(.04, .02), (.12, .06), (.09, .05), (.02, .02)], 8); g.fil("bois", (.8, .32, z + .48), (1.12, .32, z + .5), .015, 5)
    for x, f in ((-.95, .62), (0, .5), (.75, .74)):
        for k in range(3):
            t = 2.1 * k + .4
            g.fil("laiton", (x, f, z + .14), (x + .2 * math.cos(t), f + .2 * math.sin(t), z), .009, 4)
        g.fil("laiton", (x, f, z + .1), (x, f, z + 1.05), .012, 6)
        g.plaque("bois", [(x - .2, f + .06, z + .98), (x + .2, f + .06, z + .98), (x + .2, f - .06, z + 1.26), (x - .2, f - .06, z + 1.26)], (0, -1, -.43), .014, .002)
        g.plaque("papier", [(x - .15, f + .056, z + 1.0), (x + .15, f + .056, z + 1.0), (x + .15, f - .05, z + 1.24), (x - .15, f - .05, z + 1.24)], (0, 1, .43), .012, .001)


def paravent_du_cathay(g):
    """Un paravent laqué de quatre feuilles : un dragon d'or qui court de l'une à l'autre, des vagues de jade et un soleil rouge."""
    l, h = .56, 1.9
    plis = [(-1.0, .12), (-.5, -.14), (0, .12), (.5, -.14), (1.0, .12)]
    def sur(k, t, z, e=0):
        (a, b), (c, d) = plis[k], plis[k + 1]
        u = Vector((c - a, d - b)).normalized()
        return (a + (c - a) * t - u.y * e * 1, b + (d - b) * t + u.x * e, z)
    for k in range(4):
        (a, b), (c, d) = plis[k], plis[k + 1]
        n = tuple(sur(k, 0, 0, 1)[i] - sur(k, 0, 0, 0)[i] for i in range(3))
        g.plaque("laque-noire", [sur(k, .02, .1), sur(k, .98, .1), sur(k, .98, h), sur(k, .02, h)], n, .03, .004)
        for t0, t1, z0, z1 in ((.02, .1, .1, h), (.9, .98, .1, h), (.1, .9, .1, .2), (.1, .9, h - .08, h), (.1, .9, .62, .67)):
            g.plaque("laque", [sur(k, t0, z0, .03), sur(k, t1, z0, .03), sur(k, t1, z1, .03), sur(k, t0, z1, .03)], n, .012, .002)
        for t in (.06, .94):
            x, f, _ = sur(k, t, 0, .015); g.b("laque-noire", x, f, 0, .05, .05, .12)
        for j in range(3):
            g.plaque("jade", [sur(k, .14 + .24 * j + .2 * (1 - math.cos(q)) / 2 * 1.2, .21 + .16 * math.sin(q), .031) for q in (math.pi * i / 6 for i in range(7))], n, .008, .001)
    # le dragon, de feuille en feuille
    corps = []
    for i in range(25):
        s = i / 24 * 3.7 + .15
        k = min(3, int(s)); corps.append(sur(k, s - k, 1.28 + .26 * math.sin(s * 3.1), .045))
    g.tube("or", corps, .034, 6)
    for i in range(2, 23, 2):
        x, f, z = corps[i]
        g.t("or", x, f, z + .02, [(0, .02), (.06, .002)], 4)
    x, f, z = corps[-1]
    g.fus("or", [(x - .06, f, z), (x + .04, f + .02, z + .05), (x + .14, f + .02, z + .02)], [(.04, .045), (.055, .06), (.02, .02)], 7)
    for i in (5, 10, 15, 20):
        x, f, z = corps[i]
        for d in (-1, 1):
            g.tube("or", [(x, f, z), (x + .06 * d, f + .01, z - .1), (x + .1 * d, f + .012, z - .13)], .01, 4)
    x, f, _ = sur(0, .5, 0, .042); g.t("laque", x, f, 1.62, [(0, .1), (.012, .1)], 16, "f")


def vases_du_cathay(g):
    """Deux potiches de porcelaine bleue et blanche sur leurs sellettes, un bambou dans la plus haute."""
    def potiche(x, f, z, h, r):
        prof = [(0, .5), (.04, .55), (.3, .85), (.62, 1), (.78, .8), (.86, .42), (.94, .4), (1, .52)]
        g.t("faience", x, f, z, [(p * h, q * r) for p, q in prof], 14)
        for p, q in ((.08, .62), (.52, .985), (.74, .88), (.9, .42)):
            g.tore("email", "z", x, f, z + p * h, q * r, .008, (14, 4))
        for k in range(7):
            t = 2 * math.pi * k / 7
            g.t("email", x + r * .955 * math.cos(t), f + r * .955 * math.sin(t), z + .62 * h - .04, [(0, .004), (.02, .016), (.05, .017), (.08, .004)], 5)
    for x, h0, r0 in ((-.34, .5, .2), (.36, .32, .22)):
        g.t("bois", x, 0, h0 - .04, [(0, r0), (.012, r0 + .02), (.04, r0 + .02)], 12)
        for k in range(4):
            t = math.pi / 4 + math.pi / 2 * k
            g.tube("bois", [(x + (r0 - .04) * math.cos(t), (r0 - .04) * math.sin(t), h0 - .04), (x + r0 * 1.02 * math.cos(t), r0 * 1.02 * math.sin(t), h0 * .5), (x + r0 * .86 * math.cos(t), r0 * .86 * math.sin(t), 0)], .018, 5)
    potiche(-.34, 0, .5, .56, .2); potiche(.36, 0, .32, .72, .24)
    for k in range(5):
        t = 1.26 * k
        tete = (.36 + .22 * math.cos(t), .2 * math.sin(t), 1.72 + .09 * (k % 3))
        g.tube("vegetal", [(.36, 0, .98), (.36 + .07 * math.cos(t), .07 * math.sin(t), 1.35), tete], .01, 5)
        for j in range(4):
            q = t + .9 * j - 1.2
            b = tuple(tete[i] - (0, 0, .1 * j)[i] for i in range(3))
            g.fus("vegetal", [b, (b[0] + .09 * math.cos(q), b[1] + .09 * math.sin(q), b[2] + .02), (b[0] + .17 * math.cos(q), b[1] + .17 * math.sin(q), b[2] - .05)], [(.004, .004), (.02, .006), (.002, .002)], 4)


def lit_lune_du_cathay(g):
    """Le lit de dame Nacht, venu du Cathay : une alcôve de bois rouge ouverte en lune, ses nuages d'or et sa courtepointe de jade."""
    l, p, h = 2.3, 1.7, 2.35
    g.b("bois", 0, 0, 0, l, p, .3, .03); g.b("laque", 0, p / 2 + .005, .06, l - .2, .02, .18)
    g.b("ecru", 0, -.02, .3, l - .16, p - .2, .18, .06)
    for s in (-1, 1):
        g.b("bois", s * (l / 2 - .05), 0, .3, .1, p, h - .45, .015)
        for k in range(4):
            g.b("laque", s * (l / 2 - .05), -p / 2 + .3 + .36 * k, .9, .06 + .055, .08, h - 1.3)
    g.b("bois", 0, -p / 2 + .04, .3, l, .08, h - .45); g.b("bois", 0, 0, h - .15, l + .06, p + .06, .15, .03)
    # la façade percée d'une lune
    r, c, f = .84, 1.24, p / 2 - .06
    n = 28
    for k in range(n):
        t0, t1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        def bord(t):
            u, v = math.cos(t), math.sin(t)
            m = min((l / 2 - .08) / abs(u) if abs(u) > 1e-6 else 9, ((h - .15 - c) / v if v > 1e-6 else (c - .3) / -v if v < -1e-6 else 9))
            return (max(m, r + .02) * u, max(m, r + .02) * v)
        (a, b), (d, e) = bord(t0), bord(t1)
        g.plaque("laque", [(r * math.cos(t0), f, c + r * math.sin(t0)), (r * math.cos(t1), f, c + r * math.sin(t1)), (d, f, c + e), (a, f, c + b)], (0, 1, 0), .035, .003)
    g.tube("or", [(r * math.cos(2 * math.pi * k / 32), f + .04, c + r * math.sin(2 * math.pi * k / 32)) for k in range(33)], .022, 6)
    for sx in (-1, 1):
        for z in (.52, 1.96):
            for d in (0, .1, .19):
                g.tube("or", [(sx * (.98 - d) + .05 * math.cos(q) * (1 - q / 9), f + .042, z + .05 * math.sin(q) * (1 - q / 9)) for q in (.8 * i for i in range(8))], .009, 4)
        g.b("ecru", sx * .5, -.52, .48, .56, .34, .12, .06)
    g.nappe("jade", [[(x, ff, .5 + .02 * math.sin(4 * x + 6 * ff)) for ff in (-.3, 0, .3, .62, .7)] for x in (-1.0, -.5, 0, .5, 1.0)], (0, 0, .035))


def table_basse_laquee(g):
    """Une table basse de laque, son service à thé de porcelaine et quatre coussins autour."""
    g.b("laque", 0, 0, .3, 1.15, .7, .04, .02); g.b("laque-noire", 0, 0, .34, .95, .5, .006, .02); g.b("laque", 0, 0, .22, 1.0, .56, .08)
    for s in (-1, 1):
        for d in (-1, 1):
            g.tube("laque", [(s * .5, d * .28, .3), (s * .54, d * .31, .16), (s * .48, d * .26, .03), (s * .54, d * .31, .01)], .032, 6)
    g.t("faience", -.08, 0, .346, [(0, .05), (.02, .08), (.07, .1), (.12, .08), (.14, .04), (.16, .042), (.18, .012)], 12)
    g.tube("faience", [(.0, 0, .41), (.06, 0, .44), (.09, 0, .5)], .014, 6); g.tube("or", [(-.15, 0, .47), (-.12, 0, .58), (-.02, 0, .58), (.0, 0, .47)], .008, 5); g.tore("email", "z", -.08, 0, .42, .101, .006, (14, 4))
    for x, f in ((-.36, -.16), (-.34, .16), (.22, .17), (.3, -.14)):
        g.t("faience", x, f, .346, [(0, .022), (.012, .026), (.05, .042), (.05, .036), (.02, .02)], 9); g.tore("email", "z", x, f, .39, .041, .004, (9, 3))
    g.t("or", .34, .02, .346, [(0, .05), (.03, .06), (.045, .045), (.06, .05)], 10)
    for x, f, mat in ((-.95, 0, "velours"), (.95, 0, "velours"), (0, -.72, "email"), (0, .72, "email")):
        g.b(mat, x, f, 0, .5, .5, .1, .12); g.b(mat, x, f, .08, .4, .4, .05, .12)
        for s in (-1, 1):
            for d in (-1, 1):
                g.t("or", x + s * .2, f + d * .2, .05, [(0, .012), (.03, .02), (.06, .012)], 5)


def tableau_de_la_main_pourpre(g):
    """Le panneau d'enquête du Héraut : une main pourpre peinte sur toile, des lettres épinglées, des fils rouges de l'une à l'autre."""
    z0, z1, f = .95, 2.35, -.06
    g.b("bois", 0, f - .01, z0, 1.9, .04, z1 - z0)
    for s in (-1, 1):
        g.b("bois", s * .97, f + .01, z0 - .06, .08, .08, z1 - z0 + .12, .01); g.b("bois", 0, f + .01, z0 - .06 if s < 0 else z1 - .02, 1.86, .076, .08, .01)
    g.b("drap", 0, f + .02, 1.3, .62, .016, .84); g.signe("pourpre", g.D["MAIN"], 0, f + .03, 1.7, .32, .012, .8)
    q = lambda x, z, l, h, d=0: g.plaque("papier", [(x + u * math.cos(d) - v * math.sin(d), f + .014, z + u * math.sin(d) + v * math.cos(d)) for u, v in ((-l / 2, -h / 2), (l / 2, -h / 2), (l / 2, h / 2), (-l / 2, h / 2))], (0, 1, 0), .008, .001)
    notes = ((-.72, 2.05, .24, .3, .06), (-.66, 1.55, .3, .22, -.05), (-.74, 1.2, .2, .26, .1), (.62, 2.08, .3, .22, -.08), (.76, 1.66, .2, .28, .04), (.56, 1.24, .28, .3, -.06), (-.4, 2.18, .16, .14, .12))
    for x, z, l, h, d in notes:
        q(x, z, l, h, d)
        for k in range(4):
            g.b("noir", x - l * .04, f + .024, z + h * (.28 - .17 * k), l * (.7 - .1 * (k % 2)), .003, .006)
        g.t("fer", x, f + .02, z + h * .4, [(0, .006), (.02, .012), (.03, .006)], 6, "f")
        g.fil("rouge", (x, f + .04, z + h * .4), (.02 * (1 if x > 0 else -1), f + .05, 1.72), .0045, 4)
    for a, b in ((0, 1), (1, 2), (3, 4), (4, 5)):
        g.fil("rouge", (notes[a][0], f + .042, notes[a][1] + notes[a][3] * .4), (notes[b][0], f + .042, notes[b][1] + notes[b][3] * .4), .004, 4)


def chaire_a_precher(g):
    """Une chaire à huit pans sur son pied, son escalier, son abat-voix, la comète à deux queues sur chaque panneau du front."""
    x0 = .3
    pan = lambda k, r: (x0 + r * math.cos(math.pi / 8 + math.pi / 4 * k), r * math.sin(math.pi / 8 + math.pi / 4 * k))
    g.t("bois", x0, 0, 0, [(0, .34), (.1, .34), (.16, .16), (.8, .13), (.95, .22), (1.1, .5)], 8)
    coque(g.m["bois"], [[P(*pan(k, .6), z) for k in range(8)] for z in (1.1, 1.18)], "bois")
    for k in range(8):
        if k == 3:
            continue
        (a, b), (c, d) = pan(k, .58), pan(k + 1, .58)
        n = ((a + c) / 2 - x0, (b + d) / 2, 0)
        g.plaque("bois", [(a, b, 1.18), (c, d, 1.18), (c, d, 2.02), (a, b, 2.02)], tuple(-q for q in n), .045, .004)
        u = tuple(q / math.hypot(*n[:2]) for q in n)
        i, j = lambda t: a + (c - a) * t, lambda t: b + (d - b) * t
        g.plaque("brun", [(i(.15) , j(.15), 1.28), (i(.85), j(.85), 1.28), (i(.85), j(.85), 1.9), (i(.15), j(.15), 1.9)], u, .015, .003)
        if k in (0, 1, 2):
            m = ((a + c) / 2 + u[0] * .016, (b + d) / 2 + u[1] * .016)
            t = ((c - a) / math.hypot(c - a, d - b), (d - b) / math.hypot(c - a, d - b))
            g.plaque("or", [(m[0] + t[0] * p * .2, m[1] + t[1] * p * .2, 1.56 + q * .24) for p, q in g.D["COMETE"][0]], u, .012, .002)
        g.t("brun", a, b, 1.14, [(0, .04), (.04, .05), (.1, .03), (.84, .03), (.9, .05)], 7)
    for a, b in zip(range(8), range(1, 9)):
        if a != 3:
            (x, f), (u, v) = pan(a, .6), pan(b, .6); g.fil("bois", (x, f, 2.05), (u, v, 2.05), .045, 6)
    g.plaque("bois", [(x0 - .22, .56, 2.08), (x0 + .22, .56, 2.08), (x0 + .22, .3, 2.2), (x0 - .22, .3, 2.2)], (0, .4, .9), .025, .003)
    g.plaque("papier", [(x0 - .17, .555, 2.11), (x0 + .17, .555, 2.11), (x0 + .17, .33, 2.21), (x0 - .17, .33, 2.21)], (0, .4, .9), .03, .003)
    g.b("bois", x0, -.6, 1.1, .5, .08, 2.0, .01); coque(g.m["bois"], [[P(*pan(k, r), z) for k in range(8)] for z, r in ((3.05, .72), (3.13, .74), (3.18, .6), (3.4, .18))], "bois"); g.t("or", x0, 0, 3.38, [(0, .03), (.06, .07), (.14, .01)], 8)
    for k in range(5):
        z = 1.1 - .22 * (k + 1) + .22
        g.b("bois", x0 - .74 - .21 * k, -.18, 0, .22, .56, z - .1 - .02 * k, .006)
    g.fus("bois", [(x0 - .6, .12, 1.95), (x0 - 1.68, .12, 1.02)], [(.03, .04)] * 2, 5); g.b("bois", x0 - 1.68, .12, 0, .07, .07, 1.1, .01)
    for k in range(4):
        x = x0 - .8 - .22 * k
        g.fil("bois", (x, .12, .9 - .2 * k), (x, .12, 1.8 - .19 * k), .016, 5)


def flamme(g, mat, x, f, z, k, s):
    """La comète en feu d'une joue de banc : une boule, trois langues de feu qui montent derrière elle, vers `s` en x."""
    g.t(mat, x, f - .3 * k, z - .34 * k, [(0, .3 * k), (s * .012, .22 * k)], 12, "x")
    for pts in (((-.52, -.02), (-.62, .5), (-.36, .24), (-.3, .86), (-.02, .34), (.06, -.02), (-.2, .02)), ((.02, .3), (.2, .74), (.24, .3), (.62, .44), (.36, -.02), (.02, -.08)), ((.06, -.12), (.72, -.02), (.34, -.3), (.02, -.4))):
        g.plaque(mat, [(x, f + u * k, z + v * k) for u, v in pts], (s, 0, 0), .012, .002)


def banc_a_la_comete(g):
    """Un banc de la chapelle de Saint Arnold, d'après son illustration : ses joues à pignon, la comète en feu dans son médaillon."""
    for s in (-1, 1):
        x = s * 1.38
        g.plaque("clair", [(x, .3, 0), (x, .3, .4), (x, .22, .5), (x, .06, .54), (x, .04, .98), (x, -.12, 1.14), (x, -.28, .98), (x, -.3, 0)], (s, 0, 0), .07, .008)
        g.t("brun", x + s * .07, -.12, .76, [(0, .135), (s * .008, .13)], 18, "x")
        flamme(g, "clair", x + s * .078, -.12, .76, .1, s)
    g.b("brun", 0, .08, .42, 2.76, .42, .05, .008); g.plaque("brun", [(-1.38, -.14, .5), (1.38, -.14, .5), (1.38, -.24, .98), (-1.38, -.24, .98)], (0, -1, -.2), .035, .004)
    g.b("brun", 0, -.24, .96, 2.76, .07, .05, .01); g.b("brun", 0, -.26, .1, 2.76, .03, .1); g.b("brun", 0, .06, 0, .06, .4, .42, .008)


def autel_de_saint_arnold(g):
    """L'autel de la chapelle, d'après son illustration : un bloc aux arcades aveugles, sa table moulurée, un linge effrangé, le livre ouvert et les cierges."""
    g.b("granit", 0, 0, 0, 1.9, .86, .1, .02); g.b("granit", 0, -.04, .1, 1.7, .6, .74, .02); g.b("granit", 0, 0, .84, 1.86, .8, .06, .02); g.t("granit", -.96, 0, .95, [(0, .07), (1.92, .07)], 12, "x"); g.b("granit", 0, 0, .9, 2.0, .88, .09, .03)
    for k in range(6):
        x = -.68 + k * .272
        if k in (1, 2):
            continue
        for s in (-1, 1):
            g.plaque("granit", [(x + s * .1, .26, .1), (x + s * .136, .26, .1), (x + s * .136, .26, .84), (x, .26, .84), (x, .26, .76), (x + s * .1, .26, .56)], (0, 1, 0), .08, .006)
            g.fil("granit", (x + s * .115, .345, .18), (x + s * .115, .345, .57), .02, 6); g.fil("granit", (x + s * .115, .345, .57), (x, .345, .78), .02, 6)
    n = 6
    g.nappe("drap", [[(-.6 + .5 * j / n, f, z + (.03 * (j % 2) if z < .4 else 0)) for j in range(n + 1)] for f, z in ((-.4, 1.0), (.0, 1.0), (.455, 1.0), (.47, .9), (.465, .62), (.47, .36))], (0, .008, .008))
    g.b("cuir", .2, .02, .99, .56, .38, .02, .004)
    for s in (-1, 1):
        g.nappe("papier", [[(.2 + s * u, f, 1.012 + h) for u, h in ((.004, .012), (.07, .045), (.16, .04), (.26, .012))] for f in (-.15, .19)], (0, 0, .012))
    for x, f, h in ((-.86, .1, .3), (-.78, -.16, .2), (.62, -.2, .34), (.76, .08, .24), (.86, -.1, .16), (.7, .28, .1)):
        g.t("laiton", x, f, .99, [(0, .06), (.012, .065), (.02, .03), (.03, .045)], 8); g.t("cire", x, f, 1.02, [(0, .036), (h, .032), (h + .02, .008)], 8); g.flamme(x, f, 1.04 + h, .06)


def benitier_de_pierre(g):
    """La vasque de la chapelle, près de la porte : un fût cannelé, une cuve à godrons, l'eau à fleur de bord."""
    g.b("granit", 0, 0, 0, .56, .56, .1, .03); g.t("granit", 0, 0, .1, [(0, .22), (.05, .24), (.1, .15), (.5, .13), (.56, .18), (.6, .2)], 12)
    g.t("pierre", 0, 0, .7, [(0, .16), (.06, .28), (.16, .36), (.24, .38), (.26, .4), (.3, .4)], 16); g.t("eau", 0, 0, .985, [(0, .33), (.02, .33)], 16)
    for k in range(16):
        c, s = math.cos(math.pi * k / 8), math.sin(math.pi * k / 8)
        g.fus("pierre", [(.18 * c, .18 * s, .72), (.33 * c, .33 * s, .82), (.385 * c, .385 * s, .94)], [(.02, .02), (.045, .03), (.04, .02)], 5)
    g.tore("pierre", "z", 0, 0, 1.0, .37, .032, (18, 5))


def graffitis_orques(g):
    """Ce que les peaux-vertes ont laissé sur un mur des tunnels : une face à crocs, une lune, des coches, à la peinture de sang."""
    rang = [0]
    def trait(*pts, r=.018):
        for a, b in zip(pts, pts[1:]):
            rang[0] += 1; f = -.095 + .003 * (rang[0] % 3)
            l = math.hypot(b[0] - a[0], b[1] - a[1]); n = (-(b[1] - a[1]) / l * r, (b[0] - a[0]) / l * r)
            g.plaque("sang", [(a[0] + n[0], f, a[1] + n[1]), (b[0] + n[0] * .6, f, b[1] + n[1] * .6), (b[0] - n[0] * .6, f, b[1] - n[1] * .6), (a[0] - n[0], f, a[1] - n[1])], (0, 1, 0), .008, .001)
    trait((-.5, 1.7), (-.72, 1.5), (-.68, 1.2), (-.4, 1.02), (-.1, 1.18), (-.06, 1.48), (-.28, 1.72), (-.52, 1.68), r=.026)
    trait((-.56, 1.5), (-.4, 1.4), r=.03); trait((-.2, 1.52), (-.33, 1.4), r=.03)
    trait((-.6, 1.26), (-.5, 1.18), (-.46, 1.32), (-.38, 1.17), (-.28, 1.17), (-.24, 1.34), (-.18, 1.2))
    trait((.62, 1.86), (.38, 1.8), (.28, 1.58), (.4, 1.36), (.64, 1.32), (.5, 1.46), (.46, 1.6), (.52, 1.74), (.62, 1.86), r=.024)
    for k in range(5):
        trait((.16 + k * .09, 1.02 + .03 * (k % 2)), (.13 + k * .09, .76), r=.014)
    trait((.08, .8), (.6, .98), r=.014); trait((-.7, .8), (-.36, .92), (-.5, .7), (-.2, .84), r=.022); trait((-.12, .74), (-.04, .62), r=.012)


def cachette_de_wendelin(g):
    """La cachette du plus jeune des Jungfreud : une paillasse aux draps bleus, sa bougie, ses feuilles couvertes de papillons et de scarabées."""
    a = g.a.uniform
    g.b("jute", -.35, -.35, 0, 1.9, .8, .14, .05); g.nappe("bleu", [[(x, f, .17 + .03 * math.sin(5 * x + 3 * f) + (.05 if i in (1, 2) else 0)) for i, f in enumerate((-.72, -.5, -.2, .04))] for x in (-.7, -.4, -.05, .25, .56)], (0, 0, .03))
    g.fus("ecru", [(-1.22, -.62, .2), (-1.1, -.35, .23), (-1.2, -.1, .2)], [(.09, .05), (.15, .08), (.09, .05)], 8)
    g.b("bois", .98, -.42, 0, .5, .4, .36, .01); g.bougie(1.1, -.5, .36, .1); g.b("cuir", .9, -.38, .36, .2, .27, .05, .006); g.t("faience", 1.12, -.3, .36, [(0, .035), (.09, .045)], 9)
    for k, (x, f, t) in enumerate(((-.5, .38, .3), (-.15, .52, -.2), (.2, .34, .5), (.62, .5, -.4), (.5, .16, .1), (-.86, .5, -.1))):
        c, s, h = math.cos(t), math.sin(t), .004 + .003 * k; q = lambda u, v: (x + u * c - v * s, f + u * s + v * c, h)
        g.plaque("papier", [q(-.1, -.14), q(.1, -.14), q(.1, .14), q(-.1, .14)], (0, 0, 1), .003, .001)
        d = lambda *pts: g.plaque("noir" if k % 2 else "bleu", [(*q(u, v)[:2], h + .003) for u, v in pts], (0, 0, 1), .002, .0005)
        if k % 2 == 0:
            for m in (-1, 1):
                d((0, .01), (m * .07, .07), (m * .075, .02), (m * .03, 0)); d((0, -.005), (m * .05, -.02), (m * .05, -.06), (m * .015, -.04))
        else:
            d((-.03, -.05), (.03, -.05), (.04, 0), (.02, .05), (-.02, .05), (-.04, 0))
            for v in (-.03, 0, .03):
                for m in (-1, 1):
                    d((m * .035, v), (m * .075, v + .015), (m * .075, v + .009), (m * .035, v - .006))
    g.t("verre", .8, .14, 0, [(0, .05), (.12, .05), (.14, .035), (.15, .035)], 10); g.fus("vegetal", [(.8, .14, .02), (.79, .15, .08), (.83, .13, .17)], [(.01, .01), (.02, .006), (.004, .004)], 4)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
