"""Les boutiques (#7260) : un GLB par décor de `MATERIAUX`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le sommet qui en
sortirait. Chaque matériau est un nœud à son nom."""
import math

from mathutils import Vector

import geometrie
from geometrie import FRONT, HAUT, X, Y, autour, coque, courbee, decoupee, fil, lisse, pave, piece, planche, rond, tournee


def fiole(D, pieces, forme, mat, pied, r, haut, cotes=10):
    """Un récipient de `D["FIOLES"]` posé en `pied`, son bouchon s'il est de verre."""
    tournee(pieces[mat], pied, pied + HAUT * haut, X, Y, r, D["FIOLES"][forme], cotes, mat)
    if forme != "pot" and "liege" in pieces:
        col = pied + HAUT * (haut * 0.985)
        tournee(pieces["liege"], col, col + HAUT * 0.022, X, Y, r * 0.3, D["BOUCHON"], 6, "liege")


def alambic(D, G, pieces, a):
    """L'alambic d'après `ALAMBIC`."""
    A, P, bois, cuivre = D["ALAMBIC"], G.primitives, pieces["bois"], pieces["cuivre"]
    c, (lx, ly, lz) = pave(P[A["plateau"]])
    dessus = c.z + lz / 2
    piece(bois, P[A["plateau"]], D["ARETE"], "bois")
    k, (kx, ky, kz) = pave(P[A["caisson"]])
    for sx in (-1, 1):
        for sy in (-1, 1):
            pied = Vector((k.x + sx * (kx / 2 - 0.04), k.y + sy * (ky / 2 - 0.04), 0))
            planche(bois, pied, pied + HAUT * (kz + 0.005), X, Y, 0.04, 0.04, 0.008, "bois")
    planche(bois, k - X * (kx / 2) - HAUT * (kz * 0.3), k + X * (kx / 2) - HAUT * (kz * 0.3), Y, HAUT, ky / 2 - 0.02, 0.015, 0.004, "bois")
    for i, x in enumerate((-0.5, -0.28, -0.02, 0.24, 0.5)):
        fiole(D, pieces, "pot" if i % 2 else "flacon", "gres" if i % 2 else "vert", Vector((k.x + x, k.y, k.z - kz * 0.3 + 0.015)), 0.075, a.uniform(0.2, 0.26))
    f, r, long = rond(P[A["fourneau"]])
    bas = f - HAUT * (long / 2)
    tournee(pieces["brique"], bas, bas + HAUT * long, X, Y, r, A["fourneau_profil"], 18, "brique")
    gueule = Vector((f.x, f.y, f.z)) + FRONT * (r * 0.9)
    decoupee(pieces["braise"], [gueule + X * (0.07 * math.cos(math.pi * i / 8)) + HAUT * (0.075 * math.sin(math.pi * i / 8) - 0.03) for i in range(9)], Y, (-0.022, 0.0), 0.003, "braise")
    c1, r1, l1 = rond(P[A["cucurbite"]])
    tournee(cuivre, c1 - HAUT * (l1 / 2), c1 + HAUT * (l1 / 2), X, Y, r1, A["cucurbite_profil"], 20, "cuivre")
    c2, r2, l2 = rond(P[A["chapiteau"]])
    tournee(cuivre, c2 - HAUT * (l2 / 2), c2 + HAUT * (l2 / 2), X, Y, r2, A["chapiteau_profil"], 18, "cuivre")
    c3, r3, l3 = rond(P[A["matras"]])
    fiole(D, pieces, "matras", "vert", c3 - HAUT * (l3 / 2), r3, l3, 16)
    depart, bouche = c2 + X * (r2 * 0.6), c3 + HAUT * (l3 / 2 - 0.05)
    chemin = lisse([depart, depart + X * 0.12 + HAUT * 0.03, depart.lerp(bouche, 0.55) + HAUT * 0.06, bouche + HAUT * 0.09 - X * 0.05, bouche], 4)
    courbee(cuivre, chemin, Y, (A["col"] * 1.5, A["col"] * 0.7), 8, "cuivre")
    for forme, mat, x, y, rayon, haut in A["poses"]:
        fiole(D, pieces, forme, mat, Vector((c.x + x, c.y + y, dessus)), rayon, haut)


def meuble(D, G, pieces):
    """Le bois d'une étagère d'après sa fiche de `RAYONS`. Rend le centre, les côtés et le dessus de chaque tablette."""
    R, P, bois = D["RAYONS"][G.id], G.primitives, pieces["bois"]
    for rang in (*R["montants"], R["dos"], *R["tablettes"], R["corniche"], *([R["refend"]] if "refend" in R else [])):
        piece(bois, P[rang], D["ARETE"], "bois")
    return [(c, cotes, c.z + cotes[2] / 2) for c, cotes in (pave(P[rang]) for rang in R["tablettes"])]


def fioles(D, G, pieces, a):
    """L'étagère à fioles : un rang au fond, un rang devant."""
    for (c, (lx, ly, _), sol), rangs in zip(meuble(D, G, pieces), D["FLACONNAGE"]):
        for i, (forme, mat, r, haut, nombre) in enumerate(rangs):
            y = c.y - FRONT.y * ly * (0.22 if i == 0 and len(rangs) > 1 else 0.0 if len(rangs) == 1 else -0.24)
            for k in range(nombre):
                x = c.x + lx * 0.94 * ((k + 0.5) / nombre - 0.5) + a.uniform(-0.2, 0.2) * r
                fiole(D, pieces, forme, mat, Vector((x, y + a.uniform(-0.1, 0.1) * r, sol)), r * a.uniform(0.86, 1.0), haut * a.uniform(0.84, 1.0), 9)


def tissus(D, G, pieces, a):
    """L'étagère à tissus : des rouleaux en bout, des piles pliées."""
    E = D["ETOFFES"]
    for rang, (c, (lx, ly, _), sol) in enumerate(meuble(D, G, pieces)[:-1]):
        for cote in (-1, 1):
            milieu, large = c.x + cote * lx / 4, lx / 2 - 0.08
            if (rang + (cote > 0)) % 2 == 0:
                r = large / 8.6
                for ligne, nombre in ((0, 4), (1, 3)):
                    for k in range(nombre):
                        mat = E[(k * 2 + ligne + rang) % len(E)]
                        axe = Vector((milieu + (k - (nombre - 1) / 2) * 2.03 * r, c.y, sol + r + ligne * r * 1.75))
                        demi = Y * (ly * a.uniform(0.42, 0.47))
                        tournee(pieces[mat], axe - demi, axe + demi, X, HAUT, r, D["ROULEAU"], 12, mat)
            else:
                for pile in (-1, 1):
                    for k in range(5):
                        mat = E[(k + rang * 2 + (pile > 0) * 3) % len(E)]
                        q = Vector((milieu + pile * large / 4 + a.uniform(-0.012, 0.012), c.y + a.uniform(-0.01, 0.01), sol + 0.03 + 0.058 * k))
                        planche(pieces[mat], q - X * (large * 0.22), q + X * (large * 0.22), Y, HAUT, ly * 0.4, 0.028, 0.013, mat)


def masque(pieces, c, demi, haut, mat, coiffe, garni):
    """Un masque bombé de demi-côtés `demi` et `haut` autour de `c`, ses yeux creusés de nuit, sa `coiffe` de `garni`."""
    def rang(part, sortie):
        return [c + X * (demi * part * math.cos(t) * (1 - 0.22 * max(0.0, -math.sin(t)))) + HAUT * (haut * part * math.sin(t)) + FRONT * sortie for t in (2 * math.pi * k / 16 for k in range(16))]
    coque(pieces[mat], [rang(1.0, 0.0), rang(1.0, 0.014), rang(0.82, 0.05), rang(0.45, 0.074)], mat, c + FRONT * 0.08)
    noir = "nuit" if mat != "nuit" else "ivoire"
    for s in (-1, 1):
        o = c + X * (s * demi * 0.4) + HAUT * (haut * 0.16) + FRONT * 0.062
        decoupee(pieces[noir], [o + X * (demi * 0.2 * math.cos(t)) + HAUT * (haut * 0.075 * math.sin(t)) for t in (2 * math.pi * k / 8 for k in range(8))], FRONT, (-0.02, 0.014), 0.002, noir)
    o = c - HAUT * (haut * 0.46) + FRONT * 0.07
    decoupee(pieces["rouge" if mat != "rouge" else noir], [o + X * (demi * x) + HAUT * (haut * z) for x, z in ((-0.3, 0.02), (0.0, -0.05), (0.3, 0.02), (0.12, 0.07), (0.0, 0.045), (-0.12, 0.07))],
             FRONT, (-0.02, 0.012), 0.002, "rouge" if mat != "rouge" else noir)
    if coiffe != "bec":
        p = c + FRONT * 0.07
        coque(pieces[mat], [[p + X * (demi * x) + HAUT * (haut * z) for x, z in ((-0.13, -0.2), (0.13, -0.2), (0.05, 0.22), (-0.05, 0.22))]], mat, p + FRONT * 0.034 - HAUT * (haut * 0.16))
    if coiffe == "rayons":
        for k in range(9):
            d = autour(X, HAUT, math.pi * (0.08 + 0.84 * k / 8))
            t = d.cross(FRONT)
            p = c + X * (d.x * demi * 0.9) + HAUT * (d.z * haut * 0.9)
            decoupee(pieces[garni], [p + t * 0.018, p + d * 0.085, p - t * 0.018], FRONT, (0.002, 0.012), 0.002, garni)
    elif coiffe == "bec":
        p = c - HAUT * (haut * 0.05) + FRONT * 0.06
        coque(pieces[garni], [[p + X * (0.03 * math.cos(t)) + HAUT * (0.034 * math.sin(t)) for t in (2 * math.pi * k / 8 for k in range(8))][::-1]], garni, p + FRONT * 0.1 - HAUT * 0.09)
    elif coiffe == "cornes":
        for s in (-1, 1):
            p = c + X * (s * demi * 0.55) + HAUT * (haut * 0.8) + FRONT * 0.02
            courbee(pieces[garni], lisse([p, p + X * (s * 0.04) + HAUT * 0.03, p + X * (s * 0.055) + HAUT * 0.08, p + X * (s * 0.03) + HAUT * 0.12], 3), Y, (0.02, 0.004), 7, garni)


def masques(D, G, pieces, a):
    """Le panneau et ses masques d'après `MASQUES`."""
    N = D["PANNEAU"]
    c, (_, ly, _) = pave(G.primitives[N["panneau"]])
    piece(pieces["velours"], G.primitives[N["panneau"]], 0.004, "velours")
    for rang in N["cadre"]:
        piece(pieces["bois"], G.primitives[rang], 0.01, "bois")
    for x, z, demi, haut, mat, coiffe in D["MASQUES"]:
        masque(pieces, Vector((c.x + x, c.y, z)) + FRONT * (ly / 2), demi, haut, mat, coiffe, "or" if mat != "or" else "rouge")


def lovee(m, c, r, mat):
    """Une corde lovée, pendue autour de `c`, face au front."""
    for i, (dy, part) in enumerate(((0.0, 1.0), (0.022, 0.92), (0.022, 1.04), (0.044, 0.98))):
        o, n = c + FRONT * dy, 18
        chemin = [o + X * (r * part * math.cos(2 * math.pi * k / n + i)) + HAUT * (r * 1.25 * part * math.sin(2 * math.pi * k / n + i)) for k in range(n + 1)]
        courbee(m, chemin, Y, (0.012, 0.012), 6, mat)
    tournee(m, c + HAUT * (r * 0.95) + FRONT * 0.022, c + HAUT * (r * 1.5) + FRONT * 0.022, X, Y, 0.042, ((0.0, 0.8), (0.1, 1.0), (0.9, 1.0), (1.0, 0.8)), 9, mat)


def expedition(D, G, pieces, a):
    """Le présentoir d'après `EXPEDITION`."""
    E, P, bois, fer = D["EXPEDITION"], G.primitives, pieces["bois"], pieces["fer"]
    for rang in (*E["montants"], *E["barres"], *E["tablettes"]):
        piece(bois, P[rang], D["ARETE"], "bois")
    barre, (_, by, _) = pave(P[E["barres"][0]])
    face = barre.y + FRONT.y * (by / 2)
    for x in E["piolets"]:
        tete = Vector((barre.x + x, face + FRONT.y * 0.03, barre.z + 0.04))
        tournee(bois, tete - HAUT * 0.74, tete + HAUT * 0.03, X, Y, 0.017, ((0.0, 0.8), (0.03, 1.1), (0.5, 0.9), (1.0, 1.0)), 8, "bois")
        lame = [(-0.13, -0.035), (-0.05, 0.008), (0.03, 0.02), (0.09, 0.016), (0.1, -0.016), (0.03, -0.012), (-0.05, -0.014)]
        decoupee(fer, [tete + X * u + HAUT * w for u, w in lame], Y, (-0.012, 0.012), 0.004, "fer")
        fil(fer, tete - HAUT * 0.73, tete - HAUT * 0.8, 0.008, 6, "fer")
    for x, r in E["cordes"]:
        c = Vector((barre.x + x, face + FRONT.y * 0.03, barre.z - r * 1.2))
        fil(fer, Vector((c.x, face - FRONT.y * 0.01, barre.z + 0.015)), Vector((c.x, face + FRONT.y * 0.09, barre.z + 0.03)), 0.008, 6, "fer")
        lovee(pieces["corde"], c, r, "corde")
    c, (_, _, lz) = pave(P[E["tablettes"][0]])
    sol = c.z + lz / 2
    for x in E["lanternes"]:
        q = Vector((c.x + x, c.y, sol))
        tournee(pieces["laiton"], q, q + HAUT * 0.24, X, Y, 0.07, ((0.0, 1.0), (0.12, 1.0), (0.16, 0.7), (0.66, 0.7), (0.7, 1.0), (0.78, 0.9), (1.0, 0.2)), 8, "laiton")
    for x in E["bobines"]:
        q = Vector((c.x + x, c.y, sol))
        tournee(pieces["corde"], q, q + HAUT * 0.17, X, Y, 0.1, ((0.0, 0.94), (0.12, 1.0), (0.24, 0.94), (0.37, 1.0), (0.5, 0.94), (0.63, 1.0), (0.76, 0.94), (0.88, 1.0), (1.0, 0.94)), 14, "corde")
    for x in E["sacs"]:
        q = Vector((c.x + x, c.y, sol))
        tournee(pieces["cuir"], q, q + HAUT * 0.36, X, Y, 0.17, ((0.0, 0.8), (0.1, 1.0), (0.55, 0.96), (0.8, 0.7), (0.86, 0.5), (1.0, 0.62)), 12, "cuir")
        rouleau = q + HAUT * 0.4
        tournee(pieces["laine"], rouleau - X * 0.2, rouleau + X * 0.2, Y, HAUT, 0.062, D["ROULEAU"], 10, "laine")
    c, (_, ly, lz) = pave(P[E["tablettes"][1]])
    for i, x in enumerate(E["rouleaux"]):
        r = 0.125
        q = Vector((c.x + x, c.y, c.z + lz / 2 + r))
        mat = "laine" if i == 1 else "toile"
        tournee(pieces[mat], q - X * 0.27, q + X * 0.27, Y, HAUT, r, D["ROULEAU"], 14, mat)
        for s in (-1, 1):
            o = q + X * (s * 0.15)
            tournee(pieces["cuir"], o - X * 0.014, o + X * 0.014, Y, HAUT, r + 0.006, ((0.0, 1.0), (1.0, 1.0)), 14, "cuir")


def sacs(D, G, pieces, a):
    """La pile de sacs : un par cylindre de la recette, couché le long de son axe, le col au plus près du front."""
    S = D["SACS"]
    for i, primitive in enumerate(G.primitives):
        c, (lx, ly, lz) = pave(primitive)
        axe, travers = (X, Y) if primitive["axis"] == "x" else (Y, X)
        long, r = (lx, lz / 2) if primitive["axis"] == "x" else (ly, lz / 2)
        sens = axe * (1 if i % 2 else -1)
        depart, bosses = c - sens * (long / 2), [a.uniform(0.94, 1.04) for _ in range(S["cotes"])]
        rang = [[depart + sens * (long * t) + travers * (r * part * bosses[j] * math.cos(u)) + HAUT * (r * (S["aplati"] if part > 0.6 else 1.0) * part * math.sin(u) - r * (1 - S["aplati"]) * (1 if part > 0.6 else 0.8))
                 for j, u in enumerate(2 * math.pi * k / S["cotes"] for k in range(S["cotes"]))] for t, part in S["profil"]]
        coque(pieces["toile"], rang, "toile")
        t, part = S["lien"]
        col = depart + sens * (long * t) - HAUT * (r * (1 - S["aplati"]) * 0.8)
        tournee(pieces["corde"], col - sens * 0.014, col + sens * 0.014, travers, HAUT, r * part * 1.1, ((0.0, 0.9), (0.5, 1.05), (1.0, 0.9)), 10, "corde")


def poteau(D, G, pieces, a):
    """Le poteau d'après `POTEAU`."""
    I, P, bois = D["POTEAU"], G.primitives, pieces["bois"]
    piece(pieces["pierre"], P[I["de"]], 0.03, "pierre")
    for rang in (I["fut"], *I["chapeaux"]):
        piece(bois, P[rang], I["arete"], "bois")
    (x0, z0), (x1, z1), (du, dv) = I["aisselier"]
    for rang, axe in zip(I["chapeaux"], (X, Y)):
        c, (_, _, lz) = pave(P[rang])
        sous = c - HAUT * (lz / 2)
        for s in (-1, 1):
            geometrie.rampante(bois, sous + axe * (s * x0) - HAUT * z0, sous + axe * (s * x1) - HAUT * (z1 - 0.02), du, dv, I["arete"], "bois")


def chevalet(D, G, pieces, a):
    """Le chevalet de menu d'après `CHEVALET`, deux faces pareilles."""
    C, bois = D["CHEVALET"], pieces["bois"]
    du, dv = C["montant"]
    for dehors in (FRONT, -FRONT):
        lat = X if dehors == FRONT else -X
        pied, tete = (dehors * y + HAUT * z for y, z in (C["pied"], C["tete"]))
        pente = (tete - pied).normalized()
        n = lat.cross(pente) if lat.cross(pente).dot(dehors) > 0 else pente.cross(lat)
        lieu = lambda x, part, haut=0.0: pied.lerp(tete, part) + lat * x + n * (C["fond"] + haut)
        for x in (du - C["demi"], C["demi"] - du):
            planche(bois, pied + lat * x + HAUT * 0.01, tete + lat * x, lat, n, du, dv, D["ARETE"], "bois")
        for part in C["traverses"]:
            planche(bois, lieu(-C["demi"], part), lieu(C["demi"], part), pente, n, du, dv * 0.8, D["ARETE"], "bois")
        bas, haut = C["traverses"]
        planche(pieces["nuit"], lieu(0, bas, -C["fond"]), lieu(0, haut, -C["fond"]), lat, n, C["demi"] - du, C["fond"], 0.001, "nuit")
        for x, part, demi in C["craie"]:
            planche(pieces["ecru"], lieu(x - demi, part, 0.002), lieu(x + demi, part, 0.002), pente, n, 0.011, 0.003, 0.001, "ecru")
        x, part, r = C["plat"]
        tournee(pieces["ecru"], lieu(x, part), lieu(x, part, 0.016), lat, pente, r, ((0.0, 0.8), (0.7, 1.0), (1.0, 0.94)), 18, "ecru")
        x, part, r, demi = C["volaille"]
        tournee(pieces["croute"], lieu(x - demi, part, 0.03), lieu(x + demi, part, 0.03), pente, n, r, D["VOLAILLE"], 10, "croute")
        for x, part in C["pilons"]:
            tournee(pieces["croute"], lieu(x * 0.5, part - 0.06, 0.05), lieu(x, part, 0.035), *geometrie.normales((lieu(x, part) - lieu(x * 0.5, part - 0.06)).normalized()), 0.032, D["VOLAILLE"], 7, "croute")
        for mat, fruits in (("vert", C["choux"]), ("rouge", C["pommes"])):
            for x, part, r in fruits:
                tournee(pieces[mat], lieu(x, part, 0.01), lieu(x, part, 0.01 + r * 1.4), lat, pente, r, D["FRUIT"], 8, mat)


def livre(pieces, c, dos, travers, haut, mat):
    """Un livre de centre `c` : son dos à `-dos`, ses demi-côtés le long de `dos`, de `travers` et de `haut`, l'épaisseur."""
    plat = 1 - 0.004 / haut.length
    coupe = ((1, 1), (-1, 1), (-1, -1), (1, -1), (1, -plat), (-0.94, -plat), (-0.94, plat), (1, plat))
    pages = ((0.93, plat), (-0.94, plat), (-0.94, -plat), (0.93, -plat))
    for nom, contour, part in ((mat, coupe, 1.0), ("papier", pages, 0.95)):
        coque(pieces[nom], [[c + travers * (s * part) + dos * x + haut * z for x, z in contour] for s in (-1, 1)], nom)


def brin(m, depart, bout, large, mat):
    """Un brin de `depart` à `bout` : une tige, une feuille au ventre large de `large`, sa pointe."""
    axe = bout - depart
    n, b = geometrie.normales(axe.normalized())
    coque(m, [[depart + axe * t + n * (large * r), depart + axe * t + b * (large * r * 0.5), depart + axe * t - n * (large * r), depart + axe * t - b * (large * r * 0.5)]
              for t, r in ((0.0, 0.25), (0.35, 0.3), (0.62, 1.0))], mat, bout)


def eventaire(D, G, pieces, a):
    """L'éventaire d'après `EVENTAIRE` et sa fiche d'`EVENTAIRES`."""
    V, E, P, bois = D["EVENTAIRE"], D["EVENTAIRES"][G.id], G.primitives, pieces["bois"]
    for rang in (V["plateau"], *V["montants"], V["perche"], V["gradin"]):
        piece(bois, P[rang], D["ARETE"], "bois")
    k, (kx, ky, kz) = pave(P[V["pied"]])
    for sx in (-1, 1):
        for sy in (-1, 1):
            q = Vector((k.x + sx * (kx / 2 - 0.03), k.y + sy * (ky / 2 - 0.03), 0))
            planche(bois, q, q + HAUT * (kz + 0.005), X, Y, 0.028, 0.028, 0.006, "bois")
    d, (dx, _, dz) = pave(P[V["drap"]])
    coque(pieces["drap"], [geometrie.onde(d + HAUT * (dz * (0.5 - t)), X, FRONT, dx / 2, 0.008, V["creux"] * t, V["plis"], 0.3, 6, V["plis"], dz * 0.08 * t * -HAUT)
                           for t in (0.02, 0.5, 0.92)], "drap")
    bas, haut, perche = ((c, c.z + cotes[2] / 2) for c, cotes in (pave(P[V[rang]]) for rang in ("plateau", "gradin", "perche")))
    lieu = lambda sol, x, y: Vector((sol[0].x + x, sol[0].y, sol[1])) + FRONT * y
    couvertures = E.get("couvertures")
    for x0, x1 in E.get("rayons", ()):
        x = x0
        while x < x1 - 0.05:
            e, h = a.uniform(0.014, 0.027), a.uniform(0.095, 0.125)
            livre(pieces, lieu(haut, x + e, 0.01) + HAUT * h, -FRONT * a.uniform(0.07, 0.085), HAUT * h, X * e, a.choice(couvertures))
            x += 2 * e + 0.002
    for x, y, nombre in E.get("piles", ()):
        q = lieu(bas, x, y)
        for _ in range(nombre):
            e, u = a.uniform(0.015, 0.027), autour(X, Y, a.uniform(-0.3, 0.3))
            livre(pieces, q + HAUT * e, u * a.uniform(0.075, 0.09), HAUT.cross(u) * a.uniform(0.1, 0.12), HAUT * e, a.choice(couvertures))
            q = q + HAUT * (2 * e + 0.001)
    for x, y in E.get("ouverts", ()):
        q = lieu(bas, x, y) + HAUT * 0.012
        planche(pieces["brun"], q - X * 0.15, q + X * 0.15, Y, HAUT, 0.1, 0.006, 0.002, "brun")
        for s in (-1, 1):
            coque(pieces["papier"], [[q + X * (s * u) + Y * v + HAUT * w for u, w in ((0.0, 0.004), (0.14, 0.004), (0.14, 0.014), (0.08, 0.03), (0.03, 0.034), (0.0, 0.02))] for v in (-0.092, 0.092)], "papier")
    for x, y in E.get("plumes", ()):
        q = lieu(bas, x, y)
        fiole(D, pieces, "pot", "gres", q, 0.036, 0.06)
        for t in (-0.5, 0.35):
            brin(pieces["plume"], q + HAUT * 0.04, q + HAUT * 0.26 + X * (0.12 * t) - FRONT * 0.03, 0.018, "plume")
    B = V["botte"]
    for x, mat in E.get("bottes", ()):
        tete = Vector((perche[0].x + x, perche[0].y, perche[1] - 0.03))
        noeud = tete - HAUT * a.uniform(1.0, 1.6) * B["corde"]
        fil(pieces["corde"], tete, noeud, 0.004, 4, "corde")
        tournee(pieces["corde"], noeud - HAUT * 0.026, noeud - HAUT * 0.01, X, Y, 0.017, ((0.0, 0.9), (0.5, 1.1), (1.0, 0.9)), 6, "corde")
        for i in range(B["brins"]):
            t, long = 2.4 * i, a.uniform(*B["long"])
            brin(pieces[mat], noeud + autour(X, Y, t) * 0.008, noeud - HAUT * long + autour(X, Y * 0.7, t) * (long * B["ouvert"] * a.uniform(0.3, 1.0)), B["large"], mat)
    for x, y, mat in E.get("touffes", ()):
        for i in range(12):
            q = lieu(bas, x + a.uniform(-0.05, 0.05), y + a.uniform(-0.03, 0.03)) + HAUT * a.uniform(0.012, 0.045)
            u = autour(X, FRONT, a.uniform(0.6, 1.5)) * a.uniform(0.09, 0.12)
            brin(pieces[mat], q - u, q + u, B["large"] * 0.9, mat)
        q = lieu(bas, x, y - 0.03) + HAUT * 0.03
        tournee(pieces["corde"], q - FRONT * 0.012, q + FRONT * 0.012, X, HAUT, 0.036, ((0.0, 0.95), (1.0, 0.95)), 8, "corde")
    M = V["amulette"]
    for x, mat in E.get("amulettes", ()):
        tete = Vector((perche[0].x + x, perche[0].y, perche[1] - 0.03))
        c, r = tete - HAUT * a.uniform(*M["corde"]), M["rayon"] * a.uniform(0.75, 1.0)
        fil(pieces["corde"], tete, c, 0.003, 4, "corde")
        pans = a.choice((3, 5, 12))
        contour = [c - HAUT * r + autour(X, HAUT, math.pi / 2 + math.pi * i / pans) * (r if pans == 12 or i % 2 == 0 else r * 0.5) for i in range(2 * pans)]
        decoupee(pieces[mat], contour, FRONT, (-0.005, 0.005), 0.002, mat)
    demi, long, creux = V["feuillet"]
    for x in E.get("feuillets", ()):
        q, h = Vector((perche[0].x + x, perche[0].y, perche[1] - 0.045)) + FRONT * 0.012, long * a.uniform(0.8, 1.0)
        coque(pieces["papier"], [[q + X * (demi * u) - HAUT * (h * s) + FRONT * (creux * 3 * s * s + e) for u, e in ((-1, 0.0), (1, 0.0), (1, 0.002), (-1, 0.002))] for s in (0.0, 0.5, 1.0)], "papier")
        for s, part in ((0.18, 0.55), (0.45, 0.75), (0.6, 0.75), (0.75, 0.6)):
            planche(pieces["brun"], q + X * (-demi * part) - HAUT * (h * s) + FRONT * (creux * 3 * s * s + 0.003), q + X * (demi * part) - HAUT * (h * s) + FRONT * (creux * 3 * s * s + 0.003), HAUT, FRONT, 0.02 if s < 0.2 else 0.006, 0.002, 0.0005, "brun")
    for x, y, r, h in E.get("cierges", ()):
        q = lieu(haut if y < 0 else bas, x, 0.0 if y < 0 else y)
        tournee(pieces["cire"], q, q + HAUT * h, X, Y, r, ((0.0, 1.25), (0.06, 1.0), (0.9, 0.95), (1.0, 0.7)), 9, "cire")
        fil(pieces["corde"], q + HAUT * (h - 0.004), q + HAUT * (h + 0.016), 0.003, 4, "corde")
    for x, y, r in E.get("boules", ()):
        q = lieu(bas, x, y)
        tournee(pieces["or"], q, q + HAUT * (r * 0.5), X, Y, r * 0.8, ((0.0, 1.0), (0.3, 0.7), (0.7, 0.6), (1.0, 0.85)), 12, "or")
        c = q + HAUT * (r * 1.3)
        tournee(pieces["vert"], c - HAUT * r, c + HAUT * r, X, Y, r, tuple(((1 - math.cos(math.pi * i / 8)) / 2, max(0.05, math.sin(math.pi * i / 8))) for i in range(9)), 14, "vert")
    for sol, rang in ((bas, "fioles"), (haut, "fioles_hautes")):
        for forme, mat, x, y, r, h in E.get(rang, ()):
            fiole(D, pieces, forme, mat, lieu(sol, x, y), r, h)


BATIR = {**dict.fromkeys(("eventaire-de-livres", "eventaire-d-herbes", "eventaire-de-curiosites"), eventaire), "chevalet-de-menu": chevalet, "poteau-de-halle": poteau, "alambic": alambic, "etagere-a-fioles": fioles, "etagere-a-tissus": tissus, "mur-de-masques": masques, "presentoir-d-expedition": expedition, "pile-de-sacs": sacs}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, BATIR, construire)
