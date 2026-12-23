"""Les cours de derrière d'Ubersreik (#7260) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de
sa recette (`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rampant`) et où `Gabarit.rentrer` ramène le
sommet qui en sortirait. Chaque pièce est une coque close. L'aléa est semé des codes de caractères de l'id du décor : deux
constructions rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (COTES, FRONT, HAUT, MAT, X, Y, bordage, brins, clou, decoupee, partage, pave, planche, profilee, rampant,
                       sous_le_rampant)

DECORS = ("latrines", "appentis-a-chevaux", "soue-a-cochons", "portail-de-cour")


def paroi(m, debut, fin, pente, D, a):
    """Une paroi de planches debout, de pied en pied de `debut` à `fin`, chacune arrêtée sous le toit `pente`
    (`geometrie.rampant`), d'après `PAROI`."""
    P, epais = D["PAROI"], D["EPAIS"]
    long, u = (fin - debut).length, (fin - debut).normalized()
    v = u.cross(HAUT)
    bornes = partage(a, max(2, round(long / P["large"])), P["ecart"])
    for x0, x1 in zip(bornes, bornes[1:]):
        pied = debut + u * (long * (x0 + x1) / 2)
        tete = min((sous_le_rampant(pente, debut + u * (long * x), a.uniform(*P["sous"])) for x in (x0, x1)), key=lambda p: p.z)
        tete = Vector((pied.x, pied.y, tete.z))
        pied += u * a.uniform(-D["BIAIS"], D["BIAIS"])
        planche(m, pied, tete, u, v, long * (x1 - x0) / 2 - P["jour"], epais / 2, epais * D["ARETE"])


def couverture(m, primitive, D, a):
    """Un toit de planches sous le rampant du prisme `primitive`, sur deux voliges. Rend ce rampant."""
    pente, C, epais = rampant(primitive), D["COUVERTURE"], D["EPAIS"]
    _, crete, egout, _, large = pente
    fil = (egout - crete).normalized()
    travers = HAUT.cross(fil).normalized()
    n = fil.cross(travers)
    n *= math.copysign(1, n.z)
    long = (egout - crete).length
    bordage(m, crete.lerp(egout, 1 / 2) - n * (epais / 2), fil, travers, long, large, epais,
            {**C["bordage"], "planches": round(large / C["large"])}, D, a)
    for place in C["voliges"]:
        p = crete.lerp(egout, place) - n * (epais + C["volige"] / 2)
        planche(m, p - travers * (large * 0.48), p + travers * (large * 0.48), fil, n, C["volige"], C["volige"] / 2, epais * D["ARETE"])
    return pente


def ardoise(pieces, primitive, chevrons, cote, V, D, a):
    """Un versant d'ardoises d'après `V` sous le rampant du prisme `primitive`, sur `chevrons` chevrons de `cote` (m) de côté.
    Rend ce rampant."""
    pente = rampant(primitive)
    _, crete, egout, _, large = pente
    fil = (egout - crete).normalized()
    travers = HAUT.cross(fil).normalized()
    n = fil.cross(travers)
    n *= math.copysign(1, n.z)
    long, epais = (egout - crete).length, 0.03
    geometrie.ardoises(pieces["ardoise"], crete, fil, travers, n, long, large, large, V, a)
    planche(pieces[MAT], crete + fil * 0.02 - n * (epais + 0.012), egout - fil * 0.05 - n * (epais + 0.012), travers, n, large * 0.485, 0.009, 0.002)
    for k in range(chevrons):
        axe = travers * (large * 0.94 * (k / (chevrons - 1) - 1 / 2)) - n * (epais + 0.021 + cote / 2)
        planche(pieces[MAT], crete + axe + fil * 0.03, egout + axe - fil * 0.03, travers, n, cote / 2, cote / 2, 0.004)
    return pente


def vantail(m, primitive, nombre, sens, traverse, D, a):
    """Un vantail de planches debout dans la boîte `primitive`, deux traverses et une écharpe sur son front, qui monte du côté
    `sens`, larges de deux `traverse` (m). Rend le centre de son front, sa demi-largeur et sa demi-hauteur."""
    c, (lx, ly, lz) = pave(primitive)
    epais = ly * 0.5
    bordage(m, c - FRONT * (ly / 2 - epais / 2), HAUT, X, lz, lx, epais, {"planches": nombre, "ecart": 0.12, "jour": 0.003, "bout": (0.0, 0.0)}, D, a)
    p = c + FRONT * (ly / 4)
    zs = [cote * (lz / 2 - 3 * traverse) for cote in COTES]
    for z in zs:
        planche(m, p + HAUT * z - X * (lx * 0.47), p + HAUT * z + X * (lx * 0.47), Y, HAUT, ly / 4, traverse, 0.004)
    bas, haut = p - X * (sens * lx * 0.38) + HAUT * (zs[0] + traverse), p + X * (sens * lx * 0.38) + HAUT * (zs[1] - traverse)
    fil = (haut - bas).normalized()
    planche(m, bas, haut, Y, fil.cross(Y), ly / 4 * 0.9, traverse * 0.8, 0.004)
    return c + FRONT * (ly / 2), lx / 2, lz / 2


def penture(m, primitive, sens):
    """Une penture de fer dans la boîte `primitive`, effilée du côté `sens`, ses trois clous."""
    c, (lx, ly, lz) = pave(primitive)
    dos = c - FRONT * (ly / 2)
    contour = [c + X * (sens * x * lx / 2) + HAUT * (z * lz / 2)
               for x, z in ((-1, -1), (0.55, -0.55), (0.72, -1), (1, 0), (0.72, 1), (0.55, 0.55), (-1, 1))]
    decoupee(m, [Vector((p.x, dos.y, p.z)) for p in contour], FRONT, (0.0, ly * 0.55), 0.002, "fer")
    for part in (-0.8, -0.2, 0.4):
        clou(m, dos + X * (sens * part * lx / 2) + FRONT * (ly * 0.55), FRONT, (1.0, 0.6), lz * 0.16, "fer")


def latrines(D, G, pieces, a):
    """Des latrines de cour d'après `LATRINES`."""
    L, bois, P = D["LATRINES"], pieces[MAT], G.primitives
    pente = couverture(bois, P[L["toit"]], D, a)
    c, (lx, ly, lz) = pave(P[L["cabine"]])
    sol, epais = c.z - lz / 2, D["EPAIS"]
    cp, (px, py, pz) = pave(P[L["porte"]])
    coin = lambda x, y: Vector((c.x + x * (lx / 2 - epais / 2), c.y + y * (ly / 2 - epais / 2), sol))
    for debut, fin in ((coin(-1, 1), coin(1, 1)), (coin(-1, -1), coin(-1, 1)), (coin(1, -1), coin(1, 1))):
        paroi(bois, debut, fin, pente, D, a)
    for cote in COTES:
        paroi(bois, coin(cote, -1), Vector((cp.x + cote * px / 2, coin(0, -1).y, sol)), pente, D, a)
    front = coin(0, -1)
    seuil = Vector((cp.x, front.y, cp.z + pz / 2))
    dessus = sous_le_rampant(pente, front, 0.06).z
    planche(bois, seuil - X * (px / 2) + HAUT * ((dessus - seuil.z) / 2), seuil + X * (px / 2) + HAUT * ((dessus - seuil.z) / 2), Y, HAUT,
            epais / 2, (dessus - seuil.z) / 2, 0.003)
    face, demi, haut = vantail(bois, P[L["porte"]], L["planches"], -1, L["traverse"], D, a)
    for rang in L["pentures"]:
        penture(pieces["fer"], P[rang], 1)
    equarrie(pieces["fer"], P[L["loquet"]], 0.006, "fer")
    equarrie(bois, P[L["marche"]], 0.012, MAT)
    r, creux, pas = L["croissant"]
    q, (_, e, _) = pave(P[L["lune"]])
    dehors = [(r * math.cos(t), r * math.sin(t)) for t in (math.radians(70 + 220 * k / pas) for k in range(pas + 1))]
    dedans = [(x * creux + r * 0.35 * (1 - abs(k / pas - 1 / 2) * 2) * 0.3, z) for k, (x, z) in enumerate(dehors)][1:-1]
    for (x0, z0), (x1, z1), (u0, w0), (u1, w1) in zip(dehors, dehors[1:], [dehors[0], *dedans], [*dedans, dehors[-1]]):
        coins = [(x0, z0), (x1, z1), (u1, w1), (u0, w0)]
        coins = [p for k, p in enumerate(coins) if p != coins[k - 1]]
        decoupee(pieces["ombre"], [q + X * x + HAUT * z for x, z in coins], FRONT, (-e / 2, e / 2), 0.0004, "ombre")


def equarrie(m, primitive, arete, mat):
    """La pièce équarrie dans la boîte `primitive`, couchée le long de x, ses arêtes abattues d'`arete` (m)."""
    c, (lx, ly, lz) = pave(primitive)
    planche(m, c - X * (lx / 2), c + X * (lx / 2), Y, HAUT, ly / 2, lz / 2, min(arete, ly * 0.3, lz * 0.3), mat)


def poteau(m, primitive, haut, arete):
    """Un poteau équarri dans la boîte `primitive`, arrêté à la hauteur `haut`."""
    c, (lx, ly, lz) = pave(primitive)
    planche(m, c - HAUT * (lz / 2), Vector((c.x, c.y, haut)), X, Y, lx / 2, ly / 2, arete)


def litiere(m, primitive, B, D, a):
    """Une litière de paille dans la boîte `primitive`, ses brins d'après `B`."""
    c, (lx, ly, lz) = pave(primitive)
    sol = c - HAUT * (lz / 2)
    profilee(m, sol, sol + HAUT * (lz * 0.8), (lx / 2, ly / 2), D["LITIERE"], "paille")
    brins(m, sol, lx / 2, ly / 2, lz, B, a)


def auge(m, primitive, epais, D):
    """Une auge de planches dans la boîte `primitive`, ses parois épaisses de `epais` (m). Rend le centre de son fond."""
    c, (lx, ly, lz) = pave(primitive)
    fond = c - HAUT * (lz / 2 - epais / 2)
    planche(m, fond - X * (lx / 2), fond + X * (lx / 2), Y, HAUT, ly * 0.42, epais / 2, 0.004)
    for cote in COTES:
        q = c + Y * (cote * (ly / 2 - epais / 2))
        planche(m, q - X * (lx / 2), q + X * (lx / 2), Y, HAUT, epais / 2, lz / 2, 0.004)
        q = c + X * (cote * (lx / 2 - epais))
        planche(m, q - Y * (ly / 2 - epais), q + Y * (ly / 2 - epais), X, HAUT, epais / 2, lz * 0.46, 0.004)
    return fond


def appentis(D, G, pieces, a):
    """Un appentis à deux chevaux d'après `APPENTIS`."""
    A, bois, P = D["APPENTIS"], pieces[MAT], G.primitives
    litiere(pieces["paille"], P[A["litiere"]], A["brins"], D, a)
    pente = ardoise(pieces, P[A["toit"]], A["chevrons"], A["chevron"], D["VERSANT"], D, a)
    c, (lx, _, lz) = pave(P[A["fond"]])
    pied = Vector((c.x, c.y, c.z - lz / 2))
    paroi(bois, pied - X * (lx / 2), pied + X * (lx / 2), pente, D, a)
    cs, (sx, sy, sz) = pave(P[A["sabliere"]])
    for rang in A["poteaux"]:
        p, _ = pave(P[rang])
        poteau(bois, P[rang], sous_le_rampant(pente, p, 0.12).z if p.y > c.y + 1e-6 and p.y > 0 else cs.z - sz / 2, 0.012)
    planche(bois, cs - X * (sx / 2), cs + X * (sx / 2), Y, HAUT, sy / 2, sz / 2, 0.012)
    for rang in A["cloisons"]:
        p, (_, ly, haut) = pave(P[rang])
        bordage(bois, p, Y, HAUT, ly, haut, D["EPAIS"], {"planches": 6, "ecart": 0.14, "jour": 0.004, "bout": (0.0, 0.0)}, D, a)
        planche(bois, p + HAUT * (haut / 2) - Y * (ly / 2), p + HAUT * (haut / 2) + Y * (ly / 2), X, HAUT, 0.04, 0.03, 0.006)
    for creche, foin in zip(A["mangeoires"], A["foin"]):
        fond = auge(bois, P[creche], 0.03, D)
        for cote in COTES:
            q = Vector((fond.x + cote * 0.45, fond.y, 0))
            planche(bois, q, Vector((q.x, q.y, fond.z)), X, Y, 0.04, 0.12, 0.006)
        q, (fx, fy, fz) = pave(P[foin])
        profilee(pieces["paille"], q - HAUT * (fz / 2), q + HAUT * (fz * 0.25), (fx / 2, fy / 2),
                 ((0.0, 1.0, 1.0, 0.03), (0.6, 0.9, 0.85, 0.05), (1.0, 0.55, 0.45, 0.05)), "paille")
        brins(pieces["paille"], q - HAUT * (fz / 2), fx / 2, fy / 2, fz, A["touffe"], a)


def soue(D, G, pieces, a):
    """Une soue à cochons d'après `SOUE`."""
    S, bois, P = D["SOUE"], pieces[MAT], G.primitives
    litiere(pieces["paille"], P[S["litiere"]], S["brins"], D, a)
    pente = couverture(bois, P[S["toit"]], D, a)
    c, (lx, ly, lz) = pave(P[S["hutte"]])
    sol, epais = c.z - lz / 2, D["EPAIS"]
    coin = lambda x, y: Vector((c.x + x * (lx / 2 - epais / 2), c.y + y * (ly / 2 - epais / 2), sol))
    for debut, fin in ((coin(-1, 1), coin(1, 1)), (coin(-1, -1), coin(-1, 1)), (coin(1, -1), coin(1, 1)), (coin(-1, -1), coin(1, -1))):
        paroi(bois, debut, fin, pente, D, a)
    q, (ex, ey, ez) = pave(P[S["entree"]])
    planche(pieces["ombre"], q - HAUT * (ez / 2), q + HAUT * (ez / 2), X, Y, ex / 2, ey / 2, 0.002, "ombre")
    q, (ex, ey, ez) = pave(P[S["cadre"]])
    b = S["bord"]
    for cote in COTES:
        p = q + X * (cote * (ex / 2 - b / 2))
        planche(bois, p - HAUT * (ez / 2), p + HAUT * (ez / 2 - b), X, Y, b / 2, ey / 2, 0.005)
    p = q + HAUT * (ez / 2 - b / 2)
    planche(bois, p - X * (ex / 2), p + X * (ex / 2), Y, HAUT, ey / 2, b / 2, 0.005)
    auge(bois, P[S["auge"]], 0.045, D)


def portail(D, G, pieces, a):
    """Un portail de cour fermé d'après `PORTAIL`."""
    B, bois, P = D["PORTAIL"], pieces[MAT], G.primitives
    pentes = [ardoise(pieces, P[rang], 5, 0.03, D["VERSANT_ETROIT"], D, a) for rang in B["versants"]]
    cl, (_, _, haut) = pave(P[B["linteau"]])
    equarrie(bois, P[B["linteau"]], 0.015, MAT)
    for rang, sens in zip(B["poteaux"], COTES):
        p, (px, _, _) = pave(P[rang])
        poteau(bois, P[rang], cl.z - haut / 2, 0.018)
        faite = Vector((p.x, p.y, cl.z + haut / 2))
        planche(bois, faite, Vector((p.x, p.y, pentes[0][1].z - 0.09)), X, Y, px * 0.3, px * 0.3, 0.008)
        q = Vector((p.x, p.y, cl.z - haut / 2))
        pied, tete = q - X * (sens * px / 2) - HAUT * B["lien"], q - X * (sens * (px / 2 + B["lien"] * 0.8))
        fil = (tete - pied).normalized()
        planche(bois, pied, tete, Y, fil.cross(Y), 0.03, 0.035, 0.006)
    for rang, sens in zip(B["vantaux"], COTES):
        vantail(bois, P[rang], B["planches"], -sens, B["traverse"], D, a)
    for rang in B["pentures"]:
        penture(pieces["fer"], P[rang], -math.copysign(1, pave(P[rang])[0].x))
    equarrie(bois, P[B["barre"]], 0.01, MAT)
    equarrie(pieces["fer"], P[B["serrure"]], 0.008, "fer")


BATIR = {"latrines": latrines, "appentis-a-chevaux": appentis, "soue-a-cochons": soue, "portail-de-cour": portail}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
