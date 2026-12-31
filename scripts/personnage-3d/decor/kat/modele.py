"""Les décors de la Maison Kat (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes

TOUR = 2 * math.pi


def chat(g, mat, x, f, z, k, n=12):
    """Un chat assis de face, haut de `k`, posé en (`x`, `f`, `z`), sa queue levée en volute à sa droite."""
    q = lambda u, v, w: (x + u * k, f + v * k, z + w * k)
    # le corps, tourné : la croupe large, le poitrail, le cou
    g.fus(mat, [q(0, -.1, .0), q(0, -.1, .04), q(0, -.095, .16), q(0, -.06, .32), q(0, -.03, .47), q(0, -.01, .58), q(0, .0, .66)], [(.13 * k, .13 * k), (.2 * k, .19 * k), (.205 * k, .19 * k), (.155 * k, .15 * k), (.115 * k, .12 * k), (.082 * k, .085 * k), (.075 * k, .078 * k)], n)
    for s in (-1, 1):
        # la cuisse, la patte arrière, la patte avant
        g.fus(mat, [q(s * .13, -.17, .1), q(s * .15, -.08, .14), q(s * .155, .02, .1), q(s * .15, .06, .045)], [(.05 * k, .07 * k), (.065 * k, .11 * k), (.055 * k, .08 * k), (.03 * k, .035 * k)], 9)
        g.fus(mat, [q(s * .15, -.0, .025), q(s * .155, .1, .025), q(s * .155, .16, .02)], [(.035 * k, .025 * k), (.034 * k, .026 * k), (.02 * k, .016 * k)], 7)
        g.fus(mat, [q(s * .06, .0, .46), q(s * .066, .055, .3), q(s * .06, .085, .12), q(s * .06, .09, .03)], [(.055 * k, .065 * k), (.044 * k, .05 * k), (.032 * k, .034 * k), (.034 * k, .034 * k)], 8)
        g.fus(mat, [q(s * .06, .07, .022), q(s * .062, .13, .024), q(s * .062, .165, .018)], [(.036 * k, .022 * k), (.036 * k, .025 * k), (.02 * k, .014 * k)], 7)
        # l'oreille, la joue, l'œil fendu
        g.fus(mat, [q(s * .066, .0, .82), q(s * .078, -.005, .89), q(s * .092, -.008, .965)], [(.042 * k, .026 * k), (.028 * k, .017 * k), (.004 * k, .004 * k)], 6)
        g.fus(mat, [q(s * .02, .085, .735), q(s * .045, .09, .73)], [(.026 * k, .024 * k)] * 2, 6)
        g.fus(mat, [q(s * .025, .083, .79), q(s * .05, .085, .797), q(s * .07, .068, .806)], [(.006 * k, .006 * k), (.013 * k, .013 * k), (.005 * k, .005 * k)], 5)
    # la tête et le museau
    g.t(mat, *q(0, 0, .765), [(d * k, r * k) for d, r in ((-.1, .04), (-.085, .075), (-.04, .105), (.01, .11), (.05, .095), (.08, .065), (.09, .03))], n, "f")
    g.fus(mat, [q(0, .06, .752), q(0, .105, .746)], [(.036 * k, .034 * k), (.014 * k, .012 * k)], 8)
    g.tore(mat, "z", *q(0, -.004, .625), .088 * k, .012 * k, (16, 5)); g.t(mat, *q(0, .098, .6), [(-.018 * k, .014 * k), (0, .02 * k), (.018 * k, .014 * k)], 8)
    # la queue en volute
    m = 22; pts = [q(-.1, -.22, .04), q(-.26, -.2, .05), q(-.43, -.16, .1), q(-.555, -.13, .24)]
    for i in range(m + 1):
        t = i / m; a = math.pi * (1 + 1.95 * t); r = .19 - .145 * t; pts.append(q(-.375 + r * math.cos(a), -.12, .46 - r * 1.1 * math.sin(a)))
    g.fus(mat, pts, [(.05 * k, .05 * k), (.052 * k, .052 * k), (.05 * k, .05 * k), (.045 * k, .045 * k)] + [((.043 - .028 * i / m) * k,) * 2 for i in range(m + 1)], 8)


def lys(g, x, f, z, haut, penche, azimut, ouvert=1.):
    """Une tige de lys partie de (`x`, `f`, `z`), sa fleur à six pétales recourbés, ses étamines, deux feuilles."""
    d = (math.cos(azimut), math.sin(azimut)); au = lambda t: (x + d[0] * penche * t * t, f + d[1] * penche * t * t, z + haut * t)
    g.tube("vegetal", [au(t / 5) for t in range(6)], .0065, 5); c = au(1); inclin = .55
    axe = (d[0] * inclin, d[1] * inclin, math.sqrt(1 - inclin ** 2)); u = (-d[1], d[0], 0); v = (axe[1] * u[2] - axe[2] * u[1], axe[2] * u[0] - axe[0] * u[2], axe[0] * u[1] - axe[1] * u[0])
    en = lambda a, r, h: tuple(c[i] + axe[i] * h + (u[i] * math.cos(a) + v[i] * math.sin(a)) * r for i in range(3))
    for k in range(6):
        a = TOUR * k / 6; l = .034 if k % 2 else .026
        prof = ((0, .006, .4), (.05, .02, .9), (.095, .05 * ouvert, 1.), (.125, .092 * ouvert, .75), (.118, .125 * ouvert, .15))
        g.nappe("blanc", [[en(a + e * l * w / max(r, .03), r, h) for e in (-1, 0, 1)] for h, r, w in prof], (axe[0] * -.002, axe[1] * -.002, axe[2] * -.002))
    for k in range(4): a = TOUR * k / 4 + .4; g.tube("jaune", [en(a, .004, .03), en(a, .016, .1), en(a, .028, .125)], .003, 4)
    for k, t in enumerate((.3, .55)):
        p = au(t); a = azimut + 2.2 * (k * 2 - 1); e = (math.cos(a), math.sin(a)); l = .17 - .04 * k
        g.nappe("vegetal", [[(p[0] + e[0] * l * s - e[1] * w * b, p[1] + e[1] * l * s + e[0] * w * b, p[2] + .11 * s - .12 * s * s) for b in (-1, 0, 1)] for s, w in ((0, .004), (.35, .016), (.7, .013), (1, .002))], (0, 0, -.002))


def vase(g, x, f, z, k):
    """Un vase de cuivre à col évasé, haut de `k`."""
    g.t("cuivre", x, f, z, [(0, .2 * k), (.04 * k, .22 * k), (.07 * k, .13 * k), (.12 * k, .1 * k), (.22 * k, .2 * k), (.42 * k, .29 * k), (.6 * k, .25 * k), (.74 * k, .13 * k), (.84 * k, .11 * k), (.95 * k, .17 * k), (k, .2 * k), (.985 * k, .17 * k)], 20)
    for s in (-1, 1): g.tube("cuivre", [(x + s * .12 * k, f, z + .82 * k), (x + s * .3 * k, f, z + .84 * k), (x + s * .36 * k, f, z + .68 * k), (x + s * .27 * k, f, z + .55 * k)], .018 * k, 6)


# les décors
def chat_de_cuivre(g):
    """Le chat de Katya en cuivre repoussé, assis sur son dé de pierre."""
    g.b("granit", 0, 0, 0, .74, .6, .1, .015); g.b("granit", 0, 0, .1, .62, .5, .5, .01); g.b("granit", 0, 0, .6, .72, .58, .08, .018)
    g.b("cuivre", 0, .252, .24, .4, .008, .2, .003); g.b("cuivre", 0, -.02, .68, .56, .46, .022, .006); chat(g, "cuivre", .1, .0, .702, 1.04, 16)


def enseigne_au_chat_de_cuivre(g):
    """Le chat de cuivre de la maison, assis sur sa potence de fer à volutes, au-dessus de la porte."""
    F, z = -.72, 3.05
    for s in (-1, 1):
        g.b("fer", s * .34, F + .02, z - .5, .07, .04, .62, .006); g.tube("fer", [(s * .34, F + .02, z), (s * .33, F + .5, z + .02), (s * .3, F + 1.0, z + .02), (s * .24, F + 1.22, z + .1), (s * .24, F + 1.12, z + .2), (s * .24, F + 1.02, z + .13)], .026, 7)
        g.tube("fer", [(s * .34, F + .03, z - .46), (s * .33, F + .28, z - .34), (s * .32, F + .56, z - .2), (s * .3, F + .8, z - .02)], .022, 7)
        g.tube("fer", [(s * .33, F + .1, z - .06), (s * .33, F + .24, z - .1), (s * .33, F + .27, z - .22), (s * .33, F + .17, z - .25), (s * .33, F + .14, z - .17)], .014, 6)
        for f in (F + .3, F + .62): g.t("cuivre", s * .335, f, z + .0, [(-.04, .02), (0, .036), (.04, .02)], 9, "f")
    for f in (F + .12, F + .36, F + .6, F + .84): g.fil("fer", (-.34, f, z + .02), (.34, f, z + .02), .018, 7)
    g.b("cuivre", 0, F + .56, z + .035, .7, .62, .03, .01); chat(g, "cuivre", .07, F + .58, z + .06, 1.3, 16)


def autel_de_katya(g):
    """L'autel de Katya : sa table drapée, le chat de cuivre dans sa niche de malachite entre deux colonnettes, des lys, des cierges, les
    offrandes."""
    # la table et sa nappe
    g.b("pierre", 0, .1, 0, 1.7, .72, .1, .015); g.b("pierre", 0, .1, .1, 1.5, .58, .72, .008); g.b("pierre", 0, .1, .82, 1.72, .74, .08, .014)
    for x in (-.68, .68): g.t("cuivre", x, .4, .1, [(0, .05), (.03, .06), (.06, .036), (.36, .042), (.66, .036), (.69, .06), (.72, .05)], 12)
    n = 16; g.nappe("jade", [[(-.42 + .84 * i / n, f, z + (.0 if k < 2 else .012 * math.sin(i * 1.4))) for i in range(n + 1)] for k, (f, z) in enumerate(((-.2, .903), (.46, .903), (.482, .86), (.49, .6), (.494, .4)))], (0, .004, .004)); g.b("or", 0, .5, .43, .82, .006, .035, .002); [g.t("or", -.39 + .065 * k, .5, .4, [(0, .004), (-.03, .009)][::-1], 6) for k in range(13)]
    # la niche
    g.b("bois", 0, -.27, .9, 1.02, .1, 1.18, .008); g.b("jade", 0, -.215, .98, .78, .012, .98, .004)
    for s in (-1, 1): g.t("jade", s * .46, -.12, .9, [(.08, .046), (.9, .042)], 14); g.t("cuivre", s * .46, -.12, .9, [(0, .07), (.03, .07), (.05, .05), (.08, .056), (.085, .046)], 14); g.t("cuivre", s * .46, -.12, 1.8, [(0, .044), (.03, .05), (.08, .07), (.1, .075)], 14)
    g.b("bois", 0, -.17, 1.9, 1.14, .28, .07, .014); g.plaque("bois", [(-.58, -.3, 1.97), (.58, -.3, 1.97), (.34, -.3, 2.14), (0, -.3, 2.24), (-.34, -.3, 2.14)], (0, 1, 0), .24, .008)
    g.tore("cuivre", "f", 0, -.05, 2.08, .06, .014, (18, 6)); g.t("or", 0, -.06, 2.08, [(0, .045), (.012, .03)], 14, "f")
    chat(g, "cuivre", .08, -.03, .912, .74, 14)
    # les lys, les cierges, les gobelets
    for s in (-1, 1):
        vase(g, s * .66, .0, .9, .3); [lys(g, s * .66, .0, 1.16, .24 + .07 * k, .1 + .03 * k, a + (0 if s > 0 else math.pi), 1 - .15 * k) for k, a in enumerate((.6, 2.4, -.7, 1.4))]
    for x, f, h in ((-.36, .3, .12), (-.24, .36, .08), (.27, .35, .1), (.39, .28, .15), (.5, .38, .07)): g.t("cuivre", x, f, .908, [(0, .034), (.04, .038), (.075, .042), (.08, .034)], 12); g.t("cire", x, f, .95, [(0, .026), (h, .024), (h + .006, .012)], 9); g.flamme(x, f, .953 + h, .045)
    g.t("cuivre", 0, .32, .908, [(0, .05), (.012, .055), (.03, .02), (.05, .03), (.07, .1), (.09, .125), (.08, .115)], 18); [g.t("or", .07 * math.cos(2.4 * k) * (k % 3) / 2, .32 + .07 * math.sin(2.4 * k) * (k % 3) / 2, .985 + .004 * (k % 3), [(0, .014), (.004, .014)], 9) for k in range(9)]


def tenture_au_chat(g):
    """Une tenture verte à franges d'or, le chat de Katya en son milieu, un rinceau de cuivre en bordure."""
    F, L, z0, z1 = -.05, 1.1, .7, 2.5
    g.fil("bois", (-L / 2 - .08, F, z1), (L / 2 + .08, F, z1), .02, 10); [g.t("cuivre", s * (L / 2 + .09), F, z1, [(-.03, .02), (0, .036), (.03, .02)], 10, "x") for s in (-1, 1)]
    n, m = 18, 8
    y = lambda u, t: F + .012 + .012 * t * math.sin(u * 17) + .02 * t * t
    g.nappe("jade", [[(L * (i / n - .5), y(i / n, k / m), z1 - (z1 - z0) * k / m - (.1 * (1 - abs(2 * i / n - 1)) * (k == m))) for i in range(n + 1)] for k in range(m + 1)], (0, .004, 0))
    for i in range(n + 1): u = i / n; b = z0 - .1 * (1 - abs(2 * u - 1)); g.t("or", L * (u - .5), y(u, 1) + .004, b - .07, [(0, .013), (.05, .008), (.075, .012)], 6)
    p = lambda u, v, e=.012: (u, y(u / L + .5, (z1 - v) / (z1 - z0)) + e, v)
    # le chat assis de profil, en silhouette
    C = [(-.2, 0), (.16, 0), (.17, .05), (.1, .07), (.11, .22), (.13, .36), (.2, .42), (.215, .48), (.17, .53), (.165, .62), (.12, .56), (.07, .56), (.03, .61), (.02, .5), (-.0, .4), (-.09, .3), (-.18, .2), (-.23, .1)]
    g.plaque("or", [(u * .95 + .02, F + .044, 1.36 + v * .95) for u, v in C], (0, 1, 0), .008, .002)
    g.tube("or", [(-.17, F + .05, 1.4), (-.3, F + .05, 1.42), (-.36, F + .05, 1.56), (-.32, F + .05, 1.72), (-.22, F + .05, 1.76), (-.17, F + .05, 1.68), (-.22, F + .05, 1.62)], .02, 7)
    # le rinceau de bordure
    for s in (-1, 1):
        pts = [p(s * (.45 + .028 * math.sin(k * .8)), 2.38 - .07 * k) for k in range(23)]; g.tube("cuivre", pts, .006, 5)
        for k in range(2, 22, 3): u, f, v = pts[k]; g.fus("cuivre", [(u, f, v), (u - s * .035, f + .002, v + .03), (u - s * .062, f + .002, v + .02)], [(.004, .003), (.013, .004), (.003, .003)], 5)


def colonne_de_malachite(g):
    """Une colonne de malachite baguée de cuivre, son chapiteau à volutes."""
    g.b("granit", 0, 0, 0, .56, .56, .16, .015); g.t("cuivre", 0, 0, .16, [(0, .25), (.05, .26), (.09, .2), (.12, .215), (.16, .19)], 24)
    g.t("jade", 0, 0, .31, [(0, .18), (.6, .184), (1.5, .172), (2.16, .155)], 28); g.t("cuivre", 0, 0, 1.2, [(0, .184), (.012, .194), (.05, .194), (.062, .182)], 28)
    g.t("cuivre", 0, 0, 2.44, [(0, .156), (.02, .172), (.05, .16), (.12, .18), (.24, .23), (.27, .24)], 24)
    for k in range(4):
        a = TOUR * k / 4 + math.pi / 4; e = (math.cos(a), math.sin(a)); pts = [(e[0] * r, e[1] * r, z) for r, z in ((.17, 2.48), (.2, 2.58), (.26, 2.66), (.295, 2.64), (.29, 2.59), (.26, 2.6))]; g.tube("cuivre", pts, .018, 6)
    g.b("granit", 0, 0, 2.71, .54, .54, .08, .012)


def vase_de_lys(g):
    """Un grand vase de cuivre posé au sol, ses lys ouverts."""
    vase(g, 0, 0, 0, .72)
    for k in range(9): a = 2.4 * k + .3; r = .04 + .02 * (k % 3); lys(g, r * math.cos(a), r * math.sin(a), .66, .42 + .13 * ((k * 5) % 7) / 6 + .1 * (k % 2), .1 + .1 * (k % 3) / 2 + .04, a, .8 + .1 * (k % 3))


def console_de_l_accueil(g):
    """La console de l'accueil, ventrue, à panneaux de malachite et rinceaux de cuivre : le livre des visites, la cassette, la sonnette."""
    lx, lf, h = 1.9, .7, 1.02
    n = 14; bord = lambda e, z: [(lx / 2 * (1 + e) * u, lf / 2 * (.35 + .65 * math.sqrt(max(0, 1 - abs(u) ** 2.6))) * (1 + e), z) for u in (2 * i / n - 1 for i in range(n + 1))]
    for mat, e, z0, z1 in (("brun", .0, 0, .1), ("bois", -.06, .1, h - .1), ("brun", -.0, h - .12, h - .05)):
        c = bord(e, z0); g.plaque(mat, [(x, f, z0) for x, f, _ in c] + [(c[-1][0], -lf / 2, z0), (c[0][0], -lf / 2, z0)], (0, 0, 1), z1 - z0, .006)
    c = bord(.02, 0); g.plaque("jade", [(x, f, h - .05) for x, f, _ in c] + [(c[-1][0], -lf / 2 - .01, h - .05), (c[0][0], -lf / 2 - .01, h - .05)], (0, 0, 1), .045, .01)
    # les panneaux et leurs rinceaux
    b = bord(-.055, 0)
    for i in range(1, n - 1, 3):
        (x0, f0, _), (x1, f1, _) = b[i], b[i + 2]; l = math.hypot(x1 - x0, f1 - f0); nx, nf = -(f1 - f0) / l, (x1 - x0) / l
        q = lambda t, z, e=.0: (x0 + (x1 - x0) * t + nx * (.012 + e), f0 + (f1 - f0) * t + nf * (.012 + e), z)
        g.plaque("jade", [q(.08, .2), q(.92, .2), q(.92, .82), q(.08, .82)], (nx, nf, 0), .012, .003)
        for a_, b_ in (((.06, .18), (.94, .18)), ((.94, .18), (.94, .84)), ((.94, .84), (.06, .84)), ((.06, .84), (.06, .18))): g.fil("cuivre", q(a_[0], a_[1], .008), q(b_[0], b_[1], .008), .011, 6)
        for s in (-1, 1): g.tube("cuivre", [q(.5, .26, .02), q(.5 + s * .22, .38, .02), q(.5 + s * .3, .54, .02), q(.5 + s * .16, .66, .02), q(.5 + s * .06, .58, .02), q(.5 + s * .16, .52, .02)], .009, 6)
        g.t("cuivre", *q(.5, .74, .012), [(-.012, .02), (0, .03), (.012, .02)], 9)
    # le livre, la plume, la cassette, le chat, les cierges, la sonnette
    H = h - .005 + .0
    g.b("cuir", -.12, .08, H, .46, .31, .018, .004)
    for s in (-1, 1): g.nappe("papier", [[(-.12 + s * u, f, H + .02 + .022 * math.sin(math.pi * min(1, u / .22 + .08))) for u in (0, .05, .11, .17, .215)] for f in (-.06, .22)], (0, 0, -.004)); [g.fil("noir", (-.12 + s * .04, .19 - .032 * k, H + .044), (-.12 + s * (.18 - .03 * (k % 3)), .19 - .032 * k, H + .036), .0014, 3) for k in range(7)]
    g.b("jade", .48, .02, H, .3, .2, .11, .008); g.b("jade", .48, .02, H + .112, .31, .21, .045, .016); [g.b("cuivre", .48 + s * .1, .02, H, .022, .212, .16, .003) for s in (-1, 1)]; g.b("cuivre", .48, .126, H + .08, .04, .01, .05, .003)
    chat(g, "cuivre", -.66, -.06, H, .3, 10)
    for x, f, z in ((-.46, .12, .09), (.76, .04, .13)): g.t("cuivre", x, f, H, [(0, .036), (.035, .04), (.05, .034)], 11); g.t("cire", x, f, H + .03, [(0, .024), (z, .022), (z + .006, .01)], 8); g.flamme(x, f, H + .037 + z, .042)
    g.t("or", .22, .2, H, [(0, .036), (.006, .038), (.03, .03), (.05, .014), (.055, .006), (.075, .008), (.08, .004)], 14)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
