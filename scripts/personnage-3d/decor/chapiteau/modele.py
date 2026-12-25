"""Le chapiteau du marché aux bestiaux (#7264), d'après `TOILE` et `CHARPENTE`, posé au sol sous l'ancre."""
import math

import geometrie
from geometrie import FRONT, HAUT, X, anneau, autour, coque, fil, tournee

BOULE = ((0.0, 0.3), (0.2, 0.8), (0.5, 1.0), (0.8, 0.8), (1.0, 0.3))


def vers(angle):
    return autour(X, FRONT, angle)


def toile(pieces, T):
    """Les lés de la toile, chacun close sur son épaisseur, et leur lambrequin."""
    pas, chute, feston = 2 * math.pi / T["les"], *T["lambrequin"]
    for k in range(T["les"]):
        nom = "rayure" if k % 2 else "fond"
        bords = (vers(k * pas), vers((k + 1) * pas))
        anneaux = []
        for t in T["rangs"]:
            r = T["pointe"] + (T["rayon"] - T["pointe"]) * t
            z = T["faite"] + (T["egout"] - T["faite"]) * t - T["creux"] * math.sin(math.pi * t)
            dessus = [b * r + HAUT * z for b in bords]
            anneaux.append([*dessus, *(p - HAUT * T["epais"] for p in reversed(dessus))])
        coque(pieces[nom], anneaux, nom)
        a, b = (v * T["rayon"] + HAUT * T["egout"] for v in bords)
        dehors = vers((k + 0.5) * pas) * T["epais"]
        fil_haut = [a.lerp(b, j / T["festons"]) for j in range(T["festons"] + 1)]
        bas = [p - HAUT * (chute + feston * math.sin(math.pi * j / T["festons"])) for j, p in enumerate(fil_haut)]
        contour = [*fil_haut, *reversed(bas)]
        coque(pieces[nom], [contour, [p - dehors for p in contour]], nom)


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
    toile(pieces, D["TOILE"])
    charpente(pieces, D["TOILE"], D["CHARPENTE"])


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), batir)


def elements(D):
    return geometrie.elements(D, D["MATERIAUX"], construire)
