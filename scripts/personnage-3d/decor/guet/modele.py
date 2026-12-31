"""Les décors des Postes du Guet (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes

TOUR = 2 * math.pi


def barre_aux_menottes(g):
    """Une barre de fer scellée au mur à hauteur d'homme, deux paires de menottes à ses anneaux."""
    z, F = 1.62, .0
    for s in (-1, 1):
        g.b("fer", s * .35, -.115, z - .13, .1, .02, .26, .004); [g.t("acier", s * .35, -.108, z + d, [(0, .013), (.008, .008)], 8, "f") for d in (-.095, .095)]
        g.fil("fer", (s * .35, -.11, z), (s * .35, F + .02, z), .026, 9); g.t("fer", s * .35, F, z, [(-.04, .03), (0, .036), (.04, .03)], 10, "x")
    g.fil("fer", (-.36, F, z), (.36, F, z), .02, 12)
    for u, bas in ((-.17, .3), (.14, .36)):
        g.tore("acier", "x", u, F, z - .004, .034, .008, (12, 5)); g.chaine((u, F, z - .035), (u, F, z - bas), "acier", .042, .015, .0055)
        for s in (-1, 1):
            x, h = u + s * .062, z - bas - .075
            g.chaine((u, F, z - bas), (x, F, h + .045), "acier", .04, .014, .005)
            g.tore("acier", "f", x, F, h, .042, .011, (18, 6)); g.b("acier", x, F, h - .062, .026, .026, .022, .003); g.t("acier", x, F, h + .044, [(-.012, .012), (.012, .012)], 8, "f")


def sac_de_contrebande(g):
    """Un sac de jute rebroussé sur sa paille : la bouteille, le fromage, le saucisson, le gobelet d'étain."""
    n = 16
    for k in range(26): a, r = 2.4 * k, .1 + .17 * ((k * 7) % 10) / 10; x, f = r * math.cos(a), r * math.sin(a); g.fil("ble", (x, f, .006 + .004 * (k % 3)), (x + .1 * math.cos(a * 1.7), f + .1 * math.sin(a * 1.7), .008 + .004 * (k % 2)), .003, 3)
    bord = lambda t, r, z, w=.0: [((r + w * math.sin(5 * a + t)) * math.cos(a), (r * .88 + w * math.cos(4 * a + t)) * math.sin(a), z + w * .8 * math.sin(3 * a + t)) for a in (TOUR * k / n for k in range(n + 1))]
    g.nappe("jute", [bord(0, .13, .012), bord(.3, .195, .03, .006), bord(.6, .215, .1, .01), bord(.9, .2, .19, .012), bord(1.1, .175, .26, .014), bord(1.3, .19, .285, .016), bord(1.5, .215, .262, .018), bord(1.7, .225, .22, .018)], (0, 0, -.004))
    g.t("drap", 0, 0, .1, [(0, .15), (.06, .16), (.08, .05)], 12)
    g.t("vert", -.05, .05, .13, [(0, .04), (.16, .043), (.2, .034), (.23, .014), (.3, .013), (.305, .017), (.32, .016)], 12); g.t("ambree", -.05, .05, .44, [(0, .01), (.02, .01)], 8)
    g.plaque("ambree", [(-.13, -.09, .2), (.0, -.1, .2), (-.02, -.02, .2)], (0, .05, 1), .08, .006)
    g.fus("rougevif", [(.03, -.1, .22), (.06, -.05, .235), (.11, .0, .24), (.14, .03, .25)], [(.012, .012), (.028, .028), (.028, .028), (.01, .01)], 9)
    g.t("argent", .08, .075, .17, [(0, .034), (.01, .036), (.03, .031), (.1, .036), (.108, .04), (.1, .033)], 14); g.tube("argent", [(.115, .075, .255), (.145, .075, .25), (.145, .075, .205), (.112, .075, .195)], .006, 5)
    g.tube("corde", [(.17, .1, .2), (.24, .14, .1), (.25, .17, .012), (.18, .22, .01), (.1, .24, .01)], .006, 5)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
