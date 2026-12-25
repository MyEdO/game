"""Les demeures (#7260) : un GLB par décor de `MATERIAUX`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`) et où `Gabarit.rentrer` ramène le sommet qui en sortirait. Chaque
matériau est un nœud à son nom."""
import math

from mathutils import Vector

import geometrie
from geometrie import COTES, FRONT, HAUT, X, Y, autour, coque, courbee, decoupee, fil, pave, piece, planche, rond, tournee


def comptoir(D, G, pieces, a):
    """Le comptoir d'après `COMPTOIR`."""
    C, P = D["COMPTOIR"], G.primitives
    bois, laiton, papier, cuir, fer = (pieces[nom] for nom in ("bois", "laiton", "papier", "cuir", "fer"))
    piece(bois, P[C["plinthe"]], D["ARETE"])
    c, (lx, ly, lz) = pave(P[C["corps"]])
    pas = lx / C["planches"]
    for k in range(C["planches"]):
        q = c + X * (pas * (k + 0.5) - lx / 2)
        planche(bois, q - HAUT * (lz / 2), q + HAUT * (lz / 2), X, Y, pas / 2, ly / 2, 0.002)
    e = C["cadre"] / 2
    for rang in C["panneaux"]:
        q, (px, py, pz) = pave(P[rang])
        for cote in COTES:
            m = q + X * (cote * (px / 2 - e))
            planche(bois, m - HAUT * (pz / 2), m + HAUT * (pz / 2), X, Y, e, py / 2, 0.004)
            t = q + HAUT * (cote * (pz / 2 - e))
            planche(bois, t - X * (px / 2 - 2 * e), t + X * (px / 2 - 2 * e), Y, HAUT, py / 2, e, 0.004)
        coin = [(sx * (px / 2 - 3 * e), sz * (pz / 2 - 3 * e)) for sx, sz in geometrie.ANGLES]
        decoupee(bois, [q + X * u + HAUT * w for u, w in coin], FRONT, (-py / 2, py * 0.3), 0.012, "bois")
    piece(bois, P[C["plateau"]], 0.012)

    b, (bx, by, bz) = pave(P[C["livre"]])
    planche(cuir, b - X * (bx / 2) - HAUT * (bz * 0.42), b + X * (bx / 2) - HAUT * (bz * 0.42), Y, HAUT, by / 2, bz * 0.08, 0.001, "cuir")
    for cote in COTES:
        coque(papier, [[b + X * (cote * bx * x) + Y * (by * 0.47 * y) + HAUT * (bz * z)
                        for x, z in ((0.0, -0.34), (0.47, -0.34), (0.47, 0.06), (0.3, 0.3), (0.1, 0.42), (0.0, 0.24))][::cote] for y in COTES], "papier")
        for k in range(C["lignes"]):
            q = b + X * (cote * bx * 0.12) + Y * (by * (0.34 - 0.66 * k / (C["lignes"] - 1))) + HAUT * (bz * 0.43)
            planche(pieces["nuit"], q, q + X * (cote * bx * 0.16) - HAUT * (bz * 0.09), Y, HAUT, 0.003, 0.0012, 0.0004, "nuit")

    f, (fx, fy, fz) = pave(P[C["coffret"]])
    joint = f.z + fz * 0.14
    corps = Vector((f.x, f.y, (f.z - fz / 2 + joint) / 2))
    planche(bois, corps - X * (fx / 2 - 0.004), corps + X * (fx / 2 - 0.004), Y, HAUT, fy / 2 - 0.006, (joint - f.z + fz / 2) / 2, 0.004)
    dessus = f.z + fz / 2 - joint
    arc = [autour(FRONT * (fy / 2 - 0.006), HAUT * (dessus - 0.004), math.pi * k / 8) for k in range(9)]
    coque(bois, [[Vector((f.x + s * (fx / 2 - 0.004), f.y, joint)) + p for p in arc] for s in COTES], "bois")
    for x in (-0.36, 0.0, 0.36):
        bande = [autour(FRONT * (fy / 2 - 0.002), HAUT * dessus, math.pi * k / 8) for k in range(9)]
        coque(fer, [[Vector((f.x + x * fx + s * 0.012, f.y, joint)) + p for p in bande] for s in COTES], "fer")
        q = Vector((f.x + x * fx, f.y + FRONT.y * (fy / 2 - 0.004), 0))
        planche(fer, q + HAUT * (f.z - fz / 2), q + HAUT * joint, X, Y, 0.012, 0.003, 0.001, "fer")
    q = Vector((f.x, f.y + FRONT.y * (fy / 2 - 0.002), joint - 0.012))
    planche(laiton, q - HAUT * 0.024, q + HAUT * 0.022, X, Y, 0.018, 0.0025, 0.001, "laiton")

    s, (_, _, sz) = pave(P[C["balance"]])
    demi, mat, r, haut = C["fleau"]
    pied = s - HAUT * (sz / 2)
    tournee(laiton, pied, pied + HAUT * (mat + 0.02), X, Y, 0.06, ((0.0, 1.0), (0.05, 1.0), (0.09, 0.4), (0.13, 0.16), (0.9, 0.13), (0.94, 0.3), (1.0, 0.06)), 14, "laiton")
    tete = pied + HAUT * mat
    chemin = [tete + X * (demi * t) + HAUT * (0.014 * (1 - t * t)) for t in (-1.0, -0.6, -0.2, 0.2, 0.6, 1.0)]
    courbee(laiton, chemin, Y, (0.006, 0.006), 6, "laiton")
    for cote in COTES:
        bout, creux = tete + X * (cote * demi), pied + X * (cote * demi) + HAUT * haut
        tournee(laiton, creux, creux + HAUT * 0.02, X, Y, r, ((0.0, 0.35), (0.3, 0.8), (0.9, 1.0), (1.0, 0.9)), 14, "laiton")
        for k in range(3):
            fil(laiton, creux + HAUT * 0.018 + autour(X, Y, math.pi / 2 + 2 * math.pi * k / 3) * (r * 0.9), bout, 0.0022, 4, "laiton")

    e0, er, el = rond(P[C["encrier"]])
    tournee(pieces["nuit"], e0 - HAUT * (el / 2), e0 + HAUT * (el / 2), X, Y, er, ((0.0, 0.9), (0.1, 1.0), (0.6, 0.9), (0.8, 0.5), (1.0, 0.6)), 12, "nuit")
    plateau = b.z - bz / 2
    for x, y, nombre in C["piles"]:
        for k in range(nombre):
            q = Vector((x + a.uniform(-0.002, 0.002), -y + a.uniform(-0.002, 0.002), plateau + 0.0032 * k))
            tournee(laiton, q, q + HAUT * 0.003, X, Y, 0.013, geometrie.CYLINDRE, 9, "laiton")


def dalle(m, c, dx, dy, haut, mat):
    """Un aplat tissé de demi-côtés `dx` et `dy`, du sol à `haut`."""
    decoupee(m, [c + X * (sx * dx) + Y * (sy * dy) for sx, sy in geometrie.ANGLES], HAUT, (0.0, haut), 0.0015, mat)


def losange(m, c, dx, dy, haut, mat):
    """Un losange de demi-diagonales `dx` et `dy`, du sol à `haut`."""
    decoupee(m, [c + X * dx, c + Y * dy, c - X * dx, c - Y * dy], HAUT, (0.0, haut), 0.0015, mat)


def tapis(D, G, pieces, a):
    """Le tapis d'après `TAPIS`."""
    T = D["TAPIS"]
    milieu, (lx, ly, _) = pave(G.primitives[T["champ"]])
    c = Vector((milieu.x, milieu.y, 0))
    for rx, ry, haut, mat in T["bandes"]:
        dalle(pieces[mat], c, lx / 2 - rx, ly / 2 - ry, haut, mat)
    for dx, dy, haut, mat in T["medaillon"]:
        losange(pieces[mat], c, dx, dy, haut, mat)
    demi, haut, mat = T["fleurs"]
    bx, by = lx / 2 - 0.28, ly / 2 - 0.18
    for sens, long, ecart in ((X, bx, Y * by), (Y, by, X * bx)):
        n = max(2, round(2 * long / T["pas"]))
        for cote in COTES:
            for k in range(n + (sens is X)):
                losange(pieces[mat], c + ecart * cote + sens * (2 * long * k / n - long + (0 if sens is X else long / n)), demi, demi, haut, mat)
    for sx, sy in geometrie.ANGLES:
        coin = c + X * (sx * (lx / 2 - 0.385)) + Y * (sy * (ly / 2 - 0.285))
        for part, h, nom in ((1.0, 0.0134, "bleu"), (0.62, 0.0142, "ecru")):
            decoupee(pieces[nom], [coin, coin - X * (sx * 0.34 * part), coin - Y * (sy * 0.26 * part)], HAUT, (0.0, h), 0.0015, nom)
    nombre, long = T["franges"]
    for cote in COTES:
        for k in range(nombre):
            y = (ly - 0.03) * ((k + 0.5) / nombre - 0.5)
            x0, x1 = (c.x + cote * (lx / 2 - long * part) for part in (1.04, a.uniform(0.02, 0.2)))
            y1 = y + a.uniform(-0.008, 0.008)
            decoupee(pieces["ecru"], [Vector((x0, c.y + y - 0.008, 0)), Vector((x1, c.y + y1 - 0.008, 0)), Vector((x1, c.y + y1 + 0.008, 0)), Vector((x0, c.y + y + 0.008, 0))],
                     HAUT, (0.0, 0.006), 0.0015, "ecru")


def portrait(D, G, pieces, a):
    """Le portrait d'après `PORTRAIT`."""
    T, P = D["PORTRAIT"], G.primitives
    c, (lx, ly, lz) = pave(P[T["toile"]])
    piece(pieces["fond"], P[T["toile"]], 0.003, "fond")
    face, dx, dz = c + FRONT * (ly / 2), lx / 2, lz / 2

    def aplat(nom, points, haut):
        decoupee(pieces[nom], [face + X * (x * dx) + HAUT * (z * dz) for x, z in points], FRONT, (-0.004, haut), min(0.004, haut * 0.6), nom)

    def ovale(cle):
        x, z, u, w = T[cle]
        n = D["OVALE"]
        return [(x + u * math.cos(2 * math.pi * k / n), z + w * math.sin(2 * math.pi * k / n)) for k in range(n)]

    aplat("habit", T["habit"], 0.006)
    aplat("poil", ovale("cheveux"), 0.006)
    aplat("ecru", ovale("fraise"), 0.011)
    aplat("peau", ovale("visage"), 0.012)
    aplat("poil", ovale("barbe"), 0.0145)
    aplat("nuit", T["toque"], 0.0155)
    aplat("ecru", T["plume"], 0.0175)
    x, z, u, w = T["yeux"]
    for cote in COTES:
        aplat("nuit", [(cote * x + u * sx, z + w * sz) for sx, sz in ((1, 0), (0, 1), (-1, 0), (0, -1))], 0.0135)
    aplat("peau", [(-0.035, 0.03), (0.035, 0.03), (0.0, 0.2)], 0.018)
    chaine = [face + FRONT * 0.007 + X * (px * dx) + HAUT * (pz * dz) for px, pz in T["chaine"]]
    courbee(pieces["or"], geometrie.lisse(chaine, 4), Y, (0.006, 0.006), 6, "or")
    for rang in T["cadre"]:
        q, (qx, qy, qz) = pave(P[rang])
        sens, travers, long, e = (X, HAUT, qx, qz) if qx > qz else (HAUT, X, qz, qx)
        for retrait, demi, prof in ((0.0, 0.5, 0.62), (0.0, 0.3, 0.82), (0.0, 0.12, 1.0)):
            m = q - FRONT * (qy * (1 - prof) / 2)
            planche(pieces["or"], m - sens * (long / 2), m + sens * (long / 2), travers, Y, e * demi, qy * prof / 2, 0.004, "or")


BATIR = {"comptoir-de-marchand": comptoir, "tapis": tapis, "portrait-au-mur": portrait}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, BATIR, construire)
