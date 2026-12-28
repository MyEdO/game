"""Les décors du manoir Karstadt (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, P

TOUR = 2 * math.pi


def marteaux(g, mat, x, f, z, k, e=.01):
    """Les deux marteaux de mineur croisés de la maison, de demi-hauteur `k`."""
    for s in (-1, 1):
        q = lambda u, v: (x + s * (u - v) * .7 * k, f, z + (u + v) * .7 * k)
        g.plaque(mat, [q(*p) for p in ((-1., -.075), (-1., .075), (.86, .075), (.86, -.075))][::s], (0, 1, 0), e, min(.002, e / 4))
        g.plaque(mat, [q(*p) for p in ((.62, -.42), (.62, .3), (.72, .46), (.8, .46), (.94, .3), (.94, -.42))][::s], (0, 1, 0), e * 1.4, min(.002, e / 4))


def coupe(g, mat, x, f, z, h, r):
    g.t(mat, x, f, z, [(0, r * .85), (h * .05, r * .9), (h * .1, r * .3), (h * .42, r * .2), (h * .48, r * .4), (h * .54, r * .3), (h * .62, r * .75), (h * .8, r), (h, r * 1.05), (h * .92, r * .9)], 14)


def table_de_banquet(g):
    """La longue table des fêtes : la nappe blanche, douze couverts d'argent, les pièces montées, les lys et les chandeliers."""
    L, W, H = 4.4, 1.16, .78; z = H + .012
    for x in (-L / 2 + .3, -.72, .72, L / 2 - .3):
        for f in (-.36, .36): g.t("bois", x, f, 0, [(0, .045), (.05, .06), (.1, .035), (.3, .06), (.5, .04), (.66, .055), (.72, .055)], 9)
    g.b("bois", 0, 0, H - .06, L - .06, W - .06, .06, .006); g.b("ecru", 0, 0, H - .002, L, W, .014, .005)
    for s in (-1, 1):
        g.nappe("ecru", [[(-L / 2 + L * j / 80, s * (W / 2 + (.008 + .018 * (1 + math.sin(j * .9))) * i / 4), H + .008 - (.36 + .02 * math.sin(j * .9)) * i / 4) for j in range(81)] for i in range(5)], (0, -s * .008, 0))
        g.nappe("ecru", [[(s * (L / 2 + (.008 + .014 * (1 + math.sin(j * 1.1))) * i / 4), -W / 2 + W * j / 24, H + .008 - .36 * i / 4) for j in range(25)] for i in range(5)], (-s * .008, 0, 0))
    for s in (-1, 1):
        for k in range(6):
            x, f = -1.85 + .74 * k, s * .38; g.t("argent", x, f, z, [(0, .07), (.006, .13), (.012, .142), (.016, .14), (.01, .1), (.008, .02)], 20)
            for u, l in ((-.18, .1), (.18, .1), (.205, .09)): g.fus("argent", [(x + u, f - s * -l, z + .006), (x + u, f - s * l * .3, z + .006), (x + u, f - s * l, z + .008)], [(.005, .003), (.004, .003), (.011, .003)], 5)
            coupe(g, "argent", x + .2, f - s * .2, z, .17, .036); g.b("ecru", x, f, z + .016, .09, .12, .012, .004)
    # la soupière, les plats et les fruits du milieu
    g.t("argent", 0, 0, z, [(0, .1), (.02, .11), (.04, .05), (.07, .06), (.1, .15), (.18, .19), (.24, .18), (.26, .19), (.3, .15), (.36, .08), (.38, .03), (.4, .035), (.43, .025), (.45, .008)], 22)
    for s in (-1, 1): g.tore("argent", "f", s * .2, 0, z + .19, .04, .009, (14, 6))
    for s, m in ((-1, "rouge"), (1, "vert")):
        x = s * .62; g.t("argent", x, 0, z, [(0, .07), (.015, .075), (.03, .03), (.08, .025), (.1, .1), (.13, .17), (.14, .172), (.12, .12)], 20)
        for k in range(16): a = k * 2.39996; r = .12 * math.sqrt(k / 16); g.t(("rougevif", "jaune", "vegetal")[k % 3], x + r * math.cos(a), r * math.sin(a), z + .125 + .09 * (1 - (r / .14) ** 2), [(0, .015), (.012, .032), (.035, .038), (.058, .028), (.066, .01)], 9)
        for k in range(22): a = k * 2.39996; r = .035 * math.sqrt(k / 5); g.t(m, x + .13 + .5 * r * math.cos(a), .06 + .5 * r * math.sin(a), z + .17 - .0045 * k, [(0, .006), (.008, .013), (.018, .012), (.025, .004)], 7)
    for s in (-1, 1):  # les chandeliers à cinq branches
        x = s * 1.18; g.t("argent", x, 0, z, [(0, .09), (.015, .095), (.03, .04), (.08, .02), (.12, .035), (.16, .018), (.3, .016), (.33, .032), (.36, .016), (.42, .024)], 14)
        for j in range(5):
            if j < 4: a = TOUR * j / 4 + .4; p = (x + .13 * math.cos(a), .13 * math.sin(a), z + .4); g.fus("argent", [(x, 0, z + .3), (x + .08 * math.cos(a), .08 * math.sin(a), z + .3), (p[0], p[1], z + .34), p], [(.008, .008)] * 4, 6)
            else: p = (x, 0, z + .42)
            g.t("argent", *p, [(0, .012), (.01, .032), (.016, .03), (.02, .014), (.04, .015)], 10); g.t("cire", p[0], p[1], p[2] + .036, [(0, .011), (.15, .01), (.158, .003)], 7); g.flamme(p[0], p[1], p[2] + .192, .04)
    for s in (-1, 1):  # les vases de lys
        x = s * 1.72; g.t("argent", x, 0, z, [(0, .055), (.015, .06), (.03, .03), (.08, .07), (.15, .08), (.2, .045), (.24, .05), (.26, .062)], 16)
        for k in range(7):
            a = TOUR * k / 7; r = .06 + .06 * (k % 2); h = .5 - .1 * (k % 2) if k else .56; q = (x + r * math.cos(a) * 1.2, r * math.sin(a) * 1.2, z + h - .08); g.fus("vegetal", [(x, 0, z + .2), (x + .4 * r * math.cos(a), .4 * r * math.sin(a), z + .36), q], [(.004, .004)] * 3, 5)
            for j in range(6): b = TOUR * j / 6; g.fus("blanc", [q, (q[0] + .035 * math.cos(b), q[1] + .035 * math.sin(b), q[2] + .045), (q[0] + .062 * math.cos(b), q[1] + .062 * math.sin(b), q[2] + .04)], [(.004, .004), (.013, .009), (.002, .002)], 5)
            g.fus("jaune", [q, (q[0], q[1], q[2] + .05)], [(.003, .003), (.005, .005)], 5)
        for k in range(6): a = TOUR * k / 6 + .3; g.fus("vegetal", [(x, 0, z + .22), (x + .06 * math.cos(a), .06 * math.sin(a), z + .3), (x + .13 * math.cos(a), .13 * math.sin(a), z + .27)], [(.004, .004), (.016, .004), (.002, .002)], 5)
    for x, f in ((-.95, .06), (.92, -.05), (-1.45, -.05), (1.45, .06)):  # les tourtes et les pains
        g.t("argent", x, f, z, [(0, .1), (.008, .14), (.014, .145), (.01, .1)], 18); g.t("ble", x, f, z + .01, [(0, .095), (.03, .11), (.05, .1), (.07, .06), (.075, .02)], 14)
    for x, f in ((-.32, .16), (.32, -.16)): g.t("verre", x, f, z, [(0, .05), (.01, .055), (.06, .06), (.12, .055), (.17, .022), (.24, .018), (.25, .026), (.24, .012)], 14); g.t("or", x, f, z + .25, [(0, .014), (.02, .018), (.035, .006)], 8)


def pied_tourne(g, mat, x, f, h, r):
    g.t(mat, x, f, 0, [(0, r), (h * .08, r * 1.1), (h * .16, r * .6), (h * .3, r), (h * .5, r * .6), (h * .7, r * 1.05), (h * .84, r * .6), (h, r * 1.05)], 9)


def chaise_de_banquet(g):
    """Une chaise de velours rouge cloutée d'or, à haut dossier."""
    for x in (-.21, .21): pied_tourne(g, "bois", x, .2, .43, .026); g.b("bois", x, -.21, 0, .042, .042, 1.14, .006); g.t("or", x, -.21, 1.14, [(0, .02), (.015, .03), (.035, .026), (.05, .008)], 8)
    g.b("bois", 0, 0, .4, .5, .48, .06, .008); g.b("velours", 0, .01, .455, .47, .45, .06, .022); g.b("velours", 0, -.195, .62, .37, .05, .42, .015); g.b("bois", 0, -.21, 1.04, .4, .036, .07, .006); g.b("bois", 0, -.21, .58, .4, .036, .04, .006)
    for f in (-.21, .2): g.b("bois", 0, f, .16, .38, .024, .03, .004)
    for j in range(9): x = -.2 + .05 * j; g.t("or", x, .236, .475, [(0, .007), (.006, .003)], 6, "f"); g.t("or", x * .86, -.17, 1.015, [(0, .007), (.006, .003)], 6, "f"); g.t("or", x * .86, -.17, .645, [(0, .007), (.006, .003)], 6, "f")
    g.plaque("or", [(-.12, -.195, 1.11), (.12, -.195, 1.11), (.06, -.195, 1.17), (0, -.195, 1.21), (-.06, -.195, 1.17)], (0, 1, 0), .014, .002)


def crane(g, mat, x, f, z, k):
    g.t(mat, x, f, z, [(-.3 * k, .3 * k), (-.1 * k, .5 * k), (.2 * k, .62 * k), (.5 * k, .58 * k), (.78 * k, .3 * k), (.86 * k, .06 * k)], 10); g.b(mat, x, f + .18 * k, z - .56 * k, .54 * k, .5 * k, .34 * k, .06 * k)
    for s in (-1, 1): g.t("noir", x + s * .24 * k, f + .5 * k, z + .2 * k, [(0, .16 * k), (.1 * k, .14 * k)], 7, "f")
    g.fus("noir", [(x, f + .55 * k, z + .02 * k), (x, f + .55 * k, z - .16 * k)], [(.05 * k, .03 * k), (.05 * k, .08 * k)], 4)
    for j in range(5): g.b("noir", x + (-.2 + .1 * j) * k, f + .43 * k, z - .5 * k, .018 * k, .02 * k, .2 * k)


def fauteuil_de_hellin(g):
    """Le grand fauteuil doré de la maîtresse de maison : velours, volutes, et les crânes d'or de sa coiffe au dossier."""
    for s in (-1, 1):
        g.fus("or", [(s * .3, .3, .44), (s * .36, .36, .3), (s * .32, .32, .12), (s * .35, .37, .0)], [(.045, .045), (.04, .04), (.028, .028), (.045, .04)], 8); g.b("or", s * .31, -.3, 0, .06, .06, 1.2, .01)
        g.fus("or", [(s * .35, -.28, .76), (s * .36, .0, .74), (s * .37, .26, .72), (s * .37, .35, .66), (s * .37, .33, .59), (s * .37, .27, .61)], [(.04, .03)] * 3 + [(.036, .028), (.03, .022), (.02, .016)], 8); g.fus("or", [(s * .35, .26, .7), (s * .34, .3, .58), (s * .33, .26, .46)], [(.028, .028), (.022, .022), (.03, .03)], 7)
        g.b("velours", s * .355, -.02, .75, .07, .36, .035, .014); g.t("or", s * .31, -.3, 1.2, [(0, .035), (.02, .045), (.05, .03), (.07, .01)], 10)
    g.b("or", 0, .02, .36, .7, .68, .09, .02); g.b("velours", 0, .03, .44, .6, .6, .1, .035)
    dos = [(-.29, .6), (-.29, 1.14), (-.2, 1.28), (0, 1.34), (.2, 1.28), (.29, 1.14), (.29, .6)]; g.plaque("or", [(u, -.33, v) for u, v in dos], (0, 1, 0), .05, .01); g.plaque("velours", [(u * .82, -.285, .97 + (v - .97) * .84) for u, v in dos], (0, 1, 0), .035, .012)
    g.fus("or", [(u, -.29, v) for u, v in dos], [(.024, .024)] * 7, 7); crane(g, "or", 0, -.26, 1.42, .085)
    for s in (-1, 1): g.fus("or", [(s * .06, -.28, 1.36), (s * .15, -.28, 1.4), (s * .22, -.28, 1.34), (s * .2, -.28, 1.29), (s * .15, -.28, 1.31)], [(.018, .018)] * 4 + [(.01, .01)], 7)
    for u in (-.14, 0, .14):
        for v in (.76, .92, 1.08): g.t("or", u, -.25, v, [(0, .012), (.008, .006)], 7, "f")
    marteaux(g, "or", 0, .358, .405, .05, .01)


def grand_candelabre(g):
    """Un candélabre d'argent sur pied, sept cierges sur deux rangs."""
    for j in range(3): a = TOUR * j / 3 + math.pi / 2; g.fus("argent", [(0, 0, .22), (.12 * math.cos(a), .12 * math.sin(a), .18), (.24 * math.cos(a), .24 * math.sin(a), .06), (.29 * math.cos(a), .29 * math.sin(a), .025)], [(.03, .03), (.028, .025), (.022, .02), (.035, .022)], 8)
    g.t("argent", 0, 0, .14, [(0, .03), (.04, .06), (.1, .05), (.14, .024), (.4, .03), (.5, .055), (.56, .03), (.62, .022), (1.0, .026), (1.06, .055), (1.12, .03), (1.2, .02), (1.42, .02), (1.46, .04), (1.5, .02)], 14)
    r, z0, z1 = .3, 1.2, 1.42
    for j in range(6):
        a = TOUR * j / 6; c, s = math.cos(a), math.sin(a); g.fus("argent", [(0, 0, z0 + .02), (.13 * c, .13 * s, z0 - .06), (.25 * c, .25 * s, z0 + .02), (r * c, r * s, z1 - .06), (r * c, r * s, z1)], [(.014, .014)] * 5, 7); bobeche(g, r * c, r * s, z1, .24 + .03 * (j % 2))
    bobeche(g, 0, 0, 1.64, .26)


def bobeche(g, x, f, z, h):
    g.t("argent", x, f, z, [(-.01, .014), (.005, .05), (.014, .052), (.012, .02), (.045, .022)], 12); g.t("cire", x, f, z + .036, [(0, .016), (h - .03, .0145), (h - .02, .005)], 8); g.flamme(x, f, z + h + .008, .055)


def portrait_de_famille(g):
    """Un ancêtre des Karstadt en pied de cape, sa fraise et sa chaîne d'or, dans un grand cadre sculpté."""
    l, b, h = 1.44, .72, 2.78; c = (b + h) / 2; H = h - b
    g.b("brun", 0, .012, b + .06, l - .12, .024, H - .12)
    for s in (-1, 1): g.b("or", s * (l / 2 - .06), .035, b, .12, .07, H, .02); g.b("or", 0, .035, c + s * (H / 2 - .06) - .06, l, .07, .12, .02); g.b("or", s * (l / 2 - .135), .03, b + .12, .02, .05, H - .24, .004); g.b("or", 0, .03, c + s * (H / 2 - .135) - .01, l - .24, .05, .02, .004)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (l / 2 - .06), c + sz * (H / 2 - .06); g.t("or", x, .06, z, [(0, .085), (.012, .08), (.02, .05), (.032, .045), (.036, .01)], 12, "f")
            for d in (0, 1): p = [(x - sx * (.1 + .07 * k) * (1 - d), .072, z - sz * (.1 + .07 * k) * d) for k in range(4)]; g.fus("or", [(u + sx * .018 * math.sin(k * 1.6) * d, f, w + sz * .018 * math.sin(k * 1.6) * (1 - d)) for k, (u, f, w) in enumerate(p)], [(.014, .02), (.014, .022), (.012, .016), (.004, .004)], 6)
    F = .026; z = 1.0; plat = lambda mat, pts, e=.006, f=F: g.plaque(mat, [(u, f, z + v) for u, v in pts], (0, 1, 0), e, .001)
    plat("noir", [(-.5, -.14), (.5, -.14), (.5, .42), (.42, .78), (.24, .94), (-.24, .94), (-.42, .78), (-.5, .42)], .008)  # l'habit
    for s in (-1, 1): plat("bois", [(s * .5, .4), (s * .42, .78), (s * .25, .93), (s * .16, .93), (s * .26, .5), (s * .3, -.14), (s * .5, -.14)][::s], .012)  # la cape bordée
    for k in range(18): a = TOUR * k / 18; g.fus("blanc", [(.1 * math.cos(a), F + .012, z + .95 + .05 * math.sin(a)), (.25 * math.cos(a), F + .016, z + .95 + .11 * math.sin(a))], [(.012, .014), (.014, .032)], 6)  # la fraise
    g.fus("rose", [(0, F + .012, z + .94), (0, F + .018, z + 1.03), (0, F + .02, z + 1.14), (0, F + .018, z + 1.24), (0, F + .012, z + 1.3)], [(.012, .055), (.02, .095), (.024, .115), (.02, .105), (.01, .06)], 12)  # le visage
    g.fus("brun", [(0, F + .02, z + .9), (0, F + .034, z + 1.0), (0, F + .038, z + 1.06)], [(.005, .015), (.012, .062), (.006, .05)], 8); g.fus("brun", [(-.075, F + .043, z + 1.075), (0, F + .046, z + 1.093), (.075, F + .043, z + 1.075)], [(.004, .008), (.006, .014), (.004, .008)], 6)
    for s in (-1, 1): g.fus("noir", [(s * .024, F + .044, z + 1.17), (s * .064, F + .04, z + 1.17)], [(.003, .006)] * 2, 5); g.fus("brun", [(s * .018, F + .043, z + 1.2), (s * .075, F + .036, z + 1.197)], [(.003, .006)] * 2, 5)
    g.fus("rose", [(0, F + .042, z + 1.18), (.004, F + .052, z + 1.11)], [(.006, .008), (.01, .015)], 6)
    plat("noir", [(-.24, 1.25), (.24, 1.27), (.2, 1.34), (.13, 1.36), (.11, 1.46), (-.1, 1.45), (-.13, 1.34), (-.21, 1.31)], .03, F + .008); g.fus("blanc", [(.09, F + .042, z + 1.36), (.2, F + .046, z + 1.46), (.3, F + .042, z + 1.4)], [(.006, .02), (.008, .035), (.003, .006)], 7)  # le chapeau et sa plume
    ch = [(-.3 + .6 * j / 14, .8 - .34 * math.sin(math.pi * j / 14)) for j in range(15)]
    for u, v in ch: g.t("or", u, F + .012, z + v, [(0, .021), (.008, .019), (.012, .008)], 8, "f")
    g.t("or", 0, F + .012, z + .4, [(0, .055), (.01, .05), (.016, .02)], 12, "f"); marteaux(g, "noir", 0, F + .028, z + .4, .035, .003)
    for s in (-1, 1): plat("rose", [(s * .1, .1), (s * .2, .12), (s * .24, .06), (s * .2, .0), (s * .1, .02)][::s], .02, F + .01); plat("blanc", [(s * .2, .15), (s * .29, .13), (s * .29, -.02), (s * .2, -.02)][::s], .018, F + .008)
    g.b("or", 0, .055, b + .012, .5, .045, .075, .01)


def banniere_des_karstadt(g):
    """La bannière noire et jaune de la maison, ses deux marteaux rouges."""
    l, h, b = .92, 2.86, .5; g.fus("bois", [(-.56, .08, h), (.56, .08, h)], [(.024, .024)] * 2, 8)
    for s in (-1, 1): g.t("or", s * .56, .08, h, [(-.05, .012), (-.015, .042), (.015, .042), (.05, .01)], 10, "x"); g.fus("bois", [(s * .42, 0, h + .06), (s * .42, .08, h)], [(.015, .015)] * 2, 6)
    m = 14; y = lambda x, t: .08 + .018 * math.sin(x * 11) * t
    for k in range(4):
        x0, p = -l / 2 + l * k / 4, l / 4; bas = lambda x: b + .22 * abs(math.cos(math.pi * x / l))
        g.nappe("noir" if k % 2 else "jaune", [[(x0 + p * j / 6, y(x0 + p * j / 6, i / m), h + (bas(x0 + p * j / 6) - h) * i / m) for j in range(7)] for i in range(m + 1)], (0, .008, 0))
    for s in (-1, 1): g.fus("or", [(s * l / 2, y(s * l / 2, i / m) + .004, h + (b - h) * i / m) for i in range(m + 1)], [(.01, .014)] * (m + 1), 5)
    g.t("jaune", 0, .1, 1.86, [(0, .3), (.008, .295)], 28, "f"); g.tore("or", "f", 0, .108, 1.86, .3, .014, (30, 5)); marteaux(g, "rouge", 0, .11, 1.86, .24, .012)


def coffre_fort_des_karstadt(g):
    """Le coffre-fort de la banque : tôle rivetée, cinq serrures et les marteaux de la maison."""
    L, W, H = 1.12, .62, .74
    for s in (-1, 1):
        for t in (-1, 1): g.b("bois", s * (L / 2 - .1), t * (W / 2 - .1), 0, .13, .13, .07, .02)
    g.b("fer", 0, 0, .06, L - .04, W - .04, H - .2, .008); g.b("fer", 0, 0, H - .13, L, W, .12, .012); g.b("fer", 0, 0, H - .015, L - .14, W - .14, .02, .006)
    for x in (-.48, -.24, .24, .48): g.b("fer", x, 0, .07, .06, W - .005, H - .22, .003); g.b("fer", x, 0, H - .12, .06, W + .012, .115, .003)
    for z in (.1, H - .19): g.b("fer", 0, 0, z, L - .015, W - .012, .045, .003)
    for x in (-.48, -.24, .24, .48):
        for z in (.16, .28, .4, H - .07): g.t("or" if z > .6 else "fer", x, W / 2 - .003 + (.008 if z > .6 else 0), z, [(0, .014), (.006, .011), (.01, .003)], 8, "f")
    g.t("or", 0, W / 2 - .02, .33, [(0, .15), (.012, .145), (.018, .13)], 24, "f"); marteaux(g, "noir", 0, W / 2 - .002, .33, .105, .008)
    for x in (-.36, -.12, .12, .36, 0): g.b("or", x, W / 2 + .004, H - .115, .07, .014, .085, .004); g.b("noir", x, W / 2 + .011, H - .095, .012, .004, .035)
    for s in (-1, 1): g.tore("fer", "x", s * (L / 2 + .01), 0, .36, .075, .012, (16, 6)); g.b("fer", s * (L / 2 - .015), 0, .41, .03, .07, .06, .006)


def table_sous_sa_nappe(g):
    """Une longue table de la grande salle sous sa nappe grise de poussière, deux chandeliers éteints."""
    L, W, H = 2.9, .8, .77
    for x in (-L / 2 + .22, 0, L / 2 - .22):
        for f in (-.24, .24): pied_tourne(g, "bois", x, f, H - .05, .045)
    g.b("bois", 0, 0, H - .06, L - .05, W - .05, .06, .006); g.b("ecru", 0, 0, H - .002, L, W, .014, .005)
    pli = lambda j: .5 + .5 * math.sin(j * .8 + math.sin(j * .31) * 1.7)
    for s in (-1, 1):
        g.nappe("ecru", [[(-L / 2 + L * j / 64, s * (W / 2 + (.008 + .03 * pli(j)) * i / 4), H + .008 - (.42 + .05 * math.sin(j * .37 + s)) * i / 4) for j in range(65)] for i in range(5)], (0, -s * .008, 0))
        g.nappe("ecru", [[(s * (L / 2 + (.008 + .025 * pli(j * 1.4)) * i / 4), -W / 2 + W * j / 20, H + .008 - .44 * i / 4) for j in range(21)] for i in range(5)], (-s * .008, 0, 0))
    for x, f, l in ((-.95, .12, .5), (.1, -.12, .7), (1.0, .08, .42)): g.t("blanc", x, f, H + .011, [(0, l * .3), (.003, l * .28)], 14)
    for x in (-.62, .7):
        g.t("acier", x, 0, H + .012, [(0, .07), (.012, .075), (.025, .03), (.1, .016), (.14, .028), (.18, .015), (.24, .02), (.26, .045), (.27, .02)], 12); g.t("cire", x, 0, H + .28, [(0, .012), (.05, .013), (.058, .004)], 7)
        for k in range(3): a = k * 2.1; g.fus("cire", [(x + .012 * math.cos(a), .012 * math.sin(a), H + .3), (x + .03 * math.cos(a), .03 * math.sin(a), H + .27), (x + .038 * math.cos(a), .038 * math.sin(a), H + .2)], [(.005, .005), (.006, .006), (.004, .004)], 5)


def autel_de_khaine(g):
    """La pierre gravée du Seigneur du Meurtre sur deux caisses, ses treize trophées, ses cierges rouges, la dague serpentine dessous."""
    a = g.a; H = .6
    for s in (-1, 1):
        x = s * .52; g.b("bois", x, 0, .02, .5, .5, H - .06, .004)
        for f in (-.25, .25):
            for z in (.0, H - .1): g.b("bois", x, f, z, .54, .03, .08, .004)
            for u in (-.24, .24): g.b("bois", x + u, f, 0, .05, .036, H - .02, .004)
        for u in (-.255, .255):
            for z in (.0, H - .1): g.b("bois", x + u, 0, z, .03, .5, .08, .004)
        g.b("bois", x, 0, H - .04, .56, .54, .04, .004)
    # la pierre : un bloc aux bords éclatés, gravé sur sa tranche
    bord = [(-.52, -.2), (-.46, -.25), (.1, -.25), (.44, -.23), (.53, -.12), (.5, .14), (.42, .24), (-.08, .25), (-.44, .23), (-.54, .1)]
    g.plaque("granit", [(x, f, H) for x, f in bord], (0, 0, 1), .2, .012)
    for k, x in enumerate((-.32, -.16, 0, .16, .32)):  # des visages inhumains, tordus, gueule ouverte
        c = lambda u, v: (x + u + .02 * math.sin(k * 2.1) * (v / .07), .246, H + .095 + v)
        rond = lambda ou, ov, r, h, n: [c(ou + r * math.cos(TOUR * i / n), ov + h * math.sin(TOUR * i / n)) for i in range(n + 1)]
        for trait, e in ((rond(0, 0, .05, .08, 9), .005), (rond(.003, -.038, .019, .026 + .006 * (k % 3), 7), .007), ([c(-.036, .04), c(-.012, .016)], .008), ([c(.036, .034), c(.012, .016)], .008)):
            for p, q in zip(trait, trait[1:]): g.fil("noir", p, q, e, 4)
    z = H + .2
    # les treize pouces, sur trois rangs, du plus frais au plus sec
    for k in range(13):
        x, f = -.3 + .1 * (k % 5) + .02 * (k // 5), .1 - .1 * (k // 5); b = a.uniform(-.6, .6); d = (.026 * math.sin(b), .026 * math.cos(b)); sec = k / 13
        g.fus("ambree" if k < 6 else "os", [(x - d[0], f - d[1], z + .008), (x, f, z + .012 - .003 * sec), (x + d[0], f + d[1], z + .009)], [(.008, .008), (.011 - .003 * sec, .01 - .003 * sec), (.007, .006)], 7)
    # la coupe et le crâne
    crane(g, "os", .33, -.02, z + .07, .11)
    # les cierges rouges, collés de cire aux caisses et à la pierre
    for x, f, z0, h in ((-.7, .12, H, .16), (-.66, -.1, H, .1), (.72, .1, H, .19), (.68, -.12, H, .12), (-.44, -.14, z, .2), (.44, .14, z, .09)):
        g.t("laque", x, f, z0, [(0, .045), (.008, .038), (.014, .022), (h, .018), (h + .008, .006)], 9); g.flamme(x, f, z0 + h + .008, .05)
        for k in range(4): b = k * 1.7 + x * 9; g.fus("laque", [(x + .017 * math.cos(b), f + .017 * math.sin(b), z0 + h), (x + .021 * math.cos(b), f + .021 * math.sin(b), z0 + h * .6), (x + .022 * math.cos(b), f + .022 * math.sin(b), z0 + h * .4)], [(.005, .005), (.006, .006), (.004, .004)], 5)
    # le tissu noir au fil rouge et la dague à la lame ondée
    g.b("noir", 0, .16, .0, .52, .34, .008, .003)
    for s in (-1, 1): g.b("rouge", 0, .16 + s * .15, .008, .46, .008, .003); g.b("rouge", s * .23, .16, .008, .008, .28, .003)
    ond = [(-.06 + .028 * k, .16 + .012 * math.sin(k * 1.25) * (1 - k / 11)) for k in range(11)]
    g.fus("acier", [(x, f, .018) for x, f in ond], [(.019 * (1 - k / 10.5), .004) for k in range(11)], 6); g.b("noir", -.075, .16, .009, .02, .1, .018, .004); g.fus("bois", [(-.08, .16, .02), (-.13, .16, .024), (-.19, .16, .02)], [(.011, .011), (.014, .012), (.012, .012)], 7)


def haie_du_labyrinthe(g):
    """Un pan de deux mètres du labyrinthe, haut de trois mètres et demi : l'épine dense, laissée sans taille, ses ronces qui débordent."""
    a = g.a; L, W, H = 2., .5, 3.3; n = 14
    tour = [(-.5, i / 9) for i in range(9)] + [(-.5 + j / 4, 1.) for j in range(4)] + [(.5, 1 - i / 9) for i in range(10)]
    anneaux = []
    for t in range(n + 1):
        x = -L / 2 + L * t / n; libre = 0 if t in (0, n) else 1
        anneaux.append([P(x, u * (W - .02 - libre * .13 * a.random()), .0 + v * H - (libre * .16 * a.random() if v == 1. else 0)) for u, v in tour])
    geometrie.coque(g.m["vegetal"], anneaux, "vegetal")
    for x in (-.72, -.2, .33, .8): g.fus("bois", [(x, 0, 0), (x + .04, .02, .4), (x - .03, 0, .9)], [(.05, .05), (.04, .04), (.02, .02)], 6)
    for k in range(26):  # les ronces : une tige qui sort, retombe, ses feuilles et ses épines
        s = -1 if k % 2 else 1; x, z = a.uniform(-.86, .86), a.uniform(.5, 3.15); f = s * .22; d = a.uniform(-.1, .1); e = a.uniform(.03, .06)
        p = [(x, f, z), (x + d * .4, f + s * e, z + .1), (x + d * .8, f + s * (e + .015), z + .02), (x + d, f + s * e, z - .16)]; g.fus("bois", p, [(.007, .007), (.006, .006), (.005, .005), (.002, .002)], 4)
        for q in p[1:]:
            b = a.uniform(0, TOUR); g.fus("vegetal", [q, (q[0] + .04 * math.cos(b), q[1], q[2] + .04 * math.sin(b)), (q[0] + .09 * math.cos(b), q[1], q[2] + .09 * math.sin(b))], [(.003, .003), (.024, .006), (.002, .002)], 4)
    for k in range(640):  # le feuillage : des touffes serrées, pointe vers le jour, sur les deux faces et la cime
        cime = k % 9 == 0; s = -1 if k % 2 else 1; b = a.uniform(-1.1, 1.1); r = a.uniform(.11, .19)
        x, f, z = (a.uniform(-.92, .92), a.uniform(-.2, .2), H - .06) if cime else (a.uniform(-.92, .92), s * (W / 2 - .06), a.uniform(.06, H - .06))
        d = (r * math.sin(b), a.uniform(-.05, .05), r) if cime else (r * math.sin(b), s * a.uniform(.03, .07), r * math.cos(b) * .8)
        g.fus("vegetal", [(x - d[0] * .5, f, z - d[2] * .5), (x + d[0] * .2, f + d[1], z + d[2] * .2), (x + d[0], f + d[1] * .7, z + d[2])], [(.006, .006), (.062, .012), (.002, .002)], 4)
    for k in range(9):  # les rejets de la cime
        x = -.85 + .21 * k; h = a.uniform(.06, .18); g.fus("vegetal", [(x, 0, H - .1), (x + .03, .02, H + h * .5), (x + a.uniform(-.05, .05), 0, H + h)], [(.04, .04), (.045, .03), (.004, .004)], 5)


def bassin_aux_nenuphars(g):
    """Un des étangs du parc : la margelle basse, l'eau dormante, les nénuphars en fleur."""
    a = g.a; L, W = 3.4, 2.3
    ovale = lambda k, n, r: (L / 2 * r * math.cos(TOUR * k / n), W / 2 * r * math.sin(TOUR * k / n))
    n = 26
    for k in range(n):
        p, q, r, s = ovale(k + .03, n, 1), ovale(k + .97, n, 1), ovale(k + .97, n, .84), ovale(k + .03, n, .84); g.plaque("pierre", [(*u, 0) for u in (p, q, r, s)], (0, 0, 1), a.uniform(.2, .225), .012)
    g.plaque("eau", [(*ovale(k, 40, .87), 0) for k in range(40)], (0, 0, 1), .13, .001)
    for k in range(13):
        b = k * 2.39996; r = .72 * math.sqrt((k + .5) / 13); x, f = L / 2 * r * math.cos(b), W / 2 * r * math.sin(b); R = a.uniform(.09, .15); c = a.uniform(0, TOUR)
        g.plaque("vegetal", [(x, f, .134)] + [(x + R * math.cos(c + .25 + (TOUR - .5) * j / 12), f + R * math.sin(c + .25 + (TOUR - .5) * j / 12), .134) for j in range(13)], (0, 0, 1), .006, .001)
        if k % 3 == 1:
            for rang, (l, h) in enumerate(((.075, .03), (.055, .06))):
                for j in range(7): d = TOUR * (j + rang / 2) / 7; g.fus("blanc", [(x, f, .142), (x + l * .6 * math.cos(d), f + l * .6 * math.sin(d), .142 + h * .5), (x + l * math.cos(d), f + l * math.sin(d), .142 + h)], [(.004, .004), (.016, .006), (.002, .002)], 5)
            g.t("jaune", x, f, .142, [(0, .016), (.02, .018), (.03, .006)], 7)


def estrade_d_honneur(g):
    """Le plancher bas de la table haute : ses lames, sa contremarche moulurée."""
    a = g.a; L, W, H = 4.96, 2.26, .18; n = 13
    for k in range(n):
        f = -W / 2 + W * (k + .5) / n; coupe = a.uniform(-1.2, 1.2)
        for x0, x1 in ((-L / 2, coupe - .003), (coupe + .003, L / 2)): g.b("bois", (x0 + x1) / 2, f, H - .035, x1 - x0, W / n - .006, .033, .003)
    for s in (-1, 1):
        g.b("brun", 0, s * (W / 2 - .03), 0, L - .02, .04, H - .036, .004); g.b("brun", s * (L / 2 - .03), 0, 0, .04, W - .1, H - .036, .004)
        g.b("brun", 0, s * (W / 2 - .008), .0, L, .014, .04, .003)
    for x in (-1.6, 0, 1.6): g.b("bois", x, 0, 0, .08, W - .12, H - .036, .003)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
