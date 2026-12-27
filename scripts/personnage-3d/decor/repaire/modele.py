"""Les repaires (#7875) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), où `Gabarit.rentrer` ramène le sommet qui en sortirait. Chaque pièce est une coque close : une peau du dôme
(`peau`), une planche du couvercle taillée au contour (`entre`), un chiffon drapé sur le bourrelet (`chiffon`), un os
(`ossement`) ; le crâne est celui de `crane`, les autres pièces celles de `geometrie`. Chaque matériau du décor est un nœud
à son nom. L'aléa est semé des codes de caractères de l'id du décor : deux constructions rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from crane import crane
from geometrie import (COTES, FRONT, HAUT, X, Y, bosselee, bossue, cap, clou, coque, courbee, decoupee, fil, lisse, normales,
                       octogone, pave, planche, rampant, rond, tournee)
from maille import lineaire, poutre, tore, tour

DECORS = ("hutte-de-peaux", "cercueil-ouvert", "nid-de-chiffons")


def peau(m, bornes, H, depuis, ecart, mat):
    """Une peau du dôme entre les azimuts `bornes`, de la hauteur `depuis` à son faîte, d'après `H` (`HUTTE`)."""
    a0, a1 = bornes
    hauteurs = [depuis, *(z for z, _ in H["profil"] if z > depuis + 0.02)]
    anneaux = []
    for z in hauteurs:
        r = lineaire(H["profil"], z) + ecart
        dehors = []
        for j in range(H["pas"] + 1):
            t = j / H["pas"]
            dehors.append(cap(a0 + (a1 - a0) * t) * (r * (1 - H["creux"] * math.sin(math.pi * t))) + HAUT * z)
        dedans = [p - Vector((p.x, p.y, 0)).normalized() * H["epais"] for p in reversed(dehors)]
        anneaux.append(dehors + dedans)
    coque(m, anneaux, mat)


def hutte(D, G, pieces, a):
    """Une hutte d'après `HUTTE` : peaux et coutures, porte, défenses, crâne à cornes, pierres, faisceau de perches."""
    H = D["HUTTE"]
    for a0, a1, mat, ecart in H["les"]:
        peau(pieces[mat], (a0 - 1.5, a1 + 1.5), H, 0.0, ecart, mat)
    mat, a0, a1, linteau, ecart = H["front"]
    peau(pieces[mat], (a0 - 1.5, a1 + 1.5), H, linteau, ecart, mat)

    bas, haut, nombre, demi, brin = H["couture"]
    for a0, *_ in H["les"]:
        for k in range(nombre):
            z = bas + (haut - bas) * (k + a.uniform(-0.15, 0.15)) / (nombre - 1)
            r = lineaire(H["profil"], z) + 0.035
            travers = cap(a0 + 90) * demi + HAUT * (demi * a.uniform(-0.3, 0.3))
            fil(pieces["os"], cap(a0) * r + HAUT * z - travers, cap(a0) * r + HAUT * z + travers, brin, 5, "os")

    demi, naissance, sommet, face, fond, cotes = H["porte"]

    def arche(ecart):
        """Le fil de l'ogive, du pied droit au pied gauche, élargi d'`ecart`."""
        demie = [(demi + ecart, 0.0)] + [
            ((demi + ecart) * math.cos(math.pi / 2 * k / cotes), naissance + (sommet + ecart - naissance) * math.sin(math.pi / 2 * k / cotes))
            for k in range(cotes + 1)]
        return demie + [(-x, z) for x, z in reversed(demie[:-1])]
    coque(pieces["ombre"], [[Vector((x, y, z)) for x, z in arche(0)] for y in (face, fond)], "ombre")
    epais, face, fond, mat = H["porche"]
    coque(pieces[mat], [[Vector((x, y, z)) for x, z in arche(epais) + arche(0)[::-1]] for y in (face, fond)], mat)

    cotes, pas = H["membre"]
    for mat, cle in (("os", "defenses"), ("corne", "cornes")):
        points, rayons = H[cle]
        for s in COTES:
            courbee(pieces[mat], lisse([Vector((s * x, y, z)) for x, y, z in points], pas), FRONT, rayons, cotes, mat)
    crane(pieces, pave(G.primitives[-1]), D["CRANE"])

    P = H["pierre"]
    for azimut, place, rayon, haut in H["pierres"]:
        pied = cap(azimut) * place
        bossue(pieces["pierre"], pied, pied + HAUT * haut, bosselee(a, X, Y, P["cotes"], P["bosse"]), rayon, P["profil"],
               "pierre", pied + HAUT * haut)

    for az0, r0, z0, az1, r1, z1 in H["perches"]:
        fil(pieces["bois"], cap(az0) * r0 + HAUT * z0, cap(az1) * r1 + HAUT * z1, H["perche"], 7)
    tours, grand, petit = H["lien"]
    for z in tours:
        tore(pieces["corde"], "z", (0, 0, z), grand, petit, 14, 5, "corde")


def rentre(contour, retrait):
    """Le `contour` plan convexe (points (x, y), autour de l'origine), chaque côté reculé de `retrait` vers le dedans."""
    droites = []
    for (x0, y0), (x1, y1) in zip(contour, contour[1:] + contour[:1]):
        long = math.hypot(x1 - x0, y1 - y0)
        n = ((y1 - y0) / long, (x0 - x1) / long)
        b = n[0] * x0 + n[1] * y0
        droites.append((n[0], n[1], b - retrait) if b > 0 else (-n[0], -n[1], -b - retrait))
    sommets = []
    for (a, b, c), (d, e, f) in zip(droites[-1:] + droites[:-1], droites):
        det = a * e - b * d
        sommets.append(((c * e - b * f) / det, (a * f - c * d) / det))
    return sommets


def entre(contour, bas, haut):
    """La part du `contour` plan convexe (points (x, y)) d'ordonnée entre `bas` et `haut`."""
    for sens, borne in ((1, haut), (-1, -bas)):
        garde = []
        for (x0, y0), (x1, y1) in zip(contour, contour[1:] + contour[:1]):
            d0, d1 = sens * y0 - borne, sens * y1 - borne
            if d0 <= 0:
                garde.append((x0, y0))
            if d0 * d1 < 0:
                t = d0 / (d0 - d1)
                garde.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))
        contour = garde
    return contour


def cercueil(D, G, pieces, a):
    """Un cercueil d'après `CERCUEIL` : caisse à six pans, terre et mottes, main d'os, couvercle appuyé au front."""
    C = D["CERCUEIL"]
    c, _ = pave(G.primitives[0])
    axe = Vector((c.x, c.y, 0))
    dehors = list(C["pans"])
    dedans = rentre(dehors, C["paroi"])

    def pose(p, z):
        return axe + X * p[0] + Y * p[1] + HAUT * z
    caisse = pieces["caisse"]
    coque(caisse, [[pose(p, z) for p in dedans] for z in (0.0, C["fond"])], "caisse")
    k = len(dehors)
    for i in range(k):
        j = (i + 1) % k
        coque(caisse, [[pose(p, z) for p in (dehors[i], dehors[j], dedans[j], dedans[i])] for z in (0.0, C["haut"])], "caisse")

    T, terre = C["terre"], pieces["terre"]
    lit = rentre(dehors, C["paroi"] * 0.9)
    tours = [[pose(p, C["fond"] * 0.5) for p in lit], [pose(p, T["rive"]) for p in lit]]
    for part, haut in ((0.82, 0.6), (T["part"], 1.0)):
        tours.append([pose((x * part, y * part), T["rive"] + (T["butte"] - T["rive"]) * haut + a.uniform(-T["tire"], T["tire"]))
                      for x, y in lit])
    coque(terre, tours, "terre", pose((0, 0), T["butte"]))
    M = C["motte"]
    for x, y, rayon, haut in C["mottes"]:
        pied = pose((x, y), lineaire(((0.0, T["butte"]), (1.0, T["rive"])), max(abs(x) / 0.9, abs(y) / 0.3)))
        bossue(terre, pied, pied + HAUT * haut, bosselee(a, X, Y, M["cotes"], M["bosse"]), rayon, M["profil"], "terre",
               pied + HAUT * haut)

    M, os = C["main"], pieces["os"]
    ancre, _, _ = rond(G.primitives[7])
    ancre = Vector((ancre.x, ancre.y, 0))
    for x0, x1, z0, z1 in M["os"]:
        tournee(os, ancre + X * x0 + HAUT * z0, ancre + X * x1 + HAUT * z1, X, Y, M["rayon"],
                ((0.0, 1.3), (0.2, 1.0), (0.8, 0.9), (1.0, 1.4)), 6, "os")
    coque(os, [octogone(ancre + HAUT * z, X, Y, du, dv, dv / 2) for z, du, dv in M["paume"]], "os")
    for points in M["doigts"]:
        courbee(os, [ancre + X * x + HAUT * z for x, z in points], Y, (M["doigt"], M["doigt"] * 0.7), 5, "os")

    V, bois = C["couvercle"], pieces["bois"]
    descend, crete, egout, _, _ = rampant(G.primitives[6])
    monte = (crete - egout).normalized()
    n = X.cross(monte)
    n = n if n.z > 0 else -n
    milieu = crete.lerp(egout, 0.5)
    milieu = Vector((V["centre"], milieu.y, milieu.z)) - n * (V["sous"])

    def au_plan(p, saillie=0.0):
        return milieu + X * p[0] + monte * p[1] + n * saillie
    for bas, haut in zip(V["joints"], V["joints"][1:]):
        contour = [au_plan(p) for p in entre(list(V["pans"]), bas + V["jour"], haut - V["jour"])]
        decoupee(bois, contour, n, (-V["demi"], V["demi"]), V["demi"] * 0.35, "bois")
    for p, q, demi in C["croix"]:
        sens = (au_plan(q) - au_plan(p)).normalized()
        planche(pieces["caisse"], au_plan(p, V["demi"]), au_plan(q, V["demi"]), sens.cross(n), n, demi, C["saillie"],
                C["saillie"] * 0.4, "caisse")
    recul, demi, taille = C["clous"]
    for p in rentre(list(V["pans"]), recul):
        clou(pieces["clou"], au_plan(p, V["demi"] - 0.001), n, taille, demi, "clou")


def chiffon(m, N, mat, azimuts, pas, leve, phase, a):
    """Un chiffon de `mat` drapé sur le bourrelet entre deux `azimuts`, de `pas` tronçons, d'après `N` (`NID`) : ses plis le
    long du bourrelet, ses bouts et ses bords déchirés."""
    bout, bord = N["dechire"]
    dernier = len(N["drape"]) - 1
    bords = [[a.uniform(-bout, bout) for _ in N["drape"]] for _ in azimuts]
    anneaux = []
    for i in range(pas + 1):
        t = i / pas
        dessus, dessous = [], []
        for j, (r, z) in enumerate(N["drape"]):
            azimut = azimuts[0] + bords[0][j] * (1 - t) + (azimuts[1] - azimuts[0]) * t + bords[1][j] * t
            pli = N["plis"] * math.sin(phase + 2.4 * i + 0.5 * j)
            creve = a.uniform(0, bord) if j in (0, dernier) else 0.0
            normale_ = Vector((r - 0.775, z - 0.09)).normalized()
            for liste, ecart in ((dessus, leve), (dessous, leve - N["epais"])):
                rr, zz = r + normale_.x * (ecart - 0.02 + pli), z + creve + normale_.y * (ecart - 0.02 + pli)
                liste.append(cap(azimut) * rr + HAUT * zz)
        anneaux.append(dessus + dessous[::-1])
    coque(m, anneaux, mat)


def ossement(m, milieu, azimut, demi, pente, rayons):
    """Un os long autour de `milieu`, d'`azimut`, de demi-longueur `demi`, qui monte de `pente` : son fût et ses têtes à deux
    condyles, de `rayons`."""
    fut, tete = rayons
    sens = (cap(azimut) + HAUT * pente).normalized()
    travers = HAUT.cross(sens).normalized()
    fil(m, milieu - sens * demi, milieu + sens * demi, fut, 7, "os")
    for s in COTES:
        for cote in COTES:
            c = milieu + sens * (s * demi) + travers * (cote * tete * 0.75)
            tournee(m, c - sens * tete, c + sens * tete, *normales(sens), tete, ((0.0, 0.45), (0.25, 0.9), (0.6, 1.0), (1.0, 0.5)), 6, "os")


def nid(D, G, pieces, a):
    """Un nid d'après `NID` : bourrelet, fond, brins hors des chiffons, chiffons et leurs coutures, os croisés, crâne."""
    N, paille = D["NID"], pieces["paille"]
    k = N["tour"]
    tirages = [[a.uniform(*N["bosse"]) for _ in range(k)] for _ in N["bourrelet"]]
    tour(paille, [([z * f for f in parts], [r * (0.5 + f / 2) for f in parts]) for (r, z), parts in zip(N["bourrelet"], tirages)],
         "z", (0, 0, 0), k, "paille", ferme=True)
    haut, rayon = N["fond"]
    tournee(pieces["ombre"], Vector(), HAUT * haut, X, Y, rayon, geometrie.CYLINDRE, 24, "ombre")
    nombre, rayon, hauteurs, longueurs, large, epais = N["lit"]
    for _ in range(nombre):
        p = cap(a.uniform(0, 360)) * (rayon * math.sqrt(a.uniform(0, 1))) + HAUT * a.uniform(*hauteurs)
        d = (cap(a.uniform(0, 360)) + HAUT * a.uniform(-0.1, 0.1)) * a.uniform(*longueurs)
        poutre(paille, p - d, p + d, large, epais, HAUT, "paille")
    nombre, longueurs, large, epais, devers = N["brins"]
    section = N["bourrelet"][1:7]
    for i in range(nombre):
        azimut = 360 * (i + a.uniform(-0.5, 0.5)) / nombre
        if any(a0 < azimut < a1 for _, a0, a1, *_ in N["chiffons"]):
            continue
        rang = a.uniform(0, len(section) - 1.001)
        (r0, z0), (r1, z1) = section[int(rang)], section[int(rang) + 1]
        t = rang - int(rang)
        r, z = r0 + (r1 - r0) * t, z0 + (z1 - z0) * t
        dehors = (cap(azimut) * (r - 0.775) + HAUT * (z - 0.09)).normalized()
        biais = math.radians(a.uniform(-devers, devers))
        travers = dehors.cross(cap(azimut + 90)).normalized()
        d = (cap(azimut + 90) * math.cos(biais) + travers * math.sin(biais) + dehors * a.uniform(-0.12, 0.2)) * (a.uniform(*longueurs) / 2)
        p = cap(azimut) * r + HAUT * z + dehors * 0.004
        poutre(paille, p - d, p + d, large, epais, dehors, "paille")
    for mat, a0, a1, pas, leve, phase in N["chiffons"]:
        chiffon(pieces[mat], N, mat, (a0, a1), pas, leve, phase, a)
    demi, brin = N["point"]
    for azimut, rang in N["points"]:
        r, z = N["drape"][rang]
        dehors = (cap(azimut) * (r - 0.775) + HAUT * (z - 0.09)).normalized()
        u = cap(azimut + 90)
        v = dehors.cross(u)
        p = cap(azimut) * r + HAUT * z + dehors * 0.022
        for s in COTES:
            d = (u + v * s).normalized() * demi
            fil(pieces["os"], p - d, p + d, brin, 5, "os")
    for milieu, azimut, demi, pente in N["ossements"]:
        ossement(pieces["os"], Vector(milieu), azimut, demi, pente, N["ossement"])
    crane(pieces, pave(G.primitives[N["crane"]]), D["CRANE"])


BATIR = {"hutte-de-peaux": hutte, "cercueil-ouvert": cercueil, "nid-de-chiffons": nid}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
