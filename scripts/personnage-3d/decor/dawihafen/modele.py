"""La taverne naine de Dawihafen (#7260) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de
sa recette (`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le
sommet qui en sortirait. Chaque pièce est une coque close. Chaque matériau est un nœud à son nom, les braises celui qui
luit (`gabarit.NOEUD_EMISSIF`). L'aléa est semé des codes de caractères de l'id du décor : deux constructions rendent les
mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (BRAISES, COTES, FRONT, HAUT, MAT, PIERRE, X, Y, appareil, autour, cercle, charbons, clou,
                       coque, cylindre, decoupee, fil, pave, planche, rond, tour, tournee)
from gabarit import NOEUD_EMISSIF

DECORS = ("table-de-pierre", "banc-de-pierre", "chaise-de-pierre", "comptoir-de-pierre", "fut-en-perce", "foyer-central")


def losange(m, D, p, n, u, v, du, dv):
    """Un losange gravé d'après `LOSANGE`, au point `p` d'une face de normale `n`, de demi-diagonales `du` sur `u` et `dv`
    sur `v`."""
    L = D["LOSANGE"]
    for part, relief in L["gradins"]:
        contour = [p + u * (du * part), p + v * (dv * part), p - u * (du * part), p - v * (dv * part)]
        decoupee(m, contour, n, (-L["ancrage"], L["relief"] * relief), L["arete"], PIERRE)


def grave(m, D, p, n, u, demi, haut, figure):
    """Le losange `figure` (part de la demi-largeur, part de la demi-hauteur) au milieu `p` d'une face de normale `n`."""
    part, hauteur = figure
    losange(m, D, p, n, u, HAUT, demi * part, haut * hauteur)


def bloc(m, D, primitive):
    """Le bloc de pierre de la boîte `primitive`, ses arêtes abattues. Rend son centre et ses demi-côtés."""
    c, cotes = pave(primitive)
    dx, dy, dz = (cote / 2 for cote in cotes)
    planche(m, c - HAUT * dz, c + HAUT * dz, X, Y, dx, dy, min(D["ARETE"], dz * 0.4), PIERRE)
    return c, dx, dy, dz


def table(D, G, pieces, a):
    """Une table de pierre d'après `TABLE`."""
    T, m = D["TABLE"], pieces[PIERRE]
    bloc(m, D, G.primitives[T["plateau"]])
    bloc(m, D, G.primitives[T["ceinture"]])
    for rang in T["socles"] + T["plinthes"]:
        c, dx, dy, dz = bloc(m, D, G.primitives[rang])
        if rang in T["socles"]:
            for cote in COTES:
                grave(m, D, c + Y * (cote * dy), Y * cote, X, dx, dz, T["face"])
                grave(m, D, c + X * (cote * dx), X * cote, Y, dy, dz, T["face"])


def banc(D, G, pieces, a):
    """Un banc de pierre d'après `BANC`."""
    B, m = D["BANC"], pieces[PIERRE]
    bloc(m, D, G.primitives[B["assise"]])
    for rang in B["pieds"]:
        c, dx, dy, dz = bloc(m, D, G.primitives[rang])
        for cote in COTES:
            grave(m, D, c + Y * (cote * dy), Y * cote, X, dx, dz, B["face"])
            grave(m, D, c + X * (cote * dx), X * cote, Y, dy, dz, B["face"])


def chaise(D, G, pieces, a):
    """Une chaise de pierre d'après `CHAISE`."""
    C, m = D["CHAISE"], pieces[PIERRE]
    c, dx, dy, dz = bloc(m, D, G.primitives[C["bloc"]])
    grave(m, D, c + FRONT * dy, FRONT, X, dx, dz, C["face"])
    for cote in COTES:
        grave(m, D, c + X * (cote * dx), X * cote, Y, dy, dz, C["face"])
    bloc(m, D, G.primitives[C["assise"]])
    c, dx, dy, dz = bloc(m, D, G.primitives[C["dossier"]])
    grave(m, D, c + FRONT * dy, FRONT, X, dx, dz, C["dos"])
    bloc(m, D, G.primitives[C["faite"]])


def comptoir(D, G, pieces, a):
    """Un comptoir de pierre d'après `COMPTOIR`."""
    C, m = D["COMPTOIR"], pieces[PIERRE]
    bloc(m, D, G.primitives[C["plinthe"]])
    c, cotes = pave(G.primitives[C["corps"]])
    appareil(m, c, cotes, c.z - cotes[2] / 2, c.z + cotes[2] / 2, C["massif"], D["TAILLE"], a, {})
    for rang in C["panneaux"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        dx, dy, dz, cadre = lx / 2, ly / 2, lz / 2, lx * C["cadre"] / 2
        for cote in COTES:
            montant, traverse = c + X * (cote * (dx - cadre)), c + HAUT * (cote * (dz - cadre))
            planche(m, montant - HAUT * dz, montant + HAUT * dz, X, Y, cadre, dy, dy * 0.3, PIERRE)
            planche(m, traverse - X * (dx - 2 * cadre), traverse + X * (dx - 2 * cadre), Y, HAUT, dy, cadre, dy * 0.3, PIERRE)
        fond = c - FRONT * (dy * (1 - C["champ"]))
        planche(m, fond - HAUT * (dz - cadre), fond + HAUT * (dz - cadre), X, Y, dx - cadre, dy * C["champ"], dy * 0.1, PIERRE)
        grave(m, D, fond + FRONT * (dy * C["champ"]), FRONT, X, dx - 2 * cadre, dz - 2 * cadre, C["face"])
    bloc(m, D, G.primitives[C["plateau"]])


def fut(D, G, pieces, a):
    """Un fût en perce d'après `FUT`, couché le long de y, sa chantepleure vers le front."""
    F, bois, fer, laiton = D["FUT"], pieces[MAT], pieces["fer"], pieces["laiton"]
    c, _, long = rond(G.primitives[F["bouts"]])
    _, ventre, _ = rond(G.primitives[F["ventre"]])
    demi, n = long / 2, F["douves"]
    demi_profil = [(demi * t, ventre * r) for t, r in F["profil"]]
    creux, fond = F["jable"]
    bord = demi_profil[-1][1]
    moitie = demi_profil + [(demi, bord * fond), (demi - creux, bord * fond), (demi - creux, 0)]
    profil = [(-h, r) for h, r in reversed(moitie)] + moitie[1:]
    tour(bois, profil, "y", tuple(c), n, MAT)

    def rayon(t):
        """Le rayon du bois à la part `t` de la demi-longueur."""
        for (t0, r0), (t1, r1) in zip(F["profil"], F["profil"][1:]):
            if t <= t1:
                return ventre * (r0 + (r1 - r0) * (t - t0) / (t1 - t0))
        return bord
    for place, large, epais in F["cercles"]:
        for cote in COTES:
            cercle(fer, "y", tuple(c + Y * (cote * demi * place)), rayon(place), large, 2 * epais, n, "fer")
    for rang in F["chantiers"]:
        p, (lx, ly, lz) = pave(G.primitives[rang])
        planche(bois, p - X * (lx / 2), p + X * (lx / 2), Y, HAUT, ly / 2, lz / 2, D["ARETE"])
        for cote in COTES:
            q = p + HAUT * (lz / 2) + X * (cote * lx * 0.4)
            cale = F["cale"]
            coque(bois, [[q + X * x + HAUT * z + Y * y for x, z in ((-cale * cote, -0.01), (cale * cote, -0.01), (cale * cote, cale * 1.6))]
                         for y in (-ly / 2, ly / 2)], MAT)

    r, rr, rl = rond(G.primitives[F["chantepleure"]])
    depart, bout = r - FRONT * (rl / 2 + creux), r + FRONT * (rl / 2)
    tournee(laiton, depart, bout, X, HAUT, rr, F["robinet"], 12, "laiton")
    epais, haut, large = F["cle"]
    cle = r + FRONT * (rl * 0.3)
    fil(laiton, cle, cle + HAUT * haut, epais, 8, "laiton")
    planche(laiton, cle + HAUT * haut - X * large, cle + HAUT * haut + X * large, Y, HAUT, epais, epais, epais * 0.4, "laiton")
    bec = r + FRONT * (rl * 0.42)
    fil(laiton, bec, bec - HAUT * F["bec"], epais, 8, "laiton")

    s, sr, sl = rond(G.primitives[F["seau"]])
    pied = (s.x, s.y, s.z - sl / 2)
    tour(bois, [(h * sl, q * sr) for h, q in F["baquet"]], "z", pied, 16, MAT)
    for h, q in F["feuillard"]:
        cercle(fer, "z", (s.x, s.y, pied[2] + h * sl), q * sr, sl * 0.12, 0.008, 16, "fer")


def couronne(m, D, centre, dedans, dehors, bas, haut, decalage, F, gravure):
    """Un rang de blocs autour de la verticale de `centre`, de `bas` à `haut`, entre les rayons `dedans` et `dehors`."""
    n, arete = F["blocs"], D["ARETE"]
    for k in range(n):
        t0, t1 = (2 * math.pi * (k + decalage + e) / n + s * F["joint"] / 2 for e, s in ((0, 1), (1, -1)))
        bouts = []
        for t, retrait in ((t0, arete), (t0 + arete / dehors, 0), (t1 - arete / dehors, 0), (t1, arete)):
            r = autour(X, Y, t)
            bouts.append([Vector((centre.x, centre.y, z)) + r * q for q, z in (
                (dedans + arete, bas + retrait), (dehors - arete - retrait, bas + retrait), (dehors - retrait, bas + arete + retrait),
                (dehors - retrait, haut - arete - retrait), (dehors - arete - retrait, haut - retrait), (dedans + arete, haut - retrait))])
        coque(m, bouts, PIERRE)
        if gravure:
            t = (t0 + t1) / 2
            n_, u = autour(X, Y, t), autour(X, Y, t + math.pi / 2)
            face = Vector((centre.x, centre.y, (bas + haut) / 2)) + n_ * (dehors * math.cos((t1 - t0) / 2) - 2.2 * D["LOSANGE"]["relief"])
            large, hauteur = gravure
            losange(m, D, face, n_, u, HAUT, dehors * math.sin((t1 - t0) / 2) * large, (haut - bas) / 2 * hauteur)


def foyer(D, G, pieces, a):
    """Un foyer central à hotte d'après `FOYER`."""
    F, m = D["FOYER"], pieces[PIERRE]
    c, rayon, haut = rond(G.primitives[F["anneau"]])
    cm, rm, hm = rond(G.primitives[F["margelle"]])
    bas = c.z - haut / 2
    creux = rayon * (1 - F["queue"])
    rang = haut / F["assises"]
    for k in range(F["assises"]):
        couronne(m, D, c, creux, rayon, bas + rang * k, bas + rang * (k + 1), (k % 2) / 2, F, F["gravure"] if k else None)
    couronne(m, D, cm, creux - 0.03, rm, cm.z - hm / 2, cm.z + hm / 2, F["assises"] % 2 / 2 + 0.25, F, None)
    cylindre(m, bas, bas + haut * 0.7, creux + 0.05, "z", (c.x, c.y, 0), 32, PIERRE)

    L = F["lit"]
    cb, rb, hb = rond(G.primitives[F["braises"]])
    lit, sommet = bas + haut * 0.7 - 0.01, cb.z + hb / 2
    emet = pieces[NOEUD_EMISSIF]
    coque(emet, [[Vector((c.x, c.y, lit + (sommet - lit) * h)) + autour(X, Y, 2 * math.pi * j / 24) * (creux * r * a.uniform(0.96, 1.0))
                  for j in range(24)] for h, r in L["profil"]], BRAISES)
    for k in range(2):
        for cote in COTES:
            milieu = Vector((c.x, c.y, lit + (sommet - lit) * 0.9)) + (X if k else Y) * (cote * creux * 0.45)
            charbons(emet, milieu, creux * 0.34, creux * 0.34, {**L, "charbons": L["charbons"] // 4}, a)
    for rang_, (fil_, u) in zip(F["buches"], ((X, Y), (Y, X))):
        p, cotes = pave(G.primitives[rang_])
        demi = max(cotes[0], cotes[1]) / 2
        tournee(pieces[MAT], p - fil_ * demi, p + fil_ * demi, *geometrie.normales(fil_), cotes[2] / 2, F["buche"], 9)

    for rang_ in F["montants"]:
        p, (lx, ly, lz) = pave(G.primitives[rang_])
        fer, pied, tete = pieces["fer"], p - HAUT * (lz / 2), p + HAUT * (lz / 2)
        planche(fer, pied, tete, X, Y, lx / 2 * F["corps"], ly / 2 * F["corps"], lx * 0.06, "fer")
        for bout, sens in ((pied, HAUT), (tete, -HAUT)):
            planche(fer, bout, bout + sens * (lz * F["embase"]), X, Y, lx / 2, ly / 2, lx * 0.1, "fer")

    gorge = rond(G.primitives[F["hotte"][0]])
    cc, rc, hc = rond(G.primitives[F["conduit"]])
    pied, tete = gorge[0].z - gorge[2] / 2, cc.z - hc / 2
    n, epais, cuivre, fer = F["pans"], F["epaisseur"], pieces["cuivre"], pieces["fer"]
    sections = [(pied + (tete - pied) * h, gorge[1] + (rc - gorge[1]) * q) for h, q in F["rampant"]]
    profil = sections + [(z, r - epais) for z, r in reversed(sections)]
    tour(cuivre, profil, "z", (c.x, c.y, 0), n, "cuivre", ferme=True)
    large, relief = F["couvre_joint"]
    for k in range(n):
        d, u = autour(X, Y, 2 * math.pi * k / n), autour(X, Y, 2 * math.pi * k / n + math.pi / 2)
        arete = [Vector((c.x, c.y, z)) + d * r for z, r in sections]
        for p, q in zip(arete, arete[1:]):
            planche(cuivre, p, q, u, (q - p).normalized().cross(u), large / 2, relief, relief * 0.4, "cuivre")
        for j in range(F["clous"]):
            clou(cuivre, arete[j] + d * relief * 0.8, d, F["clou"], large * 0.45, "cuivre")
    cl, rl, hl = rond(G.primitives[F["bandeau"]])
    cercle(fer, "z", (c.x, c.y, cl.z), gorge[1] - 0.004, hl * 1.4, 0.03, n, "fer")
    tour(cuivre, [(tete - 0.02, 0), (tete - 0.02, rc), (cc.z + hc / 2, rc), (cc.z + hc / 2, 0)], "z", (c.x, c.y, 0), 16, "cuivre")
    h_collier, saillie = F["collier"]
    for z in (tete + h_collier, cc.z + hc / 2 - h_collier):
        cercle(fer, "z", (c.x, c.y, z), rc, h_collier, 2 * saillie, 16, "fer")


BATIR = {"table-de-pierre": table, "banc-de-pierre": banc, "chaise-de-pierre": chaise, "comptoir-de-pierre": comptoir,
         "fut-en-perce": fut, "foyer-central": foyer}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], BRAISES), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
