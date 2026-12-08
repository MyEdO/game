"""Le quai (#6477) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le sommet qui
en sortirait. Chaque pièce est une coque close : une pièce tournée, une pièce profilée, une planche rampante, un fil,
une coque bosselée, ceux de `geometrie`. Chaque matériau du décor est un nœud à son nom. L'aléa est semé des codes de
caractères de l'id du décor : deux constructions rendent les mêmes octets."""
from mathutils import Vector

import geometrie
from geometrie import (AXES, COTES, CYLINDRE, HAUT, MAT, POTEAU, X, Y, bosselee, bossue, fil, pave, planche, profile,
                       rampante, rond, tourne, tournee)

DECORS = ("bitte-d-amarrage", "grue-de-quai", "pilotis")


def spires(tours, creux):
    """Le profil (`geometrie.tournee`) de `tours` tours de corde jointifs, le rayon ramené à `creux` entre deux."""
    return [(k / (2 * tours), creux if k % 2 == 0 else 1.0) for k in range(2 * tours + 1)]


def bitte(D, G, pieces, a):
    """Une bitte d'amarrage d'après `BITTE` : pieu, tête en champignon, traverse, glène."""
    B, m = D["BITTE"], pieces[MAT]
    tourne(m, G.primitives[B["pieu"]], B["fut"], B["cotes"], MAT)
    tourne(m, G.primitives[B["tete"]], B["chapeau"], B["cotes"], MAT, (B["ancrage"], 0.0))
    profile(m, G.primitives[B["traverse"]], "x", B["barre"], MAT)
    tourne(pieces["corde"], G.primitives[B["glene"]], spires(*B["tours"]), B["cotes"], "corde")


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

    treuil = G.primitives[K["treuil"]]
    t, rayon, long = rond(treuil)
    cotes, joues = K["tambour"]
    tourne(m, treuil, joues, cotes, MAT)
    place, monte, (dl, de) = K["flasques"]
    for sy in COTES:
        sol = Vector((t.x, t.y + sy * long / 2 * place, 0.0))
        planche(m, sol, sol + HAUT * (t.z + rayon * monte), X, Y, cote * dl, cote * de, arete)
    tours, creux, large, part = K["spires"]
    tournee(corde, t - Y * (long / 2 * large), t + Y * (long / 2 * large), HAUT, X, rayon * part, spires(tours, creux),
            cotes, "corde")

    k, (kx, _, kz) = pave(G.primitives[K["corde"]])
    r_poulie, demi, pans = K["poulie"]
    r_poulie *= fz
    axe = k + HAUT * (kz / 2 - r_poulie)
    tournee(m, axe - Y * (r_poulie * demi), axe + Y * (r_poulie * demi), HAUT, X, r_poulie, CYLINDRE, pans, MAT)
    fil(corde, k - HAUT * (kz / 2), axe, kx / 2, K["cotes_corde"], "corde")
    fil(corde, t + (X + HAUT) * (rayon * part / 2), axe, kx / 2, K["cotes_corde"], "corde")

    ch, (lx, ly, lz) = pave(G.primitives[K["charge"]])
    Ba = K["ballot"]
    tete = ch + HAUT * (lz / 2)
    bossue(pieces["toile"], ch - HAUT * (lz / 2), tete, bosselee(a, X, Y, Ba["cotes"], Ba["bosse"]), min(lx, ly) / 2,
           Ba["profil"], "toile", tete)


def pilotis(D, G, pieces, a):
    """Des pilotis d'après `PILOTIS` : pieux battus, moise, glène, frette de fer."""
    P, m = D["PILOTIS"], pieces[MAT]
    for rang in P["pieux"]:
        tourne(m, G.primitives[rang], P["fut"], P["cotes"], MAT)
    profile(m, G.primitives[P["moise"]], "x", POTEAU, MAT)
    tourne(pieces["corde"], G.primitives[P["glene"]], spires(*P["tours"]), P["cotes"], "corde")
    tourne(pieces["fer"], G.primitives[P["frette"]], P["cercle"], P["cotes"], "fer")


BATIR = {"bitte-d-amarrage": bitte, "grue-de-quai": grue, "pilotis": pilotis}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
