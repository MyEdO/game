"""Les vestiges (#7460) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`) et où `Gabarit.rentrer` ramène le sommet qui en sortirait. Un
relief gravé est un pavé chanfreiné posé sur la face qui le porte (`relief`) ; un glyphe, une case de ces reliefs dans son
listel. Chaque pièce est une coque close, chaque matériau du décor un nœud à son nom. L'aléa est semé des codes de
caractères de l'id du décor : deux constructions rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (ANGLES, COTES, FRONT, HAUT, X, Y, barre, bosselee, bossue, cap, coque, decoupee, feuille,
                       lisse, moellon, octogone, pave, profile, tournee)

DECORS = ("stele-glyphee", "pilier-glyphe", "serpent-de-pierre", "pierre-runique", "tour-en-ruine")
PIERRE = "pierre"


def relief(m, centre, n, u, du, dv, saillie, chanfrein, mat):
    """Un pavé posé sur la face de normale `n` en `centre`, de demi-côtés `du` sur `u` et `dv` en travers, qui y entre et en
    sort de `saillie`, sa face réduite de `chanfrein`."""
    v = n.cross(u)
    coque(m, [[centre + n * s + u * (x * (du - r)) + v * (y * (dv - r)) for x, y in ANGLES]
              for s, r in ((-saillie, 0.0), (saillie, chanfrein))], mat)


def glyphes(m, D, bas, u, n, demi_large, haut, colonnes, rangees, saillie, a, mat):
    """Un damier de `colonnes` par `rangees` glyphes de `GLYPHES`, tirés, sur la face de normale `n`, du milieu `bas` de son
    bord bas, sur `demi_large` de part et d'autre le long de `u` et `haut` de haut, chacun dans son listel (`CADRE`)."""
    listel, case = D["CADRE"]
    v = n.cross(u)
    du, dv = demi_large / colonnes, haut / rangees / 2
    for i in range(rangees):
        for j in range(colonnes):
            c = bas + u * (du * (2 * j + 1 - colonnes)) + HAUT * (dv * (2 * i + 1))
            ex, ey = du * case, dv * case
            for cote in COTES:
                relief(m, c + u * (cote * ex * (1 - listel)), n, u, ex * listel, ey, saillie * 0.7, 0.0, mat)
                relief(m, c + v * (cote * ey * (1 - listel)), n, u, ex * (1 - 2 * listel), ey * listel, saillie * 0.7, 0.0, mat)
            for x, y, rx, ry, part in a.choice(D["GLYPHES"]):
                fx, fy = ex * (1 - 2 * listel), ey * (1 - 2 * listel)
                relief(m, c + u * (x * fx) + v * (y * fy), n, u, rx * fx, ry * fy, saillie * part, min(rx * fx, ry * fy) * D["CHANFREIN"], mat)


def stele(D, G, pieces, a):
    """Une stèle d'après `STELE` : emmarchement, dalle couronnée, damier de glyphes, panneau du disque solaire."""
    S, m, vif = D["STELE"], pieces[PIERRE], pieces["glyphe"]
    profile(m, G.primitives[S["marches"]], "h", S["degres"], PIERRE)
    dalle = G.primitives[S["dalle"]]
    c, (lx, ly, lz) = pave(dalle)
    profile(m, dalle, "h", S["corps"], PIERRE)
    colonnes, rangees, h0, h1, large = S["damier"]
    face = Vector((c.x, c.y, c.z - lz / 2)) + FRONT * (ly / 2 * S["front"])
    for dehors in (FRONT, -FRONT):
        pied = Vector((c.x, c.y, c.z - lz / 2 + lz * h0)) + dehors * (ly / 2 * S["front"])
        glyphes(m, D, pied, HAUT.cross(dehors), dehors, lx / 2 * large, lz * (h1 - h0), colonnes, rangees, S["saillie"], a, PIERRE)
    p, (px, _, pz) = pave(G.primitives[S["panneau"]])
    milieu = Vector((p.x, face.y, p.z))
    u = HAUT.cross(FRONT)
    relief(vif, milieu, FRONT, u, px / 2 * S["plaque"], pz / 2 * S["plaque"], S["saillie"], S["saillie"] / 2, "glyphe")
    part, cotes, rayons, large, portee = S["disque"]
    r = pz / 2 * part
    tournee(vif, milieu, milieu + FRONT * (S["saillie"] * 2.2), u, HAUT, r * 0.62, ((0.0, 1.0), (0.8, 1.0), (1.0, 0.8)), cotes, "glyphe")
    for k in range(rayons):
        t = 2 * math.pi * k / rayons
        d = u * math.cos(t) + HAUT * math.sin(t)
        relief(vif, milieu + d * (r * (0.72 + portee) / 2), FRONT, d, r * (portee - 0.72) / 2, r * large, S["saillie"] * 1.7, 0.0, "glyphe")


def pilier(D, G, pieces, a):
    """Un pilier d'après `PILIER` : base, fût, tête cassée en biais, glyphes sur ses quatre faces."""
    P, m = D["PILIER"], pieces[PIERRE]
    _, pied = profile(m, G.primitives[P["base"]], "h", P["degres"], PIERRE)
    c, (lx, _, lz) = pave(G.primitives[P["fut"]])
    t, (_, _, haut) = pave(G.primitives[P["tete"]])
    demi = lx / 2 * P["cote"]
    epaule = c.z + lz / 2
    bas, tete = (octogone(Vector((c.x, c.y, z)), X, Y, demi, demi, demi * P["chanfrein"]) for z in (pied.z, epaule))
    cassee = [p + HAUT * (haut * (1 - (p.x - c.x + demi) / (2 * demi)) + haut * a.uniform(*P["eclat"])) for p in tete]
    cassee = [Vector((p.x, p.y, max(p.z, epaule + haut * 0.05))) for p in cassee]
    coque(m, [bas, tete, cassee], PIERRE, sum(cassee, Vector()) / len(cassee) - HAUT * (haut * 0.15))
    colonnes, rangees, h0, h1, large = P["damier"]
    for n in (X, Y, -X, -Y):
        glyphes(m, D, Vector((c.x, c.y, pied.z + lz * h0)) + n * demi, HAUT.cross(n), n, demi * large, lz * (h1 - h0), colonnes, rangees,
                P["saillie"], a, PIERRE)


def gueule(m, c, demi, sections, mat):
    """Un volume le long du front dans la boîte de centre `c` et de demi-côtés `demi`, d'après `sections`."""
    dx, dy, dz = demi
    barre(m, [(c + FRONT * (dy * y) + HAUT * (dz * (bas + haut) / 2), dx * part, dz * (haut - bas) / 2, dz * chanfrein)
              for y, part, bas, haut, chanfrein in sections], HAUT.cross(FRONT), HAUT, mat)


def serpent(D, G, pieces, a):
    """Un serpent à plumes d'après `SERPENT` : socle, cou, mâchoire et dents, crâne et crocs, yeux, crête."""
    S, m = D["SERPENT"], pieces[PIERRE]
    profile(m, G.primitives[S["socle"]], "h", S["degres"], PIERRE)
    c, (lx, ly, lz) = pave(G.primitives[S["cou"]])
    barre(m, [(Vector((c.x, c.y, c.z + lz * (h - 0.5))) + FRONT * (ly / 2 * y), lx / 2 * px, ly / 2 * py, lx / 2 * chanfrein)
              for h, y, px, py, chanfrein in S["cou_forme"]], X, Y, PIERRE)
    boites = {}
    for nom in ("machoire", "crane"):
        b, cotes = pave(G.primitives[S[nom]])
        boites[nom] = (b, tuple(e / 2 for e in cotes))
        gueule(m, *boites[nom], S[nom + "_forme"], PIERRE)
    b, (bx, by, bz) = boites["machoire"]
    k, (kx, ky, kz) = boites["crane"]
    o, (ox, oy, oz) = pave(G.primitives[S["gueule"]])
    fond = Vector((b.x, o.y, (b.z + k.z) / 2))
    barre(pieces["ombre"], [(fond + FRONT * (oy / 2 * y), ox / 2 * 0.9, (k.z - b.z) / 2, oz * 0.1) for y in (-1.0, 0.7)], HAUT.cross(FRONT), HAUT,
          "ombre")
    nombre, demi, haut, (y0, y1), ecart = S["dents"]
    for cote in COTES:
        for i in range(nombre):
            t = i / (nombre - 1)
            place = X * (cote * bx * ecart * (1 - 0.25 * t)) + FRONT * (by * (y0 + (y1 - y0) * t))
            croc(m, b + place + HAUT * (bz * 0.5), HAUT, bx * demi, bx * haut)
            croc(m, k + place - HAUT * (kz * 0.72), -HAUT, bx * demi, bx * haut)
        y, x, demi_croc, long = S["crocs"]
        croc(m, k + X * (cote * kx * x) + FRONT * (ky * y) - HAUT * (kz * 0.60), (-HAUT - FRONT * 0.15).normalized(), kx * demi_croc, kx * long)
        y, z, part, pans = S["oeil"]
        dehors = X * cote
        oeil = k + FRONT * (ky * y) + HAUT * (kz * z) + dehors * (kx * 0.94)
        for mat, r, saillie in ((PIERRE, 1.35, 0.05), ("or", 1.0, 0.085)):
            tournee(pieces[mat], oeil - dehors * (kx * 0.1), oeil + dehors * (kx * saillie), *geometrie.normales(dehors), kz * part * r,
                    ((0.0, 1.0), (0.7, 1.0), (1.0, 0.72)), pans, mat)
        (ya, za), (yb, zb), large, epais = S["arcade"]
        pa, pb = (k + FRONT * (ky * y) + HAUT * (kz * z) + dehors * (kx * 0.93) for y, z in ((ya, za), (yb, zb)))
        geometrie.rampante(m, pa, pb, kx * large, kz * epais, kz * epais * 0.4, PIERRE)
        y, x, r = S["narine"]
        n = k + FRONT * (ky * y) + X * (cote * kx * x) + HAUT * (kz * 0.80)
        tournee(m, n - HAUT * (kz * 0.2), n + HAUT * (kz * 0.18), X, Y, kx * r, ((0.0, 1.2), (0.6, 1.0), (1.0, 0.5)), 8, PIERRE)
    q, (qx, _, qz) = pave(G.primitives[S["crete"]])
    nombre, ouverture, (long, court), large, epais = S["plumes"]
    pied = Vector((k.x, q.y, k.z))
    arriere = (HAUT - FRONT * S["penche"]).normalized()
    for i in range(nombre):
        s = 2 * i / (nombre - 1) - 1
        t = math.radians(ouverture / 2 * s)
        d = (arriere * math.cos(t) + X * math.sin(t)).normalized()
        travers = (X * math.cos(t) - arriere * math.sin(t)).normalized()
        taille = (q.z + qz / 2 - k.z) * 1.05 * (long + (court - long) * abs(s))
        feuille(pieces["plume"], pied, d, travers, taille, S["lame"], qz * large, qz * epais * (1 + (i % 2) * 0.8), "plume")


def croc(m, pied, d, demi, long):
    """Une dent en pointe de `long` depuis `pied`, vers `d` unitaire, de demi-côté `demi`."""
    u, v = geometrie.normales(d)
    coque(m, [[pied + u * (x * demi) + v * (y * demi) for x, y in ANGLES]], PIERRE, pied + d * long)


def runique(D, G, pieces, a):
    """Une pierre runique d'après `RUNIQUE` : pierre levée, ruban et ses runes, croix, calage."""
    R, m, rune = D["RUNIQUE"], pieces[PIERRE], pieces["rune"]
    c, (lx, ly, lz) = pave(G.primitives[R["pierre"]])
    t, (_, _, tz) = pave(G.primitives[R["tete"]])
    pied, haut = c.z - lz / 2, t.z + tz / 2 - (c.z - lz / 2)

    def point(x, z, y=0.0):
        return Vector((c.x + lx / 2 * x, c.y, pied + haut * z)) + FRONT * y
    contour = [point(x * (1 - a.uniform(*R["grain"])), z) for x, z in reversed(R["contour"])]
    face = ly / 2 * R["front"]
    decoupee(m, contour, -FRONT, (-face, face), R["arete"], PIERRE)
    chemin, large, epais, pas = R["ruban"]
    axe = lisse([point(x, z, face) for x, z in chemin], pas)
    large *= lx / 2
    dernier = len(axe) - 1
    stations = []
    for i, p in enumerate(axe):
        fil = (axe[min(i + 1, dernier)] - axe[max(i - 1, 0)]).normalized()
        n = fil.cross(FRONT)
        part = 1.0 if i < dernier else 0.4
        stations.append([p + n * (x * large * part) + FRONT * (y * epais) for x, y in ANGLES])
    coque(m, stations, PIERRE)
    long, bout = R["tete_du_ruban"]
    fil = (axe[-1] - axe[-2]).normalized()
    n = fil.cross(FRONT)
    coque(m, [[axe[-1] + fil * (large * long * s) + n * (x * large * bout * w) + FRONT * (y * epais * 1.4) for x, y in ANGLES]
              for s, w in ((-0.2, 0.5), (0.4, 1.0), (1.0, 0.35))], PIERRE)
    nombre, demi, trait = R["runes"]
    for k in range(nombre):
        i = 1 + round((dernier - 3) * k / (nombre - 1))
        fil = (axe[i + 1] - axe[i - 1]).normalized()
        n = fil.cross(FRONT)
        h = large * demi
        for x0, z0, x1, z1 in R["signes"][a.randrange(len(R["signes"]))]:
            p0, p1 = (axe[i] + fil * (x * h) + n * (z * h) + FRONT * epais for x, z in ((x0, z0), (x1, z1)))
            d = (p1 - p0).normalized()
            relief(rune, (p0 + p1) / 2, FRONT, d, (p1 - p0).length / 2, h * trait, epais * 0.6, 0.0, "rune")
    x, z, branche, demi = R["croix"]
    milieu = point(x, z, face)
    for d, w in ((X, HAUT), (HAUT, X)):
        for cote in COTES:
            b, e = lx / 2 * branche, lx / 2 * demi
            pattee = [milieu + w * (-e * 0.6), milieu + d * (cote * b) - w * (e * 1.6), milieu + d * (cote * b) + w * (e * 1.6), milieu + w * (e * 0.6)]
            n = (pattee[1] - pattee[0]).cross(pattee[2] - pattee[1])
            if n.dot(FRONT) < 0:
                pattee.reverse()
            coque(rune, [[p + FRONT * s for p in pattee] for s in (-epais, epais)], "rune")
    tournee(rune, milieu - FRONT * epais, milieu + FRONT * (epais * 1.4), X, HAUT, lx / 2 * demi * 1.4, geometrie.CYLINDRE, R["pans"], "rune")
    for x, y, r in R["calage"]:
        base = Vector((c.x + lx / 2 * x, c.y, pied)) + FRONT * (ly / 2 * y)
        r *= lx / 2
        bossue(m, base, base + HAUT * r, bosselee(a, X, Y, R["caillou"]["cotes"], R["caillou"]["bosse"]), r, R["caillou"]["profil"],
               PIERRE, base + HAUT * r)


def interpolee(table, x):
    """La valeur en `x` de la `table` [(abscisse, valeur)], croissante, sur ses segments."""
    i = max(i for i, (x0, _) in enumerate(table[:-1]) if x0 <= x or i == 0)
    (x0, v0), (x1, v1) = table[i:i + 2]
    return v0 + (v1 - v0) * (x - x0) / (x1 - x0)


def tour(D, G, pieces, a):
    """Une tour ronde en ruine d'après `RUINE` : mur percé de ses meurtrières, pierres en saillie, crête rompue, éboulis."""
    R, m = D["RUINE"], pieces[PIERRE]
    crete = lambda azimut: interpolee(R["crete"], azimut % 360)
    dehors = lambda z: interpolee(R["dehors"], z)
    au_mur = lambda azimut, z, saillie=0.0: cap(azimut) * (dehors(z) + saillie) + HAUT * z
    perce = lambda azimut, z, marge=0.0: next((f for f in R["fentes"] if abs((azimut - f[0] + 180) % 360 - 180) * math.pi / 180 * dehors(f[1]) < f[2] + marge and abs(z - f[1]) < f[3] + marge), None)

    def pan(azimuts, bas=None, haut=None):
        """Le mur par ses sections aux `azimuts`, de `bas` à `haut` : du fond et jusqu'à la crête s'ils manquent."""
        sections = []
        for azimut in azimuts:
            sommet = haut or crete(azimut)
            dedans = dehors(crete(azimut)) - R["mur"]
            hauteurs = [bas] if bas else [z for z, _ in R["dehors"][:-1]]
            sections.append([*(au_mur(azimut, z) for z in (*hauteurs, sommet)), cap(azimut) * dedans + HAUT * sommet, cap(azimut) * dedans + HAUT * hauteurs[0]])
        coque(m, sections, PIERRE)

    jours = sorted((azimut - demi, azimut + demi, z - dv, z + dv) for azimut, z, du, dv in R["fentes"] for demi in (math.degrees(du / dehors(z)),))
    for (_, fin, _, _), (debut, *_) in zip(jours, [*jours[1:], (jours[0][0] + 360,)]):
        pan([fin, *(360 * k / R["pans"] for k in range(2 * R["pans"]) if fin + 1 < 360 * k / R["pans"] < debut - 1), debut])
    for debut, fin, appui, linteau in jours:
        pan([debut, fin], haut=appui)
        pan([debut, fin], bas=linteau)

    nombre, part, saillies = R["pierres"]
    rang, z = 0, R["fond"] + 1.2
    while z < max(h for _, h in R["crete"]):
        for j in range(nombre):
            azimut = 360 * (j + rang % 2 / 2 + a.uniform(-0.12, 0.12)) / nombre
            demi = math.pi * dehors(z) / nombre * a.uniform(0.6, 0.92)
            if a.random() < part and not perce(azimut, z, demi) and z + R["assise"] / 2 < min(crete(azimut + d) for d in (-9, 0, 9)):
                moellon(m, au_mur(azimut, z, a.uniform(*saillies)), cap(azimut), cap(azimut + 90), demi, R["assise"] / 2, 0.4, R["taille"], a)
        rang, z = rang + 1, z + R["assise"]
    nombre, demis, demi_haut = R["couronne"]
    for k in range(nombre):
        azimut = 360 * (k + a.uniform(-0.2, 0.2)) / nombre
        n, du = cap(azimut), a.uniform(*demis)
        z = crete(azimut) + demi_haut * a.uniform(-0.6, 0.7)
        recul = a.uniform(0.0, R["mur"] * 0.25)
        moellon(m, n * (dehors(z) - recul) + HAUT * z, n, cap(azimut + 90), du, demi_haut, R["mur"] * a.uniform(0.5, 0.75), R["taille"], a)
    for azimut, z, du, dv in R["fentes"]:
        n, u = cap(azimut), cap(azimut + 90)
        p = au_mur(azimut, z)
        for cote in COTES:
            moellon(m, p + n * 0.1 + HAUT * (cote * (dv + 0.13)), n, u, du * 3.4, 0.13, 0.4, R["taille"], a)
            moellon(m, p + n * 0.09 + u * (cote * du * 2.2), n, u, du * 1.2, dv, 0.4, R["taille"], a)
    C = R["caillou"]
    for azimut, rayon, taille in R["eboulis"]:
        pied = cap(azimut) * (rayon - taille * 0.5) + HAUT * (-2.5 - taille * 0.35)
        bossue(m, pied, pied + HAUT * taille, bosselee(a, X, Y, C["cotes"], C["bosse"]), taille, C["profil"], PIERRE, pied + HAUT * taille)


BATIR = {"tour-en-ruine": tour, "stele-glyphee": stele, "pilier-glyphe": pilier, "serpent-de-pierre": serpent, "pierre-runique": runique}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
