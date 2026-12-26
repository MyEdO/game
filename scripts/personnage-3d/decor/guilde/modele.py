"""La Guilde des Marchands et l'hôpital Saint-Bastien (#7264) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom,
chaque pièce une coque close (`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from geometrie import coque
from gestes import Gestes, P

TOUR = 2 * math.pi


def rond(x, f, z, r, n=16, a=0):
    """Un cercle debout, face au regard."""
    return [(x + r * math.cos(a + TOUR * k / n), f, z + r * math.sin(a + TOUR * k / n)) for k in range(n)]


def craie(g, mat, texte, lieu, h, r=.006):
    """Un mot à la craie : `lieu(u, v)` pose un point du mot, u vers la droite et v vers le haut."""
    for k, c in enumerate(texte):
        for trait in g.D["CRAIE"].get(c, ()):
            g.tube(mat, [lieu((k * .85 + u * .8) * h, v * h) for u, v in trait], r, 3)


def poupee(g, mat, x, f, z, k):
    """Une poupée de chiffon assise, haute de `k`."""
    g.t(mat, x, f, z, [(0, k * .3), (k * .1, k * .32), (k * .5, k * .17), (k * .6, k * .08)], 8)
    g.t("ecru", x, f, z + k * .58, [(0, k * .06), (k * .08, k * .17), (k * .2, k * .2), (k * .34, k * .14), (k * .4, k * .04)], 8)
    for s in (-1, 1):
        g.fus("ecru", [(x + s * k * .15, f, z + k * .5), (x + s * k * .3, f + k * .1, z + k * .3)], [(k * .05,) * 2, (k * .04,) * 2], 5)
        g.fus("ecru", [(x + s * k * .12, f + k * .1, z + k * .08), (x + s * k * .18, f + k * .5, z + k * .07)], [(k * .07,) * 2, (k * .05,) * 2], 5)


# l'hôpital Saint-Bastien
def tableau_noir(g):
    """Un tableau d'ardoise sur son chevalet : l'alphabet, une addition, la craie et l'éponge."""
    for s in (-1, 1):
        g.fil("bois", (s * .72, .12, 0), (s * .5, -.06, 1.95), .032, 6)
    g.fil("bois", (0, -.52, 0), (0, -.08, 1.9), .03, 6); g.fil("bois", (-.52, -.045, 1.8), (.52, -.045, 1.8), .024, 6)
    face = lambda u, v, e=0: (u, .075 - .092 * (v - .75) + e, v)
    n = (0, 1, .092)
    g.plaque("ardoise", [face(-.72, .78), face(.72, .78), face(.72, 1.68), face(-.72, 1.68)], n, .022, .003)
    for (a, b), (c, d) in (((-.78, .72), (.78, .79)), ((-.78, 1.67), (.78, 1.74)), ((-.79, .73), (-.71, 1.73)), ((.71, .73), (.79, 1.73))):
        g.plaque("bois", [face(a, b), face(c, b), face(c, d), face(a, d)], n, .042, .006)
    ecrit = lambda x, z: (lambda u, v: face(x + u, z + v, .026))
    craie(g, "drap", "ABC", ecrit(-.6, 1.36), .22); craie(g, "drap", "8+3=11", ecrit(-.6, 1.04), .15)
    g.tube("drap", [face(-.6 + .1 * k, 1.3 + .006 * (k % 2), .026) for k in range(12)], .004, 3)
    cx, cz = .34, 1.45
    g.tube("drap", [face(cx + .13 * math.cos(t), cz + .13 * math.sin(t), .026) for t in (TOUR * k / 16 for k in range(17))], .005, 3)
    for k in range(8):
        t = TOUR * k / 8
        g.tube("drap", [face(cx + r * math.cos(t), cz + r * math.sin(t), .026) for r in (.16, .2)], .005, 3)
    g.b("bois", 0, .14, .69, 1.5, .11, .03, .006)
    for k in range(4):
        g.t("drap", -.5 + .11 * k, .15, .73, [(0, .009), (.07, .008)], 6, "x")
    g.t("jute", .5, .14, .72, [(0, .045), (.03, .055), (.06, .04)], 9)


def pupitre_d_ecolier(g):
    """Un long pupitre d'écolier et son banc : trois ardoises, deux encriers, un abécédaire, un cartable dessous."""
    pente = lambda x, t, e=0: (x, -.42 + .42 * t + e * .2, .72 - .1 * t + e)
    for s in (-1, 1):
        coque(g.m["bois"], [[P(s * .74 + d, f, z) for f, z in ((-.44, 0), (.0, 0), (.0, .6), (-.44, .7))] for d in (-.025, .025)], "bois")
        g.b("bois", s * .7, .34, 0, .05, .26, .39, .008)
    g.plaque("bois", [pente(-.8, 0), pente(.8, 0), pente(.8, 1.06), pente(-.8, 1.06)], (0, .2, .98), .035, .006)
    g.b("bois", 0, -.44, .72, 1.6, .09, .035, .006); g.b("bois", 0, -.3, .12, 1.44, .04, .09); g.b("bois", 0, -.2, .46, 1.42, .34, .022)
    g.b("bois", 0, .34, .39, 1.62, .3, .045, .012); g.b("bois", 0, .34, .14, 1.38, .05, .07)
    for x in (-.27, .27):
        g.t("noir", x, -.44, .745, [(0, .026), (.03, .03), (.036, .02)], 9)
    for k, x in enumerate((-.52, .02, .54)):
        t = (.12, -.08, .05)[k]; q = lambda u, v, e=.036: pente(x + u - t * v, .52 + v * 2.3 + t * u, e)
        cadre = [q(-.15, -.115), q(.15, -.115), q(.15, .115), q(-.15, .115)]
        g.plaque("bois", cadre, (0, .2, .98), .012, .003); g.plaque("ardoise", [q(u * .13, v * .095, .046) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], (0, .2, .98), .005, .001)
        craie(g, "drap", ("A", "83", "C")[k], lambda u, v: q(u - .06, .05 - v, .053), .1, .0035)
        g.fil("drap", q(.08, -.07, .056), q(.12, .03, .056), .004, 4)
    g.b("rouge", .28, -.27, .72, .17, .13, .028, .004); g.b("papier", .28, -.268, .725, .16, .125, .018)
    g.b("cuir", -.36, -.16, .485, .34, .24, .1, .02); g.b("papier", .35, -.18, .483, .26, .2, .05, .004)


def lits_d_enfants(g):
    """Deux petits lits l'un sur l'autre, leurs couvertures dépareillées, une poupée oubliée, les sabots et la malle."""
    for sx in (-1, 1):
        for sf in (-1, 1):
            g.b("bois", sx * .4, sf * .74, 0, .06, .06, 1.52, .01); g.t("bois", sx * .4, sf * .74, 1.52, [(0, .02), (.02, .036), (.05, .03), (.065, .01)], 8)
    for k, (z, coul) in enumerate(((.26, "rouge"), (.96, "bleu"))):
        for sx in (-1, 1):
            g.b("bois", sx * .4, 0, z, .035, 1.44, .12, .006)
        for sf in (-1, 1):
            g.b("bois", 0, sf * .74, z, .76, .035, .3, .008)
        g.b("bois", 0, 0, z + .03, .77, 1.42, .025); g.b("jute", 0, 0, z + .055, .74, 1.4, .1, .04)
        g.fus("ecru", [(-.25, -.56, z + .2), (0, -.56, z + .22), (.25, -.56, z + .2)], [(.08, .05), (.12, .07), (.08, .05)], 8)
        g.nappe(coul, [[(.4 * (2 * j / 6 - 1), f, z + .175 + .02 * math.sin(3 * j + 5 * f + k) - (.09 if j in (0, 6) else 0)) for j in range(7)] for f in (-.34, 0, .3, .6, .7)], (0, 0, .025))
        g.nappe("drap", [[(.39 * (2 * j / 6 - 1), f, z + .21 + .012 * math.sin(4 * j) - (.08 if j in (0, 6) else 0)) for j in range(7)] for f in (-.44, -.32, -.24)], (0, 0, .018))
    g.b("bois", .4, .1, 1.24, .03, .62, .035, .006); g.b("bois", .4, .1, 1.09, .028, .035, .17); g.b("bois", .4, .4, 1.09, .028, .035, .17); g.b("bois", .4, -.2, 1.09, .028, .035, .17)
    for f in (.34, .62):
        g.fil("bois", (.5, f, 0), (.44, f, 1.16), .018, 5)
    for k in range(4):
        g.fil("bois", (.485 - .015 * k, .34, .24 + .24 * k), (.485 - .015 * k, .62, .24 + .24 * k), .014, 5)
    poupee(g, "bleu", -.14, -.24, .47, .26)
    for x in (-.12, .02):
        g.fus("noir", [(x, .8, .03), (x, .89, .035), (x, .97, .025)], [(.035, .03), (.04, .035), (.022, .02)], 7)


def cuvier_d_enfants(g):
    """Une longue auge de toilette à hauteur d'enfant : l'eau, les brocs, les serviettes à leurs patères et le marchepied."""
    for s in (-1, 1):
        g.plaque("bois", [(s * .78, -.24, 0), (s * .78, .24, 0), (s * .78, .28, .62), (s * .78, -.28, .62)], (s, 0, 0), .05, .006)
    for f, d in ((.2, 1), (-.2, -1)):
        g.plaque("bois", [(-.78, f, .32), (.78, f, .32), (.78, f + d * .06, .62), (-.78, f + d * .06, .62)], (0, d, -.15), .035, .005)
    g.b("bois", 0, 0, .3, 1.56, .42, .035); g.b("eau", 0, 0, .33, 1.54, .43, .2)
    for x in (-.5, .5):
        g.b("fer", x, .275, .36, .05, .012, .24, .003)
    g.b("bois", 0, -.42, 1.2, 1.7, .03, .1, .008)
    for s in (-1, 1):
        g.b("bois", s * .82, -.42, 0, .05, .05, 1.36, .008)
    for k in range(6):
        x = -.66 + .264 * k
        g.t("bois", x, -.41, 1.25, [(0, .011), (.06, .011), (.075, .018)], 6, "f")
        g.drape("ecru" if k % 2 else "drap", x - .075, x + .075, -.365, 1.27, .84 + .03 * (k % 3), .014, 2, .012)
    for x, h in ((-.92, .3), (.95, .26)):
        g.t("faience", x, .08, 0, [(0, .06), (h * .1, .07), (h * .45, .105), (h * .75, .05), (h * .92, .045), (h, .062)], 12)
        g.tube("faience", [(x + .05, .08, h * .88), (x + .13, .08, h * .8), (x + .14, .08, h * .55), (x + .095, .08, h * .42)], .011, 5)
    g.b("bois", 0, .52, .14, 1.3, .26, .035, .008)
    for s in (-1, 1):
        g.b("bois", s * .55, .52, 0, .04, .24, .14, .006)
    for x in (-.3, .28):
        g.b("ecru", x, .24, .625, .09, .06, .03, .01)


def pateres_aux_petits_manteaux(g):
    """Une rangée de patères basses : six petits manteaux, leurs bonnets, et les sabots alignés dessous."""
    g.b("bois", 0, -.02, 1.12, 2.0, .035, .12, .01); g.b("bois", 0, .02, 1.36, 2.0, .2, .03, .008)
    for s in (-1, 1):
        g.plaque("bois", [(s * .9, -.03, 1.14), (s * .9, .1, 1.36), (s * .9, -.03, 1.36)], (1, 0, 0), .03, .004)
    coul = ("rouge", "bleu", "vegetal", "ecru", "bleu", "rouge")
    for k in range(6):
        x = -.8 + .32 * k
        g.t("bois", x, 0, 1.18, [(0, .013), (.09, .012), (.11, .024), (.12, .016)], 7, "f")
        if k == 3:
            g.b("cuir", x, .05, .82, .2, .06, .2, .015); g.tube("cuir", [(x - .07, .05, 1.0), (x, .07, 1.19), (x + .07, .05, 1.0)], .009, 4)
        else:
            bas = .52 + .05 * (k % 3)
            g.nappe(coul[k], [[(x + l * (2 * j / 8 - 1), .07 + c * math.sin(math.pi * j / 8) + .012 * math.cos(math.pi * j), z) for j in range(9)] for z, l, c in
                              ((1.2, .035, .02), (1.13, .1, .05), (.95, .12, .06), (.75, .14, .065), (bas, .16, .07))], (0, -.02, 0))
            for s in (-1, 1):
                g.fus(coul[k], [(x + s * .1, .09, 1.1), (x + s * .15, .1, .95), (x + s * .15, .11, .8)], [(.04, .04), (.04, .04), (.034, .034)], 7)
            for z in (1.02, .92, .82):
                g.t("bois", x, .13, z, [(0, .011), (.008, .009)], 6, "f")
        if k in (0, 2, 4):
            g.t(coul[(k + 1) % 6], x + .04, .03, 1.39, [(0, .085), (.03, .09), (.09, .07), (.13, .03), (.15, .02), (.165, .026), (.18, .01)], 10)
        for s in (-1, 1):
            g.fus("bois", [(x + s * .05, .08, .035), (x + s * .05, .17, .04), (x + s * .05, .27, .045)], [(.036, .035), (.04, .036), (.014, .02)], 7)


def vitrine_d_histoire_naturelle(g):
    """La vitrine de maîtresse Tüsch : un oiseau empaillé, des papillons épinglés, un herbier, un crâne, des bocaux et des pierres."""
    g.b("bois", 0, -.2, 0, 1.24, .46, .1, .01); g.b("bois", 0, -.2, .1, 1.18, .42, .55); g.b("bois", 0, -.2, 1.9, 1.28, .48, .07, .015)
    for s in (-1, 1):
        g.b("bois", s * .29, .015, .15, .54, .02, .45, .008); g.t("bois", s * .06, .02, .38, [(0, .012), (.03, .02)], 7, "f")
        g.b("bois", s * .57, -.2, .65, .045, .42, 1.25)
        g.b("bois", s * .3, .0, .67, .032, .02, 1.22); g.b("verre", s * .29, .002, .68, .5, .006, 1.2)
    g.b("bois", 0, -.4, .65, 1.14, .02, 1.25)
    for z in (.65, 1.07, 1.5):
        g.b("bois", 0, -.2, z, 1.12, .4, .025)
    # le coq de bruyère sur sa branche
    z = 1.525
    g.t("bois", -.3, -.18, z, [(0, .11), (.03, .1)], 10); g.fil("brun", (-.3, -.18, z + .03), (-.3, -.18, z + .1), .012, 5)
    g.fus("brun", [(-.47, -.18, z + .13), (-.38, -.18, z + .15), (-.28, -.18, z + .17), (-.2, -.18, z + .23), (-.17, -.18, z + .29)], [(.02, .035), (.055, .055), (.07, .075), (.045, .05), (.034, .036)], 9)
    g.fus("plume", [(-.19, -.18, z + .325), (-.16, -.18, z + .33)], [(.012, .014), (.008, .01)], 5); g.fus("os", [(-.14, -.18, z + .29), (-.1, -.18, z + .28)], [(.012, .012), (.003, .003)], 5)
    g.nappe("brun", [[(-.46, -.18 + v * .05, z + .13), (-.56, -.18 + v * .09, z + .22)] for v in (-1, 0, 1)], (.008, 0, .008))
    # les papillons dans leur cadre, l'herbier contre le fond
    g.b("papier", .28, -.36, z + .01, .44, .012, .3); g.b("bois", .28, -.365, z, .48, .012, .33)
    for k in range(6):
        x, h, m = .13 + .15 * (k % 3), z + .1 + .13 * (k // 3), ("bleu", "plume", "vegetal")[k % 3]
        for s in (-1, 1):
            g.plaque(m, [(x, -.352, h), (x + s * .055, -.352, h + .04), (x + s * .06, -.352, h + .005), (x + s * .025, -.352, h - .035)], (0, 1, 0), .004, .001)
        g.b("brun", x, -.349, h - .03, .008, .006, .06)
    for k, x in enumerate((-.4, -.14)):
        g.b("papier", x, -.36, 1.1, .22, .01, .32)
        g.tube("vegetal", [(x, -.348, 1.13), (x + .01, -.348, 1.24), (x - .005, -.348, 1.36)], .004, 4)
        for j in range(5):
            s = 1 if j % 2 else -1; h = 1.18 + .035 * j
            g.plaque("vegetal", [(x, -.35, h), (x + s * .05, -.35, h + .045), (x + s * .07, -.35, h + .035), (x + s * .04, -.35, h)], (0, 1, 0), .003, .0008)
    # le crâne de renard, les bocaux, les pierres
    g.fus("os", [(.1, -.24, 1.15), (.16, -.2, 1.16), (.24, -.15, 1.14), (.31, -.11, 1.125)], [(.04, .04), (.052, .05), (.028, .03), (.016, .015)], 9)
    for x, h, m in ((.4, .17, "vegetal"), (.5, .13, "os")):
        g.t("verre", x, -.2, 1.095, [(0, .042), (h, .042), (h + .015, .03)], 10); g.t(m, x, -.2, 1.1, [(0, .034), (h * .6, .03), (h * .7, .01)], 7); g.t("bois", x, -.2, 1.11 + h, [(0, .034), (.02, .034)], 9)
    for k in range(7):
        x, r = -.46 + .15 * k, .035 + .012 * (k % 3)
        g.t(("pierre", "bleu", "os")[k % 3], x, -.16 - .05 * (k % 2), .675, [(0, r), (r * .8, r * .9), (r * 1.4, r * .4)], 6)
    for k in range(4):
        g.b("papier", .2 + .02 * k, -.28, .675 + .022 * k, .3, .2, .02, .003)


def tableau_des_bienfaiteurs(g):
    """Le panneau des bienfaiteurs : la balance de la Guilde sous son fronton, et leurs noms sur deux colonnes dorées."""
    g.b("brun", 0, -.02, 1.0, 1.24, .05, 1.0, .01)
    for z in (.95, 1.98):
        g.b("brun", 0, 0, z, 1.36, .1, .06, .012)
    g.plaque("brun", [(-.68, -.03, 2.04), (.68, -.03, 2.04), (0, -.03, 2.34)], (0, 1, 0), .06, .008)
    for s in (-1, 1):
        g.t("or", s * .6, .02, 1.02, [(0, .028), (.02, .035), (.04, .024), (.9, .022), (.92, .034), (.95, .034)], 10)
    f = .008
    g.fil("or", (0, .04, 2.07), (0, .04, 2.26), .008, 5); g.fil("or", (-.16, .04, 2.2), (.16, .04, 2.2), .008, 5)
    for s in (-1, 1):
        for d in (-.05, .05):
            g.fil("or", (s * .15, .04, 2.2), (s * .15 + d, .04, 2.1), .0035, 3)
        g.t("or", s * .15, .04, 2.08, [(0, .02), (.02, .06)], 10)
    g.b("or", 0, f, 1.86, .7, .008, .05, .002); g.b("or", 0, f, 1.8, .34, .008, .016)
    for s in (-1, 1):
        for k in range(12):
            l = .3 + .1 * g.a.random()
            z = 1.7 - .053 * k
            g.b("or", s * .26 - (.2 - l / 2), f, z, l * .62, .007, .017); g.b("or", s * .26 + .17, f, z, .05, .007, .017)
    g.b("noir", 0, f - .004, 1.05, .012, .008, .7)


def coffre_a_jouets(g):
    """Un coffre à jouets ouvert et ce qu'on n'y a pas rangé : cheval de bois, ballon, épée, poupées, cubes, toupie et cerceau."""
    g.b("bois", -.1, -.25, 0, .9, .5, .06, .01)
    for f in (-.485, -.015):
        g.b("bois", -.1, f, .06, .9, .03, .34)
    for s in (-1, 1):
        g.b("bois", -.1 + s * .435, -.25, .06, .03, .44, .34)
        g.b("fer", -.1 + s * .3, .004, .06, .04, .01, .34, .002)
    g.plaque("bois", [(-.55, -.5, .4), (.35, -.5, .4), (.35, -.62, .82), (-.55, -.62, .82)], (0, 1, .28), .03, .006)
    g.b("ecru", -.1, -.25, .1, .82, .42, .2)
    poupee(g, "rouge", -.3, -.2, .28, .3); poupee(g, "bleu", .02, -.3, .27, .26)
    g.plaque("clair", [(.18 + u * .16, -.18, .4 + v * .2) for u, v in g.D["EPEE"]], (0, 1, 0), .02, .003)
    # le cheval à roulettes
    x, f, z = .72, .2, .1
    g.plaque("clair", [(x + u * .26, f - .04, z + .17 + v * .26) for u, v in g.D["CHEVAL"]], (0, 1, 0), .08, .012)
    g.b("bois", x, f, z - .02, .44, .16, .03, .006); g.b("cuir", x - .02, f, z + .23, .13, .095, .03, .008); g.b("rouge", x + .02, f, z + .13, .02, .09, .1)
    for s in (-1, 1):
        for d in (-1, 1):
            g.t("bois", x + s * .16, f + d * .095, z - .03, [(-.012, .055), (.012, .055)], 12, "f")
    g.tube("ecru", [(x + .2, f, z + .02), (x + .3, f + .08, .03), (x + .34, f + .2, .012), (x + .2, f + .3, .012)], .006, 4)
    g.t("cuir", -.42, .3, 0, [(0, .03), (.03, .085), (.1, .118), (.17, .085), (.2, .03)], 12)
    for k, (u, v, w, m) in enumerate(((.02, .25, 0, "rouge"), (.13, .3, 0, "clair"), (.07, .27, .09, "bleu"))):
        g.b(m, u, v, w, .09, .09, .088, .006)
    g.t("rouge", .26, .42, 0, [(0, .004), (.05, .05), (.08, .055), (.1, .02), (.14, .012), (.15, .016)], 10)
    g.tore("clair", "f", -.66, -.12, .31, .3, .012, (28, 5))


def livre(g, mat, x, f, z, l, p, e, a=0):
    """Un livre fermé, posé à plat."""
    c, s = math.cos(a), math.sin(a)
    q = lambda u, v, h: (x + u * c - v * s, f + u * s + v * c, h)
    for z0, h in ((z, .005), (z + e - .005, .005)):
        g.plaque(mat, [q(-l / 2, -p / 2, z0), q(l / 2, -p / 2, z0), q(l / 2, p / 2, z0), q(-l / 2, p / 2, z0)], (0, 0, 1), h, .001)
    g.plaque("papier", [q(-l / 2 + .006, -p / 2 + .006, z + .005), q(l / 2 - .006, -p / 2 + .006, z + .005), q(l / 2 - .006, p / 2 - .006, z + .005), q(-l / 2 + .006, p / 2 - .006, z + .005)], (0, 0, 1), e - .01, .001)
    g.plaque(mat, [q(-l / 2, -p / 2, z), q(-l / 2 + .007, -p / 2, z), q(-l / 2 + .007, p / 2, z), q(-l / 2, p / 2, z)], (0, 0, 1), e, .001)


def livre_ouvert(g, x, f, z, l, p, lignes=8, mat="cuir"):
    """Un registre ouvert, ses deux pages bombées et leurs lignes."""
    g.b(mat, x, f, z, 2 * l + .02, p + .02, .012, .002)
    for s in (-1, 1):
        page = lambda u: z + .014 + .03 * math.sin(math.pi * min(1, u * 1.1)) ** .6
        g.nappe("papier", [[(x + s * (.004 + l * u), v, page(u)) for u in (0, .15, .4, .7, 1)] for v in (f - p / 2, f + p / 2)], (0, 0, .008))
        for k in range(lignes):
            v = f - p * .4 + p * .8 * k / (lignes - 1)
            g.tube("noir", [(x + s * (.004 + l * u), v, page(u) + .009) for u in (.18, .4, .7, .88)], .0016, 3)


def bureau_aux_registres(g):
    """Le bureau de Gewinnguter : les registres de l'hôpital en piles, et, sous le compte ouvert, le grimoire au fermoir en œil."""
    g.b("bois", 0, 0, .72, 1.6, .76, .05, .01); g.b("bois", 0, -.3, .1, 1.44, .03, .62)
    for s in (-1, 1):
        g.b("bois", s * .56, -.02, .06, .4, .62, .66, .008)
        for k in range(3):
            g.b("bois", s * .56, .295, .1 + .2 * k, .34, .02, .17, .006); g.t("laiton", s * .56, .3, .185 + .2 * k, [(0, .012), (.02, .018), (.028, .01)], 7, "f")
        for d in (-1, 1):
            g.t("bois", s * .56 + d * .15, .22, 0, [(0, .03), (.06, .038)], 8)
    z = .77
    # le grimoire noir dépasse sous le registre
    livre(g, "noir", .06, .0, z, .34, .46, .07, .12)
    for u, v in ((-.13, -.2), (.2, -.17), (-.09, .21), (.2, .23)):
        g.t("laiton", .06 + u, v, z + .068, [(0, .024), (.006, .018)], 6)
    g.t("laiton", .225, .06, z + .034, [(0, .024), (.012, .02)], 10, "x"); g.t("noir", .237, .06, z + .034, [(0, .006), (.004, .005)], 6, "x")
    livre_ouvert(g, -.04, .03, z + .072, .24, .34)
    h = z
    for k in range(5):
        e = .045 + .012 * (k % 3); livre(g, "cuir", -.6 + .015 * (k % 2), -.12, h, .3, .4, e, .06 * (k % 3 - 1)); h += e
    h = z
    for k in range(3):
        livre(g, "cuir", .58, -.16, h, .28, .38, .055, -.08 * (k % 2)); h += .055
    g.t("noir", .5, .16, z, [(0, .035), (.04, .038), (.05, .02)], 9); g.fus("papier", [(.5, .16, z + .04), (.55, .15, z + .17), (.62, .13, z + .28)], [(.004, .004), (.022, .007), (.004, .004)], 5)
    g.bougie(-.42, .2, z, .15, .021); g.bougie(.3, -.24, z, .1, .021)
    g.tore("fer", "z", .72, .24, z + .008, .035, .004, (12, 4))
    for k in range(4):
        g.fil("fer", (.72 + .035 * math.cos(k), .24 + .035 * math.sin(k), z + .008), (.72 + .1 * math.cos(.5 + .5 * k), .24 + .1 * math.sin(.5 + .5 * k), z + .008), .004, 4)
    g.chaise("bois", 0, .68, 2, "cuir", 1.08)


def octagramme_a_la_craie(g):
    """L'octagramme de Gewinnguter, tracé à la craie : deux cercles, l'étoile à huit branches, ses signes, huit bougies à ses pointes et le bol."""
    R, z = .98, .001
    for r, e in ((R, .014), (R * .84, .009)):
        n = 40
        for k in range(n):
            a, b = TOUR * k / n, TOUR * (k + 1.02) / n
            g.plaque("sel", [(r * math.cos(a), r * math.sin(a), z), (r * math.cos(b), r * math.sin(b), z), ((r - e) * math.cos(b), (r - e) * math.sin(b), z), ((r - e) * math.cos(a), (r - e) * math.sin(a), z)], (0, 0, 1), .003, .0005)
    q = lambda k, r=R * .84: (r * math.cos(TOUR * k / 8 + math.pi / 8), r * math.sin(TOUR * k / 8 + math.pi / 8))
    for k in range(8):
        (a, b), (c, d) = q(k), q(k + 3)
        l = math.hypot(c - a, d - b); u, v = -(d - b) / l * .006, (c - a) / l * .006
        g.plaque("sel", [(a - u, b - v, z), (c - u, d - v, z), (c + u, d + v, z), (a + u, b + v, z)], (0, 0, 1), .003 + .0004 * k, .0005)
        t = TOUR * k / 8
        for j in range(3):
            m = t + (j - 1) * .09
            g.plaque("sel", [(r * math.cos(m + w), r * math.sin(m + w), z) for r, w in ((R * .87, -.012), (R * .87, .012), (R * (.95 - .02 * ((k + j) % 3)), .02 * ((k + j) % 2)))], (0, 0, 1), .003, .0005)
        x, f = q(k, R * 1.0)
        g.t("cire", x, f, 0, [(0, .05), (.006, .042), (.01, .022), (.05 + .02 * (k * 3 % 4), .02), (.056 + .02 * (k * 3 % 4), .008)], 9)
        g.flamme(x, f, .056 + .02 * (k * 3 % 4), .05)
    g.t("laiton", 0, 0, 0, [(0, .05), (.01, .055), (.02, .03), (.04, .07), (.07, .1), (.075, .1), (.05, .06)], 14)
    g.t("noir", 0, 0, .05, [(0, .07), (.006, .078)], 12)
    livre(g, "cuir", .3, .28, .002, .2, .27, .045, .5)
    g.fus("os", [(-.3, .2, .02), (-.2, .24, .018), (-.12, .3, .02)], [(.014, .014), (.008, .008), (.014, .014)], 6)


# la Guilde des Marchands
def fauteuil(g, x, f, sens, mat, k=1.0, haut=1.1):
    """Un fauteuil de noyer garni de `mat`, cloué d'or, tourné comme `Gestes.chaise`."""
    c, s = ((1, 0), (0, 1), (-1, 0), (0, -1))[sens]
    q = lambda u, v: (x + (u * c - v * s) * k, f + (u * s + v * c) * k)
    cotes = lambda l, p: (l * k, p * k) if sens % 2 == 0 else (p * k, l * k)
    for u in (-.27, .27):
        g.b("brun", *q(u, .24), 0, .05, .05, .66, .008); g.b("brun", *q(u, -.24), 0, .05, .05, haut, .008)
        g.b("brun", *q(u, .0), .64, *cotes(.07, .56), .04, .01)
        g.t("brun", *q(u, -.24), haut, [(0, .02), (.02, .03), (.05, .012)], 7)
    g.b("brun", *q(0, 0), .36, *cotes(.52, .5), .07, .008); g.b(mat, *q(0, .02), .43, *cotes(.48, .46), .08, .03)
    g.b(mat, *q(0, -.23), .54, *cotes(.46, .06), haut - .62, .02); g.b("brun", *q(0, -.24), haut - .08, *cotes(.5, .05), .06, .01)
    for i in range(5):
        for z in (.58, haut - .12):
            g.t("or", *q(-.18 + .09 * i, -.195), z, [(0, .008), (.008, .006)], 5)


def table_du_conseil(g):
    """La table du conseil : sa longue table de noyer, huit fauteuils, celui du Maître de Guilde plus haut, les registres, les bourses et le sceau."""
    g.b("brun", 0, 0, .74, 3.2, 1.2, .06, .12); g.b("brun", 0, 0, .62, 2.9, .92, .12, .06)
    for s in (-1, 1):
        g.t("brun", s * 1.1, 0, .08, [(0, .12), (.06, .15), (.12, .08), (.3, .13), (.44, .07), (.54, .16)], 12); g.b("brun", s * 1.1, 0, 0, .16, .86, .09, .02)
    g.b("brun", 0, 0, .2, 2.1, .08, .09, .01); g.b("velours", 0, 0, .8, 2.9, .5, .006, .02)
    for x in (-.95, 0, .95):
        for s in (-1, 1):
            fauteuil(g, x, s * .88, 2 if s > 0 else 0, "cuir")
    fauteuil(g, -1.94, 0, 3, "velours", 1.08, 1.36); fauteuil(g, 1.92, 0, 1, "cuir")
    z = .806
    livre_ouvert(g, -1.28, .0, z, .17, .32, 7)
    for x, f, a in ((-.55, .3, .2), (.36, -.32, -.15), (1.2, .22, .4)):
        livre(g, "cuir", x, f, z, .2, .28, .05, a)
    for x, f, a in ((-.1, .36, .3), (.05, -.36, -.2), (.8, .33, .1), (-.78, -.34, .4), (.9, -.3, .7)):
        c, s = math.cos(a), math.sin(a); r = lambda u, v: (x + u * c - v * s, f + u * s + v * c, z)
        g.plaque("papier", [r(-.1, -.14), r(.1, -.14), r(.1, .14), r(-.1, .14)], (0, 0, 1), .004, .0008)
        for k in range(5):
            g.fil("noir", (*r(-.07, -.1 + .045 * k)[:2], z + .005), (*r(.06, -.1 + .045 * k)[:2], z + .005), .0018, 3)
    for x, f, r in ((.55, .06, .06), (.68, -.04, .05), (-.35, -.1, .055)):
        g.t("cuir", x, f, z, [(0, r * .8), (r * .5, r), (r * 1.2, r * .7), (r * 1.5, r * .3), (r * 1.7, r * .5)], 9)
    for k in range(14):
        t = 2.4 * k; r = .02 * math.sqrt(k) + .07
        g.t("or", .6 + r * math.cos(t) * 1.3, .1 + r * math.sin(t), z + .002 * (k % 3), [(0, .013), (.004, .013)], 8)
    for k in range(3):
        g.t("or", -.22 + .035 * k, .02, z, [(0, .014), (.02 + .012 * k, .014)], 8)
    g.t("laiton", -.95, .16, z, [(0, .02), (.03, .022), (.04, .01), (.07, .014), (.09, .008)], 8); g.b("laiton", -1.05, .3, z, .07, .05, .012)
    # le chandelier à trois branches
    g.t("laiton", .1, 0, z, [(0, .09), (.012, .095), (.03, .03), (.12, .02), (.16, .035), (.2, .015), (.3, .014)], 12)
    for d in (-.17, 0, .17):
        if d:
            g.tube("laiton", [(.1, 0, z + .2), (.1 + d * .5, 0, z + .17), (.1 + d, 0, z + .24), (.1 + d, 0, z + .28)], .009, 5)
        g.bougie(.1 + d, 0, z + (.28 if d else .3), .13, .016)


def fauteuils_du_cercle(g):
    """Le coin de cuir du cercle privé : deux fauteuils profonds, un guéridon, la carafe, deux verres et la gazette des prix."""
    for s in (-1, 1):
        x = s * .92
        g.b("cuir", x, .02, .14, .74, .72, .2, .05); g.b("cuir", x, .05, .34, .52, .6, .12, .05)
        g.b("cuir", x, -.31, .3, .76, .17, .74, .06); g.t("cuir", x - .38, -.31, 1.03, [(0, .085), (.76, .085)], 10, "x")
        for d in (-1, 1):
            g.b("cuir", x + d * .33, .04, .3, .12, .66, .26, .04); g.t("cuir", x + d * .33, -.28, .57, [(0, .08), (.65, .08)], 10, "f")
            for h in (.2, .28, .36, .44):
                g.t("laiton", x + d * .33, .37, h, [(0, .009), (.006, .007)], 5, "f")
            for f in (-.28, .3):
                g.t("brun", x + d * .29, f, 0, [(0, .028), (.05, .04), (.14, .034)], 8)
        for i in range(3):
            for j in range(2):
                g.t("laiton", x - .18 + .18 * i, -.225, .62 + .2 * j, [(0, .013), (.007, .009)], 6, "f")
    g.t("brun", 0, .08, .58, [(0, .3), (.012, .33), (.035, .33)], 20); g.t("brun", 0, .08, .1, [(0, .06), (.1, .04), (.24, .07), (.4, .035), (.48, .1)], 10)
    for k in range(3):
        t = TOUR * k / 3 + .5
        g.fus("brun", [(0, .08, .16), (.14 * math.cos(t), .08 + .14 * math.sin(t), .12), (.26 * math.cos(t), .08 + .26 * math.sin(t), .025)], [(.03, .04), (.026, .03), (.03, .025)], 6)
    z = .615
    g.t("ambre", -.06, .0, z, [(0, .075), (.03, .085), (.1, .07), (.12, .06)], 10); g.t("verre", -.06, .0, z + .12, [(0, .06), (.05, .026), (.12, .024), (.13, .036)], 10); g.t("verre", -.06, 0, z + .25, [(0, .02), (.02, .03), (.045, .012)], 7)
    for x, f in ((.12, .02), (-.17, .18)):
        g.t("ambre", x, f, z + .055, [(0, .016), (.025, .026)], 8); g.t("verre", x, f, z, [(0, .03), (.005, .03), (.01, .006), (.05, .006), (.055, .018), (.1, .034)], 9)
    g.plaque("papier", [(.02, .14, z), (.22, .19, z), (.17, .37, z), (-.03, .32, z)], (0, 0, 1), .006, .001)


def etagere_aux_fromages(g):
    """Les fromages de la maison Müller sur leurs claies : meules cirées, tommes en linge, une meule entamée ; la baratte et les pains de beurre."""
    for x in (-.94, .41):
        for f in (-.42, -.02):
            g.b("bois", x, f, 0, .06, .06, 1.9, .008)
    for k, z in enumerate((.22, .66, 1.1, 1.54)):
        for f in (-.42, -.02):
            g.b("bois", -.265, f, z, 1.4, .04, .06, .006)
        for i in range(9):
            g.b("bois", -.89 + .156 * i, -.22, z + .06, .1, .44, .018, .003)
        h = z + .078
        if k == 0:
            for x in (-.64, -.01):
                for j in range(2):
                    g.t("cire", x, -.22, h + .15 * j, [(0, .19), (.02, .2), (.12, .2), (.145, .185)], 18)
        elif k == 1:
            for i, x in enumerate((-.71, -.37, -.03, .24)):
                g.t(("rouge", "cire")[i % 2], x, -.22, h, [(0, .11), (.02, .135), (.09, .14), (.15, .12), (.165, .08)], 14)
        elif k == 2:
            n = 18
            for bas, haut, r, m in ((0, .13, .2, "rouge"), (.004, .134, .192, "cire")):
                arc = [(-.59 + r * math.cos(.5 + (TOUR - 1) * i / n), -.22 + r * math.sin(.5 + (TOUR - 1) * i / n)) for i in range(n + 1)] + [(-.59, -.22)]
                g.plaque(m, [(x, f, h + bas) for x, f in arc], (0, 0, 1), haut - bas, .002)
            g.t("ecru", -.07, -.22, h, [(0, .12), (.05, .15), (.12, .13), (.17, .05), (.2, .06), (.23, .03)], 10); g.t("ecru", .24, -.24, h, [(0, .09), (.05, .12), (.1, .1), (.14, .04), (.17, .05)], 9)
        else:
            for i in range(8):
                g.b("cire", -.79 + .16 * i, -.22, h, .12, .24, .09, .012)
    # la baratte
    g.t("bois", .77, -.16, 0, [(0, .2), (.3, .17), (.72, .13)], 14); g.t("bois", .77, -.16, .72, [(0, .15), (.04, .15)], 14); g.t("bois", .77, -.16, .76, [(0, .016), (.42, .016)], 7); g.b("bois", .77, -.16, 1.16, .2, .03, .03, .006)
    for h, r in ((.08, .195), (.34, .17), (.62, .142)):
        g.tore("fer", "z", .77, -.16, h, r, .01, (16, 4))
    g.b("jute", .77, .18, 0, .3, .24, .2, .05); g.b("ecru", .77, .18, .19, .22, .17, .05, .03)


def maquette_de_la_facade(g):
    """La maquette de la façade à venir, sous son échafaudage d'allumettes, et le plan de l'architecte déroulé devant elle."""
    g.table("bois", 0, 0, 1.5, .95, .82, .05, .08)
    z = .82
    g.b("clair", 0, -.14, z, 1.2, .5, .025, .004); z += .025
    # le corps, ses étages en encorbellement, le toit
    g.b("ecru", 0, -.16, z, .9, .3, .2); g.b("ecru", 0, -.15, z + .2, .94, .33, .18)
    for h in (0, .19, .37):
        g.b("bois", 0, -.148, z + h, .96, .345, .016)
    coque(g.m["ardoise"], [[P(x, -.15 + f, z + h) for f, h in ((-.2, .38), (.2, .38), (0, .62))] for x in (-.49, .49)], "ardoise")
    for x in (-.28, 0, .28):
        coque(g.m["ecru"], [[P(x + u, f, z + h) for u, h in ((-.075, .38), (.075, .38), (.075, .46), (0, .55), (-.075, .46))] for f in (-.12, .035)], "ecru")
        g.b("noir", x, .038, z + .41, .05, .006, .06)
    for i in range(6):
        x = -.36 + .144 * i
        g.b("noir", x, .018, z + .25, .07, .006, .09); g.b("bois", x + .072, .02, z + .2, .012, .008, .18)
        if i not in (2, 3):
            g.b("noir", x, -.008, z + .06, .075, .006, .1)
    g.plaque("noir", [(-.05, -.009, z + .016), (.05, -.009, z + .016), (.05, -.009, z + .1), (.03, -.009, z + .135), (-.03, -.009, z + .135), (-.05, -.009, z + .1)], (0, 1, 0), .006, .001)
    # l'échafaudage
    for i in range(7):
        x = -.46 + .153 * i
        for f in (.06, .11):
            g.fil("clair", (x, f, z), (x, f, z + .5), .0045, 4)
        for h in (.17, .34, .47):
            g.fil("clair", (x, .03, z + h - .006), (x, .12, z + h - .006), .004, 4)
    for h in (.17, .34, .47):
        g.b("clair", 0, .085, z + h, .96, .055, .006)
        g.fil("clair", (-.48, .112, z + h + .05), (.48, .112, z + h + .05), .0035, 4)
    for i in (0, 2, 4):
        g.fil("corde", (-.46 + .153 * i, .114, z), (-.46 + .153 * (i + 1), .114, z + .17), .0035, 3); g.fil("corde", (-.46 + .153 * (i + 1), .114, z + .17), (-.46 + .153 * (i + 2), .114, z + .34), .0035, 3)
    g.nappe("papier", [[(x, f, .822 + .02 * max(0, abs(x) - .4) / .1) for x in (-.5, -.4, 0, .4, .5)] for f in (.2, .44)], (0, 0, .004))
    for x, h in ((-.2, .26), (.05, .3), (.25, .24)):
        g.tube("noir", [(x - .08, .4, .828), (x - .08, h, .828), (x, h - .03, .828), (x + .08, h, .828), (x + .08, .4, .828), (x - .08, .4, .828)], .0022, 3)
    for s in (-1, 1):
        g.t("papier", s * .51, .2, .84, [(0, .018), (.24, .018)], 8, "f")


def cote_des_cours(g):
    """La cote du jour : l'ardoise des cours, un signe par denrée et ses coches à la craie, les billets d'offre épinglés à côté."""
    g.b("ardoise", -.28, -.02, .92, 1.2, .03, 1.1)
    for s in (-1, 1):
        g.b("bois", -.28 + s * .63, 0, .86, .07, .06, 1.22, .008); g.b("bois", -.28, 0, .86 if s < 0 else 2.0, 1.2, .055, .07, .008)
    f = .0
    for k in range(5):
        z = 1.78 - .19 * k
        g.fil("drap", (-.84, f, z - .055), (.28, f, z - .055), .0035, 3)
        x = -.74
        if k == 0:
            g.t("jute", x, f, z + .02, [(0, .055), (.02, .05), (.03, .02)], 9, "f"); g.b("jute", x, f + .012, z + .06, .05, .02, .04, .004)
        elif k == 1:
            g.t("laiton", x, f, z + .03, [(0, .06), (.022, .055)], 12, "f")
        elif k == 2:
            for j in range(3):
                g.b(("rouge", "papier", "rouge")[j], x, f + .012, z - .02 + .032 * j, .11, .024, .028, .004)
        elif k == 3:
            g.signe("laiton", g.D["EPEE"], x, f, z + .03, .07, .012)
        else:
            g.t("laiton", x, f, z - .02, [(0, .03), (.05, .045), (.09, .03)], 8)
        for j in range(4 + (k * 2) % 4):
            u = -.56 + .055 * j
            g.fil("drap", (u, f, z), (u + .008, f, z + .08), .005, 3)
        craie(g, "drap", ("18", "3", "11", "8", "13")[k], lambda u, v: (-.1 + u, f, z + v), .09, .005)
        up = k % 2; g.tube("drap", [(.18, f, z + (.0 if up else .08)), (.215, f, z + (.08 if up else 0)), (.25, f, z + (.0 if up else .08))], .005, 3)
    g.b("bois", .68, -.02, .98, .56, .03, .92, .006)
    for k in range(7):
        x, z = .56 + .24 * (k % 2) + .02 * (k % 3), 1.7 - .21 * (k // 2) + .02 * (k % 2)
        t = .12 * (k % 3 - 1); q = lambda u, v: (x + u - t * v, f, z + v + t * u)
        g.plaque("papier", [q(-.085, -.09), q(.085, -.09), q(.085, .09), q(-.085, .09)], (0, 1, 0), .003 + .001 * k, .0008)
        g.t("rouge", x, f + .004 + .001 * k, z + .065, [(0, .01), (.008, .008)], 7, "f")
        for j in range(3):
            g.fil("ardoise", (*q(-.06, .02 - .03 * j)[:1], f + .006 + .001 * k, q(-.06, .02 - .03 * j)[2]), (q(.05, .02 - .03 * j)[0], f + .006 + .001 * k, q(.05, .02 - .03 * j)[2]), .0025, 3)
    g.b("bois", -.28, .05, .82, .6, .08, .02, .004); g.t("drap", -.4, .05, .85, [(0, .009), (.08, .009)], 6, "x")


def ecus_des_quatre_maisons(g):
    """Les quatre grandes maisons marchandes, chacune à son négoce : le fromage des Müller, les armes des Brauninger, le drap des Hertie, l'or des Karstadt."""
    g.b("brun", 0, -.02, 1.02, 2.3, .04, .84, .01)
    for z in (.98, 1.84):
        g.b("brun", 0, 0, z, 2.4, .08, .06, .012)
    ecu = [(-.42, .5), (0, .55), (.42, .5), (.42, 0), (.34, -.3), (.18, -.5), (0, -.62), (-.18, -.5), (-.34, -.3), (-.42, 0)]
    for k, m in enumerate(("bleu", "rouge", "vegetal", "ecru")):
        x, z, h = -.84 + .56 * k, 1.44, .5
        g.plaque("or", [(x + u * h * 1.06, .0, z + v * h * 1.05) for u, v in ecu], (0, 1, 0), .03, .006); g.plaque(m, [(x + u * h * .96, .03, z + v * h * .96) for u, v in ecu], (0, 1, 0), .012, .003)
        f = .042
        if k == 0:
            n = 14; arc = [(x + .13 * math.cos(1.1 + (TOUR - 1) * i / n), f, z + .01 + .13 * math.sin(1.1 + (TOUR - 1) * i / n)) for i in range(n + 1)] + [(x, f, z + .01)]
            g.plaque("or", arc, (0, 1, 0), .03, .004)
            for u, v, r in ((-.06, .02, .018), (.02, -.07, .022), (.07, .0, .014), (-.03, -.06, .012)):
                g.t("brun", x + u, f + .03, z + v, [(0, r), (.002, r)], 8, "f")
        elif k == 1:
            for s in (-1, 1):
                c, d = math.cos(s * .7), math.sin(s * .7)
                g.plaque("argent", [(x + (u * c - v * d) * .19, f + .008 * (s > 0), z + (u * d + v * c) * .19) for u, v in g.D["EPEE"]], (0, 1, 0), .012, .002)
        elif k == 2:
            g.t("ecru", x - .13, f + .04, z - .05, [(0, .045), (.26, .045)], 12, "x"); g.t("cuir", x - .15, f + .04, z - .05, [(0, .014), (.3, .014)], 7, "x")
            g.nappe("ecru", [[(x - .12, f + .075, z - .05), (x + .12, f + .075, z - .05)], [(x - .12, f + .05, z - .2), (x + .12, f + .055, z - .2)]], (0, .008, 0))
            for s in (-1, 1):
                g.fil("argent", (x - s * .07, f + .01, z + .16), (x + s * .04, f + .01, z + .03), .009, 5); g.tore("argent", "f", x + s * .055, f + .012, z + .015, .022, .006, (10, 4))
        else:
            for i in range(3):
                for j in range(3 - i):
                    g.t("or", x - .1 + .1 * j + .05 * i, f, z - .09 + .09 * i, [(0, .05), (.012, .05), (.016, .035)], 12, "f")


def balance_aux_echantillons(g):
    """La table d'un marchand en affaires : la grande balance, ses poids en rang, les sachets de grains et les coupons de drap."""
    g.table("bois", 0, 0, 1.7, .8, .8, .05, .08)
    z = .8
    g.b("bois", 0, -.12, z, .5, .22, .06, .01); g.t("laiton", 0, -.12, z + .06, [(0, .05), (.02, .03), (.06, .02), (.5, .016), (.52, .03), (.56, .012)], 10)
    bras = lambda s: (s * .36, -.12, z + .56 - s * .03)
    g.fus("laiton", [bras(-1), (0, -.12, z + .575), bras(1)], [(.008, .012), (.012, .026), (.008, .012)], 7)
    for s in (-1, 1):
        x, f, h = bras(s); bas = h - .36
        for k in range(3):
            t = TOUR * k / 3 + .3
            g.fil("fer", (x, f, h), (x + .13 * math.cos(t), f + .13 * math.sin(t), bas), .003, 3)
        g.t("laiton", x, f, bas - .03, [(0, .03), (.008, .08), (.03, .14), (.034, .14), (.018, .08)], 16)
    g.t("jute", .36, -.12, z + .17, [(0, .06), (.04, .08), (.09, .06), (.12, .025), (.14, .035)], 9)
    for k in range(2):
        g.t("laiton", -.38 + .06 * k, -.12, z + .235, [(0, .026), (.04, .026), (.05, .01), (.065, .014)], 8)
    for k in range(6):
        r = .016 + .005 * k
        g.t("laiton", -.2 + .085 * k, .12, z, [(0, r), (r * 1.7, r), (r * 2, r * .4), (r * 2.6, r * .5)], 9)
    for k, m in enumerate(("vegetal", "papier", "laiton")):
        x = -.68 + .19 * k * .9
        g.t("jute", x, .24, z, [(0, .07), (.04, .085), (.09, .078), (.1, .09)], 10); g.t(m, x, .24, z + .085, [(0, .07), (.018, .045), (.026, .01)], 9)
    for k, m in enumerate(("rouge", "bleu", "ecru", "rouge", "bleu")):
        g.b(m, .64 + .01 * (k % 2), .16, z + .045 * k, .3, .34, .042, .012)
    g.nappe("rouge", [[(.42, .34, z + .01), (.56, .38, z + .012)], [(.4, .42, z - .02), (.54, .43, z - .02)], [(.4, .425, z - .2), (.54, .435, z - .22)]], (0, .01, .004))
    g.plaque("papier", [(.0, .22, z), (.2, .25, z), (.17, .37, z), (-.03, .34, z)], (0, 0, 1), .004, .001)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
