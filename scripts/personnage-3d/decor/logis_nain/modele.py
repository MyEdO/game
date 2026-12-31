"""Les meubles du logis nain (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py` et la taille de `nain.py`."""
import math

import geometrie
from gestes import Gestes, clous, planches, plateau
from nain import BRASSEUR, CIME, CRANE, VIEILLE, bloc, chope, losange, rune

TOUR = 2 * math.pi


def equerre(g, x, f, z, k, s):
    """Une équerre de fer clouée à l'angle d'un panneau, ouverte vers `s`."""
    g.b("fer", x + s * k / 2, f, z, k, .012, .05, .003); g.b("fer", x + s * .025, f, z, .05, .013, k, .003)
    clous(g, "fer", [(x + s * .025, f + .006, z + .025), (x + s * (k - .02), f + .006, z + .025), (x + s * .025, f + .006, z + k - .02)], .009)


def frise(g, mat, x0, x1, f, z, b, n, e=.014):
    """Une frise de losanges serrés entre deux filets."""
    l = (x1 - x0) / n
    for k in range(n): losange(g, mat, x0 + l * (k + .5), f, z, l * .46, b, .016, e)
    for s in (-1, 1): g.b(mat, (x0 + x1) / 2, f + e / 2, z + s * (b + .014) - .006, x1 - x0, e, .012, .002)


def ancetre(g, x, f, z, k, mat="sable"):
    """Un ancêtre en buste, haut de `k` : son casque rond, son nez, ses moustaches et sa barbe à tresses cerclées."""
    p = lambda u, v, w: (x + k * u, f + k * v, z + k * w); r = lambda *c: [(k * a, k * b) for a, b in c]
    g.fus(mat, [p(0, 0, 0), p(0, 0, .3), p(0, 0, .5), p(0, 0, .6)], r((.24, .4), (.25, .42), (.2, .33), (.12, .16)), 16)
    for s in (-1, 1): g.fus(mat, [p(s * .24, 0, .5), p(s * .38, .02, .42), p(s * .42, .06, .22), p(s * .3, .2, .14)], r((.13, .13), (.14, .15), (.1, .1), (.07, .07)), 10)
    g.fus(mat, [p(0, .02, .55), p(0, .03, .66), p(0, .02, .78), p(0, 0, .86)], r((.16, .17), (.19, .2), (.185, .195), (.17, .18)), 16)
    g.t(mat, x, f, z + .8 * k, [(0, .215 * k), (.01 * k, .23 * k), (.07 * k, .23 * k), (.08 * k, .21 * k), (.17 * k, .15 * k), (.2 * k, .05 * k)], 20); g.tore("or", "z", x, f, z + .84 * k, .232 * k, .012 * k, (22, 5))
    g.b(mat, x, f + .22 * k, z + .68 * k, .055 * k, .04 * k, .2 * k, .006 * k); g.fus(mat, [p(0, .19, .76), p(0, .25, .69), p(0, .25, .65), p(0, .19, .62)], r((.02, .02), (.04, .035), (.045, .03), (.02, .015)), 9)
    for s in (-1, 1):
        g.fus(mat, [p(s * .03, .2, .755), p(s * .1, .2, .775), p(s * .17, .13, .75)], r((.018, .02), (.026, .024), (.012, .012)), 7)
        g.fus(mat, [p(s * .02, .235, .605), p(s * .1, .24, .58), p(s * .17, .2, .48), p(s * .2, .2, .38)], r((.03, .03), (.045, .04), (.034, .034), (.008, .008)), 8)
    g.fus(mat, [p(0, .12, .6), p(0, .17, .48), p(0, .19, .32), p(0, .2, .2)], r((.08, .17), (.08, .19), (.065, .15), (.04, .07)), 14)
    for c in range(-2, 3):
        bas = .02 + .06 * abs(c); n = 6; t = [p(.075 * c * (1 - .2 * i / n), .255 - .02 * abs(c), .46 - (.46 - bas) * i / n) for i in range(n + 1)]
        g.fus(mat, t, r(*[((.042 if i % 2 else .033) * (1 - .5 * i / n),) * 2 for i in range(n + 1)]), 8)
        for i in (2, 4): g.tore("or", "z", *t[i], .034 * k, .008 * k, (12, 5))


def montant(g, x, f, h, c, mat="brun"):
    """Un montant carré, son collier de fer et sa tête à quatre pans dorée."""
    g.b(mat, x, f, 0, c, c, h - .09, .01); g.b("fer", x, f, h - .16, c + .014, c + .014, .035, .004)
    g.b(mat, x, f, h - .1, c + .03, c + .03, .03, .006); g.t("or", x, f, h - .07, [(0, c * .42), (.02, c * .5), (.045, c * .34), (.07, .004)], 4)


def lit_nain(g):
    """Un lit court et profond : ses montants ferrés, sa tête à losange, la paillasse, le drap rabattu, la couverture à frise et la peau."""
    for x, h in ((-.8, 1.28), (.8, .82)):
        for f in (-.45, .45): montant(g, x, f, h, .13)
    for f in (-.45, .45): g.b("bois", 0, f, .2, 1.48, .07, .24, .01); g.b("brun", 0, f, .44, 1.5, .09, .04, .008)
    for k in range(5): g.b("bois", -.8 + g.a.uniform(-.002, .002), -.312 + .156 * k, .2, .055, .15, .86 - .05 * abs(k - 2), .006); g.b("bois", .8, -.312 + .156 * k, .2, .055, .15, .5, .006)
    g.b("brun", -.8, 0, 1.03, .1, .8, .07, .012); g.b("brun", .8, 0, .66, .1, .8, .06, .012)
    for x, z, k in ((-.77, .82, .13), (.83, .45, .1)):
        c = [(0, k), (k * 1.3, 0), (0, -k), (-k * 1.3, 0)]
        for (u, v), (U, V) in zip(c, c[1:] + c[:1]): g.plaque("or", [(x, u, z + v), (x, U, z + V), (x, U * .78, z + V * .78), (x, u * .78, z + v * .78)], (1, 0, 0), .014, .002)
    # la literie : chaque épaisseur bombe au milieu et tombe sur la traverse
    dos = lambda u, v, h, b: (u, v, h + b * (1 - (2 * v / .8) ** 4) + .008 * math.sin(9 * u + 5 * v) + .006 * math.sin(17 * v - 4 * u))
    def couche(mat, x0, x1, h, b, e, large=.76, n=22, m=14): g.nappe(mat, [[dos(x0 + (x1 - x0) * j / n, -large / 2 + large * i / m, h, b) for j in range(n + 1)] for i in range(m + 1)], (0, 0, -e))
    couche("ecru", -.73, .73, .54, .05, .2)
    g.nappe("ecru", [[(-.71 + .27 * i / 8, -.32 + .64 * j / 12, .6 + .1 * math.sin(math.pi * i / 8) ** .6 * (.5 + .5 * math.sin(math.pi * j / 12) ** .5) + .006 * math.sin(3 * j)) for j in range(13)] for i in range(9)], (0, 0, -.04))
    couche("rouge", -.34, .72, .575, .055, .03, .82); couche("ecru", -.42, -.3, .582, .056, .03, .82)
    for x in (-.24, .02, .28): couche("ocre", x, x + .035, .584, .055, .02, .825, 3)
    for x in (-.11, .15):
        for k in range(6):
            f = -.3 + .12 * k; z = dos(x, f, .592, .055)[2]
            g.plaque("ocre", [(x - .045, f, z), (x, f - .045, z), (x + .045, f, z), (x, f + .045, z)], (0, 0, 1), .006, .001)
    peau = lambda i, j: (.4 + .3 * (j / 12) + .02 * math.sin(4.2 * i), -.42 + .84 * i / 16, dos(.5, min(.38, max(-.38, -.42 + .84 * i / 16)), .605, .055)[2] + .018 * math.sin(2.3 * i + 1.7 * j) + .012 * math.sin(5 * j))
    g.nappe("poil", [[peau(i, j) for j in range(13)] for i in range(17)], (0, 0, -.03))


def coffre_nain(g):
    """Un coffre de voyage à couvercle à pans, ses bandes de fer, ses équerres et son moraillon doré à la rune."""
    g.b("brun", 0, 0, 0, .9, .48, .06, .01); planches(g, "bois", -.42, .42, .205, .05, .4, 5, .03)
    for f in (-.2,): g.b("bois", 0, f, .05, .84, .03, .36, .004)
    for s in (-1, 1): g.b("bois", s * .415, 0, .05, .035, .42, .36, .004)
    g.b("bois", 0, 0, .06, .78, .38, .02)
    pans = [(-.23, .41), (-.23, .47), (-.13, .57), (.13, .57), (.23, .47), (.23, .41)]
    g.plaque("bois", [(-.45, f, z) for f, z in pans], (1, 0, 0), .9, .006)
    for x in (-.31, .31):
        g.b("fer", x, .222, .05, .075, .014, .36, .003)
        for (a, b), (c, d) in zip(pans, pans[1:]):
            l = math.hypot(c - a, d - b); nf, nz = -(d - b) / l, (c - a) / l
            if nz < 0: nf, nz = -nf, -nz
            if abs(a - c) < 1e-6: nf, nz = (1 if a > 0 else -1), 0
            g.plaque("fer", [(x - .037, a, b), (x + .037, a, b), (x + .037, c, d), (x - .037, c, d)], (0, nf, nz), .012, .002)
        clous(g, "fer", [(x, .23, z) for z in (.09, .22, .35)], .013)
    for s in (-1, 1): equerre(g, s * .43, .222, .055, .13, -s)
    g.b("fer", 0, .222, .28, .17, .014, .13, .004); g.plaque("or", [(-.06, .237, .47), (.06, .237, .47), (.075, .237, .36), (0, .237, .3), (-.075, .237, .36)], (0, 1, 0), .01, .002)
    rune(g, "fer", 0, .247, .395, .045, VIEILLE, .005); g.b("fer", 0, .232, .44, .1, .02, .06, .004)
    for s in (-1, 1): g.tube("fer", [(s * .433, -.07, .31), (s * .458, -.065, .25), (s * .46, 0, .225), (s * .458, .065, .25), (s * .433, .07, .31)], .011, 6)


def armoire_naine(g):
    """Une armoire de chêne sur son socle de pierre : ses vantaux bardés, ses pentures en hache et sa corniche à gradins."""
    for k in (-1, 0, 1): bloc(g, "granit", k * .36, 0, 0, .36, .46, .12, .014)
    g.b("bois", 0, -.02, .12, 1.0, .4, 1.36, .01)
    for s in (-1, 1): g.b("brun", s * .48, .01, .12, .1, .42, 1.38, .012); rune(g, "or", s * .48, .221, 1.3, .036, CIME if s < 0 else CRANE, .006)
    g.b("brun", 0, .19, .13, .86, .04, .06, .004); g.b("brun", 0, .19, 1.42, .86, .04, .07, .004)
    for s in (-1, 1):
        planches(g, "bois", s * .215 - .205, s * .215 + .205, .2, .19, 1.415, 3, .03, .005, .004)
        for z in (.36, 1.2):
            g.b("fer", s * .27, .222, z - .02, .3, .012, .04, .002)
            g.plaque("fer", [(s * .13, .222, z - .02), (s * .06, .222, z - .085), (s * .04, .222, z), (s * .06, .222, z + .085), (s * .13, .222, z + .02)], (0, 1, 0), .012, .002)
            clous(g, "fer", [(s * x, .23, z) for x in (.1, .22, .33, .4)], .01)
        g.tore("fer", "f", s * .045, .238, .76, .034, .007, (16, 5))
    losange(g, "or", 0, .226, .98, .07, .1, .018, .01)
    for i, (l, p, h) in enumerate(((1.1, .46, .07), (1.0, .42, .06), (.84, .36, .05))): g.b("brun", 0, 0, 1.49 + (0, .07, .13)[i], l, p, h, .008)
    frise(g, "brun", -.5, .5, .23, 1.525, .018, 9, .008)


def table_naine(g):
    """Une table épaisse sur deux chevalets de pierre taillée : la chope, la miche entamée, la chandelle."""
    for s in (-1, 1):
        g.b("granit", s * .56, 0, 0, .26, .66, .09, .014); bloc(g, "granit", s * .56, 0, .09, .19, .5, .42, .016); g.b("granit", s * .56, 0, .51, .25, .64, .08, .014)
        for f in (.254, -.254): losange(g, "granit", s * .56, f if f > 0 else f - .014, .3, .07, .14, .02, .014)
    g.b("brun", 0, 0, .23, .95, .09, .12, .01)
    for s in (-1, 1): g.b("brun", s * .43, 0, .2, .05, .03, .19, .004)
    plateau(g, "bois", 0, 0, .59, 1.6, .8, 4, .085, .008)
    for s in (-1, 1): g.b("brun", s * .77, 0, .602, .07, .82, .083, .006)
    chope(g, -.42, .16, .678, 1.5); chope(g, .34, -.2, .678, 1.35)
    g.t("clair", .02, .1, .675, [(0, .17), (.012, .18), (.022, .17)], 20)
    g.fus("ble", [(-.09, .1, .74), (-.05, .1, .75), (.03, .1, .755), (.1, .1, .748), (.12, .1, .742)], [(.03, .05), (.055, .085), (.06, .09), (.058, .086), (.05, .075)], 14)
    g.b("ble", .16, .13, .7, .03, .15, .075, .012)
    g.bougie(.52, .1, .675, .1, .02); g.t("or", .24, .22, .675, [(0, .014), (.004, .014)], 9); g.t("or", .27, .19, .675, [(0, .014), (.004, .014)], 9)


def tabouret_nain(g):
    """Un tabouret de douves cerclées, son coussin de cuir clouté."""
    n = 14; h = .34; R = lambda t: .19 + .02 * math.cos(math.pi * (t - .5) * 2)
    for j in range(n):
        a, b = TOUR * (j + .03) / n, TOUR * (j + .97) / n; m = (a + b) / 2
        s = [[(R(t / 4) * math.cos(a + (b - a) * c / 2), R(t / 4) * math.sin(a + (b - a) * c / 2), h * t / 4) for c in range(3)] for t in range(5)]
        g.nappe("bois", s, (-.025 * math.cos(m), -.025 * math.sin(m), 0))
    for t in (.16, .84): g.tore("fer", "z", 0, 0, h * t, R(t) + .003, .011, (28, 5))
    g.t("cuir", 0, 0, h - .02, [(0, .185), (.02, .205), (.05, .2), (.075, .15), (.085, .06)], 26)
    for j in range(16): g.t("fer", .206 * math.cos(TOUR * j / 16), .206 * math.sin(TOUR * j / 16), h + .003, [(-.008, .004), (0, .009), (.008, .004)], 6)


def vaisselier_nain(g):
    """Un vaisselier sur sa huche de pierre : les chopes en rang, les écuelles, le chaudron et la rangée de cuillers."""
    for k in range(4): bloc(g, "granit", -.465 + .31 * k, 0, 0, .31, .4, .3); bloc(g, "granit", -.465 + .31 * k, 0, .3, .31, .4, .28)
    for k in (-1, 1): losange(g, "granit", k * .31, .19, .3, .2, .17, .035, .016)
    g.b("brun", 0, 0, .58, 1.3, .44, .06, .01)
    for s in (-1, 1): g.b("brun", s * .59, -.06, .64, .08, .28, .98, .01)
    planches(g, "bois", -.55, .55, -.18, .64, 1.6, 6, .025)
    for z in (.95, 1.27): g.b("bois", 0, -.06, z, 1.12, .25, .04, .005); g.b("brun", 0, .062, z + .035, 1.12, .016, .025, .003)
    g.b("brun", 0, -.04, 1.6, 1.32, .34, .06, .01); g.b("brun", 0, -.05, 1.66, 1.16, .28, .05, .01); frise(g, "or", -.6, .6, .13, 1.63, .016, 12, .006)
    for k in range(6): chope(g, -.45 + .17 * k, -.05, .99, 1.25, "argent" if k % 3 else "cuivre")
    for k in range(4): x = -.4 + .27 * k; g.t("terre", x, -.14, 1.32 + .095, [(-.012, .02), (0, .1), (.012, .105), (.016, .08)], 20, "f")
    for x, r, h in ((-.4, .07, .15), (-.24, .055, .11), (.42, .08, .17)): g.t("terre", x, -.02, .64, [(0, r * .7), (h * .4, r), (h * .75, r * .75), (h * .85, r * .5), (h, r * .62), (h, r * .45)], 16)
    g.t("cuivre", .06, 0, .66, [(0, .06), (.02, .13), (.09, .155), (.15, .14), (.158, .15), (.16, .13), (.06, .12)], 24)
    g.tube("fer", [(.06 + .148 * math.cos(math.pi * k / 8), 0, .81 + .1 * math.sin(math.pi * k / 8)) for k in range(9)], .006, 5)
    for k in range(3): g.t("terre", -.06 + .01 * k, .12, .64 + .028 * k, [(0, .05), (.02, .085), (.03, .088), (.028, .078)], 18)


def autel_des_ancetres(g):
    """L'autel de la maison : Grungni et sa pioche, Valaya et sa coupe, Grimnir et ses haches, sous leurs runes, leurs chandelles au pied."""
    for i, (l, p, h) in enumerate(((1.24, .5, .1), (1.14, .46, .1))): g.b("granit", 0, 0, .1 * i, l, p, h, .012)
    for k in (-1, 0, 1): bloc(g, "granit", k * .36, -.01, .2, .36, .4, .34); losange(g, "granit", k * .36, .186, .37, .12, .13, .025, .016)
    g.b("granit", 0, 0, .54, 1.2, .48, .08, .014); g.b("granit", 0, -.2, .62, 1.1, .08, .72, .01)
    for s in (-1, 1): bloc(g, "granit", s * .55, -.08, .62, .1, .3, .74, .012)
    for s in (-.183, .183): g.b("granit", s, -.13, .62, .04, .1, .7, .006)
    g.b("granit", 0, -.07, 1.34, 1.24, .34, .08, .014); g.b("granit", 0, -.08, 1.42, 1.02, .28, .07, .012); g.b("granit", 0, -.09, 1.49, .74, .22, .06, .01)
    frise(g, "granit", -.58, .58, .1, 1.38, .02, 11, .01)
    for x, forme in ((-.365, BRASSEUR), (0, VIEILLE), (.365, CIME)): rune(g, "or", x, -.158, 1.24, .055, forme, .01)
    for x, k in ((-.365, .43), (0, .46), (.365, .43)): ancetre(g, x, -.03, .62, k)
    # les attributs : la pioche, la coupe, la hache
    g.fil("sable", (-.44, .12, .63), (-.44, .12, 1.0), .011, 7); g.fus("sable", [(-.495, .12, .93), (-.44, .12, .97), (-.385, .12, .93)], [(.006, .006), (.02, .018), (.006, .006)], 8)
    g.t("or", 0, .15, .62, [(0, .035), (.012, .036), (.02, .012), (.05, .012), (.062, .04), (.1, .055), (.102, .048), (.07, .03)], 16)
    g.fil("sable", (.44, .12, .63), (.44, .12, 1.0), .011, 7)
    for s in (-1, 1): g.plaque("sable", [(.44 + s * .01, .11, .95), (.44 + s * .05, .11, .99), (.44 + s * .06, .11, .93), (.44 + s * .05, .11, .87), (.44 + s * .01, .11, .91)], (0, 1, 0), .018, .003)
    for x, h in ((-.25, .09), (-.17, .13), (.17, .11), (.25, .08)): g.bougie(x, .185, .62, h, .016)
    for _ in range(10): x, f = g.a.uniform(-.13, .13), g.a.uniform(.12, .225); (abs(x) > .06) and g.t("laiton", x, f, .62, [(0, .012), (.003, .012)], 9)


def tapis_nain(g):
    """Un tapis noué à losanges, sa bordure de runes et ses franges."""
    ondule = lambda x, f: .006 + .004 * math.sin(3.1 * x + 1) * math.sin(4 * f)
    def champ(mat, lx, lf, z, e, n=20, m=14): g.nappe(mat, [[(-lx / 2 + lx * j / n, -lf / 2 + lf * i / m, z + ondule(-lx / 2 + lx * j / n, -lf / 2 + lf * i / m)) for j in range(n + 1)] for i in range(m + 1)], (0, 0, -e))
    champ("nuit", 1.94, 1.24, .004, .008); champ("ocre", 1.72, 1.02, .0055, .004); champ("rouge", 1.66, .96, .007, .004)
    def carreau(mat, x, f, a, b, z):
        pts = [(x - a, f), (x, f - b), (x + a, f), (x, f + b)]; g.plaque(mat, [(u, v, z + ondule(u, v)) for u, v in pts], (0, 0, 1), .0022, .0005)
    for x in (-.55, 0, .55):
        for mat, k, z in (("ocre", 1, .0075), ("nuit", .8, .009), ("ecru", .5, .0105), ("rouge", .3, .012)): carreau(mat, x, 0, .26 * k, .4 * k, z)
    for x in (-.275, .275):
        for s in (-1, 1): carreau("ocre", x, s * .36, .1, .1, .0075); carreau("nuit", x, s * .36, .05, .05, .009)
    for k in range(15):
        for s in (-1, 1): carreau("ecru" if k % 2 else "ocre", -.84 + .12 * k, s * .565, .035, .035, .0055)
    for k in range(9):
        for s in (-1, 1): carreau("ecru" if k % 2 else "ocre", s * .915, -.48 + .12 * k, .035, .035, .0055)
    for k in range(48):
        f = -.6 + 1.2 * (k + .5) / 48
        for s in (-1, 1): g.fil("ecru", (s * .965, f, .008), (s * g.a.uniform(1.0, 1.02), f + g.a.uniform(-.01, .01), .004), .0035, 3)


def etabli_nain(g):
    """Un établi à la hauteur d'un nain : son étau, ses marteaux au râtelier, les limes, la pièce en cours et l'enclumette."""
    for s in (-1, 1):
        for f in (-.24, .24): g.b("brun", s * .68, f, 0, .13, .13, .6, .012)
        g.b("brun", s * .68, 0, .14, .09, .4, .09, .008)
    plateau(g, "bois", 0, 0, .15, 1.3, .44, 3, .03); g.b("brun", 0, .24, .5, 1.3, .06, .1, .006)
    plateau(g, "bois", 0, 0, .6, 1.7, .72, 3, .1, .008); planches(g, "bois", -.82, .82, -.33, .7, 1.24, 7, .025)
    for z in (.84, 1.1): g.b("brun", 0, -.3, z, 1.64, .035, .05, .005)
    # le râtelier : marteaux, pinces, limes
    for k, (l, m) in enumerate(((.075, .05), (.06, .038), (.09, .056))):
        x = -.62 + .2 * k; g.fil("clair", (x, -.262, .78), (x, -.262, 1.12), .013, 7); g.b("acier", x, -.262, 1.09, l * 1.7, m, m * 1.1, .008); g.b("fer", x, -.262, 1.085, m * .8, m * 1.08, m * 1.3, .004)
    for s in (-1, 1): g.tube("fer", [(.02 + s * .012, -.265, 1.13), (.02 + s * .035, -.262, 1.05), (.02 - s * .008, -.262, .98), (.02 - s * .03, -.262, .78)], .009, 6)
    for k in range(4): x = .2 + .085 * k; g.t("bois", x, -.262, .99, [(0, .012), (.02, .018), (.08, .016), (.1, .01)], 8); g.b("acier", x, -.262, .8 + .02 * k, .016, .008, .19 - .02 * k, .001)
    # l'étau, l'enclumette, la rune en cours
    g.b("fer", -.55, .3, .56, .16, .1, .2, .01); g.b("fer", -.55, .405, .6, .14, .05, .16, .01); g.t("acier", -.55, .34, .62, [(0, .018), (.11, .018), (.115, .03), (.13, .03)], 10, "f"); g.fil("acier", (-.64, .458, .62), (-.46, .458, .62), .009, 6)
    g.b("fer", .52, .02, .7, .16, .12, .035, .006); g.b("fer", .52, .02, .735, .08, .08, .05, .006); g.b("acier", .52, .02, .785, .24, .1, .05, .01); g.t("acier", .64, .02, .81, [(0, .036), (.05, .026), (.1, .006)], 10, "x")
    g.t("granit", 0, .06, .7, [(0, .14), (.03, .145), (.035, .13)], 8)
    for u, v, U, V in VIEILLE:
        a = math.atan2(V - v, U - u); l = .085 * math.hypot(U - u, V - v); g.plaque("laiton", [(.085 * u - .009 * math.sin(a) * s + (l * math.cos(a) if e else 0), .06 + .085 * v + .009 * math.cos(a) * s + (l * math.sin(a) if e else 0), .737) for e, s in ((0, -1), (1, -1), (1, 1), (0, 1))], (0, 0, 1), .006, .001)
    g.t("clair", .27, .2, .73, [(-.11, .014), (0, .017), (.11, .014)], 8, "x"); g.b("acier", .39, .2, .7, .05, .1, .05, .008)
    g.nappe("cuir", [[(-.36 + .05 * j, .1 + .06 * i, .706 + .008 * math.sin(2 * i + 1.6 * j)) for j in range(6)] for i in range(5)], (0, 0, -.004))
    for k in range(5): g.t("laiton", -.3 + .045 * k, .2 + .02 * (k % 2), .715, [(0, .016), (.012, .016), (.012, .007)], 10)


def ratelier_a_haches(g):
    """Les armes de la famille au mur : la hache à deux fers, la hache à barbe, le marteau, et le bouclier rond au milieu."""
    planches(g, "bois", -.7, .7, -.1, .15, 1.62, 7, .03)
    for z in (.42, 1.32): g.b("brun", 0, -.06, z, 1.44, .05, .09, .008)
    for s in (-1, 1): g.b("brun", s * .7, -.07, 0, .09, .08, 1.7, .01); g.t("or", s * .7, -.07, 1.7, [(0, .04), (.02, .05), (.045, .03), (.06, .004)], 4)
    for x in (-.5, .52):
        for z in (.46, 1.36): g.tube("fer", [(x - .035, -.035, z), (x - .035, .035, z - .01), (x + .035, .035, z - .01), (x + .035, -.035, z)], .008, 5)
    def manche(x, h): g.fus("brun", [(x, 0, .22), (x, 0, .7), (x, 0, h)], [(.02, .02), (.017, .017), (.019, .019)], 10); g.t("fer", x, 0, .2, [(0, .02), (.02, .028), (.05, .022)], 10); [g.tore("cuir", "z", x, 0, .5 + .028 * k, .019, .008, (10, 4)) for k in range(9)]
    fer = [(.02, .07), (.1, .1), (.2, .19), (.235, .08), (.24, -.02), (.225, -.12), (.18, -.2), (.09, -.08), (.02, -.05)]
    manche(-.5, 1.6)
    for s in (-1, 1): g.plaque("acier", [(-.5 + s * u, -.012, 1.42 + v) for u, v in fer], (0, 1, 0), .024, .006); g.plaque("or", [(-.5 + s * u, .013, 1.42 + v) for u, v in ((.05, .03), (.14, .07), (.14, -.05), (.05, -.02))], (0, 1, 0), .004, .001)
    g.b("fer", -.5, 0, 1.36, .055, .05, .15, .006)
    manche(.52, 1.55); g.plaque("acier", [(.52 - u, -.012, 1.4 + v) for u, v in ((.02, .08), (.1, .1), (.21, .12), (.24, 0), (.24, -.12), (.2, -.26), (.14, -.24), (.12, -.1), (.02, -.05))], (0, 1, 0), .024, .006)
    g.b("fer", .54, 0, 1.34, .09, .05, .14, .006); g.plaque("fer", [(.58, -.01, 1.38), (.67, -.01, 1.41), (.58, -.01, 1.44)], (0, 1, 0), .02, .003)
    # le bouclier rond : ses planches peintes, son cercle, son umbo à tête d'ancêtre
    for k in range(6):
        a, b = -.29 + .58 * k / 6, -.29 + .58 * (k + 1) / 6; d = lambda x: math.sqrt(max(0, .29 ** 2 - x * x)); m = [a + (b - a) * j / 4 for j in range(5)]
        pts = [(x, d(x)) for x in m] + [(x, -d(x)) for x in m[::-1]]; pts = [q for i, q in enumerate(pts) if not (abs(q[1]) < 1e-9 and i in (5, 9))]
        g.plaque("rouge" if k % 2 else "bois", [(x * .995, -.03, .9 + z) for x, z in pts], (0, 1, 0), .025, .002)
    g.tore("fer", "f", 0, -.012, .9, .29, .018, (40, 6)); g.t("fer", 0, -.01, .9, [(0, .115), (.012, .115), (.02, .095), (.05, .08), (.07, .045)], 24, "f")
    for k in range(8): a = TOUR * (k + .5) / 8; g.t("or", .19 * math.cos(a), -.006, .9 + .19 * math.sin(a), [(0, .016), (.008, .012), (.013, .004)], 8, "f"); g.t("or", .1 * math.cos(a), -.004, .9 + .1 * math.sin(a), [(0, .009), (.012, .005)], 7, "f")


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
