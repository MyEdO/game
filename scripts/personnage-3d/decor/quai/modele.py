"""Le quai (#6477) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le sommet qui
en sortirait. Chaque pièce est une coque close : une pièce tournée, une pièce profilée, une planche rampante, un fil,
une coque bosselée, ceux de `geometrie`. Chaque matériau du décor est un nœud à son nom. L'aléa est semé des codes de
caractères de l'id du décor : deux constructions rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (COTES, CYLINDRE, HAUT, MAT, POTEAU, X, Y, apotheme, bosselee, bossue, cordage, coque, fil, glene, lisse, normales, pave,
                       planche, profile, rampante, rond, tourne, tournee)
from maille import tore

DECORS = ("bitte-d-amarrage", "grue-de-quai", "pilotis", "pieux-d-amarrage", "epave-engloutie", "garde-corps-a-chaines")


def glene_de(m, primitive, brin, a):
    """La glène de cordage de rayon `brin` dans le cylindre debout `primitive`."""
    c, _, long = rond(primitive)
    glene(m, c - HAUT * (long / 2), c + HAUT * (long / 2), apotheme(primitive), brin, a)


def bitte(D, G, pieces, a):
    """Une bitte d'amarrage d'après `BITTE` : pieu, tête en champignon, traverse, glène."""
    B, m = D["BITTE"], pieces[MAT]
    tourne(m, G.primitives[B["pieu"]], B["fut"], B["cotes"], MAT)
    tourne(m, G.primitives[B["tete"]], B["chapeau"], B["cotes"], MAT, (B["ancrage"], 0.0))
    profile(m, G.primitives[B["traverse"]], "x", B["barre"], MAT)
    glene_de(pieces["corde"], G.primitives[B["glene"]], B["brin"], a)


def grue(D, G, pieces, a):
    """Une grue de quai d'après `GRUE` : semelles en croix, mât et jambes de force, flèche et aisseliers, treuil entre
    ses flasques, poulie, corde, ballot."""
    K, m, corde = D["GRUE"], pieces[MAT], pieces["corde"]
    mat = G.primitives[K["mat"]]
    c, (cote, _, haut) = pave(mat)
    pied, _ = profile(m, mat, "h", POTEAU, MAT)
    arete = cote * D["ARETE"]
    portee, monte, (dl, de) = K["jambes"]
    for rang, axe in K["semelles"]:
        semelle = G.primitives[rang]
        bouts = profile(m, semelle, axe, POTEAU, MAT)
        _, (_, _, epais) = pave(semelle)
        for bout in bouts:
            rampante(m, pied.lerp(bout, portee) + HAUT * epais, pied + HAUT * (haut * monte), cote * dl, cote * de,
                     arete)
    fleche = G.primitives[K["fleche"]]
    f, (_, _, fz) = pave(fleche)
    part, tete, (dl, de) = K["aisseliers"]
    for bout in profile(m, fleche, "x", POTEAU, MAT):
        sous = Vector((c.x + (bout.x - c.x) * tete, c.y, f.z - fz / 2))
        rampante(m, pied + HAUT * (haut * part), sous, cote * dl, cote * de, arete)

    k, (kx, _, kz) = pave(G.primitives[K["corde"]])
    treuil = G.primitives[K["treuil"]]
    t, rayon, long = rond(treuil)
    cotes, joues = K["tambour"]
    tourne(m, treuil, joues, cotes, MAT)
    place, monte, (dl, de) = K["flasques"]
    for sy in COTES:
        sol = Vector((t.x, t.y + sy * long / 2 * place, 0.0))
        planche(m, sol, sol + HAUT * (t.z + rayon * monte), X, Y, cote * dl, cote * de, arete)
    large, part = K["spires"]
    glene(corde, t - Y * (long / 2 * large), t + Y * (long / 2 * large), rayon * part, kx / 2, a)

    r_poulie, demi, pans = K["poulie"]
    r_poulie *= fz
    axe = k + HAUT * (kz / 2 - r_poulie)
    tournee(m, axe - Y * (r_poulie * demi), axe + Y * (r_poulie * demi), HAUT, X, r_poulie, CYLINDRE, pans, MAT)
    for bout in (k - HAUT * (kz / 2), t + (X + HAUT) * (rayon * part / 2)):
        cordage(corde, [bout.lerp(axe, s / K["troncons"]) for s in range(K["troncons"] + 1)], kx / 2)

    ch, (lx, ly, lz) = pave(G.primitives[K["charge"]])
    Ba = K["ballot"]
    tete = ch + HAUT * (lz / 2)
    bossue(pieces["toile"], ch - HAUT * (lz / 2), tete, bosselee(a, X, Y, Ba["cotes"], Ba["bosse"]), min(lx, ly) / 2,
           Ba["profil"], "toile", tete)
    for part, large in Ba["liens"]:
        lien, e = ch + HAUT * (lz * (part - 0.5)), Ba["lien_m"]
        tournee(corde, lien - HAUT * e, lien + HAUT * e, X, Y, min(lx, ly) / 2 * large, ((0.0, 0.97), (0.5, 1.03), (1.0, 0.97)), Ba["cotes"], "corde")


def pilotis(D, G, pieces, a):
    """Des pilotis d'après `PILOTIS` : pieux battus, moise, glène, frette de fer."""
    P, m = D["PILOTIS"], pieces[MAT]
    for rang in P["pieux"]:
        tourne(m, G.primitives[rang], P["fut"], P["cotes"], MAT)
    profile(m, G.primitives[P["moise"]], "x", POTEAU, MAT)
    glene_de(pieces["corde"], G.primitives[P["glene"]], P["brin"], a)
    tourne(pieces["fer"], G.primitives[P["frette"]], P["cercle"], P["cotes"], "fer")


def pieux(D, G, pieces, a):
    """Des pieux d'amarrage d'après `PIEUX`."""
    P = D["PIEUX"]
    for x0, y0, x1, y1, haut in P["pieux"]:
        pied, tete = Vector((x0, y0, P["fond"])), Vector((x1, y1, haut))
        tournee(pieces[MAT], pied, tete, *normales((tete - pied).normalized()), P["rayon"], P["fut"], P["cotes"])
    z, long, rayon, brin = P["glene"]
    glene(pieces["corde"], HAUT * z, HAUT * (z + long), rayon, brin, a)


def epave(D, G, pieces, a):
    """L'épave d'une barge d'après `EPAVE`."""
    E, m = D["EPAVE"], pieces[MAT]
    for nom in ("mat", "vergue"):
        p, q, rayon = E[nom]
        p, q = Vector(p), Vector(q)
        tournee(m, p, q, *normales((q - p).normalized()), rayon, ((0.0, 1.0), (0.7, 0.85), (1.0, 0.55)), 8)
    p, q, _ = E["vergue"]
    p, q = Vector(p), Vector(q)
    travers = (q - p).cross(HAUT).normalized() * E["epais"]
    haut = [p.lerp(q, t) for t, _ in E["lambeau"]]
    bas = [h - HAUT * chute for h, (_, chute) in zip(haut, E["lambeau"])]
    for i in range(len(haut) - 1):
        pan = [haut[i], haut[i + 1], bas[i + 1], bas[i]]
        coque(pieces["toile"], [[s + travers for s in pan], [s - travers for s in pan]], "toile")
    p, q, rayon = E["etai"]
    fil(pieces["corde"], Vector(p), Vector(q), rayon, 5, "corde")
    du, dv = E["bois"]
    for x, sortie in E["membrures"]:
        for cote in COTES:
            pied, tete = (Vector((x, cote * E["demi"] * part, z)) for part, z in ((0.72, E["fond"]), (1.0, sortie + cote * a.uniform(0.0, 0.3))))
            planche(m, pied, tete, X, Y, du, dv, D["ARETE"] * du)
    chemin = lisse([Vector((x, -E["demi"] - dv, z)) for x, z in E["lisse"]], 3)
    coque(m, [[c + Y * (y * du / 2) + HAUT * (z * dv) for y, z in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for c in chemin], MAT)


def garde_corps(D, G, pieces, a):
    """Un garde-corps d'après `GARDE` : ses poteaux tournés et leur chaîne en chaînette."""
    K, fer = D["GARDE"], pieces["fer"]
    bouts = []
    for rang in K["poteaux"]:
        poteau = G.primitives[rang]
        tourne(fer, poteau, K["poteau"], K["cotes"], "fer")
        bouts.append(rond(poteau)[0].x)
    haut, fleche, nombre, grand, petit, segments = K["chaine"]
    for k in range(nombre):
        t = (k + 0.5) / nombre
        z = haut - fleche * math.sin(math.pi * t) ** 0.9
        tore(fer, "yz"[k % 2], (bouts[0] + (bouts[1] - bouts[0]) * t, 0.0, z), grand, petit, *segments, "fer")


BATIR = {"bitte-d-amarrage": bitte, "grue-de-quai": grue, "pilotis": pilotis, "pieux-d-amarrage": pieux, "epave-engloutie": epave,
         "garde-corps-a-chaines": garde_corps}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
