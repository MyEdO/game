"""Les repères des plateaux de combat (#6519) : un GLB par décor de `BATIR`, dans l'enveloppe de sa recette."""
import math

import geometrie
from geometrie import FRONT, HAUT, X, Y, anneau, apotheme, coque, fil, partage, pave, piece, planche, rampante, rond
from maille import tore


def cible(D, G, pieces, a):
    """La cible d'après `CIBLE` : cordons, anneaux de toile, chevalet, flèches."""
    C, bois = D["CIBLE"], pieces["bois"]
    paillasson = G.primitives[C["paillasson"]]
    c, _, epais = rond(paillasson)
    rayon, n = apotheme(paillasson), C["segments"]
    coeur = [anneau(c + FRONT * (epais * t), X, HAUT, rayon * 0.92, n) for t in (-0.35, 0.3)]
    coque(pieces["paille"], coeur, "paille")
    for part in C["cordons"]:
        for face in (-0.26, 0.12):
            tore(pieces["paille"], "y", tuple(c + FRONT * (epais * face)), rayon * part, rayon * C["gros"], n, 6, "paille")
    devant = c + FRONT * (epais / 2 - C["toile"] * (len(C["anneaux"]) + 1))
    for rang, (part, mat) in enumerate(C["anneaux"]):
        pied = devant + FRONT * (C["toile"] * rang)
        coque(pieces[mat], [anneau(p, X, HAUT, rayon * part, n) for p in (pied - FRONT * C["toile"], pied + FRONT * C["toile"])], mat)
    demi, tetes = C["demi"], []
    for rang in C["pieds"]:
        p, (lx, _, lz) = pave(G.primitives[rang])
        signe = math.copysign(1, p.x)
        arriere = c.y - FRONT.y * (epais / 2 + demi)
        bas, haut = X * (signe * (abs(p.x) + lx / 2 - demi)), X * (signe * lx * C["sommet"]) + HAUT * (lz - demi)
        bas.y = haut.y = arriere
        rampante(bois, bas, haut, demi, demi, 0.008)
        tetes.append((bas, haut))
    (b0, h0), (b1, h1) = tetes
    fil(bois, b0.lerp(h0, C["lisse"]), b1.lerp(h1, C["lisse"]), demi * 0.7, 8)
    q, (_, long, lz) = pave(G.primitives[C["bequille"]])
    pied = q - FRONT * (long / 2 - demi) - HAUT * (lz / 2)
    tete = h0.lerp(h1, 0.5)
    fil(bois, h0, h1, demi * 0.7, 8)
    fil(bois, pied, tete - HAUT * demi, demi * 0.9, 8)
    for x, z, long, r in C["fleches"]:
        impact = c + X * (x * rayon) + HAUT * (z * rayon) + FRONT * (epais / 2 - long)
        bout = c + X * (x * rayon) + HAUT * (z * rayon) + FRONT * (epais / 2)
        fil(pieces["fer"], impact, bout, r, 6, "fer")


def pile(D, G, pieces, a):
    """Le bois d'œuvre d'après `PILE` : tasseaux, lits de planches et leurs lattes, planches jetées."""
    P, bois, tasseau = D["PILE"], pieces["bois"], pieces["tasseau"]
    for rang in P["tasseaux"]:
        piece(tasseau, G.primitives[rang], P["arete"], "tasseau")
    c, (lx, ly, lz) = pave(G.primitives[P["pile"]])
    epais = (lz - P["jour"] * (P["lits"] - 1)) / P["lits"]
    for lit in range(P["lits"]):
        z = c.z - lz / 2 + epais / 2 + lit * (epais + P["jour"])
        bornes = partage(a, P["par_lit"], 0.12)
        for debut, fin in zip(bornes, bornes[1:]):
            y = c.y - ly / 2 + ly * (debut + fin) / 2
            g, d = (cote * lx / 2 * (1 - a.uniform(*P["retrait"])) for cote in (-1, 1))
            planche(bois, X * (c.x + g) + Y * y + HAUT * z, X * (c.x + d) + Y * y + HAUT * z, Y, HAUT,
                    ly * (fin - debut) / 2 - P["joint"] / 2, epais / 2, P["arete"])
        if lit:
            for part in P["lattes"]:
                p = c + X * (part * lx / 2)
                p.z = z - epais / 2 - P["jour"] / 2
                planche(tasseau, p - Y * (ly * 0.48), p + Y * (ly * 0.48), X, HAUT, P["latte"] / 2, P["jour"] / 2, P["arete"], "tasseau")
    d, (dx, dy, dz) = pave(G.primitives[P["dessus"]])
    for y, large, biais in P["jetees"]:
        p = d + Y * (y * dy / 2)
        planche(bois, p - X * (dx * 0.45) - Y * biais, p + X * (dx * 0.45) + Y * biais, Y, HAUT, dy * large / 2, dz / 2, P["arete"])


def enseigne(D, G, pieces, a):
    """L'enseigne d'après `ENSEIGNE` : patin, poteau, potence, tiges, panneau de planches, cadre et chope."""
    E, bois, corps, laiton = D["ENSEIGNE"], pieces["bois"], pieces["panneau"], pieces["laiton"]
    for rang in (E["patin"], E["poteau"], E["potence"]):
        piece(bois, G.primitives[rang], E["arete"])
    for rang in E["tiges"]:
        c, (lx, _, lz) = pave(G.primitives[rang])
        fil(pieces["fer"], c - HAUT * (lz / 2), c + HAUT * (lz / 2), lx / 2, 8, "fer")
    c, (lx, ly, lz) = pave(G.primitives[E["panneau"]])
    epais = ly - 2 * E["relief"]
    ame = c - FRONT * E["relief"]
    bornes = partage(a, E["planches"], 0.15)
    for debut, fin in zip(bornes, bornes[1:]):
        p = ame + HAUT * (lz * ((debut + fin) / 2 - 0.5))
        planche(corps, p - X * (lx / 2), p + X * (lx / 2), HAUT, Y, lz * (fin - debut) / 2 - 0.002, epais / 2, 0.004, "panneau")
    face = ame + FRONT * (epais / 2)
    b, r = E["cadre"], E["relief"]
    for cote in (-1, 1):
        p = face + HAUT * (cote * (lz / 2 - b))
        planche(laiton, p - X * (lx / 2 - 0.002), p + X * (lx / 2 - 0.002), HAUT, Y, b / 2, r, 0.002, "laiton")
        q = face + X * (cote * (lx / 2 - b))
        planche(laiton, q - HAUT * (lz / 2 - b * 1.5), q + HAUT * (lz / 2 - b * 1.5), X, Y, b / 2, r, 0.002, "laiton")
    demi = min(lx, lz) / 2
    lieu = lambda p, avance: face + X * (p[0] * demi) + HAUT * (p[1] * demi) + FRONT * avance
    for contour, avance in ((E["chope"], r), (E["mousse"], r * 1.6)):
        coque(laiton, [[lieu(p, k) for p in contour] for k in (-r, avance)], "laiton")
    chemin = geometrie.lisse([lieu(p, 0) for p in E["anse"]], 5)
    for p, q in zip(chemin, chemin[1:]):
        fil(laiton, p, q, r * 1.5, 6, "laiton")


BATIR = {"cible-d-archerie": cible, "pile-de-bois-d-oeuvre": pile, "enseigne-sur-pied": enseigne}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, BATIR, construire)
