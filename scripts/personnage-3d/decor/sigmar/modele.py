"""Le culte de Sigmar (#7260) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le sommet qui en
sortirait. Chaque matériau du décor est un nœud à son nom, les flammes à celui de ce qui luit."""
import math

from mathutils import Vector

import geometrie
from geometrie import CYLINDRE, FRONT, HAUT, X, Y, barre, cap, coque, decoupee, pave, planche, rond, tournee

DECORS = ("autel-de-sigmar", "pilier-de-nef", "banc-d-eglise")


def arc(c, demi, bas, naissance, n=8):
    """Le contour d'une niche en plein cintre autour de `c`, de `bas` à `naissance` (hauteurs), puis son arc."""
    return [c + X * -demi + HAUT * bas, c + X * demi + HAUT * bas, *(
        c + X * (demi * math.cos(math.pi * k / n)) + HAUT * (naissance + demi * math.sin(math.pi * k / n)) for k in range(n + 1))]


def comete(m, c, mat):
    """La comète à deux queues, dressée autour de `c`, sa face au front."""
    etoile = [c + (X * math.cos(math.pi * k / 8) + HAUT * math.sin(math.pi * k / 8)) * (0.1 if k % 2 == 0 else 0.045) - HAUT * 0.12 for k in range(16)]
    decoupee(m, etoile, Y, (-0.02, 0.012), 0.004, mat)
    for s in (-1, 1):
        queue = [(0.02, -0.06), (0.07, -0.08), (0.13, 0.08), (0.15, 0.25), (0.09, 0.14), (0.05, 0.16), (0.06, 0.04)]
        points = [c + X * (s * x) + HAUT * z for x, z in queue]
        decoupee(m, points if s > 0 else points[::-1], Y, (-0.015, 0.012), 0.003, mat)


def marteau(m, c, mat):
    """Un marteau dressé autour de `c`, sa face au front."""
    planche(m, c - HAUT * 0.22, c + HAUT * 0.12, X, Y, 0.016, 0.014, 0.004, mat)
    planche(m, c + HAUT * 0.15 - X * 0.12, c + HAUT * 0.15 + X * 0.12, Y, HAUT, 0.018, 0.055, 0.008, mat)


def autel(D, G, pieces, a):
    """L'autel d'après `AUTEL`."""
    A, P, pierre, marbre, or_ = D["AUTEL"], G.primitives, pieces["pierre"], pieces["marbre"], pieces["or"]
    for rang in A["degres"]:
        geometrie.piece(pierre, P[rang], A["arete"], "pierre")
    geometrie.piece(marbre, P[A["table"]], A["arete"], "marbre")
    c, (lx, ly, lz) = pave(P[A["massif"]])
    demi, bas, naissance, creux = A["niche"]
    corps = ly - 2 * creux
    planche(pierre, c - HAUT * (lz / 2), c + HAUT * (lz / 2), X, Y, lx / 2 - 0.07, corps / 2, A["arete"], "pierre")
    r, profil, cotes = A["colonnette"]
    for sx in (-1, 1):
        for sy in (-1, 1):
            pied = c + X * (sx * (lx / 2 - 0.09)) + Y * (sy * (ly / 2 - 0.09)) - HAUT * (lz / 2)
            tournee(marbre, pied, pied + HAUT * lz, X, Y, r, profil, cotes, "marbre")
    face = c + FRONT * (corps / 2)
    for k in (-1, 0, 1):
        milieu = Vector((c.x + k * A["entraxe"], face.y, c.z - lz / 2))
        decoupee(pierre, arc(milieu, demi + 0.035, lz * bas - 0.035, lz * naissance, 10), Y, (-0.03, 0.02), 0.006, "pierre")
        decoupee(pieces["tenture"], arc(milieu + FRONT * 0.03, demi, lz * bas, lz * naissance, 10), Y, (-0.008, 0.01), 0.002, "tenture")
        centre = milieu + FRONT * 0.045 + HAUT * (lz * (bas + naissance) / 2 + demi / 2 - 0.02)
        (comete if k == 0 else marteau)(or_, centre, "or")
    c, (lx, ly, lz) = pave(P[A["socle"]])
    barre(pierre, [(c + HAUT * (lz * (t - 0.5)), lx / 2 * f, ly / 2 * f, 0.02) for t, f in ((0.0, 1.0), (0.1, 1.0), (0.16, 0.86), (0.84, 0.8), (0.9, 1.0), (1.0, 1.0))], X, Y, "pierre")
    c, r, long = rond(P[A["manche"]])
    tournee(pieces["laiton"], c - HAUT * (long / 2), c + HAUT * (long / 2), X, Y, r / 1.5, A["manche_profil"], 12, "laiton")
    c, (lx, ly, lz) = pave(P[A["tete"]])
    barre(or_, [(c + X * (lx / 2 * t), ly / 2 * f, lz / 2 * f, 0.03) for t, f in A["tete_profil"]], Y, HAUT, "or")
    for s in (-1, 1):
        comete(or_, c + Y * (s * (ly / 2 * 0.86 + 0.004)) - HAUT * 0.03, "or")
    c, r, long = rond(P[A["calice"]])
    tournee(or_, c - HAUT * (long / 2), c + HAUT * (long / 2), X, Y, r, A["calice_profil"], 16, "or")
    for rang in A["cierges"]:
        c, r, long = rond(P[rang])
        pied = c - HAUT * (long / 2)
        geometrie.bougie(pieces["laiton"], pieces["cire"], pieces["emet"], pied, r, 0.025, pied.z + long, A["bougie"])


def pilier(D, G, pieces, a):
    """Le pilier d'après `PILIER`."""
    I, P, pierre, marbre = D["PILIER"], G.primitives, pieces["pierre"], pieces["marbre"]
    for rang in (I["socle"], I["tailloir"]):
        geometrie.piece(pierre, P[rang], 0.03, "pierre")
    k = I["cotes"]
    c, r, long = rond(P[I["base"]])
    tournee(pierre, c - HAUT * (long / 2), c + HAUT * (long / 2), X, Y, r * 0.99, I["base_profil"], k, "pierre")
    c, r, long = rond(P[I["fut"]])
    bas, haut = c - HAUT * (long / 2), c + HAUT * (long / 2)
    tournee(marbre, bas, haut, X, Y, I["noyau"], CYLINDRE, k, "marbre")
    nombre, rayon, ecart = I["colonnettes"]
    for j in range(nombre):
        axe = cap(360 * (j + 0.5) / nombre) * ecart
        tournee(marbre, bas + axe, haut + axe, X, Y, rayon, CYLINDRE, 10, "marbre")
    demi, saillie = I["bague"]
    for part in I["bagues"]:
        q = bas.lerp(haut, part)
        tournee(pierre, q - HAUT * demi, q + HAUT * demi, X, Y, saillie, ((0.0, 0.94), (0.3, 1.0), (0.7, 1.0), (1.0, 0.94)), k, "pierre")
    c, r, long = rond(P[I["corbeille"]])
    bas, haut = c - HAUT * (long / 2), c + HAUT * (long / 2)
    tournee(pierre, bas, haut, X, Y, r, I["corbeille_profil"], k, "pierre")
    nombre, saillie = I["crochets"]
    for j in range(nombre):
        u = cap(360 * (j + 0.5) / nombre)
        v = u.cross(HAUT)
        tige = [(0.15, 0.62, 0.03), (0.5, 0.74, 0.035), (0.72, 0.86, 0.045), (0.86, 0.95, 0.055), (0.8, 0.98, 0.03)]
        coque(pierre, [[bas.lerp(haut, t) + u * (r * f + du * saillie * 0.4) + v * dv * large for du, dv in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for t, f, large in tige], "pierre")


def banc(D, G, pieces, a):
    """Le banc d'après `BANC`."""
    B, P, bois = D["BANC"], G.primitives, pieces["bois"]
    for rang in (B["assise"], B["dossier"]):
        geometrie.piece(bois, P[rang], B["arete"], "bois")
    for rang in B["joues"]:
        c, (lx, ly, lz) = pave(P[rang])
        contour = [Vector((c.x, c.y + ly * (y - 0.5), c.z + lz * (z - 0.5))) for y, z in B["joue"]]
        decoupee(bois, contour, X, (-lx / 2, lx / 2), B["arete"], "bois")


BATIR = {"autel-de-sigmar": autel, "pilier-de-nef": pilier, "banc-d-eglise": banc}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
