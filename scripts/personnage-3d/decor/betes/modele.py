"""Les bêtes de la rue, du marché et de l'arène (#7264) : un GLB par décor de `BETES`, chacune une `geometrie.bete` par
matériau, dans une boîte posée au sol sous l'ancre ; le corps de chacune est une peau soudée (`geometrie.souder`), sa
robe peinte aux sommets (`peindre`)."""
import math

import geometrie
from geometrie import FRONT, HAUT, X, adoucie, bete, courbee, fuselee, lisse, souder
from maille import Maille
from mathutils import Matrix, Vector, noise

BETES = {"chien": "CHIEN", "chat": "CHAT", "rat": "RAT", "cheval": "CHEVAL", "cheval-de-selle": "CHEVAL_DE_SELLE",
         "boeuf": "BOEUF", "vache": "VACHE", "cochon": "COCHON", "mouton": "MOUTON", "ours": "OURS", "poule": "POULE", "oie": "OIE"}


def lineaire(hexa):
    """La couleur sRVB `hexa` en composantes linéaires."""
    return Vector([((e := int(hexa[i:i + 2], 16) / 255) <= 0.04045 and e / 12.92 or ((e + 0.055) / 1.055) ** 2.4) for i in (1, 3, 5)])


def peindre(m, robe, demi):
    """Teinte les sommets de la peau `m` d'une bête de demi-côtés `demi` : le fond de la `robe`, ses `taches` posées dans
    l'ordre [(centre, rayons, couleur, bord)], leur contour rongé par un bruit, puis le poil moucheté de `grain`."""
    long, travers, haut = demi
    fond = lineaire(robe["fond"])
    for sommet in m.v:
        s = Vector(sommet)
        p = (s.x / long, abs(s.y) / travers, s.z / haut - 1)
        ronge = 0.3 * noise.noise(s * (2.6 / long)) + 0.17 * noise.noise(s * (7 / long)) + 0.07 * noise.noise(s * (19 / long))
        teinte = fond.copy()
        for centre, rayons, couleur, bord in robe["taches"]:
            d = sum(((a - b) / r) ** 2 for a, b, r in zip(p, centre, rayons)) ** 0.5 + ronge
            t = min(max((1 + bord - d) / (2 * bord), 0), 1)
            teinte = teinte.lerp(lineaire(couleur), t * t * (3 - 2 * t))
        m.teintes.append(tuple(teinte * (1 + robe["grain"] * noise.noise(s * (24 / long)))))


def friser(m, demi, boucle, serrage):
    """Gonfle la peau `m` en boucles hautes de `boucle` (part de `demi`), `serrage` par demi-longueur ; rend la part de lumière de chaque sommet, moindre au creux des boucles."""
    centre = Vector((0, 0, sum(p[2] for p in m.v) / len(m.v)))
    lumiere = []
    for i, sommet in enumerate(m.v):
        s = Vector(sommet)
        creux = noise.voronoi(s * (serrage / demi))[0][0]
        creux = min(creux, 0.8) / 0.8
        lumiere.append(1.08 - 0.5 * creux * creux)
        m.v[i] = tuple(s + (s - Vector((s.x * 0.9, 0, centre.z))).normalized() * (demi * boucle * (0.5 - creux * creux)))
    return lumiere


def poiler(m, demi, P, a):
    """Couvre la peau peinte `m` d'une bête de demi-côtés `demi` de mèches d'après `P`, une par sommet qu'elle n'écarte pas : couchées vers
    l'arrière et vers le bas, plus courtes sur la tête et au bas des pattes, la racine sombre et la pointe claire."""
    long, _, haut = demi
    normales = [Vector() for _ in m.v]
    for f in m.f:
        n = (Vector(m.v[f[1]]) - Vector(m.v[f[0]])).cross(Vector(m.v[f[2]]) - Vector(m.v[f[0]]))
        for i in f:
            normales[i] += n
    mat = m.materiaux[m.m[0]].name
    for i in range(len(normales)):
        s, n = Vector(m.v[i]), normales[i].normalized()
        ras = min(1.0, max(0.0, (s.x / long + 0.95) * 2.6), max(0.0, (s.z / haut) * 1.5))
        if a.random() > P["densite"] or ras < 0.12:
            continue
        tombe = Vector((0.75 + a.uniform(-0.35, 0.35), a.uniform(-0.35, 0.35), -0.6))
        couche = (tombe - n * tombe.dot(n)).normalized()
        l, g = P["long"] * a.uniform(0.6, 1.25) * (0.3 + 0.7 * ras), P["large"] * a.uniform(0.8, 1.3)
        travers = n.cross(couche)
        pied = s - n * 0.004
        base, teinte = len(m.v), Vector(m.teintes[i]) * a.uniform(0.72, 1.3)
        m.ajouter([pied + travers * g, pied - travers * g, pied + n * (g * 0.8) - couche * g * 0.4, s + couche * l + n * (l * P["leve"])],
                  [(0, 2, 3), (2, 1, 3), (1, 0, 3), (0, 1, 2)], mat)
        m.teintes += [tuple(teinte * 0.62)] * 2 + [tuple(teinte * 0.85), tuple(teinte * 1.3)]


def griffer(m, lieu, G, mat):
    """Les griffes d'après `G` : à chaque patte `pattes` (bout du pied, en parts de la bête), leur `nombre` en éventail."""
    for x, y, z in G["pattes"]:
        for cote in (-1, 1):
            for k in range(G["nombre"]):
                e = (k / (G["nombre"] - 1) - 0.5) * 2
                q = lieu((x, cote * y, z)) + FRONT * (e * G["ecart"]) + X * (abs(e) ** 2 * G["ecart"] * 0.5)
                bout = q - X * G["long"] - HAUT * (q.z - 0.004) + FRONT * (e * 0.008)
                fuselee(m, [q + X * 0.015, q - X * (G["long"] * 0.55) + HAUT * 0.006], [(G["gros"], G["gros"])] * 2, 6, mat, bout)


def enchainer(m, lieu, C, mat):
    """La chaîne d'après `C` : du point `depart` du collier au sol, puis le long de `sol` (m), ses maillons en croix."""
    chemin = lisse([lieu(C["depart"]), *(Vector(p) for p in C["sol"])], 24)
    reste, k = 0.0, 0
    for p, q in zip(chemin, chemin[1:]):
        reste += (q - p).length
        if reste < C["pas"]:
            continue
        reste, k = 0.0, k + 1
        t = (q - p).normalized()
        u, v = geometrie.normales(t)
        plat = u if k % 2 else v
        # Un maillon ovale : le fer suit sa ligne de milieu.
        ligne = [q + t * (C["grand"] * math.cos(s)) + plat * (C["grand"] * 0.62 * math.sin(s)) for s in (2 * math.pi * j / 10 for j in range(11))]
        courbee(m, ligne, t.cross(plat), (C["fer"], C["fer"]), 5, mat)


def modeler(m, mat, B, robe, fines, a):
    """Bâtit dans la maille `m`, d'un seul matériau `mat`, la pièce de ce nom de la bête `B`, peinte de sa `robe` si elle en a une."""
    long, travers, haut = B["demi"]
    lieu = lambda p: X * (p[0] * long) + FRONT * (p[1] * travers) + HAUT * ((p[2] + 1) * haut)
    pieces = {nom: (adoucie(stations), pointe) for nom, (stations, pointe) in B.get(mat, {}).get("pieces", {}).items()}
    if mat == "griffe":
        return griffer(m, lieu, B["griffe"], mat)
    if not robe:
        if mat == "collier" and "chaine" in B: enchainer(m, lieu, B["chaine"], mat)
        bete(m, lieu, long, {**B[mat], "cotes": 12, "pieces": pieces}, mat)
        # Le poil d'une crinière et d'une queue tombe : le fil de l'image suit la hauteur.
        if mat == "crins": m.uv = [[(m.v[i][2], m.v[i][0] + m.v[i][1]) for i in f] for f in m.f]
        return
    a_part = {nom: pieces.pop(nom) for nom in fines if nom in pieces}
    bete(m, lieu, long, {**B[mat], "cotes": 24, "pieces": pieces}, mat)
    souder(m, long * robe["maillon"])
    lumiere = friser(m, long, *robe["boucles"]) if "boucles" in robe else []
    bete(m, lieu, long, {**B[mat], "cotes": 12, "pieces": a_part}, mat)
    peindre(m, robe, B["demi"])
    m.teintes = [tuple(c * k for c in teinte) for teinte, k in zip(m.teintes, lumiere)] + m.teintes[len(lumiere):]
    if "meches" in robe: poiler(m, B["demi"], robe["meches"], a)


def batir(D, G, pieces, a):
    for mat, m in pieces.items():
        if G.id in BETES:
            modeler(m, mat, D[BETES[G.id]], D["ROBES"][G.id].get(mat), D["FINES"], a)
            continue
        for forme, robe, (x, front), cap, taille, couchee in D["TROUPEAUX"][G.id]:
            B, seule = D[forme], Maille(m.materiaux)
            modeler(seule, mat, B, robe.get(mat), D["FINES"], a)
            # Couchée, la bête repose sur son flanc, à demi enfoncée dans la boue.
            pose = Matrix.Translation(X * x + FRONT * front + HAUT * (0.62 * B["demi"][1] * taille if couchee else 0)) @ Matrix.Rotation(math.radians(cap), 4, "Z") \
                @ Matrix.Scale(taille, 4) @ (Matrix.Rotation(math.radians(-80), 4, "X") @ Matrix.Translation(-HAUT * B["demi"][2]) if couchee else Matrix.Identity(4))
            base = len(m.v)
            m.v += [tuple(pose @ Vector(p)) for p in seule.v]
            m.f += [[base + i for i in f] for f in seule.f]
            m.m += seule.m
            m.uv += seule.uv
            m.teintes += seule.teintes


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), batir)


def elements(D):
    return geometrie.elements(D, [*BETES, *D["TROUPEAUX"]], construire)
