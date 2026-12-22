"""Les constructions nordiques (#7460) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa
recette (`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`, `geometrie.rampant`) et où
`Gabarit.rentrer` ramène le sommet qui en sortirait. Un mur est fait de planches dressées dont la tête suit le toit
(`murs`) ; un versant de chaume, de rangs de bottes à recouvrement (`chaume`) ; une coque de bateau, de stations le long de
sa quille (`galbe`). Chaque pièce est une coque close, chaque matériau du décor un nœud à son nom. L'aléa est semé des
codes de caractères de l'id du décor : deux constructions rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from gabarit import NOEUD_EMISSIF
from geometrie import (ANGLES, BRAISES, COTES, CYLINDRE, FRONT, HAUT, X, Y, anneau, apotheme, barre, bosselee, bossue, cap, coque,
                       courbee, decoupee, fil, lisse, partage, pave, planche, rampant, rond, sous_le_rampant, tourne,
                       tournee)
from maille import poutre, tore, tube

DECORS = ("maison-longue-sur-pilotis", "cabane-sur-pilotis", "masure-de-bois-flotte", "drakkar", "pirogue", "poteau-sculpte",
          "sechoir-a-poisson", "torche-plantee")
GAUCHE = HAUT.cross(FRONT)
"""Le sens horizontal qui file le long d'une façade tournée vers le front."""


def murs(m, c, lx, ly, bas, haut, M, a, mat):
    """Les quatre murs de planches dressées d'un corps de milieu `c` et de côtés `lx`, `ly`, de la hauteur `bas` à celle que
    rend `haut(point)`, d'après `M` (`MUR`) : planches, poteaux corniers, lisses sous la tête des façades."""
    croise, (dl, de) = M["croise"], M["lisse"]
    for dehors, u, demi, portee in ((X, Y, lx / 2, ly / 2), (Y, X, ly / 2, lx / 2)):
        nombre = round(2 * portee / M["large"])
        for cote in COTES:
            face = Vector((c.x, c.y, 0.0)) + dehors * (cote * (demi - M["epais"]))
            for k in range(nombre):
                p = face + u * (portee * ((2 * k + 1) / nombre - 1)) + dehors * (cote * (k % 2) * M["epais"] / 3)
                pied, tete = bas, min(haut(p + u * (s * portee / nombre)) for s in COTES) - a.uniform(*M["jeu"])
                poutre(m, p + HAUT * pied, p + HAUT * tete, 2 * portee / nombre * croise, M["epais"], dehors, mat)
    for sx, sy in ANGLES:
        p = Vector((c.x + sx * (lx / 2 - M["cornier"]), c.y + sy * (ly / 2 - M["cornier"]), 0.0))
        fil(m, p + HAUT * bas, p + HAUT * haut(p), M["cornier"], 6, mat)
    for cote in COTES:
        p = Vector((c.x, c.y + cote * (ly / 2 - de), 0.0))
        for z in (bas + dl, haut(p) - dl):
            poutre(m, p - X * (lx / 2) + HAUT * z, p + X * (lx / 2) + HAUT * z, 2 * dl, 2 * de, Y, mat)


def chaume(m, versant, C, a):
    """Un versant de chaume sous le rampant du prisme `versant` d'après `C` (`CHAUME`) : sa volige, ses rangs de bottes."""
    descend, crete, egout, _, large = rampant(versant)
    pente = (egout - crete).length
    d = (egout - crete) / pente
    travers = HAUT.cross(descend)
    n = d.cross(travers)
    n = n if n.z > 0 else -n
    e = C["epais"]
    sous = -n * (2.2 * e + C["sous"] / 2)
    poutre(m, crete + sous + d * e, egout + sous, large * 0.985, C["sous"], n, "chaume")
    nombre = round(large / C["botte"])
    for rang in range(C["rangs"]):
        t0, t1 = max(rang - C["recouvrement"], 0) / C["rangs"], (rang + 1) / C["rangs"]
        bornes = partage(a, nombre + rang % 2, C["ecart"])
        for x0, x1 in zip(bornes, bornes[1:]):
            axe = crete + travers * (large * ((x0 + x1) / 2 - 0.5))
            bout = t1 - a.uniform(*C["frange"]) / C["rangs"]
            poutre(m, axe + d * (pente * t0) - n * (1.75 * e), axe + d * (pente * bout) - n * (0.55 * e), large * (x1 - x0) * 0.995, e, n, "chaume")


def toit(pieces, versants, D, a):
    """Un toit à deux versants de chaume : `chaume`, boudin de faîte et ses liens, planches de rive."""
    rayon, pas = D["FAITE"]
    demi, haut = D["RIVE"]
    pentes = [rampant(v) for v in versants]
    for versant in versants:
        chaume(pieces["chaume"], versant, D["CHAUME"], a)
    crete = (pentes[0][1] + pentes[1][1]) / 2 - HAUT * rayon
    large = pentes[0][4]
    fil(pieces["chaume"], crete - X * (large / 2 * 0.99), crete + X * (large / 2 * 0.99), rayon, 8, "chaume")
    nombre = round(large / pas)
    for k in range(nombre):
        tore(pieces["vieux"], "x", crete + X * (large * ((k + 0.5) / nombre - 0.5)), rayon, 0.018, 8, 4, "vieux")
    for _, tete, egout, _, _ in pentes:
        d = (egout - tete).normalized()
        n = HAUT.cross(d).cross(d).normalized()
        n = n if n.z > 0 else -n
        for cote in COTES:
            bord = X * (cote * (large / 2 - demi)) - n * (haut + 0.01)
            poutre(pieces["bois"], tete + bord, egout + bord, 2 * demi, 2 * haut, n, "bois")


def ouverture(pieces, D, bas, demi, haut, mat, seuil):
    """Une baie d'ombre du front, de demi-largeur `demi` et haute de `haut` depuis `bas`, milieu de son bord bas sur la façade,
    dans son cadre du matériau `mat` ; `seuil` : si son bord bas a le sien."""
    cadre, saillie = D["CADRE_DE_PORTE"]
    poutre(pieces["ombre"], bas - FRONT * saillie, bas - FRONT * saillie + HAUT * haut, 2 * demi, 2.6 * saillie, Y, "ombre")
    for cote in COTES:
        p = bas + GAUCHE * (cote * (demi + cadre))
        poutre(pieces[mat], p, p + HAUT * (haut + 2 * cadre), 2 * cadre, 2 * saillie, Y, mat)
    for z in (haut + cadre, -cadre) if seuil else (haut + cadre,):
        p = bas + HAUT * z
        poutre(pieces[mat], p - X * (demi + 2.6 * cadre), p + X * (demi + 2.6 * cadre), 2 * cadre, 2.3 * saillie, Y, mat)


def maison(D, G, pieces, a):
    """Une maison sur pilotis d'après `MAISONS` : pieux et moises, plancher, étages, sablières, toit, porte, fenêtres,
    échelle."""
    M, bois, vieux = D["MAISONS"][G.id], pieces["bois"], pieces["vieux"]
    p, (px, py, pz) = pave(G.primitives[M["plancher"]])
    dessous, dessus = p.z - pz / 2, p.z + pz / 2
    for rang in M["pieux"]:
        tourne(vieux, G.primitives[rang], D["PIEU"], D["COTES_DU_PIEU"], "vieux", (0.0, 0.03))
    rangees = sorted({round(rond(G.primitives[rang])[0].y, 4) for rang in M["pieux"]})
    dl, de = D["MOISE"]
    for y in rangees:
        poutre(vieux, Vector((p.x - px / 2, y, dessous + de)), Vector((p.x + px / 2, y, dessous + de)), 2 * de, 2 * dl, Y, "vieux")
    P = D["PLANCHER"]
    nombre = round(px / P["large"])
    epais = (dessus - dessous) / 2
    for k in range(nombre):
        q = Vector((p.x + px * ((k + 0.5) / nombre - 0.5), p.y, dessus - epais / 2))
        bout, autre = (py / 2 * (1 - a.uniform(*P["bout"])) for _ in COTES)
        poutre(bois, q - Y * bout, q + Y * autre, px / nombre * (1 - P["jour"]), epais, HAUT, "bois")
    versants = [G.primitives[rang] for rang in M["versants"]]
    pentes = [rampant(v) for v in versants]
    sous = 2.2 * D["CHAUME"]["epais"] + D["CHAUME"]["sous"]

    def au_toit(q):
        return min(sous_le_rampant(pente, q, sous * 1.9).z for pente in pentes)
    facades = []
    for i, (rang, mat) in enumerate(M["etages"]):
        c, (lx, ly, lz) = pave(G.primitives[rang])
        dernier = i == len(M["etages"]) - 1
        murs(pieces[mat], c, lx, ly, c.z - lz / 2, au_toit if dernier else lambda q, z=c.z + lz / 2: z, D["MUR"], a, mat)
        facades.append((Vector((c.x, c.y, c.z - lz / 2)) + FRONT * (ly / 2), lx))
    for rang in M["sablieres"]:
        s, (sx, sy, sz) = pave(G.primitives[rang])
        poutre(bois, s - X * (sx / 2), s + X * (sx / 2), sy, sz, HAUT, "bois")
    toit(pieces, versants, D, a)
    etage, x, demi, haut = M["porte"]
    pied, lx = facades[etage]
    ouverture(pieces, D, pied + X * (x * lx / 2), demi, haut, "vieux" if M["etages"][etage][1] == "bois" else "bois", False)
    for etage, _, x, demi, bas, haut in M["fenetres"]:
        pied, lx = facades[etage]
        ouverture(pieces, D, pied + X * (x * lx / 2) + HAUT * bas, demi, haut - bas, "vieux" if M["etages"][etage][1] == "bois" else "bois", True)
    ecart, rayon, barreaux = D["ECHELLE"]
    sol = Vector((p.x + M["echelle"], 0.0, 0.0))
    front = FRONT * (max(-y for y in rangees) + rond(G.primitives[M["pieux"][0]])[1] * 0.4)
    haut = FRONT * (py / 2 - rayon) + HAUT * dessus
    montants = [(sol + front + X * (s * ecart), sol + haut + X * (s * ecart)) for s in COTES]
    for bas, tete in montants:
        fil(vieux, bas, tete, rayon, 5, "vieux")
    for k in range(barreaux):
        t = (k + 0.7) / barreaux
        fil(vieux, montants[0][0].lerp(montants[0][1], t), montants[1][0].lerp(montants[1][1], t), rayon * 0.75, 5, "vieux")


def masure(D, G, pieces, a):
    """Une masure d'après `MASURE` : murs de planches de rebut sous le versant, chaume, porte, perches de l'auvent."""
    M, vieux = D["MASURE"], pieces["vieux"]
    versant = G.primitives[M["versant"]]
    pente, C = rampant(versant), M["chaume"]
    c, (lx, ly, lz) = pave(G.primitives[M["corps"]])
    sous = (2.2 * C["epais"] + C["sous"]) * M["sous"]

    def au_toit(q):
        return sous_le_rampant(pente, q, sous).z
    murs(vieux, c, lx, ly, c.z - lz / 2, au_toit, D["REBUT"], a, "vieux")
    chaume(pieces["chaume"], versant, C, a)
    o, (ox, _, oz) = pave(G.primitives[M["porte"]])
    ouverture(pieces, D, Vector((o.x, c.y, c.z - lz / 2)) + FRONT * (ly / 2), ox / 2 * 0.85, oz * 0.95, "vieux", False)
    for rang in M["perches"]:
        tourne(vieux, G.primitives[rang], M["fut"], 7, "vieux", (0.0, M["monte"]))


def galbe(B, x):
    """La demi-largeur au plat-bord, la hauteur de la quille et celle du plat-bord d'une coque `B` (`DRAKKAR`, `PIROGUE`) à
    l'abscisse `x`."""
    (large, long, finesse), (creux, tonture, raide), (fond, monte, pointe) = B["maitre"], B["tonture"], B["quille"]
    t = min(abs(x) / long, 1.0)
    return large * (1 - t ** finesse), fond + monte * t ** pointe, creux + tonture * t ** raide


def drakkar(D, G, pieces, a):
    """Un drakkar d'après `DRAKKAR` : clins, étrave et étambot, tête et crête, bancs, boucliers, mât, vergue, voile, manœuvres."""
    N, bois, peint, fer = D["DRAKKAR"], pieces["bois"], pieces["peint"], pieces["fer"]
    long, stations = N["maitre"][1], N["stations"]
    xs = [long * math.sin(math.pi / 2 * (2 * i / (stations - 1) - 1)) * 0.985 for i in range(stations)]

    def point(x, y, h):
        return X * x + FRONT * y + HAUT * h
    for cote in COTES:
        for (l0, h0), (l1, h1) in zip(N["galbe"], N["galbe"][1:]):
            anneaux = []
            for x in xs:
                large, bas, haut = galbe(N, x)
                p0, p1 = (point(x, cote * (large * l + 0.012), bas + (haut - bas) * h) for l, h in ((l0, h0 - 0.05 * (h0 > 0)), (l1, h1)))
                dehors = (FRONT * (cote * (p1.z - p0.z)) - HAUT * abs(p1.y - p0.y)).normalized() * N["clin"]
                anneaux.append([p0 + dehors * 0.9, p1 + dehors * 0.1, p1 - dehors * 0.9, p0 - dehors * 0.1])
            coque(bois, anneaux if cote * FRONT.y < 0 else [section[::-1] for section in anneaux], "bois")
        plat = [point(x, cote * (galbe(N, x)[0] + 0.006), galbe(N, x)[2]) for x in xs]
        coque(bois, [[p + Y * (y * 0.035) + HAUT * (z * 0.022) for y, z in ANGLES] for p in plat], "bois")
    large, part = N["plancher"][1], N["plancher"][0]
    poutre(bois, point(-long * 0.78, 0, part), point(long * 0.78, 0, part), N["maitre"][0] * 2 * large, 0.03, HAUT, "bois")
    (r0, r1, cotes) = N["membrure"]
    for nom, rayons in (("etrave", r0), ("etambot", r1)):
        courbee(bois, lisse([point(x, 0, h) for x, h in N[nom]], 4), Y, rayons, cotes, "bois")
    for sections in (N["tete"], N["machoire"]):
        coque(bois, [[point(x, y * large, h + z * haut) for y, z in N["ovale"]] for x, h, large, haut in sections], "bois")
    (x0, h0), (x1, h1), ecart, rayon = N["cornes"]
    x, h, r = N["yeux"]
    for cote in COTES:
        depart, pointe = point(x0, cote * ecart, h0), point(x1, cote * ecart * 1.2, h1)
        coque(bois, [anneau(depart, *geometrie.normales((pointe - depart).normalized()), rayon, 5)], "bois", pointe)
        oeil = point(x, cote * 0.075, h)
        tournee(peint, oeil - FRONT * (cote * r), oeil + FRONT * (cote * r), *geometrie.normales(FRONT * cote), r, ((0.0, 1.0), (0.7, 1.0), (1.0, 0.5)), 6, "peint")
    nombre, demi, dent = N["crete"]
    cou = lisse([point(x, 0, h) for x, h in N["etrave"]], 6)
    for k in range(nombre):
        i = len(cou) - 2 - 2 * k
        t = (cou[i + 1] - cou[i - 1]).normalized()
        dos = Y.cross(t)
        pied = cou[i] + dos * (r0[1] * 0.7)
        coque(peint, [[pied + Y * (u * demi * 0.5) + t * (v * demi) for u, v in ANGLES]], "peint", pied + dos * dent + t * (dent * 0.5))
    bancs, demi, epais = N["bancs"]
    for x in bancs:
        large, _, haut = galbe(N, x)
        z = haut * 0.72
        poutre(bois, point(x, -large * 0.94, z), point(x, large * 0.94, z), 2 * demi, epais, HAUT, "bois")
    places, haut, rayon, epais, cotes, (umbo, bombe) = N["boucliers"]
    for k, x in enumerate(places):
        for cote in COTES:
            mat = "peint" if (k + (cote > 0)) % 2 else "toile"
            dehors = FRONT * cote
            c = point(x, cote * (galbe(N, x)[0] + 0.045), haut)
            tournee(pieces[mat], c - dehors * (epais / 2), c + dehors * (epais / 2), *geometrie.normales(dehors), rayon, ((0.0, 1.0), (0.6, 1.0), (1.0, 0.92)), cotes, mat)
            tournee(fer, c, c + dehors * bombe, *geometrie.normales(dehors), umbo, ((0.0, 1.0), (0.7, 0.8), (1.0, 0.4)), 8, "fer")
    tourne(bois, G.primitives[N["mat"]], N["fut"], N["cotes"], "bois")
    v, (_, vy, _) = pave(G.primitives[N["vergue"]])
    demi = vy / 2
    fil(bois, v - Y * demi, v + Y * demi, N["espar"], 6, "bois")
    sections, cotes = N["voile"]
    sous = v - HAUT * 0.03
    coque(pieces["toile"], [anneau(sous + Y * (demi * t), HAUT, X, r, cotes) for t, r in sections], "toile")
    rayon, pans = N["filin"]
    for t in N["rabans"]:
        tore(pieces["corde"], "y", sous + Y * (demi * t), 0.105, rayon * 1.3, 9, pans, "corde")
    mat_, _, long_mat = rond(G.primitives[N["mat"]])
    tete = mat_ + HAUT * (long_mat * (N["capelage"] - 0.5))
    for x, y, h in N["haubans"]:
        fil(pieces["corde"], point(x, y, h), tete, rayon, pans, "corde")


def pirogue(D, G, pieces, a):
    """Une pirogue d'après `PIROGUE` : tronc creusé, bancs, pagaie."""
    P, vieux, bois = D["PIROGUE"], pieces["vieux"], pieces["bois"]
    long, stations = P["maitre"][1], P["stations"]
    anneaux = []
    for i in range(stations):
        x = long * math.sin(math.pi / 2 * (2 * i / (stations - 1) - 1)) * 0.98
        large, bas, haut = galbe(P, x)
        anneaux.append([X * x + FRONT * (-large * l) + HAUT * (bas + (haut - bas) * h) for l, h in P["section"]])
    coque(vieux, anneaux, "vieux")
    places, demi, epais = P["bancs"]
    for x in places:
        large, _, haut = galbe(P, x)
        poutre(bois, X * x - Y * (large * 0.9) + HAUT * (haut * 0.80), X * x + Y * (large * 0.9) + HAUT * (haut * 0.80), 2 * demi, epais, HAUT, "bois")
    p0, p1, rayon, (long, large, epais) = P["pagaie"]
    p0, p1 = (X * x + FRONT * y + HAUT * h for x, y, h in (p0, p1))
    d = (p1 - p0).normalized()
    fil(bois, p0, p1, rayon, 5, "bois")
    travers = HAUT.cross(d).normalized()
    planche(bois, p1 - d * (long * 0.1), p1 + d * (long * 0.9), travers, d.cross(travers), large, epais, epais * 0.8, "bois")


def poteau_sculpte(D, G, pieces, a):
    """Un poteau sculpté d'après `POTEAU_SCULPTE` : fût à bagues, entrelacs, bandes peintes, tête de bête, crête."""
    P, bois, peint = D["POTEAU_SCULPTE"], pieces["bois"], pieces["peint"]
    fut = G.primitives[P["fut"]]
    pied, tete = tourne(bois, fut, P["profil"], P["cotes"], "bois")
    for rang in P["bandes"]:
        tourne(peint, G.primitives[rang], P["bande"], P["cotes"], "peint")
    r = apotheme(fut)
    helice, cordon, zones, pas, cotes = P["entrelacs"]
    for h0, h1, tours in zones:
        for sens in COTES:
            for phase in (0, 180):
                nombre = round(tours * pas) + 1
                chemin = [pied.lerp(tete, h0 + (h1 - h0) * k / (nombre - 1)) + cap(phase + sens * 360 * tours * k / (nombre - 1)) * (r * helice * (1.02 + 0.05 * (k % 2)))
                          for k in range(nombre)]
                tube(bois, chemin, r * cordon, cotes, "bois")
    c, (lx, ly, lz) = pave(G.primitives[P["tete"]])
    for sections in (P["tete_forme"], P["machoire"]):
        barre(bois, [(c + X * (lx / 2 * x) + HAUT * (lz / 2 * (bas + haut) / 2), ly / 2 * large, lz / 2 * (haut - bas) / 2, ly / 2 * chanfrein)
                     for x, large, bas, haut, chanfrein in sections], Y, HAUT, "bois")
    x, z, part = P["oeil"]
    demi, long = P["croc"]
    for cote in COTES:
        oeil = c + X * (lx / 2 * x) + HAUT * (lz / 2 * z) + Y * (cote * ly / 2 * 0.80)
        tournee(peint, oeil - Y * (cote * 0.03), oeil + Y * (cote * 0.035), *geometrie.normales(Y * cote), lz / 2 * part, ((0.0, 1.0), (0.6, 1.0), (1.0, 0.5)), 8, "peint")
        for x_, y_ in P["crocs"]:
            p = c + X * (lx / 2 * x_) + Y * (cote * ly / 2 * y_) + HAUT * (lz / 2 * 0.08)
            coque(bois, [[p + Y * (u * demi * ly / 2) + X * (v * demi * ly / 2) for u, v in ANGLES]], "bois", p - HAUT * (lz / 2 * long))
    q, (qx, qy, qz) = pave(G.primitives[P["crete"]])
    nombre, large, long = P["lames"]
    for k in range(nombre):
        t = k / (nombre - 1)
        p = Vector((q.x + qx / 2 * (1 - 2 * t) + qx * 0.3, q.y, c.z + lz / 2 * (0.75 - 0.75 * t)))
        d = (HAUT * (1 - 0.75 * t) - X * (0.25 + 0.75 * t)).normalized()
        v = d.cross(Y)
        coque(peint, [[p + Y * (x * qy / 2 * 0.8) + v * (y * qx * large) for x, y in ANGLES]], "peint", p + d * (qz * long * (0.55 - 0.18 * t)))


def sechoir(D, G, pieces, a):
    """Un séchoir à poisson d'après `SECHOIR` : chevalets, perches, poissons fendus pendus par la queue."""
    S, vieux = D["SECHOIR"], pieces["vieux"]
    for rang in S["poteaux"]:
        c, _, long = rond(G.primitives[rang])
        pied, tete = c - HAUT * (long / 2), c + HAUT * (long / 2)
        tete = Vector((tete.x, tete.y * S["croise"], tete.z))
        tournee(vieux, pied, tete, X, Y, apotheme(G.primitives[rang]), S["fut"], S["cotes"], "vieux")
    for rang in S["perches"]:
        c, (lx, _, _) = pave(G.primitives[rang])
        fil(vieux, c - X * (lx / 2), c + X * (lx / 2), S["perche"], 6, "vieux")
    for rang, large in S["poissons"]:
        c, (lx, _, lz) = pave(G.primitives[rang])
        nombre = round(lx / large)
        for k in range(nombre):
            queue = c + X * (lx * ((k + 0.5) / nombre - 0.5)) + HAUT * (lz / 2 + S["perche"] * 1.5)
            u = cap(a.uniform(*S["tourne"]))
            haut = lz * a.uniform(0.86, 1.0)
            contour = [queue + u * (x * large * S["large"]) + HAUT * (haut * (z - 1)) for x, z in S["contour"]]
            n = u.cross(HAUT)
            decoupee(pieces["poisson"], contour, n, (-S["epais"] / 2, S["epais"] / 2), S["arete"], "poisson")


def torche(D, G, pieces, a):
    """Une torche plantée d'après `TORCHE` : hampe, corbeille de fers cintrés, étoupe, flammes."""
    T, fer, feu = D["TORCHE"], pieces["fer"], pieces[NOEUD_EMISSIF]
    tourne(pieces["vieux"], G.primitives[T["hampe"]], T["hampe_profil"], T["cotes"], "vieux")
    corbeille = G.primitives[T["corbeille"]]
    c, _, haut = rond(corbeille)
    rayon, pied = apotheme(corbeille), c - HAUT * (haut / 2)
    nombre, courbe, epais = T["fers"]
    for k in range(nombre):
        azimut = 360 * k / nombre
        courbee(fer, [pied + cap(azimut) * (rayon * r) + HAUT * (haut * h) for h, r in courbe], cap(azimut + 90), (epais, epais), 4, "fer")
    for h, r in T["cercles"]:
        tore(fer, "z", pied + HAUT * (haut * h), rayon * r, T["fer"], 12, 4, "fer")
    tournee(pieces["vieux"], pied, pied + HAUT * haut, X, Y, rayon, T["etoupe"], T["cotes"], "vieux")
    f, _, long = rond(G.primitives[T["feu"]])
    portee, base = apotheme(G.primitives[T["feu"]]), f - HAUT * (long / 2)
    for azimut, ecart, large, monte in T["flammes"]:
        p = base + cap(azimut) * (portee * ecart)
        pointe = p + HAUT * (long * monte) + cap(azimut + 70) * (portee * 0.15)
        bossue(feu, p, pointe, bosselee(a, X, Y, 7, T["bosse"]), portee * large, T["flamme"], BRAISES, pointe)


BATIR = {"maison-longue-sur-pilotis": maison, "cabane-sur-pilotis": maison, "masure-de-bois-flotte": masure, "drakkar": drakkar,
         "pirogue": pirogue, "poteau-sculpte": poteau_sculpte, "sechoir-a-poisson": sechoir, "torche-plantee": torche}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], BRAISES), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
