"""Mobilier de l’Enclos dans le repère de Blender. L’avant du chien est dirigé vers −Y (+Z du jeu)."""
import math

from mathutils import Vector

import geometrie
from gabarit import NOEUD_EMISSIF
from maille import boite, tour


def tourne(maille, mat, centre, profil, pans, azimut=0):
    angles = [math.tau * i / pans - azimut for i in range(pans)]
    geometrie.coque(maille, [[(centre[0] + r * math.sin(t), centre[1] - r * math.cos(t), h)
                              for t in angles] for h, r in profil], mat)


def mobilier(D, G, pieces, rng):
    table = G.id == "table-ronde-2-bancs"
    for i, primitive in enumerate(G.primitives):
        mat = "bois" if table else "vitres" if primitive["material"] == "braises" else "fer"
        maille = pieces[NOEUD_EMISSIF if mat == "vitres" else mat]
        if primitive["kind"] == "cylinder":
            centre, rayon, hauteur = geometrie.rond(primitive)
            pans, haut = (10, rayon) if table else D["FERRONNERIE"][i]
            tourne(maille, mat, centre, [(centre.z - hauteur / 2, rayon), (centre.z + hauteur / 2, haut)], pans)
        else:
            centre, taille = geometrie.pave(primitive)
            demi = Vector(taille) / 2
            boite(maille, centre - demi, centre + demi, mat)


def statue(D, G, pieces, rng):
    for mat, pans, profil in D["SOCLE"]:
        tourne(pieces[mat], mat, (0, 0), profil, pans, D["AZIMUT_SOCLE"])
    centre, _, hauteur = geometrie.rond(G.primitives[1])
    sol = centre.z + hauteur / 2

    def modeler(profil, inclinaison, mat="pierre", n=12):
        anneaux = []
        for k, (u, h, rx, ry, *lateral) in enumerate(profil):
            v = lateral[0] if lateral else 0
            angle = inclinaison
            if angle is None:
                avant, apres = profil[max(0, k - 1)], profil[min(k + 1, len(profil) - 1)]
                angle = math.atan2(apres[1] - avant[1], apres[0] - avant[0])
            anneau = []
            for i in range(n):
                t = i * math.tau / n
                r = math.sin(t) * ry
                anneau.append((v + math.cos(t) * rx, -u + r * math.sin(angle), sol + h + r * math.cos(angle)))
            anneaux.append(anneau)
        geometrie.coque(pieces[mat], anneaux, mat)

    D["sculpter"](modeler)
    angles = [i * math.tau / 6 for i in range(6)]
    profil = [(0.012 * math.sin(t), 0.047 + 0.012 * math.cos(t)) for t in angles]
    tour(pieces["laiton"], profil, "y", (0, -0.755, sol + 0.966), 20, "laiton", ferme=True)


BATIR = {"table-ronde-2-bancs": mobilier, "lampadaire-a-deux-lanternes": mobilier, "statue-de-chien": statue}


def construire(D, id_):
    noeuds = geometrie.par_materiau(D["MATERIAUX"][id_], "vitres")
    return geometrie.par_noeuds(D, id_, noeuds, BATIR[id_])


def elements(D):
    return geometrie.elements(D, BATIR, construire)
