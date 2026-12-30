"""La Guilde des Serruriers (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, clous, planches, plateau

TOUR = 2 * math.pi
FACE = (0, 1, 0)


# la marchandise
def cle(g, mat, x, f, z, l, k=0, penche=0.0):
    """Une clé de longueur `l` pendue à plat par son anneau, au point (`x`, `f`, `z`) ; `k` choisit son anneau et son panneton."""
    c, s = math.cos(penche), math.sin(penche); q = lambda u, v, w=0: (x + u * c + v * s, f + w, z + v * c - u * s); r, e = l * .13, l * .022
    if k % 3 == 0:  # un trèfle
        for a in (0, TOUR / 3, -TOUR / 3):
            p = q(r * .62 * math.sin(a), -r * .9 + r * .62 * math.cos(a)); g.tore(mat, "f", *p, r * .52, e * .8, (12, 4))
        haut = -r * 1.5
    elif k % 3 == 1:  # un anneau rond
        g.tore(mat, "f", *q(0, -r * .95), r * .95, e, (14, 4)); haut = -r * 1.85
    else:  # deux volutes
        for t in (-1, 1):
            g.tore(mat, "f", *q(t * r * .52, -r * .85), r * .52, e * .85, (12, 4))
        haut = -r * 1.1
    g.fil(mat, q(0, haut), q(0, -l), e * 1.15, 7); g.fil(mat, q(0, haut - .02 * l), q(0, haut - .06 * l), e * 2, 7)
    w = l * (.15 + .03 * (k % 2)); dents = ((0, .055), (.075, .13), (.15, .19)) if k % 2 else ((0, .08), (.11, .19))
    for a, b in dents:
        g.plaque(mat, [q(0, -l + a * l), q(w, -l + a * l), q(w, -l + b * l), q(0, -l + b * l)], FACE, e * 1.1, .0006)
    g.plaque(mat, [q(0, -l + .02 * l), q(w * .55, -l + .02 * l), q(w * .55, -l + .17 * l), q(0, -l + .17 * l)], FACE, e * 1.1, .0006)


def trou(g, x, f, z, k):
    """Une entrée de clé : son œil et sa fente, en creux sombre."""
    g.t("noir", x, f, z, [(0, k), (.002, k)], 9, "f"); g.plaque("noir", [(x - k * .35, f, z), (x + k * .35, f, z), (x + k * .62, f, z - 2.4 * k), (x - k * .62, f, z - 2.4 * k)], FACE, .002, .0004)


def ecusson(g, mat, x, f, z, h, k=0):
    """Une entrée ouvragée de hauteur `h` : son contour chantourné et le trou de sa serrure."""
    lobes, creux = ((5, .13), (7, .1), (4, .2))[k % 3]
    pts = []
    for i in range(56):
        a = TOUR * i / 56; r = h / 2 * (1 - creux + creux * abs(math.cos(lobes * a / 2)) ** .6 * 1.6); pts.append((x + r * .62 * math.sin(a), f, z + r * (1 if math.cos(a) > -.4 else 1.12) * math.cos(a) * .86))
    g.plaque(mat, pts, FACE, .006, .003); trou(g, x, f + .006, z + h * .06, h * .055)
    clous(g, "fer", [(x, f + .006, z + s * h * .33) for s in (-1, 1)], h * .03)


def cadenas(g, mat, x, f, z, k, forme=0, ferme=True):
    """Un cadenas pendu par son anse au point (`x`, `f`, `z`), de largeur `k`."""
    bas = z - k * 1.62; e = k * .32; f += e / 2; r = k * .3; n = 9
    monte = 0 if ferme else k * .22
    g.tube("acier" if mat == "fer" else "fer", [(x - r, f, bas + k * .85)] + [(x - r * math.cos(math.pi * i / n), f, z - r - k * .02 + r * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(x + r, f, bas + k * .85 + monte)], k * .065, 6)
    if forme % 3 == 0:
        g.b(mat, x, f, bas, k, e, k * .95, k * .06)
    elif forme % 3 == 1:  # en écu
        g.plaque(mat, [(x - k * .5, f - e / 2, bas + k * .95), (x + k * .5, f - e / 2, bas + k * .95), (x + k * .5, f - e / 2, bas + k * .45), (x + k * .28, f - e / 2, bas + k * .12), (x, f - e / 2, bas), (x - k * .28, f - e / 2, bas + k * .12), (x - k * .5, f - e / 2, bas + k * .45)], FACE, e, k * .04)
    else:  # rond
        g.t(mat, x, f - e / 2, bas + k * .5, [(0, k * .46), (e * .2, k * .52), (e * .8, k * .52), (e, k * .46)], 18, "f")
    d = "laiton" if mat == "fer" else "fer"
    g.t(d, x, f + e / 2, bas + k * .52, [(0, k * .19), (.003, k * .18)], 12, "f"); trou(g, x, f + e / 2 + .003, bas + k * .56, k * .07)
    clous(g, d, [(x + u * k * .36, f + e / 2, bas + v * k) for u in (-1, 1) for v in ((.82, .5) if forme % 3 else (.82, .14))], k * .04)


def boitier(g, x, f, z, l, h, k=0, laiton="laiton"):
    """Une serrure à bosse : son boîtier clouté, son pêne qui sort, son cache-entrée ouvragé."""
    g.b("fer", x, f + .02, z, l, .04, h, .005); g.b("acier", x + l / 2 + .025, f + .02, z + h * .42, .06, .02, h * .2, .003)
    g.b("acier", x, f + .042, z + h * .06, l * .9, .004, h * .05); g.b("acier", x, f + .042, z + h * .89, l * .9, .004, h * .05)
    ecusson(g, laiton, x - l * .12, f + .04, z + h * .5, h * .62, k); clous(g, "acier", [(x + u * l * .44, f + .04, z + h * v) for u in (-1, 1) for v in (.12, .88)], .008)


def lime(g, x, f, z, l, k=0):
    """Une lime pendue par son manche."""
    r = .012 + .0025 * (k % 3); g.t("brun", x, f, z - .1, [(0, r * .6), (.02, r), (.07, r * 1.1), (.1, r * .7)], 7); g.t("laiton", x, f, z - .108, [(0, r * .62), (.01, r * .66)], 7)
    if k % 3 == 2:
        g.fus("acier", [(x, f, z - .1), (x, f, z - .1 - l * .7), (x, f, z - .1 - l)], [(.006, .006), (.0055, .0055), (.0015, .0015)], 6)
    else:
        e = .02 if k % 3 else .014; g.plaque("acier", [(x - e / 2, f, z - .1), (x + e / 2, f, z - .1), (x + e * .45, f, z - .1 - l * .8), (x, f, z - .1 - l), (x - e * .45, f, z - .1 - l * .8)], FACE, .005, .001)


def marteau(g, x, f, z, l, t):
    """Un marteau pendu tête en haut entre deux clous."""
    g.fus("bois", [(x, f, z - l), (x, f, z - l * .8), (x, f, z + t * .2)], [(.014, .018), (.012, .015), (.01, .012)], 7); g.b("fer", x + t * .12, f, z, t * .9, t * .32, t * .36, t * .04)
    g.t("acier", x + t * .57, f, z + t * .18, [(0, t * .16), (t * .1, t * .2), (t * .16, t * .18)], 9, "x"); g.fus("fer", [(x - t * .3, f, z + t * .18), (x - t * .62, f, z + t * .12)], [(t * .16, t * .16), (t * .16, t * .02)], 6)
    clous(g, "fer", [(x + s * .025, f - .02, z - .012) for s in (-1, 1)], .007)


def pince(g, x, f, z, l, k=0):
    """Une tenaille ouverte, pendue par ses mors."""
    for s in (-1, 1):
        o = .02 + .006 * (k % 2); g.fus("fer", [(x + s * o, f + .004 * s, z - l), (x + s * o * 1.2, f + .004 * s, z - l * .6), (x - s * .004, f + .004 * s, z - l * .26)], [(.006, .006), (.0065, .006), (.009, .006)], 6)
        g.fus("acier", [(x - s * .004, f + .004 * s, z - l * .26), (x - s * .028, f + .004 * s, z - l * .13), (x - s * .004, f + .004 * s, z)], [(.01, .006), (.009, .006), (.005, .005)], 6)
    g.t("laiton", x, f + .008, z - l * .26, [(0, .009), (.006, .007)], 8, "f")


def vilebrequin(g, x, f, z, h):
    """Un vilebrequin pendu, sa mèche vers le bas."""
    g.t("brun", x, f, z - .03, [(0, .014), (.012, .032), (.026, .028), (.03, .01)], 10); g.tube("fer", [(x, f, z - .03), (x, f, z - h * .2), (x + h * .2, f, z - h * .27), (x + h * .2, f, z - h * .55), (x, f, z - h * .62), (x, f, z - h * .76)], .008, 6)
    g.t("brun", x + h * .2, f, z - h * .5, [(0, .012), (h * .08, .017), (h * .17, .012)], 8); g.t("laiton", x, f, z - h * .8, [(0, .01), (.03, .014), (.05, .01)], 8); g.fus("acier", [(x, f, z - h * .8), (x, f, z - h * .96), (x, f, z - h)], [(.005, .005), (.006, .004), (.001, .001)], 6)


def fond_de_planches(g, l, bas, haut, f):
    """Le panneau de planches sombres d'un râtelier, son cadre et ses clous."""
    planches(g, "brun", -l / 2, l / 2, f, bas, haut, max(4, round(l / .22)), .024, .003, .004)
    for z in (bas, haut - .07):
        g.b("bois", 0, f + .018, z, l + .04, .03, .07, .006)
    clous(g, "fer", [(-l / 2 + .06 + (l - .12) * i / 5, f + .033, z) for i in range(6) for z in (bas + .035, haut - .035)], .009)


def etau(g, x, f, z):
    """L'étau à pied : ses deux mors, sa vis et sa barre, au ras du plateau."""
    g.b("fer", x, f, z - .05, .16, .1, .06, .01); g.fus("fer", [(x, f, z), (x, f, z + .08), (x, f + .01, z + .15)], [(.045, .04), (.035, .032), (.06, .035)], 8)
    g.fus("fer", [(x, f + .13, z - .34), (x, f + .12, z), (x, f + .1, z + .09), (x, f + .075, z + .15)], [(.02, .016), (.035, .025), (.035, .028), (.06, .03)], 8)
    for s, y in ((-1, 0), (1, .075)):
        g.b("acier", x, f + .012 + y - .008, z + .14, .13, .022, .035, .003)
    g.t("fer", x, f, z + .055, [(0, .016), (.2, .016), (.205, .03), (.24, .03), (.25, .015)], 10, "f"); g.fil("acier", (x - .11, f + .225, z + .015), (x + .11, f + .225, z + .095), .008, 7)
    for s in (-1, 1):
        g.t("acier", x + s * .11, f + .225, z + .055 + s * .04 - .012, [(0, .008), (.012, .016), (.024, .008)], 8)


# l'atelier
def etabli_de_serrurier(g):
    """Le grand établi : l'étau, une serrure démontée, la caisse à clés ébauchées, les limes au râtelier et le chiffon."""
    h = .88; plateau(g, "bois", 0, 0, h - .08, 1.9, .72, 3, .08, .004, .01); g.b("brun", 0, -.32, h, 1.86, .05, .12, .006)
    for x in (-.8, .8):
        for f in (-.24, .24):
            g.b("bois", x, f, 0, .12, .12, h - .08, .01)
        g.b("bois", x, 0, .16, .07, .4, .1, .006); g.b("bois", x, 0, h - .2, .08, .42, .11, .006)
    plateau(g, "brun", 0, 0, .26, 1.72, .5, 3, .03)
    for k, x in enumerate((-.42, .02)):  # deux tiroirs
        g.b("brun", x, .285, h - .23, .4, .03, .14, .006); g.t("laiton", x, .3, h - .16, [(0, .008), (.012, .009), (.02, .016), (.03, .012)], 9, "f")
    g.b("bois", -.2, .25, h - .25, .94, .05, .17, .004)
    etau(g, .62, .26, h)
    # la serrure démontée : sa platine, ses ressorts, son pêne
    x, z = .08, h + .002; g.b("fer", x, .1, z, .26, .19, .008, .002); g.b("acier", x + .05, .13, z + .008, .2, .035, .014, .002); g.b("acier", x + .03, .06, z + .008, .1, .02, .01, .002)
    g.tore("laiton", "z", x - .07, .1, z + .014, .028, .005, (14, 4)); g.t("laiton", x - .07, .1, z + .006, [(0, .01), (.02, .01)], 8); g.tube("acier", [(x + .1 * math.cos(t) * .4 - .02, .02 + .05 * math.sin(t), z + .012) for t in (0, .6, 1.2, 1.8, 2.4)], .003, 4)
    for k, (u, v) in enumerate(((.2, .02), (.24, .06), (.22, -.03), (.17, -.06))):
        g.t("laiton", x + u, v, z, [(0, .008), (.004, .008), (.006, .004)], 7)
    # la caisse aux ébauches de clés
    x, f = -.42, .04
    for s in (-1, 1):
        g.b("brun", x + s * .19, f, h, .016, .26, .07); g.b("brun", x, f + s * .125, h, .38, .016, .07)
    g.b("brun", x, f, h, .38, .25, .01)
    for u in (-.065, .065):
        g.b("brun", x + u, f, h, .01, .24, .055)
    for k in range(18):
        u, a = x - .125 + .125 * (k % 3) + g.a.uniform(-.02, .02), g.a.uniform(-.5, .5); v, w = f + g.a.uniform(-.06, .06), h + .016 + .006 * (k // 3); m = ("laiton", "fer", "acier")[k % 3]; d = (.035 * math.sin(a), .05 * math.cos(a))
        g.fil(m, (u - d[0], v - d[1], w), (u + d[0], v + d[1], w + .004), .0045, 5); g.tore(m, "z", u + d[0] * 1.2, v + d[1] * 1.2, w + .004, .014, .0035, (9, 3)); g.b(m, u - d[0] * .8 + .008, v - d[1] * .85, w - .003, .018, .014, .006)
    # des pots de laiton, une serrure montée, un cadenas en cours
    for x, r, q in ((-.84, .06, .15), (-.72, .045, .1), (-.79, .05, .07)):
        f = -.2 if r > .046 else -.12 if q > .08 else -.02; g.t("laiton", x, f, h, [(0, r * .92), (.008, r), (q * .86, r), (q * .9, r * 1.08), (q, r * 1.08)], 14)
    for k in range(6):
        a = TOUR * k / 6; g.fil("acier" if k % 2 else "fer", (-.84 + .02 * math.cos(a), -.2 + .02 * math.sin(a), h + .02), (-.84 + .05 * math.cos(a), -.2 + .05 * math.sin(a), h + .24 + .03 * math.sin(3 * a)), .005, 5)
    g.b("fer", .16, -.2, h, .2, .1, .16, .006); ecusson(g, "laiton", .16, -.15, h + .085, .12, 1); g.b("acier", .28, -.2, h + .06, .05, .02, .04, .003)
    for k in range(5):  # les limes couchées au râtelier
        x = .36 + .04 * k; g.t("brun", x, -.02, h + .016, [(0, .009), (.03, .013), (.09, .011)], 7, "f"); g.b("acier", x, -.12, h + .012, .013, .2, .007, .001)
    g.b("bois", .44, -.03, h, .24, .03, .012, .003)
    g.nappe("ecru", [[(-.14 + .05 * u + .008 * math.sin(v * 2.2), .18 + .05 * v, h + .012 + .012 * math.sin(u * 1.7 + v * 1.1) ** 2) for u in range(-2, 3)] for v in range(4)], (0, 0, -.006))
    for k in range(5):  # les barres de fer sous l'établi
        g.b("fer" if k % 2 else "acier", -.2, -.16 + .045 * k, .292 + .012 * (k % 3), 1.1 + .08 * (k % 3), .028, .014, .002)
    cadenas(g, "laiton", -.02, -.29, h + .27, .16, 1, False); g.b("cuir", .72, -.1, .29, .26, .34, .06, .02); g.b("noir", .72, -.1, .35, .22, .3, .012, .004)


def panneau_d_outils_de_serrurier(g):
    """Les outils accrochés par ordre et par taille : les limes, les marteaux, les pinces, les vilebrequins, sous l'étagère aux pots de laiton."""
    f = -.13; fond_de_planches(g, 1.84, .98, 2.2, f); w = f + .035
    for z, a, b in ((2.02, -.86, -.02), (1.5, -.86, .28), (2.02, .1, .86)):
        g.b("bois", (a + b) / 2, w - .01, z, b - a, .025, .035, .004)
    for k in range(13):  # les limes, de la plus longue à la plus courte
        x = -.82 + .062 * k; lime(g, x, w + .02, 2.03, .3 - .012 * k, k)
    for k in range(5):
        marteau(g, .19 + .15 * k, w + .025, 1.99, .34 - .03 * k, .15 - .016 * k)
    for k in range(7):
        pince(g, -.8 + .115 * k, w + .02, 1.52, .3 - .018 * k, k)
    for k in range(9):  # les burins et les pointeaux
        x = .02 + .032 * k; g.fus("acier", [(x, w + .012, 1.5), (x, w + .012, 1.4 + .006 * k), (x, w + .012, 1.34 + .01 * k)], [(.007, .007), (.006, .006), (.007 if k % 2 else .001, .001)], 6)
    for k, x in enumerate((.4, .62)):
        vilebrequin(g, x, w + .03, 1.55, .42 - .05 * k)
    g.plaque("acier", [(.78, w, 1.62), (.885, w, 1.62), (.885, w, 1.6), (.8, w, 1.6), (.8, w, 1.36), (.78, w, 1.36)], FACE, .006, .001)
    for z, r in ((1.2, .07), (1.2, .055)):  # deux scies à métaux
        x = -.62 if r > .06 else -.12; g.tube("fer", [(x - .2, w + .01, z - .06), (x - .2, w + .01, z + .05), (x + .16, w + .01, z + .05), (x + .16, w + .01, z - .06)], .007, 5); g.b("acier", x - .02, w + .01, z - .06, .36, .003, .014); g.t("brun", x + .16, w + .01, z - .055, [(0, .01), (.05, .016), (.11, .013)], 8, "x")
    for k in range(6):  # les tarauds et leurs tourne-à-gauche
        x = .26 + .1 * k; g.b("fer", x, w + .012, 1.2, .08 - .006 * k, .012, .014, .003); g.t("acier", x, w + .012, 1.09 + .006 * k, [(0, .004), (.02, .007), (.11 - .006 * k, .007)], 7)
    g.b("bois", 0, f + .1, 2.2, 1.88, .2, .03, .005)
    for s in (-.8, 0, .8):
        g.plaque("bois", [(s, f + .015, 2.2), (s, f + .17, 2.2), (s, f + .015, 2.06)], (1, 0, 0), .025, .003)
    for k in range(9):
        x, r, h = -.82 + .2 * k + .02 * (k % 2), .05 + .014 * math.sin(k * 2.1), .11 + .05 * abs(math.sin(k * 1.7)); m = "laiton" if k % 3 else "fer"
        g.t(m, x, f + .1, 2.23, [(0, r * .9), (.008, r), (h * .55, r * (1.05 if k % 2 else .8)), (h * .85, r * .7), (h, r * .85)], 13)
        if k % 2:
            g.tore(m, "f", x, f + .1, 2.23 + h, r * .75, .005, (14, 4))


def mur_de_serrures(g):
    """Les pièces de maîtrise au mur : cadenas de toutes tailles, serrures à bosse, entrées de laiton en éventail."""
    f = -.13; fond_de_planches(g, 1.5, .96, 2.24, f); w = f + .013
    for k, (x, z, t, m, forme) in enumerate(((-.58, 2.1, .16, "fer", 0), (-.33, 2.12, .2, "fer", 1), (-.04, 2.1, .15, "laiton", 2), (.2, 2.12, .19, "fer", 0), (.44, 2.09, .13, "fer", 1), (.62, 2.1, .1, "laiton", 0),
                                                (-.6, 1.72, .13, "laiton", 1), (-.38, 1.7, .11, "fer", 2), (.56, 1.76, .17, "fer", 2))):
        g.t("fer", x, w, z - .01, [(0, .008), (.05, .007), (.055, .011)], 7, "f"); cadenas(g, m, x, w + .008, z, t, forme, k != 7)
    boitier(g, -.06, w, 1.46, .34, .26, 0); boitier(g, -.5, w, 1.12, .28, .22, 1); boitier(g, .34, w, 1.44, .2, .16, 2)
    for k, (x, z, h) in enumerate(((-.12, 1.24, .22), (.08, 1.2, .18), (.25, 1.25, .24), (.42, 1.2, .16), (.57, 1.24, .2), (-.6, 1.45, .15), (-.42, 1.44, .13), (.6, 1.47, .13))):
        ecusson(g, "laiton", x, w, z, h, k)
    for k in range(5):
        cle(g, ("laiton", "acier")[k % 2], .06 + .1 * k, w + .012, 1.09, .1, k); g.t("fer", .06 + .1 * k, w, 1.085, [(0, .004), (.016, .004)], 6, "f")


def tableau_de_cles(g):
    """Une clé de chaque serrure de la ville, pendue sous son étiquette."""
    f = -.13; fond_de_planches(g, 1.26, 1.0, 2.2, f); w = f + .013
    g.b("bois", 0, f + .03, 2.2, 1.36, .1, .04, .008); g.b("bois", 0, f + .025, 2.24, 1.28, .07, .03, .01)
    for r in range(4):
        z = 2.07 - .26 * r; g.b("bois", 0, w + .006, z - .012, 1.2, .016, .05, .003)
        for k in range(12):
            x, n = -.55 + .1 * k, r * 12 + k
            g.t("laiton", x, w + .012, z, [(0, .004), (.026, .004), (.028, .007)], 6, "f")
            if (n * 7) % 11:  # quelques clous sont vides
                cle(g, ("fer", "laiton", "acier", "fer")[(n * 5) % 4] if n != 17 else "or", x, w + .026, z + .004, .15 + .035 * math.sin(n * 2.3), n, .06 * math.sin(n * 1.9))
            g.b("papier", x, w + .015, z + .012, .05, .002, .02)


def enseigne_a_la_cle(g):
    """La grande clé dorée au trèfle, pendue à sa potence de fer."""
    g.b("fer", 0, .01, .1, .07, .02, .94, .004); clous(g, "fer", [(0, .02, z) for z in (.16, .55, .98)], .016)
    g.fil("fer", (0, .02, .94), (0, .72, .94), .016, 7); g.tube("fer", [(0, .02 + .34 * math.sin(k * math.pi / 20), .93 - .42 * math.cos(k * math.pi / 20)) for k in range(11)], .011, 6)
    g.tube("fer", [(0, .7 + .07 * (1 - k / 22) * math.sin(k * .42), .9 + .035 - .07 * (1 - k / 22) * math.cos(k * .42)) for k in range(17)], .011, 6); c = .46
    for k in range(3):
        g.tore("fer", "x" if k % 2 else "f", 0, c, .92 - .035 * k, .024, .0055, (9, 3))
    z = .84
    for a in (0, TOUR / 3, -TOUR / 3):
        g.tore("or", "x", 0, c + .075 * math.sin(a), z - .1 + .075 * math.cos(a), .058, .017, (18, 7))
    g.t("or", 0, c, .06, [(0, .018), (.02, .026), (.03, .02), (.5, .02), (.52, .03), (.55, .036), (.58, .03), (.6, .042), (.63, .03), (.67, .024)], 12)
    for a, b, l, e in ((.09, .13, .17, .026), (.16, .2, .13, .026), (.23, .27, .17, .026), (.1, .26, .07, .018)):
        g.b("or", 0, c + .008 + l / 2, a, e, l, b - a, .004)


# la cave
def porte_d_exercice(g):
    """Un vantail dans son huisserie, dressé sur deux patins : sept serrures de plus en plus dures, leur numéro, et les grelots qui trahissent."""
    for s in (-1, 1):
        g.b("bois", s * .56, 0, .1, .13, .14, 2.0, .01); g.b("bois", s * .56, 0, 0, .15, .72, .1, .012)
        for t in (-1, 1):
            g.fus("bois", [(s * .56, t * .3, .1), (s * .56, t * .07, .62)], [(.035, .035), (.035, .035)], 4)
    g.b("bois", 0, 0, 2.1, 1.32, .16, .14, .012); g.b("bois", 0, 0, .06, 1.0, .1, .08, .006); planches(g, "brun", -.49, .49, 0, .15, 2.09, 5, .05, .004, .004)
    for z in (.42, 1.78):
        g.b("fer", -.02, .028, z, .9, .008, .07, .002); clous(g, "acier", [(-.4 + .16 * k, .032, z + .035) for k in range(6)], .01)
    w = .025
    for k, (x, z, l, h) in enumerate(((-.27, 1.52, .2, .14), (.2, 1.5, .24, .18), (-.24, 1.2, .24, .19), (.22, 1.14, .28, .22), (-.24, .84, .28, .22), (.2, .78, .3, .24))):
        boitier(g, x, w, z, l, h, k, "laiton" if k % 2 else "acier"); g.b("papier", x - l * .5 + .03, w + .001, z + h + .015, .06, .004, .05, .001); g.b("noir", x - l * .5 + .03, w + .003, z + h + .027, .008 + .006 * k, .003, .026)
    g.b("papier", -.2, w + .001, .72, .06, .004, .05, .001); cadenas(g, "laiton", .0, w, .68, .15, 2); g.b("fer", 0, w + .005, .655, .24, .012, .03, .003)
    for k in range(7):  # les grelots
        x = -.42 + .14 * k; g.fil("fer", (x, .085, 2.12), (x, .085, 2.06 - .012 * (k % 2)), .003, 4); g.t("laiton", x, .085, 2.0 - .012 * (k % 2), [(0, .01), (.012, .026), (.034, .03), (.055, .018), (.062, .006)], 9)
    g.fil("fer", (-.46, .085, 2.12), (.46, .085, 2.12), .004, 5)


def table_de_crochetage(g):
    """La table des élèves : trois serrures ouvertes sur leur rail, la trousse de crochets déroulée, un bandeau et le sablier."""
    h = .78; g.table("bois", 0, 0, 1.5, .66, h, .05, .08); g.b("brun", 0, -.12, h, 1.24, .09, .035, .006)
    for k, x in enumerate((-.42, 0, .42)):  # les serrures en coupe : platine, garnitures à ressort, pêne
        for s in (-1, 1):
            g.b("fer", x + s * .12, -.12, h + .035, .016, .03, .24, .002)
        g.b("fer", x, -.135, h + .06, .24, .008, .21, .002); g.b("acier", x + .03, -.115, h + .2, .27, .018, .035, .003)
        for j in range(4 + k):
            u = x - .085 + .17 * j / (3 + k); g.b("laiton", u, -.115, h + .1 + .016 * ((j * 3 + k) % 4), .014, .016, .075, .002)
            g.tube("acier", [(u + .005 * (-1) ** i, -.115, h + .172 + .016 * ((j * 3 + k) % 4) + .006 * i) for i in range(4)], .002, 4)
        ecusson(g, "laiton", x - .0, -.1, h + .09, .07, k); g.b("noir", x, -.128, h + .064, .2, .004, .014)
    g.nappe("cuir", [[(-.62 + .13 * u, .06 + .085 * v, h + .008 + .003 * math.sin(u * 1.3 + v)) for u in range(6)] for v in range(3)], (0, 0, -.006)); g.fus("cuir", [(-.66, .06, h + .026), (-.66, .235, h + .026)], [(.028, .024), (.028, .024)], 10)
    g.b("rouge", -.28, .1, h + .011, .62, .018, .006, .001)
    for k in range(11):  # les crochets passés dans leur bride
        x, l = -.56 + .055 * k, .13 + .012 * (k % 4); g.fil("acier", (x, .065, h + .016), (x, .065 + l, h + .016), .0028, 5); g.b("fer", x, .08, h + .012, .009, .05, .006, .001); q = .065 + l
        if k % 3 == 0:
            g.fil("acier", (x, q, h + .016), (x + .012, q + .004, h + .016), .0026, 5)
        elif k % 3 == 1:
            g.tube("acier", [(x, q, h + .016), (x + .008, q + .01, h + .016), (x + .014, q, h + .016)], .0025, 5)
        else:
            g.fil("acier", (x, q, h + .016), (x - .009, q + .013, h + .016), .0026, 5)
    x, f = .56, .1
    for t in (0, .19):
        g.t("brun", x, f, h + t, [(0, .05), (.006, .055), (.014, .055), (.02, .05)], 11)
    for k in range(3):
        a = TOUR * k / 3 + .5; g.fil("laiton", (x + .044 * math.cos(a), f + .044 * math.sin(a), h + .018), (x + .044 * math.cos(a), f + .044 * math.sin(a), h + .192), .0045, 5)
    g.t("sable", x, f, h + .02, [(0, .03), (.025, .028), (.046, .006)], 9); g.t("verre", x, f, h + .021, [(0, .035), (.045, .036), (.084, .006), (.125, .036), (.168, .035)], 11)
    g.nappe("rouge", [[(.2 + .035 * u, .16 + .03 * v + .014 * math.sin(u * 1.1), h + .012 + .008 * abs(math.sin(u * .9 + v * 1.4))) for u in range(7)] for v in range(3)], (0, 0, -.005))
    cadenas(g, "fer", .32, -.02, h + .13, .08, 0, False); g.b("bois", 0, 0, .2, 1.3, .1, .05, .006)
    for k in range(3):  # des serrures en réserve au bas
        g.b("fer", -.36 + .32 * k, .0, .25, .2, .13, .12 + .03 * (k % 2), .005); g.b("laiton", -.36 + .32 * k, .067, .29, .06, .005, .06, .002)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
