"""Les décors de l'Imprimerie Engbart (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes

TOUR = 2 * math.pi


def feuille(g, x, f, z, l, h, normale="f", a=0., titre=True):
    """Une page imprimée : son titre, sa vignette et ses deux colonnes, dressée (`f`) ou à plat (`z`)."""
    c, s = math.cos(a), math.sin(a); d = .0025
    if normale == "z": q = lambda u, v, w=0.: (x + u * c - v * s, f + u * s + v * c, z + w); n = (0, 0, 1)
    else: q = lambda u, v, w=0.: (x + u * c - v * s, f + w, z + u * s + v * c); n = (0, 1, 0)
    pave = lambda mat, u0, u1, v0, v1, w, e: g.plaque(mat, [q(u0, v0, w), q(u1, v0, w), q(u1, v1, w), q(u0, v1, w)] if normale == "z" else [q(u0, v0, w), q(u0, v1, w), q(u1, v1, w), q(u1, v0, w)], n, e, .0004)
    pave("papier", -l / 2, l / 2, -h / 2, h / 2, 0, d)
    if titre: pave("noir", -.38 * l, .38 * l, .34 * h, .42 * h, d, .001); pave("noir", -.38 * l, -.04 * l, .08 * h, .27 * h, d, .001)
    for k in range(9):
        v = .25 - .072 * k
        if v < .07 or not titre: pave("noir", -.38 * l, -.04 * l, v * h, (v + .022) * h, d, .0008)
        pave("noir", .04 * l, (.38 - .1 * (k % 4 == 3)) * l, v * h, (v + .022) * h, d, .0008)


def presse_a_imprimer(g):
    """La presse à bras : ses jumelles, son sommier, la vis de fer, la platine, le marbre roulant et son tympan levé."""
    L, H = .92, 1.98
    for s in (-1, 1):
        g.b("bois", s * L / 2, -.1, 0, .14, .2, H, .012); g.b("bois", s * L / 2, -.02, 0, .2, .72, .14, .012); g.b("bois", s * L / 2, -.1, H - .02, .19, .25, .07, .012)
        g.fus("bois", [(s * L / 2, .26, .12), (s * L / 2, .0, .62)], [(.04, .05)] * 2, 4)
    for z, h, p in ((H - .3, .26, .22), (.96, .1, .18), (.38, .12, .2)): g.b("bois", 0, -.1, z, L, p, h, .012)
    g.t("fer", 0, -.1, 1.22, [(0, .05), (.03, .06), (.06, .032), (.2, .034)] + [(.2 + .032 * k, .034 + .011 * (k % 2)) for k in range(1, 9)] + [(.5, .034)], 12)
    g.t("fer", 0, -.1, 1.36, [(0, .062), (.02, .07), (.07, .07), (.09, .062)], 12); g.fus("fer", [(0, -.1, 1.4), (.26, .16, 1.41), (.44, .42, 1.4)], [(.02, .02), (.017, .017), (.015, .015)], 7); g.fus("bois", [(.4, .36, 1.4), (.47, .46, 1.4), (.5, .5, 1.4)], [(.024, .024), (.028, .028), (.018, .018)], 8)
    g.b("bois", 0, -.1, 1.06, .2, .2, .17, .01); g.b("fer", 0, -.1, .985 + .03, .5, .36, .05, .006)  # la boîte et la platine
    for s in (-1, 1): g.fil("fer", (s * .2, -.1, 1.06), (s * .08, -.1, 1.24), .006, 5)
    # le berceau, le marbre et la forme encrée
    for s in (-1, 1): g.b("bois", s * .27, .27, .72, .05, 1.2, .06, .006)
    for f in (-.3, .27, .84): g.b("bois", 0, f, .67, .62, .07, .06, .006)
    for s in (-1, 1): g.b("bois", s * .27, .82, 0, .06, .06, .69, .006)
    g.b("bois", 0, .42, .775, .54, .66, .05, .006); g.b("noir", 0, .42, .822, .44, .54, .028, .004)
    for r in range(9): g.b("fer", 0, .2 + .055 * r, .848, .38 - .06 * (r % 3 == 2), .02, .008, .001)
    # le tympan levé, sa feuille prise
    t = lambda u, v: (u, .74 + .12 * v, .86 + .52 * v)
    for s in (-1, 1): g.fus("bois", [t(s * .26, 0), t(s * .26, 1)], [(.014, .014)] * 2, 4)
    for v in (0, 1): g.fus("bois", [t(-.27, v), t(.27, v)], [(.014, .014)] * 2, 4)
    g.plaque("papier", [t(-.245, .03), t(.245, .03), t(.245, .97), t(-.245, .97)], (0, -.956, .294), .004, .001)
    for k in range(10): g.fus("noir", [(-.19, t(0, .14 + .08 * k)[1] - .006, t(0, .14 + .08 * k)[2]), (.19 - .07 * (k % 4 == 1), t(0, .14 + .08 * k)[1] - .006, t(0, .14 + .08 * k)[2])], [(.002, .005)] * 2, 4)
    # la manivelle du train et les balles à encrer
    g.fil("fer", (-.34, .2, .75), (.36, .2, .75), .014, 7); g.fus("fer", [(.35, .2, .75), (.36, .2, .58), (.42, .2, .57)], [(.011, .011)] * 3, 6)
    for x, f in ((-.46, .16), (-.46, .02)): g.t("cuir", x, f + .03, .14, [(0, .03), (.02, .07), (.06, .08), (.09, .05)], 11); g.t("bois", x, f + .03, .22, [(0, .02), (.05, .018), (.1, .026), (.13, .012)], 9)
    g.t("laiton", 0, .006, H - .17, [(0, .06), (.008, .055), (.014, .02)], 16, "f")


def casse_de_typographe(g):
    """Le pupitre du compositeur : ses deux casses pleines de caractères, le composteur, la copie et la chandelle."""
    L = 1.3
    for x in (-L / 2 + .05, L / 2 - .05): g.b("bois", x, -.28, 0, .07, .07, 1.36, .006); g.b("bois", x, .3, 0, .07, .07, .9, .006); g.b("bois", x, 0, .16, .05, .58, .06, .005)
    for k in range(5): g.b("bois", 0, 0, .3 + .11 * k, L - .06, .6, .012, .002); g.b("bois", 0, .3, .315 + .11 * k, L - .16, .02, .085, .003); g.t("laiton", 0, .31, .357 + .11 * k, [(0, .014), (.02, .01), (.026, .018)], 8, "f")
    for (f0, z0), (f1, z1), n in (((.36, .92), (-.02, 1.05), 4), ((-.03, 1.08), (-.32, 1.36), 4)):
        d = math.hypot(f1 - f0, z1 - z0); u = ((f1 - f0) / d, (z1 - z0) / d); w = (abs(u[1]), abs(u[0]))
        p = lambda x, t, h: (x, f0 + u[0] * t + w[0] * h, z0 + u[1] * t + w[1] * h)
        g.plaque("bois", [p(-L / 2, 0, 0), p(L / 2, 0, 0), p(L / 2, d, 0), p(-L / 2, d, 0)], (0, w[0], w[1]), .014, .002)
        for x in [-L / 2 + .01 + (L - .02) * i / 12 for i in range(13)]: g.plaque("bois", [p(x - .005, 0, .012), p(x + .005, 0, .012), p(x + .005, d, .012), p(x - .005, d, .012)], (0, w[0], w[1]), .035, .001)
        for t in [d * i / n for i in range(n + 1)]: g.plaque("bois", [p(-L / 2, max(0, t - .005), .012), p(L / 2, max(0, t - .005), .012), p(L / 2, min(d, t + .005), .012), p(-L / 2, min(d, t + .005), .012)], (0, w[0], w[1]), .035, .001)
        for i in range(12):
            for j in range(n):
                x = -L / 2 + .01 + (L - .02) * (i + .5) / 12; t = d * (j + .5) / n
                for k in range(3): a, b = x + g.a.uniform(-.03, .03), t + g.a.uniform(-.022, .022); g.fus("argent" if g.a.random() > .2 else "noir", [p(a - .012, b, .02 + .006 * k), p(a + .012, b + g.a.uniform(-.012, .012), .023 + .006 * k)], [(.0045, .0045)] * 2, 4)
    g.b("bois", 0, .37, .9, L, .02, .05, .003); g.b("laiton", -.28, .3, .985, .26, .05, .008, .001); g.b("laiton", -.28, .275, .99, .26, .008, .02, .001)
    for k in range(9): g.b("argent", -.38 + .021 * k, .302, .993, .014, .03, .026, .001)
    feuille(g, .36, -.336, 1.52, .2, .27); g.fus("bois", [(.36, -.345, 1.34), (.36, -.35, 1.68)], [(.01, .006)] * 2, 4); g.b("bois", -.45, -.3, 1.36, .16, .12, .015, .003); g.bougie(-.45, -.3, 1.375, .12, .02)


def feuilles_qui_sechent(g):
    """Trois cordes sous le plafond, le journal d'hier à sécher sur chacune."""
    for f in (-.36, 0, .36):
        for s in (-1, 1): g.t("fer", s * 1.42, f, 2.44, [(0, .012), (.05, .012), (.06, .02)], 7)
        y = lambda x: 2.46 - .07 * (1 - (x / 1.42) ** 2); g.fus("corde", [(1.42 * k / 5, f, y(1.42 * k / 5)) for k in range(-5, 6)], [(.006, .006)] * 11, 5)
        for k in range(8):
            x = -1.18 + .335 * k + g.a.uniform(-.02, .02)
            if g.a.random() < .1: continue
            l, h = .27, .38; z = y(x); a = g.a.uniform(-.03, .03); feuille(g, x, f + .008, z - h / 2, l, h, "f", a); g.plaque("papier", [(x + u, f - .012, z - v) for u, v in ((-l / 2, 0), (-l / 2, .72 * h), (l / 2, .72 * h), (l / 2, 0))], (0, -1, 0), .0025, .0004); g.b("papier", x, f, z - .004, l, .02, .008, .002)


def rames_de_papier(g):
    """Les rames sur leur palette, ficelées, une pile de journaux entamée au-dessus."""
    for x in (-.42, 0, .42): g.b("bois", x, 0, 0, .08, .62, .07, .004)
    for f in (-.22, 0, .22): g.b("bois", 0, f, .07, 1.0, .16, .02, .003)
    for x, n in ((-.26, 5), (.25, 3)):
        for k in range(n):
            z = .092 + .115 * k; a, b = g.a.uniform(-.012, .012), g.a.uniform(-.012, .012); g.b("papier", x + a, b, z, .44, .56, .108, .003)
            for r in (.027, .054, .081): g.b("noir", x + a, b, z + r, .4405, .5605, .0012)
            g.b("corde", x + a, b, z - .001, .012, .566, .112, .002); g.b("corde", x + a, b, z - .001, .446, .012, .112, .002)
    z = .092 + .115 * 3
    for k in range(9): g.b("papier", .25 + g.a.uniform(-.015, .015), g.a.uniform(-.015, .015), z + .009 * k, .3, .42, .008, .001)
    feuille(g, .25, .0, z + .083, .29, .41, "z", .06); g.b("jute", -.26, .0, .092 + .115 * 5, .4, .42, .02, .008); feuille(g, -.26, .02, .092 + .115 * 5 + .021, .28, .38, "z", -.2)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
