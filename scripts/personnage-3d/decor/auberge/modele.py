"""Les tavernes et les auberges d'Ubersreik (#7260) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où
`Gabarit.rentrer` ramène le sommet qui en sortirait. Chaque pièce est une coque close. Chaque matériau est un nœud à son
nom, les flammes celui qui luit (`gabarit.NOEUD_EMISSIF`). L'aléa est semé des codes de caractères de l'id du décor :
deux constructions rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (ANGLES, COTES, FRONT, HAUT, MAT, POTEAU, X, Y, autour, bordage, bougie, cercle, chaine, coque,
                       courbee, decoupee, fil, froncee, lisse, pave, planche, profilee, rond, tore, tour, tourne, tournee)
from gabarit import NOEUD_EMISSIF
from maille import poutre

DECORS = ("lustre-a-bougies", "grande-tablee", "vaisselier", "table-de-cuisine", "diable-de-debardeur",
          "crochets-de-debardeur", "tableau-des-equipes", "casiers-a-lettres", "guichet-de-poste", "harnais-au-mur", "table-de-jeu")


def piece(m, primitive, arete, mat=MAT):
    """La pièce équarrie dans la boîte `primitive`, le long de son plus grand côté, ses arêtes abattues d'`arete` (m)."""
    c, cotes = pave(primitive)
    demi = [cote / 2 for cote in cotes]
    long = max(range(3), key=lambda i: demi[i])
    axes = (X, Y, HAUT)
    u, v = (axes[i] for i in range(3) if i != long)
    du, dv = (demi[i] for i in range(3) if i != long)
    planche(m, c - axes[long] * demi[long], c + axes[long] * demi[long], u, v, du, dv, min(arete, du * 0.4, dv * 0.4), mat)


def poterie(m, primitive, profil, cotes, mat):
    """La pièce tournée debout dans le cylindre `primitive`, d'après `profil` (part de la hauteur, part du rayon). Rend
    le centre de son dessous, son rayon et sa hauteur."""
    c, rayon, haut = rond(primitive)
    pied = c - HAUT * (haut / 2)
    tour(m, [(pied.z + h * haut, r * rayon) for h, r in profil], "z", (c.x, c.y, 0), cotes, mat)
    return pied, rayon, haut


def anse(m, pied, rayon, haut, sens, epais, mat):
    """L'anse d'une poterie (`poterie`), du côté `sens`."""
    points = [pied + sens * (rayon * r) + HAUT * (haut * h) for r, h in ((0.8, 0.82), (1.25, 0.78), (1.4, 0.5), (1.2, 0.28), (0.85, 0.24))]
    courbee(m, lisse(points, 2), sens.cross(HAUT), (epais, epais), 5, mat)


def porte(m, c, u, du, dv, P, bouton=0.0, metal=None):
    """Une porte ou une façade de tiroir à cadre et panneau, en `c` sur une face tournée vers le front, de demi-côtés `du`
    sur `u` et `dv` en hauteur, d'après `P` ; son bouton à l'abscisse `bouton` (part de `du`), dans `metal` (maille, matériau),
    un panneau fixe sans `metal`."""
    cadre = min(P["cadre"], dv * 0.45)
    for cote in COTES:
        q = c + HAUT * (cote * (dv - cadre / 2)) + FRONT * (P["saillie"] / 2)
        planche(m, q - u * du, q + u * du, Y, HAUT, P["saillie"] / 2, cadre / 2, P["saillie"] * 0.3)
        q = c + u * (cote * (du - cadre / 2)) + FRONT * (P["saillie"] / 2)
        planche(m, q - HAUT * (dv - cadre), q + HAUT * (dv - cadre), u, Y, cadre / 2, P["saillie"] / 2, P["saillie"] * 0.3)
    q = c + FRONT * (P["panneau"] / 2)
    planche(m, q - HAUT * (dv - cadre), q + HAUT * (dv - cadre), u, Y, du - cadre, P["panneau"] / 2, P["panneau"] * 0.3)
    if metal is None:
        return
    q = c + u * (bouton * (du - cadre / 2)) + FRONT * P["saillie"]
    tournee(metal[0], q, q + FRONT * P["bouton"] * 1.4, X, HAUT, P["bouton"], ((0.0, 0.5), (0.3, 0.5), (0.6, 1.0), (1.0, 0.7)), 8, metal[1])


def bas_de_meuble(m, primitive, plinthe, D):
    """Le corps d'un bas de meuble dans la boîte `primitive`, en retrait pour ses façades, sur une plinthe haute de la part
    `plinthe`. Rend le centre de sa face, ses côtés et la hauteur du dessus de sa plinthe."""
    c, (lx, ly, lz) = pave(primitive)
    P = D["PORTE"]
    recul = P["saillie"] + P["bouton"] * 1.4
    sol = c.z - lz / 2
    dos = c - FRONT * (recul / 2)
    planche(m, Vector((dos.x, dos.y, sol + lz * plinthe)), Vector((dos.x, dos.y, sol + lz)), X, Y, lx / 2 - 0.004, (ly - recul) / 2, D["ARETE"])
    planche(m, Vector((dos.x, dos.y, sol)), Vector((dos.x, dos.y, sol + lz * plinthe)), X, Y, lx / 2 - 0.02, (ly - recul) / 2 - 0.02, D["ARETE"])
    return Vector((c.x, c.y, c.z)) + FRONT * (ly / 2 - recul), (lx, ly, lz), sol + lz * plinthe


def lustre(D, G, pieces, a):
    """Un lustre à bougies d'après `LUSTRE`."""
    L, fer = D["LUSTRE"], pieces["fer"]
    c, rayon, haut = rond(G.primitives[L["couronne"]])
    r = rayon - L["retrait"]
    cercle(fer, "z", (c.x, c.y, c.z), r, haut * 0.6, L["epais"], 28, "fer")
    for sens, travers in ((X, Y), (Y, X)):
        planche(fer, c - sens * r, c + sens * r, travers, HAUT, L["traverse"][0], L["traverse"][1], 0.002, "fer")
    tourne(fer, G.primitives[L["moyeu"]], ((0.0, 0.5), (0.3, 1.0), (0.7, 1.0), (1.0, 0.5)), 8, "fer")
    b, fin, long = rond(G.primitives[L["chaine"]])
    pied, faite = b.z - long / 2, b.z + long / 2
    nombre, grand, petit, segments = L["maillons"]
    chaine(fer, b.x, b.y, pied + grand + petit, faite - grand - petit, nombre, grand, petit, segments, "fer")
    epais, tirants = L["tirant"]
    for k in range(tirants):
        vers = autour(X, Y, math.radians(30) + 2 * math.pi * k / tirants)
        fil(fer, c + vers * r + HAUT * (haut * 0.2), Vector((b.x, b.y, pied + petit * 2)) + vers * (grand * 0.6), epais, 6, "fer")
    for rang in L["bougies"]:
        p, demi, long = rond(G.primitives[rang])
        bas, vers = p.z - long / 2, Vector((p.x - c.x, p.y - c.y, 0)).normalized()
        sommet = p.z + long / 2 - demi * 1.1
        bougie(fer, pieces["cire"], pieces[NOEUD_EMISSIF], Vector((p.x, p.y, bas + demi)), demi, demi * 0.8, sommet, L["bougie"], "fer")


def tablee(D, G, pieces, a):
    """Une grande tablée d'après `TABLEE`."""
    T, bois, fer, gres = D["TABLEE"], pieces[MAT], pieces["fer"], pieces["gres"]
    c, (lx, ly, lz) = pave(G.primitives[T["plateau"]])
    bordage(bois, c, X, Y, lx, ly, lz, T["madriers"], D, a)
    epais, large, devers = T["treteau"]
    for rang in T["treteaux"]:
        p, (px, py, pz) = pave(G.primitives[rang])
        for cote in COTES:
            planche(bois, p - HAUT * (pz / 2) + Y * (cote * py * 0.44), p + HAUT * (pz / 2 - 0.03) + Y * (cote * py * (0.44 - devers)), X, Y,
                    px * epais, py * large, D["ARETE"])
        for part, demi in ((0.46, 0.5), (-0.22, 0.42)):
            q = p + HAUT * (pz * part)
            planche(bois, q - Y * (py * demi), q + Y * (py * demi), X, HAUT, px * 0.3, 0.035, D["ARETE"])
    piece(bois, G.primitives[T["entretoise"]], D["ARETE"])
    for rang in T["bancs"]:
        b, (bx, by, bz) = pave(G.primitives[rang])
        bordage(bois, b, X, Y, bx, by, bz, {**T["madriers"], "planches": 2}, D, a)
        q = b - HAUT * (bz + 0.03)
        planche(bois, q - X * (bx * 0.4), q + X * (bx * 0.4), Y, HAUT, 0.016, 0.034, D["ARETE"])
    for rang in T["pieds"]:
        p, (px, py, pz) = pave(G.primitives[rang])
        profilee(bois, p - HAUT * (pz / 2), p + HAUT * (pz / 2), (px * 0.4, py / 2), ((0.0, 1.0, 1.0, 0.1), (0.35, 1.0, 0.62, 0.1), (1.0, 1.0, 0.86, 0.1)))
    for rang in T["chopes"]:
        pied, r, h = poterie(bois, G.primitives[rang], D["CHOPE"], 12, MAT)
        anse(bois, pied, r * 0.92, h, autour(X, Y, a.uniform(0, 2 * math.pi)), T["anse"], MAT)
        for part in T["cercles"]:
            cercle(fer, "z", (pied.x, pied.y, pied.z + h * part), r * (1.0 - part * 0.13), h * 0.09, 0.006, 12, "fer")
    pied, r, h = poterie(gres, G.primitives[T["pichet"]], D["PICHET"], 14, "gres")
    anse(gres, pied, r * 0.8, h, autour(X, Y, 0.7), T["anse"], "gres")
    poterie(gres, G.primitives[T["plat"]], D["PLAT"], 18, "gres")


def fond_de_planches(m, primitive, nombre, a):
    """Le fond d'un meuble, `nombre` planches debout dans la boîte `primitive`."""
    c, (lx, ly, lz) = pave(primitive)
    bornes = [c.x + lx * (part - 1 / 2) for part in geometrie.partage(a, nombre, 0.08)]
    for x0, x1 in zip(bornes, bornes[1:]):
        q = Vector(((x0 + x1) / 2, c.y, c.z))
        planche(m, q - HAUT * (lz / 2), q + HAUT * (lz / 2), X, Y, (x1 - x0) / 2, ly / 2, ly * 0.15)


def corniche(m, primitive, D):
    """La corniche d'un meuble dans la boîte `primitive`, en deux ressauts."""
    c, (lx, ly, lz) = pave(primitive)
    for bas, haut, recul in ((-0.5, 0.0, 0.02), (0.0, 0.5, 0.0)):
        planche(m, c + HAUT * (lz * bas), c + HAUT * (lz * haut), X, Y, lx / 2 - recul, ly / 2 - recul, lz * 0.12)


def vaisselier(D, G, pieces, a):
    """Un vaisselier d'après `VAISSELIER`."""
    V, bois, etain, gres, P = D["VAISSELIER"], pieces[MAT], pieces["etain"], pieces["gres"], D["PORTE"]
    face, (lx, ly, lz), bas = bas_de_meuble(bois, G.primitives[V["bas"]], V["plinthe"], D)
    tete = face.z + lz / 2
    partage = tete - lz * V["tiroir"]
    jour, demi = 0.012, lx / 4 - 0.02
    for cote in COTES:
        x = Vector((face.x + cote * lx / 4, face.y, 0))
        porte(bois, x + HAUT * ((partage + tete) / 2), X, demi, (tete - partage) / 2 - jour, P, 0.0, (etain, "etain"))
        porte(bois, x + HAUT * ((bas + partage) / 2), X, demi, (partage - bas) / 2 - jour, P, -cote, (etain, "etain"))
    piece(bois, G.primitives[V["dessus"]], D["ARETE"])
    for rang in V["joues"]:
        piece(bois, G.primitives[rang], D["ARETE"])
    fond_de_planches(bois, G.primitives[V["fond"]], V["planches"], a)
    for rang in V["tablettes"]:
        piece(bois, G.primitives[rang], D["ARETE"])
        c, (tx, ty, tz) = pave(G.primitives[rang])
        q = c + FRONT * (ty / 2 - 0.008) + HAUT * (tz / 2 + 0.05)
        planche(bois, q - X * (tx / 2), q + X * (tx / 2), Y, HAUT, 0.006, 0.01, 0.002)
    corniche(bois, G.primitives[V["corniche"]], D)
    axe = (FRONT * math.cos(V["devers"]) + HAUT * math.sin(V["devers"])).normalized()
    for rang in V["assiettes"]:
        c, r, _ = rond({**G.primitives[rang], "axis": "h"})
        epais = 0.024
        dos = c - axe * (epais / 2)
        tournee(etain, dos, dos + axe * epais, X, axe.cross(X), r, V["assiette"], 18, "etain")
    pied, r, h = poterie(gres, G.primitives[V["pichet"]], D["PICHET"], 14, "gres")
    anse(gres, pied, r * 0.8, h, X, 0.009, "gres")
    poterie(gres, G.primitives[V["jatte"]], D["JATTE"], 18, "gres")


def cuisine(D, G, pieces, a):
    """Une table de cuisine d'après `CUISINE`."""
    C, bois = D["CUISINE"], pieces[MAT]
    c, (lx, ly, lz) = pave(G.primitives[C["plateau"]])
    bordage(bois, c, X, Y, lx, ly, lz, C["madriers"], D, a)
    pieds = [pave(G.primitives[rang]) for rang in C["pieds"]]
    for p, (px, py, pz) in pieds:
        profilee(bois, p - HAUT * (pz / 2), p + HAUT * (pz / 2), (px / 2, py / 2), POTEAU)
    dessous = c.z - lz / 2 - 0.05
    xs, ys = (sorted({round(p[i], 6) for p, _ in pieds}) for i in (0, 1))
    for y in ys:
        planche(bois, Vector((xs[0], y, dessous)), Vector((xs[1], y, dessous)), Y, HAUT, 0.016, 0.045, D["ARETE"])
    for x in xs:
        planche(bois, Vector((x, ys[0], dessous)), Vector((x, ys[1], dessous)), X, HAUT, 0.016, 0.045, D["ARETE"])
    t, (tx, ty, tz) = pave(G.primitives[C["tablette"]])
    bordage(bois, t, X, Y, tx, ty, tz, C["madriers"], D, a)
    piece(bois, G.primitives[C["billot"]], 0.012)
    b, (_, _, bz) = pave(G.primitives[C["billot"]])
    h, (hx, hy, hz) = pave(G.primitives[C["hachoir"]])
    plan = Vector((h.x, h.y, b.z + bz / 2))
    gauche, droite = -hx / 2, hx * (C["lame"] - 0.5)
    contour = [plan + X * x + Y * y for x, y in ((gauche, -hy / 2), (droite, -hy / 2), (droite, hy * 0.2), (gauche, hy * 0.3))]
    decoupee(pieces["etain"], contour, HAUT, (0.001, 0.009), 0.002, "etain")
    fil(bois, plan + X * (droite - 0.01) + Y * (hy * 0.08) + HAUT * 0.012, plan + X * (hx / 2) + Y * (hy * 0.08) + HAUT * 0.014, 0.012, 8)
    poterie(pieces["gres"], G.primitives[C["jatte"]], D["JATTE"], 18, "gres")
    for rang in C["choux"]:
        poterie(pieces["chou"], G.primitives[rang], D["CHOU"], 9, "chou")
    pied, r, haut = poterie(pieces["osier"], G.primitives[C["panier"]], D["PANIER"], 14, "osier")
    for k in range(1, 5):
        tore(pieces["osier"], "z", pied + HAUT * (haut * 0.17 * k), r * (0.77 + 0.043 * k), 0.007, 14, 4, "osier")
    pied, r, haut = poterie(pieces["fer"], G.primitives[C["marmite"]], D["MARMITE"], 16, "fer")
    for cote in COTES:
        tore(pieces["fer"], "x", pied + X * (cote * r * 0.86) + HAUT * (haut * 0.82), 0.022, 0.005, 8, 4, "fer")


def ballot(m, primitive, B, mat):
    """Un ballot d'après `B` dans la boîte `primitive`, ses coins arrondis. Rend son centre, ses demi-côtés et son sol."""
    c, (lx, ly, lz) = pave(primitive)
    anneaux = []
    for h, large, coin in B["tour"]:
        dx, dy = lx / 2 * large, ly / 2 * large
        r = min(dx, dy) * coin
        q = c + HAUT * (lz * (h - 0.5))
        anneaux.append([q + Vector((sx * (dx - r) + r * math.cos(t), sy * (dy - r) + r * math.sin(t), 0))
                        for rang, (sx, sy) in enumerate(ANGLES)
                        for t in (math.pi / 2 * (rang + j / (B["par_coin"] - 1)) for j in range(B["par_coin"]))])
    coque(m, anneaux, mat)
    return c, (lx / 2, ly / 2, lz), c.z - lz / 2


def diable(D, G, pieces, a):
    """Un diable de débardeur d'après `DIABLE`."""
    B, bois, fer, corde = D["DIABLE"], pieces[MAT], pieces["fer"], pieces["corde"]
    for rang in B["brancards"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        profilee(bois, c - HAUT * (lz / 2), c + HAUT * (lz / 2), (lx / 2, ly / 2), B["poignee"])
    for rang in B["traverses"]:
        piece(bois, G.primitives[rang], D["ARETE"])
    b, (bx, by, bz) = pave(G.primitives[B["bavette"]])
    planche(fer, b - X * (bx / 2), b + X * (bx / 2), Y, HAUT, by / 2, bz / 4, 0.003, "fer")
    e, r, long = rond({**G.primitives[B["essieu"]], "axis": "h"})
    fil(fer, e - X * (long / 2), e + X * (long / 2), r * 0.8, 8, "fer")
    for rang in B["roues"]:
        p = G.primitives[rang]
        tourne(bois, p, B["roue"], 20, MAT)
        w, rayon, large = rond(p)
        cercle(fer, "x", (w.x, w.y, w.z), rayon * 0.95, large * 0.5, 0.008, 20, "fer")
    c, (dx, dy, haut), sol = ballot(pieces["jute"], G.primitives[B["ballot"]], B, "jute")
    for part in B["sangles"]:
        z, g = sol + haut * part, B["sangle"]
        ex, ey, r = dx * B["retrait"], dy * B["retrait"], min(dx, dy) * 0.3
        tour_de_sangle = [Vector((c.x + sx * (ex - r) + r * math.cos(t), c.y + sy * (ey - r) + r * math.sin(t), z))
                          for rang, (sx, sy) in enumerate(ANGLES) for t in (math.pi / 2 * (rang + j / 3) for j in range(4))]
        for p, q in zip(tour_de_sangle, tour_de_sangle[1:] + tour_de_sangle[:1]):
            fil(corde, p, q, g, 5, "corde")
    for cote in COTES:
        p = Vector((c.x + cote * dx * 0.45, c.y + FRONT.y * dy * B["retrait"], 0))
        fil(corde, p + HAUT * (sol + haut * 0.3), p + HAUT * (sol + haut * 0.7), B["sangle"], 5, "corde")


def cheville_de_ratelier(m, x, face, z, C):
    """Une cheville de râtelier d'après `C["cheville"]`, plantée à la hauteur `z` dans la face d'ordonnée `face`."""
    rayon, long = C["cheville"]
    q = Vector((x, face, z))
    fil(m, q - FRONT * 0.01, q + FRONT * long + HAUT * 0.012, rayon, 8)


def glene(m, primitive, C):
    """Une glène de cordage pendue dans le cylindre `primitive` : ses `C["tours"]` et son lien. Rend son centre et son rayon."""
    c, r, large = rond({**primitive, "axis": "h"})
    for part, decale in C["tours"]:
        tore(m, "y", (c.x, c.y + decale * large * 0.25, c.z), r * part, C["brin"], 18, 5, "corde")
    lien = c + HAUT * (r * 0.8)
    tournee(m, lien - HAUT * (r * 0.24), lien + HAUT * (r * 0.2), X, Y, large * 0.46, ((0.0, 0.6), (0.2, 1.0), (0.8, 1.0), (1.0, 0.6)), 8, "corde")
    return c, r


def crochets(D, G, pieces, a):
    """Un râtelier de crochets de débardeur d'après `CROCHETS`."""
    C, bois, fer, corde = D["CROCHETS"], pieces[MAT], pieces["fer"], pieces["corde"]
    piece(bois, G.primitives[C["planche"]], D["ARETE"])
    p, (_, epais, haut) = pave(G.primitives[C["planche"]])
    face = p.y + FRONT.y * epais / 2
    for rang in C["crochets"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        sol = c.z - lz / 2
        poignee = c + HAUT * (lz * 0.44)
        tournee(bois, poignee - X * (lx / 2), poignee + X * (lx / 2), Y, HAUT, C["poignee"], ((0.0, 0.7), (0.15, 1.0), (0.5, 0.85), (0.85, 1.0), (1.0, 0.7)), 8)
        chemin = lisse([Vector((c.x + lx / 2 * x, c.y, sol + lz * z)) for x, z in C["croc"]], 3)
        courbee(fer, chemin, Y, (C["fer"], C["fer"] * 0.35), 6, "fer")
        cheville_de_ratelier(bois, c.x + lx * 0.22, face, poignee.z - C["poignee"] - C["cheville"][0], C)
    c, r = glene(corde, G.primitives[C["glene"]], C)
    cheville_de_ratelier(bois, c.x, face, c.z + r * 0.66, C)
    c, (lx, ly, lz) = pave(G.primitives[C["sac"]])
    sol, (plis, pas) = c.z - lz / 2, C["plis"]
    froncee(pieces["jute"], [(Vector((c.x, c.y, sol + lz * h)), (lx / 2 * large, ly / 2 * large * 0.9), creux) for h, large, creux in C["sac_profil"][::-1]],
            plis, pas, a, "jute")
    cheville_de_ratelier(bois, c.x, face, sol + lz - 0.02, C)


def tableau(D, G, pieces, a):
    """Un tableau des équipes d'après `TABLEAU`."""
    T, bois, craie = D["TABLEAU"], pieces[MAT], pieces["craie"]
    c, (lx, ly, lz) = pave(G.primitives[T["cadre"]])
    bord = T["bord"]
    for cote in COTES:
        q = c + HAUT * (cote * (lz - bord) / 2)
        planche(bois, q - X * (lx / 2), q + X * (lx / 2), Y, HAUT, ly / 2, bord / 2, D["ARETE"])
        q = c + X * (cote * (lx - bord) / 2)
        planche(bois, q - HAUT * (lz / 2 - bord), q + HAUT * (lz / 2 - bord), X, Y, bord / 2, ly / 2, D["ARETE"])
    s, (sx, sy, sz) = pave(G.primitives[T["ardoise"]])
    planche(pieces["ardoise"], s - X * (sx / 2), s + X * (sx / 2), Y, HAUT, sy / 2, sz / 2, 0.003, "ardoise")
    face = s.y + FRONT.y * sy / 2
    demi, epais = T["trait"]

    def trait(p, q):
        """Un trait de craie de `p` à `q` (x, hauteur) sur l'ardoise."""
        p, q = (Vector((x, face + FRONT.y * epais * 0.3, z)) for x, z in (p, q))
        poutre(craie, p, q, 2 * demi, epais, Y, "craie")
    pied, gauche = s.z - sz / 2, s.x - sx / 2
    for part in T["lignes"]:
        trait((gauche + 0.05, pied + sz * part), (s.x + sx / 2 - 0.05, pied + sz * part))
    haut, ecart = T["baton"]
    for rang, groupes in zip(T["plaques"], T["batons"]):
        piece(bois, G.primitives[rang], D["ARETE"])
        c, (px, py, _) = pave(G.primitives[rang])
        fil(bois, c + FRONT * 0.004, c + FRONT * (py / 2 + 0.008), 0.01, 6)
        for k, nombre in enumerate(groupes):
            x0 = c.x + px / 2 + 0.12 + k * T["groupe"]
            for j in range(min(nombre, 4)):
                x = x0 + j * ecart + a.uniform(-0.004, 0.004)
                trait((x, c.z - haut / 2), (x + a.uniform(-0.006, 0.006), c.z + haut / 2))
            if nombre == 5:
                trait((x0 - 0.02, c.z - haut * 0.36), (x0 + 3 * ecart + 0.02, c.z + haut * 0.36))
    piece(bois, G.primitives[T["tablette"]], D["ARETE"])
    c, (lx, ly, lz) = pave(G.primitives[T["craie"]])
    for k in (0, 1):
        q = c + X * (lx * (0.28 - 0.56 * k)) - HAUT * (lz / 2 - 0.009)
        fil(craie, q - X * (lx * 0.2), q + X * (lx * 0.2) + Y * 0.01, 0.008, 6, "craie")


def casiers(D, G, pieces, a):
    """Des casiers à lettres d'après `CASIERS`."""
    C, bois, papier, P = D["CASIERS"], pieces[MAT], pieces["papier"], D["PORTE"]
    face, (lx, _, lz), bas = bas_de_meuble(bois, G.primitives[C["bas"]], C["plinthe"], D)
    tete, large = face.z + lz / 2, lx / C["portes"]
    for k in range(C["portes"]):
        q = Vector((face.x + large * (k - (C["portes"] - 1) / 2), face.y, (bas + tete) / 2))
        porte(bois, q, X, large / 2 - 0.012, (tete - bas) / 2 - 0.012, P, 1.0 if k < C["portes"] - 1 else -1.0, (pieces["fer"], "fer"))
    piece(bois, G.primitives[C["dessus"]], D["ARETE"])
    fond_de_planches(bois, G.primitives[C["fond"]], 7, a)
    corniche(bois, G.primitives[C["corniche"]], D)
    for rang in (*C["montants"], *C["tablettes"]):
        piece(bois, G.primitives[rang], 0.004)
    for rang in C["liasses"]:
        c, (px, py, pz) = pave(G.primitives[rang])
        z = c.z - pz / 2
        for k in range(C["feuilles"]):
            epais = pz / C["feuilles"] * a.uniform(0.55, 0.95)
            q = Vector((c.x + a.uniform(-0.012, 0.012), c.y + a.uniform(-0.01, 0.01), z + epais / 2))
            tourne_de = a.uniform(-0.08, 0.08)
            u, v = autour(X, Y, tourne_de), autour(Y, -X, tourne_de)
            planche(papier, q - u * (px * 0.42), q + u * (px * 0.42), v, HAUT, py * 0.42, epais / 2 - 0.0008, 0.002, "papier")
            z += epais
        s = Vector((c.x, c.y, z - 0.002))
        tournee(pieces["sceau"], s, s + HAUT * 0.006, X, Y, C["sceau"], ((0.0, 1.0), (0.6, 0.95), (1.0, 0.7)), 9, "sceau")


def guichet(D, G, pieces, a):
    """Un guichet de poste d'après `GUICHET`."""
    C, bois, fer, P = D["GUICHET"], pieces[MAT], pieces["fer"], D["PORTE"]
    face, (lx, _, lz), bas = bas_de_meuble(bois, G.primitives[C["bas"]], C["plinthe"], D)
    tete, large = face.z + lz / 2, lx / C["panneaux"]
    for k in range(C["panneaux"]):
        porte(bois, Vector((face.x + large * (k - (C["panneaux"] - 1) / 2), face.y, (bas + tete) / 2)), X, large / 2 - 0.012, (tete - bas) / 2 - 0.012, P)
    for rang in (C["dessus"], *C["montants"], C["linteau"], C["traverse"]):
        piece(bois, G.primitives[rang], D["ARETE"])

    def grille(rang, nombre):
        """Une grille de `nombre` barreaux et de ses lisses, ses croisées pommelées, dans la boîte `rang`."""
        c, (gx, _, gz) = pave(G.primitives[rang])
        for part in C["lisses"]:
            q = c + HAUT * (gz * (part - 0.5))
            planche(fer, q - X * (gx / 2), q + X * (gx / 2), Y, HAUT, 0.004, 0.011, 0.001, "fer")
        for k in range(nombre):
            q = c + X * (gx * ((k + 1) / (nombre + 1) - 0.5))
            fil(fer, q - HAUT * (gz / 2), q + HAUT * (gz / 2), C["barreau"], 6, "fer")
            r = C["pommeau"]
            tournee(fer, q - HAUT * r, q + HAUT * r, X, Y, r, ((0.0, 0.4), (0.3, 1.0), (0.7, 1.0), (1.0, 0.4)), 8, "fer")
    for rang in C["grilles"]:
        grille(rang, C["barreaux"])
    grille(C["haute"], C["barreaux"] - 1)
    poterie(pieces["laiton"], G.primitives[C["timbre"]], C["cloche"], 12, "laiton")
    c, (rx, ry, rz) = pave(G.primitives[C["registre"]])
    for part, retrait, mat in ((-0.42, 0.0, "cuir"), (0.42, 0.0, "cuir"), (0.0, 0.01, "papier")):
        q, demi = c + HAUT * (rz * part), rz * (0.08 if mat == "cuir" else 0.33)
        planche(pieces[mat], q - X * (rx / 2 - retrait), q + X * (rx / 2 - retrait), Y, HAUT, ry / 2 - retrait, demi, demi * 0.3, mat)
    q = c - X * (rx / 2 - 0.006)
    planche(pieces["cuir"], q - Y * (ry / 2 - 0.002), q + Y * (ry / 2 - 0.002), X, HAUT, 0.005, rz / 2 - 0.002, 0.002, "cuir")
    piece(pieces["papier"], G.primitives[C["lettre"]], 0.002, "papier")


def harnais(D, G, pieces, a):
    """Un harnais pendu à son râtelier d'après `HARNAIS`."""
    H, bois, fer, cuir = D["HARNAIS"], pieces[MAT], pieces["fer"], pieces["cuir"]
    piece(bois, G.primitives[H["planche"]], D["ARETE"])
    p, (_, epais, _) = pave(G.primitives[H["planche"]])
    face = p.y + FRONT.y * epais / 2
    c, r, large = rond({**G.primitives[H["collier"]], "axis": "h"})
    part, gros = H["bourrelet"]
    large, pointe = H["ovale"]

    def ovale(p):
        """Le point `p` du collier rond, resserré en largeur, davantage vers le haut."""
        return Vector((c.x + (p[0] - c.x) * (large - pointe * (p[2] - c.z) / r), p[1], p[2]))
    neufs = len(cuir.v)
    tore(cuir, "y", c, r * part, gros, 24, 8, "cuir")
    cuir.v[neufs:] = [tuple(ovale(p)) for p in cuir.v[neufs:]]
    epais, ouverture = H["attelle"]
    devant = c + FRONT * (gros * 0.75)
    for cote in COTES:
        arc = [ovale(devant + (HAUT * math.sin(t) + X * (cote * math.cos(t))) * (r * part + gros * 0.55))
               for t in (math.radians(ouverture * k / 5) for k in range(-5, 6))]
        courbee(fer, arc, Y, (epais, epais), 6, "fer")
        tournee(fer, arc[-1] - HAUT * H["boule"], arc[-1] + HAUT * H["boule"], X, Y, H["boule"], ((0.0, 0.4), (0.3, 1.0), (0.7, 1.0), (1.0, 0.4)), 8, "fer")
    cheville_de_ratelier(bois, c.x, face, c.z + r * part - gros - H["cheville"][0], H)
    b, (bx, _, bz) = pave(G.primitives[H["bride"]])
    tete, (du, dv) = b.z + bz / 2 - 0.02, H["laniere"]
    for large, bas in H["lanieres"]:
        demi, fond = bx / 2 * large - du, b.z - bz / 2 + bz * bas + 0.02
        points = lisse([Vector((b.x + x * demi, b.y, tete + (fond - tete) * z)) for x, z in
                        ((0.0, 0.0), (0.55, 0.05), (0.9, 0.3), (1.0, 0.6), (0.7, 0.9), (0.0, 1.0), (-0.7, 0.9), (-1.0, 0.6), (-0.9, 0.3), (-0.55, 0.05), (0.0, 0.0))], 2)
        for u, w in zip(points, points[1:]):
            sens = (w - u).normalized()
            planche(cuir, u - sens * du, w + sens * du, Y, sens.cross(Y), du, dv, 0.001, "cuir")
    large, hauteur = H["frontal"]
    q = Vector((b.x, b.y, tete - bz * (1 - hauteur) * 0.6))
    planche(cuir, q - X * (bx * 0.23), q + X * (bx * 0.23), Y, HAUT, du, dv * large, 0.001, "cuir")
    cheville_de_ratelier(bois, b.x, face, tete - 0.02, H)
    m, _, _ = rond({**G.primitives[H["mors"]], "axis": "h"})
    grand, petit = H["anneau"]
    tore(fer, "y", m, grand, petit, 14, 5, "fer")
    c, r = glene(pieces["corde"], G.primitives[H["glene"]], H)
    cheville_de_ratelier(bois, c.x, face, c.z + r * 0.66, H)


def jeu(D, G, pieces, a):
    """Une table de jeu d'après `JEU`."""
    J, bois, papier = D["JEU"], pieces[MAT], pieces["papier"]
    tourne(bois, G.primitives[J["plateau"]], J["bord"], 28, MAT)
    tourne(pieces["tapis"], G.primitives[J["tapis"]], J["bord"], 28, "tapis")
    tourne(bois, G.primitives[J["fut"]], J["tourne"], 14, MAT)
    for rang in J["patins"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        long, travers, l, t = (X, Y, lx, ly) if lx > ly else (Y, X, ly, lx)
        profilee(bois, c - long * (l / 2), c + long * (l / 2), (lz / 2, t / 2), J["patin"], MAT, HAUT, travers)
    poterie(pieces["verre"], G.primitives[J["bouteille"]], J["verre"], 12, "verre")
    poterie(pieces["cire"], G.primitives[J["bougie"]], J["cire"], 9, "cire")
    poterie(pieces[NOEUD_EMISSIF], G.primitives[J["flamme"]], J["feu"], 7, "flamme")
    demi_large, demi_long, epais = J["carte"]
    for rang in J["mains"]:
        c, (_, _, lz) = pave(G.primitives[rang])
        cap = math.atan2(-c.y, -c.x) + math.pi / 2
        for k in range(J["cartes"]):
            t = cap + J["eventail"] * (k - (J["cartes"] - 1) / 2)
            u, v = autour(X, Y, t), autour(Y, -X, t)
            q = c + HAUT * (epais * (2 * k + 1) - lz / 2) + u * (0.024 * (k - (J["cartes"] - 1) / 2))
            planche(papier, q - v * demi_long, q + v * demi_long, u, HAUT, demi_large, epais * 0.8, 0.0006, "papier")
    poterie(pieces["cuir"], G.primitives[J["cornet"]], J["cornet_profil"], 12, "cuir")
    c, (lx, _, lz) = pave(G.primitives[J["des"]])
    de = J["de"]
    for cote in COTES:
        q, t = c + X * (cote * lx * 0.25), a.uniform(0, 1.5)
        q = Vector((q.x, q.y, c.z - lz / 2 + de))
        planche(pieces["os"], q - HAUT * de, q + HAUT * de, autour(X, Y, t), autour(Y, -X, t), de, de, 0.002, "os")
    for rang in J["piles"]:
        c, r, haut = rond(G.primitives[rang])
        nombre = round(haut / 0.005)
        for k in range(nombre):
            q = Vector((c.x + a.uniform(-0.003, 0.003), c.y + a.uniform(-0.003, 0.003), c.z - haut / 2 + haut * k / nombre))
            fil(pieces["laiton"], q, q + HAUT * (haut / nombre * 0.86), r * 0.82, 10, "laiton")


BATIR = {"lustre-a-bougies": lustre, "grande-tablee": tablee, "vaisselier": vaisselier, "table-de-cuisine": cuisine,
         "diable-de-debardeur": diable, "crochets-de-debardeur": crochets, "tableau-des-equipes": tableau,
         "casiers-a-lettres": casiers, "guichet-de-poste": guichet, "harnais-au-mur": harnais, "table-de-jeu": jeu}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
