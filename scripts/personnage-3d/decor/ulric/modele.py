"""Le relief de la figure et les ouvrages de son trône dans le gabarit du décor."""
from pathlib import Path

import geometrie
from maille import boite, tour


def figure(maille, sol, recul):
    """Le relevé OBJ, objet par objet. Y vertical et Z vers le regard, indices absolus."""
    sommets = []
    materiaux = {m.name: i for i, m in enumerate(maille.materiaux)}
    with Path(__file__).with_name("effigie.obj").open(encoding="utf-8") as fichier:
        for ligne in fichier:
            mot, *valeurs = ligne.split()
            if mot == "v":
                x, h, z = map(float, valeurs)
                sommets.append((x, recul - z, sol + h))
            elif mot == "usemtl":
                mat = materiaux[valeurs[0]]
            elif mot == "f":
                maille.f.append([int(i) - 1 for i in valeurs])
                maille.m.append(mat)
                maille.uv.append(None)
    maille.v.extend(sommets)


def batir(D, G, pieces, rng):
    centre, taille = geometrie.pave(G.primitives[0])
    sol = centre.z + taille[2] / 2
    figure(pieces["effigie"], sol, D["RECUL"])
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
