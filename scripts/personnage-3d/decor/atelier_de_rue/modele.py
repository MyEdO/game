"""Les ouvrages qu'un métier tient devant sa porte (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, clous, plateau

TOUR = 2 * math.pi
PEAU = ((0, .1), (.05, .13), (.11, .19), (.17, .43), (.22, .47), (.28, .36), (.4, .31), (.55, .31), (.68, .35), (.76, .47), (.82, .49), (.88, .34), (.94, .16), (1, .05))
"""La demi-largeur (m) d'une peau tendue, du cou à la queue."""


# les tonneliers
def cuve(g, x, f, z, r, h, liquide, plein=.86, douves=22, cercles=(.16, .78)):
    """Une cuve de douves inégales, évasée, ses cercles de fer, son liquide."""
    for k in range(douves):
        a, b = TOUR * k / douves, TOUR * (k + .97) / douves; haut = h + g.a.uniform(-.03, .012); s = 1 + g.a.uniform(-.006, .006); m = (a + b) / 2
        def coin(c, z0, rayon):
            return x + rayon * s * math.cos(c), f + rayon * s * math.sin(c), z0
        g.nappe("bois", [[coin(c, z + haut * q, r * (.93 + .07 * q) - (.004 if c != m else 0)) for c in (a, m, b)] for q in (0, .5, 1)], (-.04 * math.cos(m), -.04 * math.sin(m), 0))
    for t in cercles:
        g.tore("fer", "z", x, f, z + t * h, r * (.93 + .07 * t) + .004, .014, (28, 4))
    g.t(liquide, x, f, z + .03, [(0, r * .88 - .03), (plein * h - .03, r * (.93 + .07 * plein) - .035)], 24)


def peau(g, mat, x, f, haut, h, k=1.0, penche=0.0, bosse=.02, o=0.0):
    """Une peau étendue, longue de `h` depuis `haut`, qui recule de `penche` par mètre."""
    us = [j / 5 - 1 for j in range(11)]
    def point(t, w, u):
        z = haut - t * h
        return x + w * k * u * (1 + .05 * math.sin(11 * t + o + 2 * u)), f - penche * (haut - z) + bosse * math.sin(3.1 * u + 6 * t + o), z + .015 * math.sin(5 * u + o)
    g.nappe(mat, [[point(t, w, u) for u in us] for t, w in PEAU], (0, -.007, 0))


# le tanneur
def cadre_a_peau(g):
    """Une peau lacée dans son cadre de perches, adossée à ses jambes de force."""
    L, H = .74, 2.02
    for s in (-1, 1):
        g.fus("bois", [(s * L, .02, 0), (s * (L + .01), 0, 1.0), (s * (L - .01), -.02, H)], [(.045, .04), (.042, .038), (.036, .034)], 8)
        g.fus("bois", [(s * L, -.03, 1.72), (s * (L - .02), -.3, .86), (s * (L - .03), -.56, 0)], [(.034, .034), (.034, .034), (.038, .038)], 7)
    for z in (.2, 1.88):
        g.fus("bois", [(-L - .13, .045, z), (0, .05, z + .012), (L + .13, .045, z - .01)], [(.034, .034), (.038, .036), (.034, .034)], 8)
        for s in (-1, 1):
            for d in (-.018, .018):
                g.tore("corde", "x", s * L + d, .02, z, .062, .009, (10, 4))
    peau(g, "chair", 0, .035, 1.76, 1.42, 1.02, 0, .008)
    for t, w in PEAU[1:-1]:
        z = 1.76 - t * 1.42
        for s in (-1, 1):
            g.fil("corde", (s * w * 1.0, .035, z), (s * (L + .005), .02, z + g.a.uniform(-.05, .05)), .005, 4); g.tore("corde", "z", s * L, .008, z, .05, .006, (8, 4))
    for u in (-.42, -.14, .14, .42):
        g.fil("corde", (u * .2, .035, 1.75), (u, .045, 1.88), .005, 4); g.fil("corde", (u * .1, .035, .345), (u, .045, .2), .005, 4)
    g.nappe("cuir", [[(-.3 + .3 * u * (1 - .1 * j) + .02 * math.sin(3 * j), .085 + .012 * math.sin(4 * u + j), 1.93 - .1 * j) for u in [i / 4 - 1 for i in range(9)]] for j in range(6)], (0, .007, 0))


def cuve_de_tanneur(g):
    """La cuve de tan, les peaux qui trempent par-dessus son bord, le ringard, le tas d'écorce."""
    cuve(g, 0, 0, 0, .8, .86, "eau", .84, 26)
    for k, (a, m) in enumerate(((.5, "cuir"), (1.6, "poil"), (2.7, "chair"), (5.3, "cuir"))):
        def au(t, u):
            r, z = (.55 + .27 * t / .4, .74 + .15 * math.sin(min(1, t / .4) * math.pi / 2)) if t < .4 else (.82 + .012 * math.sin(9 * t + k), .89 - (t - .4) * (.62 + .1 * (k % 2)))
            b = a + u * (.24 + .06 * math.sin(5 * t + k)) + .02 * math.sin(6 * t)
            return (r + .012 * math.sin(7 * u + k)) * math.cos(b), (r + .012 * math.sin(7 * u + k)) * math.sin(b), z
        g.nappe(m, [[au(j / 9, u) for u in [i / 4 - 1 for i in range(9)]] for j in range(10)], (.008 * math.cos(a), .008 * math.sin(a), .006))
    g.fus("bois", [(-.2, -.1, .3), (-.42, -.5, 1.0), (-.6, -.74, 1.5)], [(.024, .024), (.022, .022), (.02, .02)], 7)
    g.b("bois", -.2, -.1, .28, .2, .05, .12, .01)
    for k in range(34):
        a, d = g.a.uniform(-.9, .5), .86 + .1 * g.a.random()
        g.fus("terreau", [(d * math.cos(a), d * math.sin(a), .012), (d * math.cos(a) + g.a.uniform(-.05, .05), d * math.sin(a) + g.a.uniform(-.05, .05), .03 + .03 * g.a.random())], [(.03, .012), (.012, .006)], 5)


def chevalet_de_corroyeur(g):
    """Le chevalet rond où l'on écharne, sa peau à cheval, son couteau à deux manches."""
    haut, bas = (0, -.62, .98), (0, .68, .1)
    au = lambda t: tuple(a + (b - a) * t for a, b in zip(haut, bas))
    g.fus("bois", [haut, au(.5), bas], [(.2, .13), (.21, .135), (.2, .12)], 14)
    for s in (-1, 1):
        g.fus("bois", [(s * .1, -.5, .84), (s * .3, -.66, 0)], [(.04, .04), (.034, .034)], 7)
    def point(t, u, w):
        x, f, z = au(t); a = 1.25 * u * w / .3
        if abs(a) < 1.4:
            return x + .232 * math.sin(a), f + .09 * math.cos(a), z + .16 * math.cos(a) + .012 * math.sin(9 * t)
        return x + math.copysign(.232, a) + .01 * math.sin(8 * t), f, z + .02 - .22 * (abs(a) - 1.4)
    us = [i / 6 - 1 for i in range(13)]
    g.nappe("poil", [[point(.02 + .5 * t, u, w * .85) for u in us] for t, w in PEAU[:9]], (0, .004, .006)); g.nappe("chair", [[point(.52 + .4 * (t - .55) / .45, u, w * .85) for u in us] for t, w in PEAU[7:]], (0, .004, .006))
    x, f, z = au(.62); n = (0, .09, .17)
    pts = [(x + .3 * u, f + n[1] + .03 * u * u, z + n[2] + .012) for u in [i / 4 - 1 for i in range(9)]]
    g.tube("acier", pts, .009, 5); g.nappe("acier", [[p for p in pts], [(p[0], p[1] + .035, p[2] - .012) for p in pts]], (0, .001, .004))
    for s in (-1, 1):
        g.fil("clair", (s * .3, f + .12, z + .182), (s * .43, f + .13, z + .186), .017, 8)


# le potier
VASES = {
    "cruche": ((0, .05), (.02, .055), (.1, .085), (.17, .08), (.22, .045), (.27, .04), (.3, .05), (.298, .042), (.2, .034)),
    "ecuelle": ((0, .04), (.015, .045), (.04, .085), (.075, .105), (.072, .096), (.03, .06)),
    "jarre": ((0, .06), (.03, .07), (.12, .11), (.2, .105), (.26, .07), (.285, .08), (.28, .068), (.2, .06)),
    "gobelet": ((0, .032), (.02, .036), (.07, .034), (.11, .042), (.108, .035), (.03, .028)),
}


def vase(g, mat, nom, x, f, z, k=1.0, anse=True):
    g.t(mat, x, f, z, [(h * k, r * k) for h, r in VASES[nom]], 12)
    if nom == "cruche" and anse:
        a = g.a.uniform(0, TOUR); u, v = math.cos(a), math.sin(a)
        g.tube(mat, [(x + u * r * k, f + v * r * k, z + h * k) for h, r in ((.27, .04), (.275, .09), (.22, .115), (.15, .085))], .009 * k, 5)


def tour_de_potier(g):
    """Le tour à pied : sa grande roue de bois, son siège, la pièce qui monte, la glaise et le seau."""
    g.t("granit", 0, .1, .02, [(0, .4), (.06, .42), (.085, .4)], 22); g.t("bois", 0, .1, .1, [(0, .03), (.6, .028)], 9)
    g.t("clair", 0, .1, .7, [(0, .19), (.035, .195), (.04, .19)], 20)
    for s in (-1, 1):
        g.b("bois", s * .52, -.28, 0, .07, .07, .84, .008); g.b("bois", s * .52, .46, 0, .07, .07, .74, .008); g.b("bois", s * .52, .09, .16, .05, .7, .07, .006); g.b("bois", s * .52, .09, .6, .05, .74, .07, .006)
    g.b("bois", 0, .1, .6, 1.02, .1, .07, .008); g.b("bois", 0, .46, .66, 1.12, .2, .04, .006); g.b("bois", 0, -.44, .56, .9, .26, .05, .01)
    for s in (-1, 1):
        g.fus("bois", [(s * .36, -.46, .56), (s * .4, -.56, 0)], [(.03, .03), (.026, .026)], 7)
    g.t("terre", 0, .1, .74, [(0, .1), (.02, .09), (.05, .1), (.13, .135), (.2, .13), (.25, .1), (.28, .115), (.275, .1), (.2, .11), (.06, .08)], 18)
    for k in range(3):
        g.t("terre", -.3 + .17 * k, .47, .7, [(0, .07), (.03, .08), (.07, .06), (.09, .03)], 9)
    vase(g, "terre", "ecuelle", .3, .47, .7, .9); g.t("eau", .3, .47, .72, [(0, .05), (.03, .06)], 10)


def planche_de_pots(g):
    """L'étagère à claire-voie où les pots sèchent, chacun un peu autre que son voisin."""
    for s in (-1, 1):
        for f in (-.17, .17):
            g.b("bois", s * .84, f, 0, .055, .055, 1.62 if f < 0 else 1.2, .006)
        for z in (.2, .66, 1.12):
            g.b("bois", s * .84, 0, z - .06, .04, .36, .05, .004)
    for j, z in enumerate((.2, .66, 1.12)):
        plateau(g, "bois", 0, 0, z, 1.78, .42, 4, .024)
        x = -.76
        while x < .74:
            nom = ("cruche", "jarre", "ecuelle", "gobelet", "cruche")[g.a.randrange(5)]; k = g.a.uniform(.86, 1.08); r = max(v for _, v in VASES[nom]) * k
            x += r
            for f in ((-.1, .1) if r < .08 else (g.a.uniform(-.05, .05),)):
                n = 3 if nom == "ecuelle" else 1
                for e in range(n):
                    vase(g, "canard" if (j + e) % 3 == 1 and nom != "ecuelle" else "terre", nom, x + g.a.uniform(-.008, .008), f, z + .025 + .04 * k * e, k)
            x += r + .025


def bloc_d_un_rond(g, mat, a, demi, bas, haut, e):
    """Un bloc d'un mur rond, au cap `a`, large de deux fois `demi` (radians), de l'arête `bas` à l'arête `haut` [(rayon, cote)], épais de `e` vers le dedans."""
    coin = lambda t, r, z, k: (r * k * math.cos(a + demi * t), r * k * math.sin(a + demi * t), z)
    (r, z), (r2, z2) = bas, haut
    g.nappe(mat, [[coin(t, r + (r2 - r) * v, z + (z2 - z) * v, 1 - .008 * abs(t)) for t in (-1, 0, 1)] for v in (0, 1)], (-e * math.cos(a), -e * math.sin(a), 0))


def four_de_potier(g):
    """Le four en ruche : son socle de moellons, sa coupole de briques rang par rang, sa gueule en feu, son évent."""
    for j in range(3):
        n = 22
        for k in range(n):
            a = TOUR * (k + .5 * (j % 2)) / n
            if abs((a + math.pi / 2 + math.pi) % TOUR - math.pi) > math.pi - .3 and j > 0:
                continue
            r = .75 + g.a.uniform(-.014, .014); bloc_d_un_rond(g, "granit", a, math.pi / n * .97, (r, .13 * j + .002), (r - .01, .13 * (j + 1) - .004), .14)
    g.t("terreau", 0, 0, .02, [(0, .6), (.38, .6)], 20)
    rangs = 13
    for j in range(rangs):
        t = j / rangs * math.pi / 2 * .93; r, z = .7 * math.cos(t), .4 + .98 * math.sin(t); n = max(6, round(TOUR * r / .19))
        for k in range(n):
            a = TOUR * (k + .5 * (j % 2)) / n; d = abs((a - math.pi / 2 + math.pi) % TOUR - math.pi)
            if d * r < .22 and z < .82:
                continue
            u = (j + 1) / rangs * math.pi / 2 * .93; e = g.a.uniform(-.006, .008)
            bloc_d_un_rond(g, "brique", a, math.pi / n * .96, (r + e, z + .002), (.7 * math.cos(u) + e, .4 + .98 * math.sin(u) - .005), .07)
    for i in range(9):
        a = math.pi * i / 8; g.fus("brique", [(.2 * math.cos(a), .68, .62 + .2 * math.sin(a)), (.27 * math.cos(a), .72, .62 + .27 * math.sin(a))], [(.036, .06), (.044, .06)], 4)
    for s in (-1, 1):
        g.b("brique", s * .235, .69, .38, .08, .13, .24, .006)
    g.b("granit", 0, .74, .3, .72, .22, .09, .015)
    g.b("fer", .42, .84, .1, .4, .02, .46, .004)
    for k in range(15):
        a, r = g.a.uniform(0, math.pi), .17 * g.a.random()
        g.fus("braises", [(r * math.cos(a), .6 + .1 * math.sin(a) * g.a.random(), .4), (r * math.cos(a), .6 + .08 * math.sin(a), .44 + .03 * g.a.random())], [(.04, .035), (.02, .02)], 6)
    for k, x in enumerate((-.09, .02, .1)):
        g.flamme(x, .62, .45, .13 + .03 * (k % 2))
    for k in range(5):
        g.fus("bois", [(-.62 - .02 * k, .62 + .06 * (k % 3), .05 + .075 * (k // 3)), (-.3 - .02 * k, .84 + .04 * (k % 3), .05 + .075 * (k // 3))], [(.036, .036), (.034, .034)], 7)
    g.t("terre", 0, 0, 1.36, [(0, .15), (.05, .13), (.2, .11), (.22, .13), (.215, .1), (.05, .1)], 12)


# le teinturier
def cuve_de_teinturier(g):
    """La cuve de guède sur son foyer de briques, l'étoffe qu'on relève à la perche."""
    for j in range(3):
        for k in range(18):
            a = TOUR * (k + .5 * (j % 2)) / 18; d = abs((a - math.pi / 2 + math.pi) % TOUR - math.pi)
            if d < .3 and j < 2:
                continue
            r = .7 + g.a.uniform(-.008, .008); bloc_d_un_rond(g, "brique", a, math.pi / 18 * .96, (r, .11 * j + .002), (r, .11 * (j + 1) - .005), .12)
    for k in range(9):
        g.fus("braises", [(-.13 + .03 * k, .5 + .03 * (k % 3), .01), (-.13 + .03 * k, .5 + .03 * (k % 3), .05 + .01 * (k % 3))], [(.03, .03), (.015, .015)], 6)
    for x in (-.07, .06):
        g.flamme(x, .56, .05, .11)
    cuve(g, 0, 0, .33, .68, .72, "eau", .88, 24)
    for s in (-1, 1):
        g.fus("bois", [(s * .74, -.1, 0), (s * .74, -.08, 1.9)], [(.045, .045), (.036, .036)], 8)
    g.fus("bois", [(-.86, -.05, 1.86), (0, -.04, 1.875), (.86, -.05, 1.86)], [(.032, .032), (.034, .034), (.032, .032)], 8)
    us = [i / 7 - 1 for i in range(15)]
    for x0, m, o in ((-.3, "nuit", 0), (.3, "nuit", 2)):
        g.nappe(m, [[(x0 + .25 * u * (1 - .28 * t), .0 + .035 * math.sin(7 * u + o) * (.4 + t) + .02 * t, 1.92 - 1.0 * t) for u in us] for t in [j / 9 for j in range(10)]], (0, .009, 0))
    g.fus("clair", [(.3, .2, .8), (.5, .5, 1.36), (.56, .6, 1.6)], [(.02, .02), (.02, .02), (.018, .018)], 7)


def perche_aux_echeveaux(g):
    """La perche où sèchent les écheveaux, chacun de sa cuve."""
    for s in (-1, 1):
        g.fus("bois", [(s * .96, .26, 0), (s * .98, .02, 1.94)], [(.036, .036), (.03, .03)], 7); g.fus("bois", [(s * .96, -.26, 0), (s * .98, -.02, 1.94)], [(.036, .036), (.03, .03)], 7)
        g.tore("corde", "x", s * .98, 0, 1.86, .07, .011, (12, 4)); g.tore("corde", "x", s * .955, 0, 1.87, .07, .011, (12, 4))
    g.fus("bois", [(-1.1, 0, 1.92), (0, 0, 1.9), (1.1, 0, 1.92)], [(.028, .028), (.03, .03), (.028, .028)], 8)
    for k, m in enumerate(("rouge", "nuit", "ocre", "rouge", "canard", "ecru", "nuit", "ocre")):
        x, h = -.8 + .228 * k, .86 + .16 * math.sin(k * 2.3)
        for j in range(9):
            a = TOUR * j / 9; u, v = math.cos(a), math.sin(a); d = g.a.uniform(-.012, .012)
            for s in (-1, 1):
                pts = [(x + .055 * u * (.6 + .5 * math.sin(math.pi * t)) + d * t, s * (.034 + .03 * math.sin(math.pi * t) + .012 * v), 1.935 - .015 * v - h * t) for t in [i / 6 for i in range(7)]]
                pts[-1] = (x + .03 * u, s * .012, pts[-1][2]); g.tube(m, pts, .015, 4)
            g.fil(m, (x + .035 * u, -.036, 1.93 - .012 * v), (x + .035 * u, .036, 1.93 - .012 * v), .014, 4)
        g.tore("ecru", "z", x, 0, 1.935 - h * .82, .058, .01, (10, 4))


# la lavandière
def linge_tendu(g):
    """La corde à linge entre deux fourches : un drap plié dessus, une chemise pendue par l'ourlet, des chausses, un torchon, un tablier de couleur."""
    corde = lambda x: 1.93 - .1 * (1 - (x / 1.0) ** 2)
    for s in (-1, 1):
        g.fus("bois", [(s * 1.0, .02, 0), (s * .985, -.01, 1.0), (s * 1.0, 0, 1.9)], [(.04, .038), (.034, .034), (.03, .03)], 8)
        for q in (-1, 1):
            g.fus("bois", [(s * 1.0, 0, 1.86), (s * 1.0 + q * .035, 0, 2.02)], [(.02, .02), (.013, .013)], 6)
        g.tore("corde", "z", s * .99, 0, 1.87, .038, .009, (10, 4))
    g.tube("corde", [(x, 0, corde(x)) for x in [i / 8 - 1 for i in range(17)]], .008, 5)

    def pan(mat, x0, x1, chute, o, forme=lambda t: 1.0, avant=.012, plis=3.4, creux=.03):
        n = max(6, round((x1 - x0) / .035)); m, l = (x0 + x1) / 2, (x1 - x0) / 2
        us = [2 * i / n - 1 for i in range(n + 1)]
        def point(t, u):
            x = m + l * u * forme(t); f = avant + creux * (.25 + t) * (math.sin(plis * math.pi * u + o) + .5 * math.sin(2.3 * plis * u + 2 * o)) * .7 + .03 * t * math.sin(o)
            return x, f, corde(m + l * u) + .006 - chute * t * (1 + .04 * math.sin(4 * u + o)) - .018 * abs(math.sin(math.pi * u)) * (1 - t)
        g.nappe(mat, [[point(j / 9, u) for u in us] for j in range(10)], (0, .005, 0))
    pan("ecru", -.93, -.3, 1.05, .4); pan("ecru", -.92, -.31, .62, 1.7, avant=-.02)
    pan("laine", -.2, .2, .62, 2.6, lambda t: 1 + .05 * math.sin(3 * t) - .12 * max(0, t - .8) * 5 * .3)
    for s in (-1, 1):
        x = s * .19
        g.fus("laine", [(x, .02, corde(0) - .53), (x + s * .05, .035, corde(0) - .74), (x + s * .03, .02, corde(0) - .98), (x + s * .035, .03, corde(0) - 1.1)], [(.06, .022), (.058, .024), (.046, .02), (.05, .014)], 9)
    for s in (-1, 1):
        m = .39 + s * .075
        g.nappe("jute", [[(m + .068 * u * (1 - .32 * t) + .02 * s * t, .012 + .022 * math.sin(3 * u + 5 * t + s), corde(m) - .92 * t - .01 * abs(u)) for u in [i / 4 - 1 for i in range(9)]] for t in [j / 8 for j in range(9)]], (0, .02, 0))
    pan("jute", .31, .47, .16, .9, avant=.02, creux=.01)
    pan("bleu", .55, .92, .7, 4.0, lambda t: .72 + .28 * min(1, t * 2.2))
    for x in (-.88, -.62, -.34, -.17, .17, .33, .46, .58, .74, .89):
        g.b("bois", x, .012, corde(x) - .035, .014, .03, .075, .002)


# le forgeron
def soufflet_de_forge(g):
    """Le grand soufflet : ses deux flasques en poire, ses plis de cuir, sa tuyère, son levier et sa chaîne."""
    def contour(k): return [(x * k, f) for x, f in ((-.08, .78), (.08, .78), (.2, .52), (.36, .16), (.42, -.2), (.38, -.52), (.22, -.7), (-.22, -.7), (-.38, -.52), (-.42, -.2), (-.36, .16), (-.2, .52))]
    def haut(f, t): return .56 + (.04 + .44 * (.78 - f) / 1.48) * t
    for t in (0, 1):
        g.plaque("bois", [(x, f, haut(f, t)) for x, f in contour(1)], (0, 0, 1), .035, .004)
    for j in range(5):
        for q in (0, 1):
            t0, t1 = (j + .5 * q) / 5, (j + .5 * (q + 1)) / 5; k0, k1 = (1.0, .88)[q], (.88, 1.0)[q]
            a = [(x, f, haut(f, t0) + .034 * (1 - t0)) for x, f in contour(k0)]; b = [(x, f, haut(f, t1) + .034 * (1 - t1)) for x, f in contour(k1)]
            g.nappe("cuir", [a + a[:1], b + b[:1]], (0, 0, .004))
    clous(g, "laiton", [(x * .985, f * .985, haut(f, 1) + .037) for x, f in contour(1)], .011)
    g.fus("fer", [(0, .76, .6), (0, 1.0, .58), (0, 1.16, .56)], [(.075, .06), (.04, .04), (.024, .024)], 9)
    for s in (-1, 1):
        g.b("bois", s * .5, .1, 0, .07, .07, 1.72, .008); g.b("bois", s * .5, -.6, 0, .07, .07, .56, .008); g.b("bois", s * .5, -.25, .44, .06, .8, .08, .006)
    g.b("bois", 0, .1, .47, .98, .08, .07, .006); g.b("bois", 0, -.6, .47, .98, .08, .07, .006); g.b("bois", 0, .1, 1.62, 1.12, .08, .08, .008)
    g.fus("bois", [(0, .78, 1.42), (0, .1, 1.74), (0, -.74, 1.9)], [(.03, .034), (.036, .044), (.03, .034)], 7); g.chaine((0, -.6, 1.05), (0, -.6, 1.86)); g.fil("cuir", (0, .74, 1.44), (0, .74, .96), .009, 5)
    g.tore("cuir", "f", 0, .74, .92, .04, .008, (10, 4))


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
