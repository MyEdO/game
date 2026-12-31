"""Les forges d'Ubersreik (#7260) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa
recette (`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le
sommet qui en sortirait. Chaque pièce est une coque close. Chaque matériau est un nœud à son nom, les braises celui qui
luit (`gabarit.NOEUD_EMISSIF`). L'aléa est semé des codes de caractères de l'id du décor : deux constructions rendent les
mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (BRAISES, COTES, CYLINDRE, FRONT, HAUT, MAT, PIERRE, POTEAU, X, Y, apotheme, appareil, cercle, charbons,
                       cheville, clou, coque, decoupee, fil, pave, piece, planche, profilee, rond, tourne,
                       tournee)
from gabarit import NOEUD_EMISSIF

DECORS = ("bac-de-trempe", "meule-de-remouleur", "outils-muraux", "presentoir-de-lames", "bas-fourneau")


def pince(m, a, b, travers, rayon, ecart, rivet):
    """Une pince de `a` (poignées) à `b` (mors), ses deux branches croisées au `rivet` (part), écartées d'`ecart` sur
    `travers` aux poignées."""
    axe = a.lerp(b, rivet)
    for cote in COTES:
        fil(m, a + travers * (cote * ecart), axe, rayon, 6, "fer")
        fil(m, axe, b - travers * (cote * ecart * 0.5), rayon, 6, "fer")
    clou(m, axe + travers.cross(b - a).normalized() * rayon * 0.6, travers.cross(b - a).normalized(), (1.0, 0.7), rayon * 1.6, "fer")


def baquet(D, G, pieces, a):
    """Un baquet de trempe d'après `BAQUET`."""
    B, bois, fer = D["BAQUET"], pieces[MAT], pieces["fer"]
    etages = [rond(G.primitives[rang]) for rang in B["cuve"]]
    axe, e, pas = etages[0][0], B["paroi"], 2 * math.pi / B["douves"]
    pied, bord = etages[0][0].z - etages[0][2] / 2, etages[-1][0].z + etages[-1][2] / 2
    bas, haut = (apotheme(G.primitives[B["cuve"][k]]) for k in (0, -1))

    def rayon(z):
        """Le rayon du dehors de la cuve à la hauteur `z`."""
        return bas + (haut - bas) * (z - pied) / (bord - pied)
    for k in range(B["douves"]):
        bords = [pas * (k + part) for part in (B["joint"], 1 - B["joint"])]
        coque(bois, [[Vector((axe.x + math.cos(t) * r, axe.y + math.sin(t) * r, z))
                      for r, t in ((rayon(z), bords[0]), (rayon(z), bords[1]), (rayon(z) - e, bords[1]), (rayon(z) - e, bords[0]))]
                     for z in (pied, bord)], MAT)

    def disque(m, z, epais, mat):
        """Un disque qui entre à mi-paroi, son dessus à `z`."""
        tournee(m, Vector((axe.x, axe.y, z - epais)), Vector((axe.x, axe.y, z)), X, Y, rayon(z - epais) - e / 2, CYLINDRE, B["douves"], mat)
    disque(bois, pied + B["fond"], B["fond"] / 2, MAT)
    eau, _, epais = rond(G.primitives[B["eau"]])
    disque(pieces["eau"], eau.z + epais / 2 - e, epais, "eau")
    for rang in B["cercles"]:
        c, _, large = rond(G.primitives[rang])
        cercle(fer, "z", c, rayon(c.z) + B["cercle"] / 2, large, B["cercle"], 2 * B["douves"], "fer")
    # les outils du forgeron trempent, appuyés au bord : la pince, le puisoir
    dedans = rayon(bord) - e

    def appuye(angle, pose, monte, r):
        """Un outil de demi-épaisseur `r`, du fond de la cuve, à `pose` (part du rayon), au bord qui le porte sous `angle`, qu'il dépasse de `monte`."""
        u = Vector((math.cos(angle), math.sin(angle), 0))
        bout, appui = axe + u * dedans * pose, axe + u * (dedans - r)
        bout.z, appui.z = pied + B["fond"], bord
        return bout, appui + (appui - bout).normalized() * monte, u.cross(HAUT)
    mors, poignees, travers = appuye(2.7, 0.8, 0.2, 0.02)
    pince(fer, poignees, mors, travers, 0.012, 0.05, 0.62)
    cuiller, manche, travers = appuye(-0.5, 0.8, 0.17, 0.02)
    tournee(bois, manche, cuiller.lerp(manche, 0.45), HAUT, Y, 0.016, ((0.0, 0.8), (0.15, 1.0), (1.0, 0.7)), 10, MAT)
    fil(fer, cuiller.lerp(manche, 0.47), cuiller, 0.007, 6, "fer")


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
        decoupee(acier, [garde + monte * (l * t) + X * (demi * e) for t, e in L["contour"]], n, (0.0, L["epais"]), L["epais"] * 0.4, "acier")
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


BATIR = {"bac-de-trempe": baquet, "meule-de-remouleur": meule, "outils-muraux": outils,
         "presentoir-de-lames": presentoir, "bas-fourneau": fourneau}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], BRAISES), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
