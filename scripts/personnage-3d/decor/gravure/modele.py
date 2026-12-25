"""Une feuille gravée, ses teintes en lames sur leur fond, dans son panneau de bois."""
from pathlib import Path

import geometrie
from gestes import Gestes


def batir(D, G, pieces, id_, a):
    g = Gestes(D, {m: pieces["feuille" if m == "papier" else "cadre"] for m in ("papier", "bois", "or")}, a)
    bas, (large, haut), marge = D["BAS"], D["FEUILLE"], D["MARGE"]
    g.b("bois", 0, 0, bas - marge, large + 2 * marge, .05, haut + 2 * marge, .008)
    g.b("papier", 0, .029, bas, large, .008, haut)
    for z, saillie in ((bas - marge - .05, .11), (bas + haut + marge, .09)):
        g.b("or", 0, saillie / 2 - .025, z, large + 2 * marge + .08, saillie, .05, .008)
    geometrie.releve(pieces["feuille"], Path(__file__).with_name(f"{id_}.obj"), bas, -.0335)


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, D["NOEUDS"], lambda D, G, pieces, a: batir(D, G, pieces, id_, a))


def elements(D):
    return geometrie.elements(D, D["MATERIAUX"], construire)
