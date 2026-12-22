"""Les forges d'Ubersreik (#7260) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa
recette (`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le
sommet qui en sortirait. Chaque pièce est une coque close. Chaque matériau est un nœud à son nom, les braises celui qui
luit (`gabarit.NOEUD_EMISSIF`). L'aléa est semé des codes de caractères de l'id du décor : deux constructions rendent les
mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (BRAISES, COTES, CYLINDRE, FRONT, HAUT, MAT, PIERRE, POTEAU, X, Y, anneau, appareil, autour, bossue,
                       bosselee, cercle, charbons, cheville, clou, coque, decoupee, fil, normales, pave, planche, profilee, rond, tourne, tournee)
from gabarit import NOEUD_EMISSIF

DECORS = ("tas-de-charbon", "bac-de-trempe", "meule-de-remouleur", "outils-muraux", "presentoir-de-lames", "bas-fourneau")


def piece(m, primitive, arete, mat):
    """La pièce équarrie dans la boîte `primitive`, le long de son plus grand côté, ses arêtes abattues d'`arete` (m)."""
    c, cotes = pave(primitive)
    demi = [cote / 2 for cote in cotes]
    long = max(range(3), key=lambda i: demi[i])
    axes = (X, Y, HAUT)
    u, v = (axes[i] for i in range(3) if i != long)
    du, dv = (demi[i] for i in range(3) if i != long)
    planche(m, c - axes[long] * demi[long], c + axes[long] * demi[long], u, v, du, dv, min(arete, du * 0.4, dv * 0.4), mat)


def pince(m, a, b, travers, rayon, ecart, rivet):
    """Une pince de `a` (poignées) à `b` (mors), ses deux branches croisées au `rivet` (part), écartées d'`ecart` sur
    `travers` aux poignées."""
    axe = a.lerp(b, rivet)
    for cote in COTES:
        fil(m, a + travers * (cote * ecart), axe, rayon, 6, "fer")
        fil(m, axe, b - travers * (cote * ecart * 0.5), rayon, 6, "fer")
    clou(m, axe + travers.cross(b - a).normalized() * rayon * 0.6, travers.cross(b - a).normalized(), (1.0, 0.7), rayon * 1.6, "fer")


def tas(D, G, pieces, a):
    """Un tas de charbon et sa pelle d'après `CHARBON`."""
    C, m = D["CHARBON"], pieces["fer"]
    bas, rayon, haut = rond(G.primitives[C["etages"][0]])
    cime, _, tete = rond(G.primitives[C["etages"][-1]])
    sol, sommet = bas - HAUT * (haut / 2), cime + HAUT * (tete / 2)
    bossue(m, sol, sommet, bosselee(a, X, Y, C["cotes"], C["bosse"]), rayon, C["profil"], "fer", sommet)
    hauteur = sommet.z - sol.z
    for _ in range(C["morceaux"]):
        part = math.sqrt(a.uniform(0, 1))
        (t0, r0), (t1, r1) = next(p for p in zip(C["profil"], C["profil"][1:] + ((1.0, 0.0),)) if p[1][1] <= part)
        t = t0 + (t1 - t0) * (r0 - part) / (r0 - r1)
        d = autour(X, Y, a.uniform(0, 2 * math.pi))
        n = (d * ((t1 - t0) * hauteur) + HAUT * ((r0 - r1) * rayon)).normalized()
        demi = a.uniform(*C["grosseur"])
        p = sol + HAUT * (hauteur * t) + d * (rayon * part * 0.94)
        axe = (n + autour(X, Y, a.uniform(0, 2 * math.pi)) * a.uniform(0, C["penche"])).normalized()
        pied, bout = p - axe * (demi * C["enfonce"]), p + axe * (demi * (1 - C["enfonce"]))
        bossue(m, pied, bout, bosselee(a, *normales(axe), C["pans"], C["eclat"]), demi, C["morceau"], "fer", bout)
    pied, r, long = rond(G.primitives[C["manche"]])
    tournee(pieces[MAT], pied - HAUT * (long / 2), pied + HAUT * (long / 2), X, Y, r, CYLINDRE, 8)
    large, epais = C["pelle"]
    f, (_, _, fh) = pave(G.primitives[C["fer"]])
    planche(pieces["acier"], f - HAUT * (fh / 2), f + HAUT * (fh / 2), X, Y, large, epais, epais * 0.4, "acier")


def bac(D, G, pieces, a):
    """Un bac de trempe d'après `BAC`."""
    B, bois, fer = D["BAC"], pieces[MAT], pieces["fer"]
    c, (lx, ly, lz) = pave(G.primitives[B["cuve"]])
    e = B["paroi"]
    haut = lz / B["planches"]
    for k in range(B["planches"]):
        z = HAUT * (haut * (k + 0.5) - lz / 2)
        for cote in COTES:
            flanc, bout = c + z + Y * (cote * (ly - e) / 2), c + z + X * (cote * (lx - e) / 2)
            planche(bois, flanc - X * (lx / 2), flanc + X * (lx / 2), Y, HAUT, e / 2, haut / 2 - 0.003, D["ARETE"])
            planche(bois, bout - Y * (ly / 2 - e), bout + Y * (ly / 2 - e), X, HAUT, e / 2, haut / 2 - 0.003, D["ARETE"])
    planche(bois, c - HAUT * (lz / 2 - e / 2) - X * (lx / 2 - e), c - HAUT * (lz / 2 - e / 2) + X * (lx / 2 - e), Y, HAUT, ly / 2 - e, e / 2, D["ARETE"])
    w, (wx, wy, wz) = pave(G.primitives[B["eau"]])
    planche(pieces["eau"], w - X * (lx / 2 - e), w + X * (lx / 2 - e), Y, HAUT, ly / 2 - e, wz / 2, 0.002, "eau")
    for rang in B["patins"]:
        piece(bois, G.primitives[rang], D["ARETE"], MAT)
    f = B["cercle"]
    for rang in B["cercles"]:
        p, (large, _, _) = pave(G.primitives[rang])
        for cote in COTES:
            q = Vector((p.x, c.y + cote * (ly + f) / 2, c.z))
            planche(fer, q - HAUT * (lz / 2), q + HAUT * (lz / 2), X, Y, large / 2, f / 2, f * 0.3, "fer")
            for part in (-0.33, 0.0, 0.33):
                clou(fer, q + Y * (cote * f / 2) + HAUT * (lz * part), Y * cote, (0.7, 0.4), large * 0.4, "fer")
    p, (px, _, pz) = pave(G.primitives[B["pince"]])
    rayon, ecart, rivet = B["branches"]
    pince(fer, p - X * (px / 2) - HAUT * (pz / 2 - rayon), p + X * (px / 2) - HAUT * (pz / 2 - rayon), Y, rayon, ecart, rivet)


def meule(D, G, pieces, a):
    """Une meule de rémouleur d'après `MEULE`."""
    M, bois, fer = D["MEULE"], pieces[MAT], pieces["fer"]
    flancs = tourne(pieces[PIERRE], G.primitives[M["meule"]], M["profil"], M["cotes"], PIERRE)
    tourne(fer, G.primitives[M["axe"]], CYLINDRE, 8, "fer")
    rayon, large = M["noix"]
    for noix, vis_a_vis in (flancs, flancs[::-1]):
        tournee(fer, noix, noix + (noix - vis_a_vis).normalized() * large, Y, HAUT, rayon, ((0.0, 1.0), (0.3, 1.0), (0.5, 0.6), (1.0, 0.55)), 10, "fer")
    for rang in M["longerons"]:
        piece(bois, G.primitives[rang], D["ARETE"], MAT)
    pieds = [pave(G.primitives[rang]) for rang in M["pieds"]]
    for p, (px, py, pz) in pieds:
        profilee(bois, p - HAUT * (pz / 2), p + HAUT * (pz / 2), (px / 2, py / 2), POTEAU)
    for y in sorted({round(p.y, 6) for p, _ in pieds}):
        gauche, droite = (Vector((x, y, M["traverse"])) for x in sorted({round(p.x, 6) for p, _ in pieds}))
        planche(bois, gauche, droite, Y, HAUT, 0.022, 0.03, D["ARETE"])
    u, (ux, uy, uz) = pave(G.primitives[M["auge"]])
    e = M["paroi"]
    planche(bois, u - HAUT * (uz / 2 - e / 2) - Y * (uy / 2), u - HAUT * (uz / 2 - e / 2) + Y * (uy / 2), X, HAUT, ux / 2, e / 2, D["ARETE"])
    for cote in COTES:
        flanc, bout = u + X * (cote * (ux - e) / 2), u + Y * (cote * (uy - e) / 2)
        planche(bois, flanc - Y * (uy / 2), flanc + Y * (uy / 2), X, HAUT, e / 2, uz / 2, D["ARETE"])
        planche(bois, bout - X * (ux / 2 - e), bout + X * (ux / 2 - e), Y, HAUT, e / 2, uz / 2, D["ARETE"])
    piece(fer, G.primitives[M["bras"]], D["ARETE"], "fer")
    tourne(bois, G.primitives[M["poignee"]], ((0.0, 0.8), (0.3, 1.0), (0.8, 1.0), (1.0, 0.7)), 8, MAT)


def outils(D, G, pieces, a):
    """Des outils pendus au mur d'après `OUTILS`."""
    O, bois, fer = D["OUTILS"], pieces[MAT], pieces["fer"]
    for rang in O["tasseaux"]:
        piece(bois, G.primitives[rang], D["ARETE"], MAT)
    haut, (_, epais, _) = pave(G.primitives[O["tasseaux"][0]])
    face = haut + FRONT * (epais / 2)
    rayon, long = O["cheville"]

    def pendre(x, z):
        """Une cheville au tasseau, à l'abscisse `x`."""
        p = Vector((x, face.y, z))
        fil(bois, p - FRONT * 0.01, p + FRONT * long, rayon, 8)
    for manche, tete in O["marteaux"]:
        c, r, l = rond(G.primitives[manche])
        tournee(bois, c - HAUT * (l / 2), c + HAUT * (l / 2), X, Y, r, O["manche"], 8)
        t, (tx, ty, tz) = pave(G.primitives[tete])
        profilee(fer, t - X * (tx / 2), t + X * (tx / 2), (ty / 2, tz / 2),
                 ((0.0, 0.9, 0.9, 0.2), (0.12, 1.0, 1.0, 0.2), (0.3, 0.8, 0.8, 0.3), (0.7, 0.8, 0.8, 0.3), (1.0, 0.9, 0.35, 0.2)), "fer", Y, HAUT)
        for cote in COTES:
            pendre(t.x + cote * tx * 0.3, t.z - tz / 2 - rayon)
    r, rivet = O["pince"]
    for rang in O["pinces"]:
        c, (cx, _, cz) = pave(G.primitives[rang])
        pince(fer, c - HAUT * (cz / 2), c + HAUT * (cz / 2), X, r, cx / 2 - r, rivet)
        pendre(c.x, c.z - cz / 2 + cz * rivet - 0.03)
    c, (cx, cy, cz) = pave(G.primitives[O["lime"]])
    pied, col = c - HAUT * (cz / 2), c - HAUT * (cz * (0.5 - O["soie"]))
    tournee(bois, pied, col, X, Y, cx / 2, ((0.0, 0.6), (0.15, 0.7), (0.75, 0.55), (1.0, 0.35)), 8)
    profilee(pieces["acier"], col, c + HAUT * (cz / 2), (cx / 2, cy / 2), ((0.0, 0.5, 0.6, 0.2), (0.08, 0.8, 0.6, 0.2), (0.9, 0.7, 0.5, 0.2), (1.0, 0.3, 0.4, 0.2)), "acier")
    pendre(c.x, c.z + cz * 0.3)
    c, (cx, cy, cz) = pave(G.primitives[O["fer_a_cheval"]])
    large, ouvert, pas = O["fer"]
    bornes = [math.radians(270 + ouvert / 2 + (360 - ouvert) * k / pas) for k in range(pas + 1)]
    dehors = [c + X * (cx / 2 * math.cos(t)) + HAUT * (cz / 2 * math.sin(t)) for t in bornes]
    dedans = [c + X * ((cx / 2 - large) * math.cos(t)) + HAUT * ((cz / 2 - large) * math.sin(t)) for t in bornes]
    coque(fer, [[p + Y * (cy / 4 * s) for p, s in ((q, -1), (q, 1), (w, 1), (w, -1))] for q, w in zip(dehors, dedans)], "fer")
    pendre(c.x, c.z + cz / 2 - large - rayon)


def presentoir(D, G, pieces, a):
    """Un présentoir de lames d'après `LAMES`."""
    L, bois, acier = D["LAMES"], pieces[MAT], pieces["acier"]
    c, (lx, ly, lz) = pave(G.primitives[L["meuble"]])
    planche(bois, c - HAUT * (lz / 2), c + HAUT * (lz / 2), X, Y, lx / 2, ly / 2 - L["champ"], D["ARETE"])
    front, cadre = c + FRONT * (ly / 2 - L["champ"] / 2), lz * L["cadre"]
    for cote in COTES:
        q = front + HAUT * (cote * (lz - cadre) / 2)
        planche(bois, q - X * (lx / 2), q + X * (lx / 2), Y, HAUT, L["champ"] / 2, cadre / 2, L["champ"] * 0.3)
    for k in range(L["panneaux"] + 1):
        q = front + X * ((lx - cadre) * (k / L["panneaux"] - 0.5))
        planche(bois, q - HAUT * (lz / 2 - cadre), q + HAUT * (lz / 2 - cadre), X, Y, cadre / 2, L["champ"] / 2, L["champ"] * 0.3)

    p, (px, py, pz) = pave(G.primitives[L["pupitre"]])
    bas, haut = p + FRONT * (py / 2) - HAUT * (pz / 2 - 0.02), p - FRONT * (py / 2) + HAUT * (pz / 2 - 0.02)
    monte = (haut - bas).normalized()
    n = X.cross(monte).normalized()
    n = n if n.z > 0 else -n
    fond, tete = p + FRONT * (py / 2) - HAUT * (pz / 2), p - FRONT * (py / 2) - HAUT * (pz / 2)
    coque(bois, [[q + X * (cote * px / 2) for q in (fond, bas - n * 0.012, haut - n * 0.012, tete)] for cote in COTES], MAT)
    long = (haut - bas).length
    milieu = bas.lerp(haut, 0.5)
    planche(pieces["drap"], milieu - X * (px / 2 - L["bord"]) - n * 0.006, milieu + X * (px / 2 - L["bord"]) - n * 0.006, monte, n, long / 2 - 0.01, 0.006, 0.002, "drap")
    piece(bois, G.primitives[L["faite"]], D["ARETE"], MAT)

    nombre = len(L["lames"])
    for k, (l, demi) in enumerate(L["lames"]):
        x = X * ((px - 0.22) * (k / (nombre - 1) - 0.5))
        garde = bas.lerp(haut, 0.5) + x - monte * ((l - L["manche"]) / 2) + n * L["epais"]
        decoupee(acier, [garde + monte * (l * t) + X * (demi * e) for t, e in L["contour"]], n, (0.0, L["epais"]), L["epais"] * 0.6, "acier")
        fil(bois, garde - monte * L["manche"] + n * 0.006, garde + n * 0.006, L["poignee"], 8)
        saillie, r = L["garde"]
        fil(pieces["laiton"], garde - X * (demi * saillie) + n * 0.005, garde + X * (demi * saillie) + n * 0.005, r, 6, "laiton")


def fourneau(D, G, pieces, a):
    """Un bas fourneau d'après `FOURNEAU`."""
    F, m, emet = D["FOURNEAU"], pieces[PIERRE], pieces[NOEUD_EMISSIF]
    part, bas, haut = F["gueule"]
    for rang, P in F["corps"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        lit = c.z - lz / 2
        baies = {} if rang else {int(math.copysign(1, FRONT.y)): ((-lx * part, lx * part), (lit + lz * (bas - 0.19), lit + lz * haut))}
        appareil(m, c, (lx, ly, lz), lit, c.z + lz / 2, P, D["TAILLE"], a, baies)
        if baies:
            fond = c + FRONT * (ly / 2 * (1 - P["queue"] / 2) + 0.004)
            cx, (bx, _, bz) = pave(G.primitives[F["braises"]])
            foyer = Vector((c.x, fond.y, lit + lz * (bas - 0.19) + lz * 0.2))
            planche(emet, foyer - HAUT * (lz * 0.2), foyer + HAUT * (lz * 0.2), X, Y, lx * part, 0.03, 0.01, BRAISES)
            pied = Vector((c.x, c.y + FRONT.y * (ly / 2 - 0.1), lit + 0.05))
            planche(emet, pied - HAUT * 0.05, pied + HAUT * 0.03, X, Y, lx * part * 0.95, 0.09, 0.02, BRAISES)
            charbons(emet, pied + HAUT * 0.05, lx * part * 0.8, 0.07, F["lit"], a)
    piece(m, G.primitives[F["linteau"]], 0.02, PIERRE)


BATIR = {"tas-de-charbon": tas, "bac-de-trempe": bac, "meule-de-remouleur": meule, "outils-muraux": outils,
         "presentoir-de-lames": presentoir, "bas-fourneau": fourneau}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], BRAISES), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
