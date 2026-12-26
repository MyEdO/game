"""Le relevé de saint Arnold, sa niche et ses cierges dans le gabarit du décor."""
import math
from pathlib import Path

import geometrie
from gabarit import NOEUD_EMISSIF
from gestes import Gestes


def arcade(g, D):
    """L'arc de pierre blonde, ses claveaux et sa clef, sur ses deux colonnes."""
    baie, naissance, colonne, n = D["BAIE"], D["NAISSANCE"], D["COLONNE"], 11
    for s in (-1, 1):
        g.b("blonde", s * (baie + .13), -.3, .14, .26, .46, naissance - .14, .02)
        g.t("blonde", s * (baie + .13), .06, 0, [(h, r) for h, r in D["BAGUES"][:3]], 14)
        g.t("blonde", s * (baie + .13), .06, .29, [(0, colonne), (1.84, colonne)], 14)
        g.t("blonde", s * (baie + .13), .06, 0, [(h, r) for h, r in D["BAGUES"][3:]], 14)
        g.b("blonde", s * (baie + .13), -.13, 2.3, .4, .78, .16, .03)
        for i in (-1, 0, 1):
            g.b("noircie", s * (baie + .13) + i * .11, .262, 2.32, .06, .012, .1)
    for i in range(n):
        a, b = (math.pi * (i + e) / n for e in (.012, .988))
        pts = [(r * math.cos(t), -.53, naissance + r * math.sin(t)) for r, ts in ((baie, (a, (a + b) / 2, b)), (baie + .27, (b, (a + b) / 2, a))) for t in ts]
        g.plaque("blonde", pts, (0, 1, 0), .53, .008)
    for r, e in ((baie + .03, .035), (baie + .235, .04)):
        g.tube("blonde", [(r * math.cos(math.pi * i / 24), .02, naissance + r * math.sin(math.pi * i / 24)) for i in range(25)], e, 7)
    g.b("blonde", 0, -.22, naissance + baie - .03, .2, .66, .36, .03)


def niche(g, D):
    baie, fond, naissance = D["BAIE"], D["FOND"], D["NAISSANCE"]
    for bas, haut, demi, front in D["SOCLE"]:
        g.b("blonde", 0, (front - .53) / 2, bas, 2 * demi, front + .53, haut - bas, .03)
    def rang(z, k):
        return [(baie * k * math.cos(math.pi * i / 16), -.1 - fond * k * math.sin(math.pi * i / 16), z) for i in range(17)]
    conque = [(naissance + baie * math.sin(math.pi * i / 14), math.cos(math.pi * i / 14)) for i in range(1, 7)]
    g.nappe("noircie", [rang(z, 1) for z in (.78, naissance)] + [rang(z, k) for z, k in conque] + [rang(naissance + baie, .04)], (0, -.02, 0))
    arcade(g, D)


def cierge(g, x, f, z, h, r):
    """Un gros cierge de rayon `r`, sa cire coulée, sa flamme."""
    g.t("cire", x, f, z, [(0, r), (h, r * .94), (h + .015, r * .2)], 13)
    for k in range(6):
        t, d = 2.4 * k, .02 * (k % 3)
        g.t("cire", x + r * .94 * math.cos(t), f + r * .94 * math.sin(t), z + h - .06 - d, [(0, .005), (.03 + d, .009), (.055 + d, .004)], 5)
    g.flamme(x, f, z + h + .015, .06 + .25 * r)


def cierges(g, D):
    for x, h in D["CIERGES"]:
        g.t("laiton", x, .31, .8, [(0, .085), (.02, .08), (.05, .035), (.09, .05), (.13, .026), (.28, .022), (.32, .05), (.36, .085), (.4, .088)], 12)
        cierge(g, x, .31, 1.19, h, .062)


def lecture(g, D):
    """La seconde arcade, d'après l'illustration : un bloc aux arcades aveugles sous sa table arrondie, le linge effrangé, le livre ouvert et
    ses cierges ; au mur, l'écu au crâne sur la croix pattée et le marteau dans son médaillon."""
    haut, blonde, noircie = D["TABLE"], "blonde", "noircie"
    g.b(blonde, 0, -.13, 0, 1.4, .68, .1, .02)
    g.b(blonde, 0, -.14, .1, 1.3, .6, haut - .24, .02)
    g.b(blonde, 0, -.13, haut - .14, 1.42, .7, .1, .03)
    g.t(blonde, -.73, .2, haut - .09, [(0, .06), (.02, .07), (1.44, .07), (1.46, .06)], 12, "x")
    g.b(blonde, 0, -.14, haut - .04, 1.44, .68, .04, .012)
    for x in (-.02, .16, .34, .52):
        g.plaque(noircie, [(x - .055, .162, .2), (x + .055, .162, .2), (x + .055, .162, .62), (x, .162, .78), (x - .055, .162, .62)], (0, 1, 0), .006, .002)
        for s in (-1, 1):
            g.fil(blonde, (x + s * .075, .166, .18), (x + s * .075, .166, .63), .015, 6)
            g.fil(blonde, (x + s * .075, .166, .63), (x, .166, .82), .015, 6)
    n = 8
    g.nappe("lin", [[(-.64 + .46 * j / n, f, z + (.05 * (j * 5 % 3) if z < .5 else 0)) for j in range(n + 1)] for f, z in
                    ((-.4, haut + .003), (.18, haut + .003), (.272, haut - .05), (.28, haut - .14), (.27, .72), (.276, .4))], (0, .008, .008))
    for x, f, h, r in ((-.56, -.08, .26, .05), (-.42, -.22, .36, .046), (-.3, -.06, .14, .044), (.6, -.3, .2, .046)):
        cierge(g, x, f, haut + .01, h, r)
    x = .14
    g.b("rouge", x, -.06, haut, .64, .42, .022, .004)
    for s in (-1, 1):
        page = lambda u: haut + .03 + .05 * math.sin(math.pi * min(1, u * 1.15)) ** .6
        g.nappe("papier", [[(x + s * (.006 + .29 * u), f, page(u)) for u in (0, .12, .3, .55, .8, 1)] for f in (-.24, .12)], (0, 0, .014))
        for i in range(7):
            f = -.2 + .046 * i
            g.tube("encre", [(x + s * (.006 + .29 * u), f, page(u) + .016) for u in (.2, .45, .7, .88)], .0024, 3)
    # l'écu au crâne, sa croix pattée
    u, z = -.3, 1.94
    ecu = [(-.42, .5), (-.2, .46), (0, .52), (.2, .46), (.42, .5), (.44, .1), (.36, -.22), (.18, -.46), (0, -.58), (-.18, -.46), (-.36, -.22), (-.44, .1)]
    for k, f, e in ((.86, -.5, .05), (.78, -.45, .012)):
        g.plaque(blonde, [(u + p * k, f, z + q * k) for p, q in ecu], (0, 1, 0), e, .008)
    for k in range(4):
        c, s = ((0, 1), (1, 0), (0, -1), (-1, 0))[k]
        g.plaque(noircie, [(u + c * a - s * b, -.438, z + .02 + s * a + c * b) for a, b in ((.03, .035), (.27, .11), (.24, 0), (.27, -.11), (.03, -.035))], (0, 1, 0), .02, .003)
    g.t("os", u, -.43, z + .05, [(0, .11), (.045, .105), (.08, .06)], 14, "f")
    g.b("os", u, -.4, z - .1, .11, .06, .08, .01)
    for s in (-1, 1):
        g.t("encre", u + s * .042, -.365, z + .04, [(0, .03), (.014, .026)], 9, "f")
        g.b("encre", u + s * .022, -.37, z - .09, .006, .006, .05)
    g.t("encre", u, -.36, z - .012, [(0, .015), (.012, .011)], 3, "f")
    # le médaillon au marteau
    u, z = .06, 2.72
    g.t(noircie, u, -.5, z, [(0, .34), (.04, .34)], 28, "f")
    g.tore(blonde, "f", u, -.46, z, .32, .03, (28, 6))
    g.b(blonde, u - .017, -.45, z - .27, .036, .04, .44, .006)
    g.plaque(blonde, [(u - .14, -.46, z + .04), (u + .13, -.46, z + .07), (u + .16, -.46, z + .12), (u + .13, -.46, z + .16), (u - .14, -.46, z + .19), (u - .17, -.46, z + .16), (u - .17, -.46, z + .07)], (0, 1, 0), .05, .006)


def saint(D, G, pieces, a):
    geometrie.releve(pieces["effigie"], Path(__file__).with_name("effigie.obj"), D["SOL"], D["RECUL"])
    niche(Gestes(D, {"blonde": pieces["niche"], "noircie": pieces["niche"]}, a), D)
    cierges(Gestes(D, {"laiton": pieces["cierges"], "cire": pieces["cierges"], NOEUD_EMISSIF: pieces[NOEUD_EMISSIF]}, a), D)


def travee(D, G, pieces, a):
    g = Gestes(D, {mat: pieces[noeud] for noeud, mats in D["NOEUDS"]["travee-de-lecture"].items() for mat in mats} | {NOEUD_EMISSIF: pieces[NOEUD_EMISSIF]}, a)
    g.b("noircie", 0, -.52, 0, 1.48, .02, D["NAISSANCE"])
    g.plaque("noircie", [(D["BAIE"] * math.cos(math.pi * i / 16), -.53, D["NAISSANCE"] + D["BAIE"] * math.sin(math.pi * i / 16)) for i in range(17)], (0, 1, 0), .02, .002)
    arcade(g, D)
    lecture(g, D)


BATIR = {"statue-de-saint-arnold": saint, "travee-de-lecture": travee}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, D["NOEUDS"][id_], BATIR[id_])


def elements(D):
    return geometrie.elements(D, D["MATERIAUX"], construire)
