"""Le carrosse (#7949) : les nœuds `voiture` (train, caisse, toit et ses ornements, siège, plateau à bagages, marches des valets, timon),
`roue_avg`, `roue_avd`, `roue_arg` et `roue_ard` (meshes sans skin ni armature), l'emprise recentrée, et ses clips
(`clips.py`) : repos, roulage. Par les gestes de `decor/gestes.py`."""
import math

import bpy

import habillage
import roulant  # noqa: F401
import geometrie
from clips import REPOS, animer, rouler
from gestes import Gestes
from maille import Maille, monter

TOUR = 2 * math.pi


class Seule(dict):
    """Une maille à tous les matériaux, que les gestes nomment par matériau."""

    def __init__(self, mats):
        super().__init__()
        self.maille = Maille(list(mats.values()))

    def __missing__(self, _):
        return self.maille


def gestes(D, mats):
    m = Seule(mats)
    return Gestes(D, m, None), m.maille


def roue(g, s, x, f, r, n):
    """Une roue à rais tournés, sa jante cerclée de fer, son moyeu doré."""
    g.tore("caisse", "x", x, f, r, r - .05, .032, (30, 6)); g.tore("fer", "x", x, f, r, r - .018, .018, (30, 5))
    g.t("or", x, f, r, [(-.07, .05), (-.03, .085), (.03, .085), (.07, .05)], 10, "x"); g.t("fer", x + s * .07, f, r, [(-.012, .034), (.014, .026)], 8, "x")
    for k in range(n):
        a = TOUR * k / n; q = lambda p: (x, f + p * math.cos(a), r + p * math.sin(a))
        g.fus("caisse", [q(.06), q(r * .55), q(r - .06)], [(.02, .024), (.014, .017), (.019, .02)], 5)


def train(D, g):
    """Les essieux, la flèche, le timon et son palonnier, les ressorts et leurs soupentes de cuir."""
    T = D["TRAINS"]
    g.fus("bois", [(0, -1.35, .62), (0, -.2, .5), (0, 1.2, .52)], [(.05, .06), (.05, .05), (.05, .06)], 8)
    pointe, hauteur = D["TIMON"]
    g.fus("bois", [(0, 1.1, .5), (0, 1.6, .5), (0, pointe, hauteur)], [(.045, .045), (.04, .04), (.03, .03)], 8); g.t("fer", 0, pointe, hauteur, [(-.03, .036), (.03, .036)], 8, "f")
    g.b("bois", 0, 1.66, .5, .96, .07, .06, .012)
    for s in (-1, 1): g.tore("fer", "x", s * .44, 1.66, .5, .035, .008, (10, 4))
    for t in T.values():
        g.fil("bois", (-.7, t["f"], t["rayon"]), (.7, t["f"], t["rayon"]), .042, 8); g.b("bois", 0, t["f"], t["rayon"] - .02, 1.2, .1, .12, .015)
    for s in (-1, 1):
        for f, u in ((-1.3, -1), (1.25, 1)):
            g.fus("fer", [(s * .44, f - u * .12, .6), (s * .46, f + u * .02, .9), (s * .46, f + u * .02, 1.16), (s * .45, f - u * .1, 1.28)], [(.024, .03), (.02, .026), (.018, .022), (.012, .014)], 6)
            g.fus("cuir", [(s * .45, f - u * .1, 1.26), (s * .44, f - u * .32, .92), (s * .42, u * .62, .74)], [(.03, .008)] * 3, 4)


def caisse(g):
    """La caisse galbée à ses portières armoriées, son toit bombé, ses banquettes."""
    # la caisse : le ventre en berceau, les flancs évasés, le toit bombé
    long = lambda t: .66 + .3 * math.sin(math.pi * min(1, t * 1.02) * .5) ** .8; large = lambda t: .4 + .2 * t ** .7
    Z = lambda t: .7 + 1.36 * t
    for s in (-1, 1):
        g.nappe("laque", [[(s * large(t) * (1 - .08 * abs(u) ** 6), u * long(t), Z(t)) for u in (-1, -.8, -.42, 0, .42, .8, 1)] for t in (.0, .06, .14, .24, .34, .44)], (s * .03, 0, 0))
        g.nappe("laque", [[(x * large(t), s * long(t), Z(t)) for x in (-1, -.5, 0, .5, 1)] for t in (.0, .06, .14, .24, .34, .44, .6, .8, 1)], (0, s * .03, 0))
        # le flanc haut : montants, glace, rideau, portière et ses armes
        for u in (-.98, -.4, .4, .98): g.fus("laque", [(s * large(t), u * long(t), Z(t)) for t in (.42, .7, 1)], [(.035, .03)] * 3, 6)
        for a, b in ((-.98, -.4), (-.4, .4), (.4, .98)):
            g.plaque("verre", [(s * large(.72), u * long(.72), Z(t)) for u, t in ((a, .46), (b, .46), (b, .98), (a, .98))], (s, 0, 0), .008, .001)
            m = 8; g.nappe("velours", [[(s * (large(.72) - .035 - .012 * (i % 2)), (a + (b - a) * i / m) * long(.72), Z(1) - (Z(1) - Z(.96 - .4 * abs(2 * i / m - 1) ** .6)) * k / 3) for i in range(m + 1)] for k in range(4)], (s * -.008, 0, 0))
        for t, r in ((.44, .02), (.05, .016), (1.0, .026)): g.fus("or", [(s * (large(t) + .025), u * long(t), Z(t)) for u in (-1, -.5, 0, .5, 1)], [(r, r)] * 5, 6)
        for u in (-.4, .4): g.fus("or", [(s * (large(t) + .034), u * long(t), Z(t)) for t in (.05, .14, .24, .34, .44)], [(.011, .009)] * 5, 5)
        g.plaque("or", [(s * (large(.28) + .038), v, Z(.27) + w) for v, w in ((-.13, .13), (0, .16), (.13, .13), (.13, -.03), (0, -.17), (-.13, -.03))], (s, 0, 0), .014, .004); g.plaque("caisse", [(s * (large(.28) + .052), v, Z(.27) + w) for v, w in ((-.1, .1), (0, .125), (.1, .1), (.1, -.02), (0, -.135), (-.1, -.02))], (s, 0, 0), .008, .002)
        for v in (-.62, .62):
            x = s * (large(.26) + .034); pts = [(x, v * long(.26) + .13 * (1 - .8 * i / 12) * math.cos(TOUR * 1.3 * i / 12), Z(.26) + .11 * (1 - .8 * i / 12) * math.sin(TOUR * 1.3 * i / 12)) for i in range(13)]; g.tube("or", pts, .01, 5)
        g.fil("laiton", (s * (large(.42) + .05), .26, Z(.4)), (s * (large(.42) + .05), .34, Z(.4)), .012, 6)
        # le marchepied, la lanterne
        g.b("fer", s * .56, 0, .5, .2, .3, .02, .004); [g.fil("fer", (s * .5, f, .52), (s * .44, f, .74), .01, 5) for f in (-.12, .12)]
        g.b("laiton", s * .66, 1.0, 1.56, .11, .11, .2, .01); g.t("laiton", s * .66, 1.0, 1.76, [(0, .075), (.07, .03), (.11, .012)], 8); g.b("verre", s * .66, 1.0, 1.585, .118, .118, .14, .006); g.fil("fer", (s * .56, .92, 1.62), (s * .62, .98, 1.62), .012, 5)
    g.b("laque", 0, 0, .69, .76, 1.28, .04, .01)
    toit = lambda u, v: Z(1) + .02 + .17 * (1 - u * u) ** .6 * (1 - .75 * abs(v) ** 3)
    g.nappe("laque", [[(.66 * u, 1.0 * v, toit(u, v)) for u in (-1, -.85, -.6, -.3, 0, .3, .6, .85, 1)] for v in (-1, -.8, -.5, 0, .5, .8, 1)], (0, 0, -.02))
    for a in (-1, 1):
        for b in (-1, 1): g.t("or", a * .6, b * .92, Z(1) + .02, [(0, .03), (.03, .042), (.06, .02), (.09, .034), (.12, .02), (.15, .004)], 9)
    # la couronne et les écus du toit
    haut = toit(0, 0); g.tore("or", "z", 0, 0, haut + .03, .15, .018, (20, 6)); g.tore("or", "z", 0, 0, haut + .1, .16, .012, (20, 5))
    for i in range(8):
        a = TOUR * i / 8; c, s = math.cos(a), math.sin(a); g.fus("or", [(.155 * c, .155 * s, haut + .02), (.17 * c, .17 * s, haut + .12), (.185 * c, .185 * s, haut + .2)], [(.018, .012), (.026, .012), (.004, .004)], 6); g.t("or", .188 * c, .188 * s, haut + .2, [(0, .008), (.014, .017), (.03, .006)], 6)
    g.t("velours", 0, 0, haut, [(.02, .13), (.09, .12), (.13, .06)], 14)
    for u in (-1, 1):
        f, z = u * .98, Z(1) + .1; ecu = lambda k, d: [(k * x, f + u * d, z + k * w) for x, w in ((-.15, .13), (0, .17), (.15, .13), (.13, -.05), (0, -.17), (-.13, -.05))]
        g.plaque("or", ecu(1, 0), (0, u, 0), .016, .004); g.plaque("caisse", ecu(.78, .016), (0, u, 0), .008, .002); g.t("or", 0, f + u * .03, z, [(-.008, .02), (.012, .034)], 8, "f")
    for s in (-1, 1): g.b("velours", 0, s * .62, .96, .92, .34, .12, .03); g.b("velours", 0, s * .82, 1.08, .92, .08, .42, .03)


def siege(g):
    """Le siège du cocher et sa housse à plis, son repose-pieds."""
    g.b("bois", 0, 1.3, 1.12, .78, .36, .06, .01); g.b("velours", 0, 1.3, 1.18, .74, .34, .1, .035); g.fus("laque", [(-.4, 1.12, 1.2), (-.4, 1.1, 1.44), (.4, 1.1, 1.44), (.4, 1.12, 1.2)], [(.02, .02)] * 4, 6)
    for s in (-1, 1): g.fus("fer", [(s * .34, 1.3, 1.12), (s * .36, 1.24, .9), (s * .3, 1.16, .62)], [(.02, .02)] * 3, 6)
    n = 12; g.nappe("velours", [[(.4 * (2 * i / n - 1), 1.49 + .012 * (i % 2), z - (.03 if i % 2 and z < 1 else 0)) for z in (1.24, 1.08, .92)] for i in range(n + 1)], (0, .012, 0))
    for i in range(n): g.t("or", .4 * ((2 * i + 1) / n - 1), 1.505, .875, [(0, .008), (.035, .005)], 5)
    g.b("bois", 0, 1.62, .78, .7, .28, .03, .006); [g.fil("fer", (s * .3, 1.62, .78), (s * .3, 1.32, .62), .012, 5) for s in (-1, 1)]


def bagages(g):
    """Le plateau à bagages de l'arrière et sa malle sanglée, entre les marches des deux valets et leurs poignées de cuir."""
    g.b("bois", 0, -1.5, .8, .8, .48, .04, .006); [g.fus("fer", [(s * .34, -1.7, .8), (s * .34, -1.45, .66), (s * .3, -1.2, .6)], [(.016, .016)] * 3, 6) for s in (-1, 1)]
    g.b("cuir", 0, -1.5, .84, .66, .38, .3, .02); g.b("cuir", 0, -1.5, 1.145, .69, .41, .07, .025)
    for x in (-.2, .2): g.b("laque", x, -1.5, .838, .045, .425, .385, .004); g.b("or", x, -1.72, 1.08, .06, .012, .05, .003)
    for x in (-.33, .33):
        for z in (.85, 1.09): g.b("fer", x, -1.69, z, .06, .02, .06, .004)
    for s in (-1, 1):
        g.b("bois", s * .55, -1.5, .93, .24, .3, .035, .006); g.b("cuir", s * .55, -1.5, .965, .21, .27, .012, .003); [g.fus("fer", [(s * (.55 + d), -1.5, .93), (s * .42, -1.4, .7), (s * .3, -1.25, .62)], [(.014, .014)] * 3, 6) for d in (-.08, .08)]
        g.fus("cuir", [(s * .5, -.93, 2.0), (s * .54, -1.06, 1.82), (s * .54, -1.07, 1.62), (s * .5, -.97, 1.5)], [(.02, .007)] * 4, 6); [g.t("or", s * .5, f, z, [(-.008, .02), (.02, .014)], 7, "f") for f, z in ((-.94, 2.0), (-.97, 1.5))]


def construire(D, materiaux):
    mats = habillage.materiaux(materiaux)
    g, voiture = gestes(D, mats)
    for batir in (lambda g: train(D, g), caisse, siege, bagages):
        batir(g)
    noeuds, roulement = {"voiture": (voiture, None)}, {}
    for nom, t in D["TRAINS"].items():
        for cote, s in (("g", 1), ("d", -1)):
            h, m = gestes(D, mats); x = s * D["VOIE"]
            roue(h, s, x, t["f"], t["rayon"], t["rais"])
            noeuds[f"roue_{nom}{cote}"] = (m, (x, -t["f"], t["rayon"])); roulement[f"roue_{nom}{cote}"] = (t["rayon"], t["tours"])
    monter(noeuds, D["ANGLE_LISSE"])
    for o in list(bpy.data.objects): geometrie.coques_vers_le_dehors(o)
    return animer([REPOS, rouler(roulement)])


def elements(D):
    yield {"glb": "carrosse", "cles": [("vehicule", {"definition": "carrosse"})], "materiaux": D["MATERIAUX"], "blasons": (),
           "construire": lambda: construire(D, D["MATERIAUX"])}
