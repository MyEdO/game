"""Le relief de la figure et les ouvrages de son trône dans le gabarit du décor."""
from pathlib import Path

import geometrie
from maille import boite, tour


def batir(D, G, pieces, rng):
    centre, taille = geometrie.pave(G.primitives[0])
    sol = centre.z + taille[2] / 2
    geometrie.releve(pieces["effigie"], Path(__file__).with_name("effigie.obj"), sol, D["RECUL"])
    trone = pieces["trone"]

    def bloc(x, largeur, h, hauteur, profondeur, recul, mat):
        dx, dy, dz = largeur / 2, profondeur / 2, hauteur / 2
        boite(trone, (x - dx, recul - dy, h - dz), (x + dx, recul + dy, h + dz), mat)

    bas = 0
    for haut, largeur, profondeur, mat in D["MARCHES"]:
        bloc(0, largeur, (haut + bas) / 2, haut - bas, profondeur, 0, mat)
        bas = haut
    for assise in D["TRONE"]:
        bloc(0, *assise)
    for x in (-D["AXE"], D["AXE"]):
        for assise in D["MONTANTS"]:
            bloc(x, *assise)
        for dx in (-0.13, 0.13):
            bloc(x + dx, *D["FILET"])
        tour(trone, D["PINACLE"], "z", (x, 1.655, 0), 8, "granit")


def construire(D, id_):
    noeuds = {"effigie": tuple(D["MATERIAUX"][id_]), "trone": ("granit", "albatre", "schiste", "bronze")}
    return geometrie.par_noeuds(D, id_, noeuds, batir)


def elements(D):
    return geometrie.elements(D, D["MATERIAUX"], construire)
