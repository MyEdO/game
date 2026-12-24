"""Le relevé de Magnus le Pieux et son socle dans le gabarit du décor."""
from pathlib import Path

import geometrie
from geometrie import HAUT, PIERRE, X, Y, coque, octogone


def batir(D, G, pieces, a):
    bas = 0.0
    for haut, large, profond, coin, arete in D["SOCLE"]:
        coque(pieces["socle"], [octogone(HAUT * h, X, Y, large / 2 - retrait, profond / 2 - retrait, coin)
                                for h, retrait in ((bas, 0.0), (haut - arete, 0.0), (haut, arete))], PIERRE)
        bas = haut
    geometrie.releve(pieces["effigie"], Path(__file__).with_name("effigie.obj"), bas, 0.0)


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, {"effigie": ("or", "laiton", "bronze", "ombre"), "socle": (PIERRE,)}, batir)


def elements(D):
    return geometrie.elements(D, D["MATERIAUX"], construire)
