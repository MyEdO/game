"""Les jardins (#7264) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`) et où `Gabarit.rentrer` ramène le sommet qui en sortirait. Chaque
matériau du décor est un nœud à son nom. L'aléa est semé des codes de caractères de l'id du décor : deux constructions
rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import HAUT, X, Y, autour, coque, fil, fuselee, pave, planche, rond, tournee

DECORS = ("haie-de-buis", "if-taille", "buis-en-pot", "massif-de-fleurs")


def rangee(m, a, b, travers, large, haut, nombre, joint):
    """`nombre` pierres de `large` sur `travers` et de `haut`, de `a` à `b`."""
    for k in range(nombre):
        planche(m, a.lerp(b, k / nombre), a.lerp(b, (k + 1) / nombre) - (b - a).normalized() * joint, travers, HAUT, large / 2, haut / 2, joint, "pierre")


def haie(D, G, pieces, a):
    """La haie d'après `HAIE`."""
    H = D["HAIE"]
    p, (px, py, pz) = pave(G.primitives[H["pied"]])
    rangee(pieces["pierre"], p - X * (px / 2), p + X * (px / 2), Y, py, pz, H["pierres"], H["joint"])
    c, (lx, ly, lz) = pave(G.primitives[H["masse"]])
    n, k = H["flanc"], H["dessus"]
    # Le tour de la section, du pied gauche au pied droit par le dessus.
    tour = [(-0.5, i / n) for i in range(n)] + [(-0.5 + j / k, 1.0) for j in range(k)] + [(0.5, 1 - i / n) for i in range(n + 1)]
    anneaux = []
    for t in range(H["troncons"] + 1):
        x = c.x + lx * (t / H["troncons"] - 0.5)
        anneaux.append([Vector((x, c.y + u * (ly - 2 * a.uniform(0, H["grain"])), c.z + lz * (v - 0.5) - (a.uniform(0, H["grain"]) if v == 1.0 else 0.0)))
                        for u, v in reversed(tour)])
    coque(pieces["feuillage"], anneaux, "feuillage")


def if_taille(D, G, pieces, a):
    """L'if d'après `IF`."""
    I = D["IF"]
    motte, rayon, haut = rond(G.primitives[I["motte"]])
    tournee(pieces["terre"], motte - HAUT * (haut / 2), motte + HAUT * (haut / 2), X, Y, rayon * 0.98, ((0.0, 1.0), (0.6, 0.94), (1.0, 0.6)), I["cotes"], "terre")
    haut, k = I["haut"], I["cotes"]
    anneaux = [[autour(X, Y, 2 * math.pi * j / k) * (r * a.uniform(*I["taille"])) + HAUT * (haut * t) for j in range(k)] for t, r in I["profil"]]
    coque(pieces["aiguilles"], anneaux, "aiguilles", HAUT * haut)


def buis(D, G, pieces, a):
    """Le buis en pot d'après `BUIS`."""
    B = D["BUIS"]
    pot, rayon, haut = rond(G.primitives[B["pot"]])
    pied, bord = pot - HAUT * (haut / 2), pot + HAUT * (haut / 2)
    tournee(pieces["pot"], pied, bord, X, Y, rayon, B["profil"], B["cotes"], "pot")
    terre = bord - HAUT * B["creux"]
    tournee(pieces["terre"], terre - HAUT * 0.02, terre, X, Y, rayon * 0.81, ((0.0, 1.0), (1.0, 0.98)), B["cotes"], "terre")
    tronc, large, long = rond(G.primitives[B["tronc"]])
    fil(pieces["tronc"], terre, tronc + HAUT * (long / 2), large, 7, "tronc")
    k, n = B["cotes"], B["anneaux"]
    for rang in B["boules"]:
        c, r, h = rond(G.primitives[rang])
        anneaux = []
        for i in range(1, n + 1):
            t = math.pi * i / (n + 1)
            anneaux.append([c - HAUT * (h / 2 * math.cos(t)) + autour(X, Y, 2 * math.pi * (j + 0.5 * (i % 2)) / k) * (r * math.sin(t) * a.uniform(*B["taille"])) for j in range(k)])
        coque(pieces["feuillage"], anneaux, "feuillage", c + HAUT * (h / 2))


def massif(D, G, pieces, a):
    """Le massif d'après `MASSIF`."""
    M = D["MASSIF"]
    b, (bx, by, bz) = pave(G.primitives[M["bordure"]])
    large, (longues, courtes) = M["large"], M["pierres"]
    for s in (-1, 1):
        cote = b + Y * (s * (by - large) / 2)
        rangee(pieces["pierre"], cote - X * (bx / 2), cote + X * (bx / 2), Y, large, bz, longues, M["joint"])
        bout = b + X * (s * (bx - large) / 2)
        rangee(pieces["pierre"], bout - Y * (by / 2 - large), bout + Y * (by / 2 - large), X, large, bz, courtes, M["joint"])
    t, (tx, ty, tz) = pave(G.primitives[M["terre"]])
    dessus = t.z + tz / 2 - 0.02
    planche(pieces["terre"], Vector((-tx / 2, 0, dessus / 2)), Vector((tx / 2, 0, dessus / 2)), Y, HAUT, ty / 2, dessus / 2, 0.01, "terre")
    T, F = M["touffe"], M["fleur"]
    couleurs = ("rouge", "blanche", "orange")
    for i in range(M["files"]):
        for j in range(M["rangs"]):
            x = (tx - 0.2) * ((i + (0.25 if j % 2 else 0.75)) / M["files"] - 0.5) + a.uniform(-0.02, 0.02)
            y = (ty - 0.16) * ((j + 0.5) / M["rangs"] - 0.5) + a.uniform(-0.02, 0.02)
            pied = Vector((x, y, dessus - 0.02))
            tour0 = a.uniform(0, 2 * math.pi)
            for q in range(T["feuilles"]):
                # l'angle d'or : aucune feuille n'en couvre une autre
                sens = autour(X, Y, tour0 + 2.4 * q)
                long, leve = a.uniform(*T["long"]), 1 - 0.75 * q / T["feuilles"]
                fuselee(pieces["feuilles"], [pied + sens * (long * u) + HAUT * (T["haut"] * (h * (0.5 + leve))) for u, h, _ in T["nervure"]],
                        [(T["large"] * l, T["fine"] * l) for *_, l in T["nervure"]], 4, "feuilles")
            fleur = Vector((x, y, a.uniform(*F["haut"])))
            fil(pieces["feuilles"], pied, fleur, F["tige"], 3, "feuilles")
            teinte = couleurs[(i // 3 + (1 if j in (1, 2) else 0)) % 3]
            r = a.uniform(*F["rayon"])
            for q in range(F["petales"]):
                sens = autour(X, Y, tour0 + 2 * math.pi * q / F["petales"])
                fuselee(pieces[teinte], [fleur + sens * (r * u) + HAUT * (r * h) for u, h, _ in F["petale"]],
                        [(r * l, F["epais"]) for *_, l in F["petale"]], 4, teinte)
            tournee(pieces["orange"], fleur, fleur + HAUT * (r * 0.3), X, Y, r * 0.26, ((0.0, 0.8), (0.6, 1.0), (1.0, 0.5)), 6, "orange")


BATIR = {"haie-de-buis": haie, "if-taille": if_taille, "buis-en-pot": buis, "massif-de-fleurs": massif}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
