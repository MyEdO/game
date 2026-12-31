"""Les décors de l'Éperon d'Étain (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, clous, planches

TOUR = 2 * math.pi


def eperon(g, mat, x, f, z, k, e):
    """Un éperon à molette, dressé, long de 2 `k` : la branche en fourche, la tige, l'étoile à sept pointes."""
    g.tube(mat, [(x - .3 * k, f, z - k), (x - .33 * k, f, z - .62 * k), (x - .24 * k, f, z - .3 * k), (x, f, z - .14 * k), (x + .24 * k, f, z - .3 * k), (x + .33 * k, f, z - .62 * k), (x + .3 * k, f, z - k)], .062 * k, 8)
    for s in (-1, 1): g.tore(mat, "f", x + s * .3 * k, f, z - 1.02 * k, .075 * k, .022 * k, (12, 5))
    g.fus(mat, [(x, f, z - .2 * k), (x, f, z + .1 * k), (x, f, z + .36 * k)], [(.075 * k, .06 * k), (.05 * k, .05 * k), (.065 * k, .055 * k)], 9)
    c = z + .62 * k; g.plaque(mat, [(x + r * k * math.sin(TOUR * j / 14), f - e / 2, c + r * k * math.cos(TOUR * j / 14)) for j, r in ((j, .15 if j % 2 else .38) for j in range(14))], (0, 1, 0), e, .003); g.t(mat, x, f, c, [(-e * .8, .06 * k), (e * .8, .06 * k)], 10, "f")


# les décors
def tenture_a_l_eperon(g):
    """La tenture rouge de l'arène, effrangée, l'éperon d'étain en son milieu."""
    F, L, z0, z1 = -.05, 1.3, .7, 2.7
    g.fil("bois", (-L / 2 - .12, F, z1 + .02), (L / 2 + .12, F, z1 + .02), .024, 9)
    for k in range(7): x = L * (k / 6 - .5) * .96; g.tore("corde", "x", x, F, z1 + .012, .034, .007, (12, 5))
    n, m = 26, 10; y = lambda u, t: F + .014 + .02 * t * math.sin(u * 21) + .01 * math.sin(u * 9 + 4 * t); dent = lambda i: (.0, .11, .04, .16, .02, .09, .2, .05)[i % 8]
    g.nappe("rouge", [[(L * (i / n - .5) * (1 - .03 * k / m), y(i / n, k / m), z1 - (z1 - z0) * k / m + (dent(i) if k == m else 0)) for i in range(n + 1)] for k in range(m + 1)], (0, .004, 0))
    eperon(g, "argent", 0, F + .06, 1.72, .46, .024)


def tete_de_dragon(g):
    """La tête du dragon de scène, de bois peint et de toile, enfilée sur son pied."""
    g.b("bois", 0, 0, 0, .5, .08, .05, .008); g.b("bois", 0, 0, 0, .08, .5, .05, .008); g.fil("bois", (0, 0, .04), (0, -.02, 1.16), .024, 8)
    z = 1.32; q = lambda u, v, w: (u, v, z + w)
    # le crâne et le mufle, tournés vers le front
    g.fus("rouge", [q(0, -.3, -.12), q(0, -.22, .02), q(0, -.08, .07), q(0, .08, .05), q(0, .26, .0), q(0, .42, -.01), q(0, .5, -.03)], [(.12, .14), (.19, .18), (.21, .17), (.165, .11), (.12, .075), (.115, .07), (.05, .035)], 12)
    # la mâchoire, tenue par sa charnière de cuir et de clous
    g.fus("rouge", [q(0, -.14, -.16), q(0, .04, -.2), q(0, .24, -.215), q(0, .4, -.2), q(0, .45, -.18)], [(.13, .05), (.135, .042), (.1, .036), (.085, .03), (.03, .015)], 11); g.fus("noir", [q(0, -.1, -.08), q(0, .1, -.1), q(0, .3, -.1)], [(.12, .06), (.1, .05), (.06, .03)], 9)
    for s in (-1, 1):
        g.t("fer", s * .172, -.1, z - .1, [(-.012, .026), (.012, .026)], 10, "x")
        for k in range(6): f = .1 + .06 * k; u = s * (.13 - .012 * k); g.fus("ivoire", [q(u, f, -.045 - .006 * k), q(u * .97, f + .004, -.105 - .008 * (k % 2))], [(.017, .02), (.001, .001)], 6)
        for k in range(5): f = .1 + .06 * k; u = s * (.118 - .012 * k); g.fus("ivoire", [q(u, f, -.18), q(u, f + .006, -.13)], [(.015, .017), (.001, .001)], 6)
        # l'œil peint sous son arcade, la narine, la corne, l'oreille en toile
        g.t("jaune", s * .145, .03, z + .105, [(-.03, .03), (.0, .048), (.022, .036), (.032, .01)], 12, "f"); g.fus("noir", [q(s * .147, .052, .135), q(s * .147, .064, .105), q(s * .147, .052, .075)], [(.003, .004), (.009, .006), (.003, .004)], 6)
        g.fus("ocre", [q(s * .07, .1, .15), q(s * .15, .05, .175), q(s * .215, -.05, .16)], [(.016, .02), (.03, .028), (.01, .01)], 7); g.t("noir", s * .05, .455, z + .035, [(-.012, .02), (.012, .012)], 8, "f")
        g.fus("ivoire", [q(s * .12, -.16, .14), q(s * .2, -.26, .25), q(s * .22, -.4, .33), q(s * .19, -.52, .35)], [(.036, .036), (.03, .03), (.018, .018), (.002, .002)], 8)
        g.nappe("ocre", [[q(s * (.17 + .15 * a), -.17 - .12 * a - .05 * b, .02 + .05 * b * (1 + a) + .1 * a) for b in (-1, 0, 1)] for a in (0, .5, 1)], (0, .005, 0))
    for k in range(6): t = k / 5; g.plaque("ocre", [(-.004, -.34 + .5 * t, z + .1 + .13 * math.sin(math.pi * (.25 + .6 * t))), (-.004, -.25 + .5 * t, z + .1 + .13 * math.sin(math.pi * (.25 + .6 * t))), (-.004, -.35 + .5 * t, z + .2 + .15 * math.sin(math.pi * (.25 + .6 * t)))], (1, 0, 0), .01, .002)
    # la jupe de toile qui cache le porteur
    n = 18; g.nappe("rouge", [[(r * math.cos(TOUR * i / n) * (1 + .1 * math.cos(5 * TOUR * i / n) * w), -.24 + r * .8 * math.sin(TOUR * i / n) * (1 + .1 * math.cos(5 * TOUR * i / n) * w), h + .05 * w * math.sin(3 * TOUR * i / n)) for i in range(n + 1)] for h, r, w in ((z - .04, .13, 0), (z - .24, .19, .4), (z - .5, .23, .8), (z - .74, .25, 1))], (0, 0, -.006))


def table_des_accessoires(g):
    """La table des accessoires de scène : la couronne de laiton, le heaume cabossé, le glaive de bois, les pots de fard, le manuscrit."""
    for i in range(3): g.b("bois", 0, (i - 1) * .235, .78, 1.7, .226, .045, .006)
    for s in (-1, 1): g.b("bois", s * .66, 0, .7, .09, .66, .08, .008); [g.fil("bois", (s * .66, d * .28, 0), (s * .62, d * .2, .72), .03, 6) for d in (-1, 1)]; g.b("bois", s * .65, 0, .24, .05, .48, .06, .006)
    g.b("bois", 0, 0, .25, 1.26, .06, .04, .006); z = .826
    n = 14; g.nappe("rouge", [[(-.62 + .36 * i / n, f, h + (.02 * math.sin(i * 1.3) if k == 3 else .003 * math.sin(i))) for i in range(n + 1)] for k, (f, h) in enumerate(((-.2, z + .004), (.352, z + .004), (.372, z - .05), (.378, .5)))], (0, .004, .004))
    # la couronne sur l'étoffe
    c = (-.44, .1); r = .1; pts = []
    for j in range(17): a = TOUR * j / 16; pts.append((a, .13 if j % 2 == 0 else .06))
    g.nappe("or", [[(c[0] + r * math.cos(a), c[1] + r * math.sin(a), z + .012 + (0 if k == 0 else h)) for a, h in pts] for k in (0, 1)], (0, 0, .004)); g.tore("or", "z", c[0], c[1], z + .03, r, .008, (24, 6))
    for j in range(8): a = TOUR * j / 8; g.t("rouge", c[0] + r * math.cos(a), c[1] + r * math.sin(a), z + .15, [(-.01, .004), (0, .012), (.012, .004)], 7)
    # le heaume
    x, f = -.02, -.06; g.t("acier", x, f, z, [(0, .135), (.03, .115), (.09, .118), (.17, .125), (.24, .1), (.285, .05), (.295, .01)], 18); g.fus("acier", [(x, f - .12, z + .15), (x, f - .08, z + .26), (x, f + .02, z + .31), (x, f + .1, z + .25)], [(.007, .01)] * 4, 6); g.b("noir", x, f + .118, z + .15, .16, .02, .014); [g.t("noir", x + .03 * j, f + .121, z + .06 + .03 * abs(j % 2), [(-.004, .006), (.004, .006)], 6, "f") for j in range(-2, 3)]
    # le glaive de bois
    g.plaque("clair", [(.02, .2, z + .02), (.05, .17, z + .02), (.58, .2, z + .02), (.64, .225, z + .02), (.58, .25, z + .02), (.05, .23, z + .02)], (0, 0, 1), .014, .004); g.b("clair", .02, .2, z + .008, .035, .18, .034, .006); g.fil("cuir", (.0, .2, z + .026), (-.12, .199, z + .026), .015, 7); g.t("clair", -.13, .199, z + .026, [(-.02, .012), (0, .024), (.02, .012)], 8, "x")
    # les pots de fard et leurs pinceaux, le manuscrit déroulé
    for x, f, m, h in ((.3, -.16, "rouge", .11), (.41, -.2, "noir", .08), (.36, -.03, "papier", .07)): g.t("bois", x, f, z, [(0, .045), (h, .05), (h, .042), (h - .01, .042)], 12); g.t(m, x, f, z + h - .018, [(0, .041), (.006, .04)], 12)
    for k in range(3): a = 1.9 * k + .4; g.fil("clair", (.3, -.16, z + .06), (.3 + .06 * math.cos(a), -.16 + .06 * math.sin(a), z + .27), .005, 5); g.fus("noir", [(.3 + .06 * math.cos(a), -.16 + .06 * math.sin(a), z + .268), (.3 + .068 * math.cos(a), -.16 + .068 * math.sin(a), z + .31)], [(.007, .007), (.001, .001)], 5)
    g.nappe("papier", [[(.54 + .24 * u, f, h) for u in (0, .33, .66, 1)] for f, h in ((-.24, z + .02), (-.1, z + .006), (.06, z + .006), (.13, z + .012))], (0, 0, .003)); g.t("papier", .54, -.25, z + .03, [(0, .028), (.24, .028)], 12, "x"); [g.b("noir", .64 - .012 * (k % 3), -.18 + .03 * k, z + .0105, .15 - .03 * (k % 3), .004, .0015) for k in range(9)]
    g.tube("corde", [(-.8, .1, z + .01), (-.76, .2, z + .012), (-.7, .14, z + .012), (-.75, .04, z + .012), (-.8, .1, z + .02)], .009, 5)


def pieu_aux_chaines(g):
    """Le pieu de l'arène, lacéré, ses colliers, la chaîne et la muselière de l'ours."""
    g.t("bois", 0, 0, 0, [(0, .15), (.05, .145), (.6, .135), (1.2, .13), (1.42, .12), (1.46, .09)], 14)
    for h in (.52, .98): g.t("fer", 0, 0, h, [(0, .138), (.006, .147), (.054, .147), (.06, .138)], 18); clous(g, "fer", [(.147 * math.sin(a), .147 * math.cos(a), h + .03) for a in (-.6, 0, .6)], .01)
    for k in range(4): a = 1.5 * k + .3; g.plaque("bois", [(.137 * math.sin(a) + .02, .137 * math.cos(a), .68), (.137 * math.sin(a) + .05, .137 * math.cos(a), .7), (.137 * math.sin(a) + .03, .137 * math.cos(a), .9)], (math.sin(a), math.cos(a), 0), .012, .002)
    g.tore("fer", "x", 0, .18, 1.0, .042, .01, (14, 6)); pts = [(0, .2, .96), (.04, .3, .62), (.12, .42, .26), (.24, .5, .03), (.4, .46, .022), (.5, .32, .022), (.42, .2, .022), (.3, .26, .024)]
    for p, q in zip(pts, pts[1:]): g.chaine(p, q, "fer", .065, .024, .0075)
    # la muselière, tombée : ses anneaux de cuir et de fer
    x, f = .3, .3
    for r, h in ((.12, .012), (.1, .09), (.07, .16)): g.tore("cuir", "z", x, f, h + .004, r, .011, (18, 5))
    for k in range(6): a = TOUR * k / 6; g.tube("cuir", [(x + .12 * math.cos(a), f + .12 * math.sin(a), .014), (x + .1 * math.cos(a), f + .1 * math.sin(a), .094), (x + .07 * math.cos(a), f + .07 * math.sin(a), .164)], .009, 5)
    for k, (u, v, r) in enumerate(((-.24, .2, .1), (-.12, .36, .06), (.12, -.3, .08))): n = 9; g.plaque("sang", [(u + r * (1 + .25 * math.sin(3 * a + k)) * math.cos(a), v + r * (.8 + .2 * math.cos(2 * a)) * math.sin(a), .001) for a in (TOUR * j / n for j in range(n))], (0, 0, 1), .004, .001)


def ardoise_des_paris(g):
    """L'ardoise des paris : les cotes à la craie, l'ours d'un côté, les chiens de l'autre."""
    F, z0, z1, l = -.05, .95, 2.05, 1.1
    planches(g, "bois", -l / 2, l / 2, F, z0, z1, 5, .02); g.b("ardoise", 0, F + .03, z0 + .06, l - .14, .02, z1 - z0 - .12)
    for s in (-1, 1): g.b("bois", s * (l / 2 - .03), F + .035, z0, .06, .05, z1 - z0, .006); g.b("bois", 0, F + .035, z0 if s < 0 else z1 - .06, l - .1, .05, .06, .006)
    D = F + .041; tr = lambda *p: g.tube("blanc", [(x, D, z) for x, z in p], .0055, 4)
    tr((0, 1.06), (.004, 1.92)); tr((-.46, 1.68), (-.01, 1.69)); tr((.02, 1.69), (.46, 1.68))
    # l'ours et le chien, d'un trait
    tr((-.4, 1.72), (-.39, 1.8), (-.33, 1.85), (-.22, 1.86), (-.15, 1.84), (-.12, 1.87), (-.09, 1.84), (-.05, 1.81), (-.08, 1.79), (-.13, 1.78), (-.15, 1.72)); tr((.08, 1.72), (.09, 1.79), (.06, 1.85)); tr((.09, 1.79), (.3, 1.8), (.33, 1.87), (.37, 1.84), (.43, 1.82), (.38, 1.79), (.34, 1.76), (.32, 1.72))
    # les bâtons des mises, par cinq
    for k in range(4):
        z = 1.58 - .13 * k
        for s, n in ((-1, (9, 6, 12, 3)[k]), (1, (5, 11, 4, 8)[k])):
            x0 = -.44 if s < 0 else .05
            for j in range(n):
                p, r = divmod(j, 5); x = x0 + .13 * p
                if r < 4: tr((x + .022 * r, z - .07), (x + .022 * r + .004, z))
                else: tr((x - .012, z - .055), (x + .08, z - .012))
    g.tube("corde", [(.4, D, 1.0), (.44, D + .012, .92), (.43, D + .012, .8)], .004, 4); g.t("blanc", .43, D + .012, .75, [(0, .008), (.05, .01)], 7)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
