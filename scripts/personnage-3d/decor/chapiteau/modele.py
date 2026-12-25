"""Le chapiteau du marché aux bestiaux (#7264), d'après `TOILE` et `CHARPENTE`, posé au sol sous l'ancre."""
import math

import geometrie
from geometrie import FRONT, HAUT, X, anneau, autour, coque, fil, tournee

BOULE = ((0.0, 0.3), (0.2, 0.8), (0.5, 1.0), (0.8, 0.8), (1.0, 0.3))


def vers(angle):
    return autour(X, FRONT, angle)


def charpente(pieces, T, C):
    """Le mât, les poteaux de l'égout, les piquets et leurs haubans."""
    bois = pieces["bois"]
    rayon, haut = C["mat"]
    fil(bois, HAUT * 0, HAUT * haut, rayon, 10, "bois")
    tournee(bois, HAUT * (haut - 0.05), HAUT * (haut + 2 * C["boule"] - 0.05), X, FRONT, C["boule"], BOULE, 10, "bois")
    for k in range(C["poteaux"]):
        v = vers(2 * math.pi * k / C["poteaux"])
        r, retrait = C["poteau"]
        pied = v * (T["rayon"] - retrait)
        fil(bois, pied, pied + HAUT * (T["egout"] + 0.04), r, 8, "bois")
        gros, loin = C["hauban"]
        epais, hors = C["piquet"]
        piquet = v * loin
        coque(bois, [anneau(piquet, X, FRONT, epais, 6), anneau(piquet + HAUT * hors, X, FRONT, epais, 6)], "bois")
        fil(pieces["corde"], v * T["rayon"] + HAUT * T["egout"], piquet + HAUT * (hors * 0.7), gros, 5, "corde")


def batir(D, G, pieces, a):
    T = D["TOILE"]
    geometrie.pointe(pieces, [vers(2 * math.pi * k / T["les"]) for k in range(T["les"])], T)
    charpente(pieces, T, D["CHARPENTE"])


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), batir)


def elements(D):
    return geometrie.elements(D, D["MATERIAUX"], construire)
