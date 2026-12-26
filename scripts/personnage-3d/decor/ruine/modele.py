"""Les ruines (#5215) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le sommet qui
en sortirait. Un mur (`mur`) est fait d'assises de pierres qui le traversent, coupées par sa crête et par ses baies,
sur une âme plus mince qui bouche leurs joints ; ses deux bouts sont à fleur, pour que deux pans se joignent. Chaque
pièce est une coque close : une pierre, une pièce plate découpée, une moulure filée le long d'une ligne brisée
(`ruban`), un fût rompu (`rompu`), un éclat (`gravats`), une feuille de lierre, une pièce tournée, une planche, ceux de
`geometrie`. Chaque matériau du décor est un nœud à son nom. L'aléa est semé des codes de caractères de l'id du décor :
deux constructions rendent les mêmes octets."""
import math
from collections import namedtuple

from mathutils import Vector

import geometrie
from geometrie import (ANGLES, COTES, CYLINDRE, FRONT, HAUT, MAT, X, Y, anneau, apotheme, autour, barre, cap, coque,
                       decoupee, lisse, normales, octogone, partage, pave, planche, profile, rond, tourne, tournee)
from maille import poutre, tore, tube

DECORS = ("pan-de-mur-gothique", "pan-de-mur-gothique-brise", "pan-de-mur-a-etages", "pan-de-mur-ecroule",
          "pan-de-bibliotheque", "angle-de-mur", "souche-de-mur", "pilier-gothique", "pilier-gothique-brise",
          "tambours-de-colonne", "voute-tombee", "portail-gothique", "maitre-autel-de-sigmar", "charpente-tombee")

Emprise = namedtuple("Emprise", "pied u n dx dy h")
"""La boîte d'un mur : le milieu de son pied, le sens de sa longueur, celui de sa face, ses demi-côtés sur ces deux
sens et sa hauteur."""
Baie = namedtuple("Baie", "x demi bas naissance rayon")
"""Une baie d'un mur (m) : son axe, sa demi-largeur, son appui, la naissance de son arc brisé et le rayon de celui-ci,
nul pour un linteau droit."""


def emprise(G, rangs, u=X, n=FRONT):
    """L'`Emprise` de la réunion des boîtes de `rangs` de la recette, sa longueur sur `u` et sa face vers `n`."""
    boites = [pave(G.primitives[rang]) for rang in rangs]
    bas, haut = ([f(c[k] + s * cotes[k] / 2 for c, cotes in boites) for k in range(3)] for f, s in ((min, -1), (max, 1)))
    pied = Vector(((bas[0] + haut[0]) / 2, (bas[1] + haut[1]) / 2, bas[2]))
    demi = Vector((haut[0] - bas[0], haut[1] - bas[1], 0)) / 2
    return Emprise(pied, u, n, abs(demi.dot(u)), abs(demi.dot(n)), haut[2] - bas[2])


def lieu(E, x, z, y=0.0):
    """Le point du mur `E` à `x` le long de lui, à la hauteur `z`, à `y` devant son plan milieu (m)."""
    return E.pied + E.u * x + HAUT * z + E.n * y


def baie(E, B):
    """La `Baie` du mur `E` d'après `B` : son axe et sa demi-largeur en fractions de sa demi-longueur, son appui et sa
    naissance en fractions de sa hauteur, le rayon de son arc en demi-largeurs."""
    x, demi, bas, naissance, rayon = B
    return Baie(x * E.dx, demi * E.dx, bas * E.h, naissance * E.h, rayon * demi * E.dx)


def ouverture(B, z):
    """La demi-largeur de la baie `B` à la hauteur `z`, nulle hors d'elle."""
    dz = z - B.naissance
    if z < B.bas or (dz >= 0 and not B.rayon):
        return 0.0
    if dz <= 0:
        return B.demi
    return max(0.0, math.sqrt(max(0.0, B.rayon ** 2 - dz ** 2)) - (B.rayon - B.demi))


def arc_brise(B, ecart, pas):
    """La ligne brisée (x, z) de l'arc de la baie `B`, élargi d'`ecart`, de sa naissance de gauche à celle de droite,
    `pas` points par côté."""
    r, deport = B.rayon + ecart, B.rayon - B.demi
    cle = math.acos(deport / r)
    gauche = [(B.x + deport - r * math.cos(cle * k / pas), B.naissance + r * math.sin(cle * k / pas))
              for k in range(pas + 1)]
    return gauche + [(2 * B.x - x, z) for x, z in reversed(gauche[:-1])]


def troncons(crete, z):
    """Les bornes (x0, x1) où la `crete` [(x, hauteur)] passe au-dessus de `z`."""
    bords = [crete[0][0]] if crete[0][1] > z else []
    bords += [x0 + (x1 - x0) * (z - h0) / (h1 - h0) for (x0, h0), (x1, h1) in zip(crete, crete[1:])
              if (h0 > z) != (h1 > z)]
    bords += [crete[-1][0]] if crete[-1][1] > z else []
    return list(zip(bords[::2], bords[1::2]))


def morceaux(crete, baies, z):
    """Les morceaux d'une assise de milieu `z` entre la `crete` et les `baies` : leurs deux rives, chacune son abscisse
    et, contre une baie, cette baie et son côté."""
    pleins = [((x0, None), (x1, None)) for x0, x1 in troncons(crete, z)]
    for B in baies:
        demi = ouverture(B, z)
        if not demi:
            continue
        coupes = []
        for gauche, droite in pleins:
            if B.x + demi <= gauche[0] or B.x - demi >= droite[0]:
                coupes.append((gauche, droite))
                continue
            if B.x - demi > gauche[0]:
                coupes.append((gauche, (B.x - demi, (B, -1))))
            if B.x + demi < droite[0]:
                coupes.append(((B.x + demi, (B, 1)), droite))
        pleins = coupes
    return pleins


def rive(bord, z0, z1, retrait):
    """Les points (x, z) de la rive `bord` d'un morceau de `z0` à `z1`, à `retrait` d'elle : le long de sa baie, ou à
    l'aplomb."""
    x, contre = bord
    if not contre:
        return [(x + retrait, z0), (x + retrait, z1)]
    B, cote = contre
    return [(B.x + cote * (ouverture(B, max(z, B.bas)) if B.rayon else B.demi) + retrait, z)
            for z in (z0, (z0 + z1) / 2, z1)]


def mur(m, E, crete, baies, M, a):
    """Le mur `E` sous sa `crete` (parts de sa demi-longueur, de sa hauteur), percé de `baies`, d'après `M` (`MUR`) :
    par assise, des pierres traversantes aux joints croisés devant une âme en retrait."""
    ligne = [(x * E.dx, h * E.h) for x, h in crete]
    haut = E.h / round(E.h / M["assise"])
    joint, arete = haut * M["joint"], haut * M["arete"]
    fins = (ligne[0][0], ligne[-1][0])

    def fleur(x, sens):
        """Le retrait d'une rive à l'aplomb de `x` : nul au bout du mur."""
        return 0.0 if x in fins else sens * joint

    for k in range(round(E.h / haut)):
        z0, z1 = haut * k, haut * (k + 1)
        for gauche, droite in morceaux(ligne, baies, (z0 + z1) / 2):
            long = droite[0] - gauche[0]
            if long < haut * M["mince"]:
                continue
            nombre = max(1, round(long / (haut * M["pierre"])))
            parts = partage(a, nombre, M["ecart"])
            if k % 2 and nombre > 1:
                parts = [0.0] + [(p0 + p1) / 2 for p0, p1 in zip(parts, parts[1:])] + [1.0]
            bords = [gauche] + [(gauche[0] + long * p, None) for p in parts[1:-1]] + [droite]
            for b0, b1 in zip(bords, bords[1:]):
                tete = z1
                nue = not any(x0 < b1[0] and x1 > b0[0] for x0, x1 in troncons(ligne, z1 + haut / 2))
                if nue:
                    tete -= haut * a.uniform(*M["ebreche"])
                contour = rive(b0, z0 + joint, tete - joint, fleur(b0[0], 1))
                contour += reversed(rive(b1, z0 + joint, tete - joint, fleur(b1[0], -1)))
                face = E.dy * (1 - a.uniform(*M["parement"]))
                decoupee(m, [lieu(E, x, z) for x, z in contour], E.n, (-face, face), arete, "pierre")
                dessous = max(z0 - 2 * joint, 0)
                retrait_g, retrait_d = (2 * joint if nue or b is bout else 0.0 for b, bout in ((b0, gauche), (b1, droite)))
                ame = rive(b0, dessous, tete - 2 * joint, retrait_g) + list(reversed(rive(b1, dessous, tete - 2 * joint, -retrait_d)))
                coque(m, [[lieu(E, x, z, s * E.dy * M["ame"]) for x, z in ame] for s in COTES], "pierre")

def ruban(m, chemin, n, large, demi, arete, mat):
    """Une moulure filée le long de la ligne brisée `chemin` d'un plan normal à `n`, en onglet à ses sommets : large de
    `large` dans ce plan, de demi-épaisseur `demi` sur `n`, ses arêtes abattues d'`arete`."""
    sens = [(q - p).normalized() for p, q in zip(chemin, chemin[1:])]
    anneaux = []
    for p, t0, t1 in zip(chemin, sens[:1] + sens, sens + sens[-1:]):
        t = (t0 + t1).normalized()
        anneaux.append(octogone(p, t.cross(n), n, large / 2 / max(t.dot(t1), 0.5), demi, arete))
    coque(m, anneaux, mat)


def encadrement(m, E, B, A, avance=0.0):
    """La moulure d'une baie d'après `A` (en fractions de la demi-épaisseur du mur) : `large`, sa largeur, qui mord de
    sa moitié sur les pierres ; `saillie` devant chaque face ; `arete` ; `pas`, points par côté de l'arc."""
    large = E.dy * A["large"]
    ligne = arc_brise(B, large * A["recul"], A["pas"])
    ligne = [(ligne[0][0], B.bas)] + ligne + [(ligne[-1][0], B.bas)]
    ruban(m, [lieu(E, x, z, avance) for x, z in ligne], E.n, large, E.dy * (1 + A["saillie"]) - avance, large * A["arete"],
          "pierre")


def bloc(m, E, x, z0, z1, demi, avance, arete, mat="pierre"):
    """Une pièce droite de `z0` à `z1`, de demi-longueur `demi` autour de `x`, en saillie de `avance` devant la face
    du mur `E`, prise dans lui à mi-épaisseur."""
    y = E.dy / 2 + avance / 2
    planche(m, lieu(E, x - demi, (z0 + z1) / 2, y), lieu(E, x + demi, (z0 + z1) / 2, y), E.n, HAUT,
            E.dy / 2 + avance / 2, (z1 - z0) / 2, arete, mat)


def verriere(pieces, E, B, V, a):
    """Ce qui tient d'un vitrail dans la baie `B`, d'après `V` : `colonnes` et hauteur d'un `rang` de verres (en
    largeurs de colonne) ; part qui en `reste` au bord et au milieu ; `casse`, parts des verres entiers, puis cassés en
    biais ; `epais`, demi-épaisseur (part de celle du mur) ; ses `verres`, un matériau chacun, dont ceux
    du décor."""
    large = 2 * B.demi / V["colonnes"]
    pas, e = large * V["rang"], E.dy * V["epais"]
    verres = [verre for verre in V["verres"] if verre in pieces]
    for i in range(V["colonnes"]):
        bord = i in (0, V["colonnes"] - 1)
        for j in range(math.ceil((B.naissance + B.rayon - B.bas) / pas)):
            tire, forme, verre = a.random(), a.random(), verres[(i + 2 * j + (a.random() < 0.3)) % len(verres)]
            x0, x1, z0, z1 = -B.demi + i * large, -B.demi + (i + 1) * large, B.bas + j * pas, B.bas + (j + 1) * pas
            coins = [(max(-ouverture(B, z), min(ouverture(B, z), x)), z) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]
            if tire > V["reste"][0 if bord else 1] or min(coins[1][0] - coins[0][0], coins[2][0] - coins[3][0]) < large * 0.2:
                continue
            if forme > V["casse"][0]:
                bas = 2 if (i % 2 == 0) == (forme < V["casse"][1]) else 3
                coins[bas] = (coins[bas][0], z0 + pas * V["chute"])
            coque(pieces[verre], [[lieu(E, B.x + x, z, s * e) for x, z in coins] for s in COTES], verre)


def reseau(m, E, B, R):
    """Le remplage d'une baie d'après `R` (en fractions de sa demi-largeur) : un meneau, deux lancettes, un oculus, de
    `large` et de demi-épaisseur `demi`."""
    large, demi = B.demi * R["large"], B.demi * R["demi"]
    arete = large * R["arete"]
    ruban(m, [lieu(E, B.x, B.bas), lieu(E, B.x, B.naissance)], E.n, large, demi, arete, "pierre")
    for cote in COTES:
        lancette = Baie(B.x + cote * B.demi / 2, B.demi / 2, B.bas, B.naissance, B.rayon / 2)
        ruban(m, [lieu(E, x, z) for x, z in arc_brise(lancette, 0.0, R["pas"])], E.n, large, demi, arete, "pierre")
    hauteur, rayon, segments = R["oculus"]
    tore(m, "y", tuple(lieu(E, B.x, B.naissance + B.demi * hauteur)), B.demi * rayon, large / 2, *segments, "pierre")


def contrefort(m, E, primitive, C, a):
    """Un contrefort devant le mur `E`, à la place de la boîte `primitive` de la recette, d'après `C` : ses `ressauts`
    [(tête en parts de la hauteur de la boîte, profondeur en parts de la sienne)], chacun de pierres d'une `assise`
    (m) sous un `glacis` (pente, en parts de sa profondeur)."""
    c, cotes = pave(primitive)
    large, profond, haut = (abs(Vector(cotes).dot(v)) for v in (E.u, E.n, HAUT))
    x = (c - E.pied).dot(E.u)
    dos = E.dy * C["prise"]
    saillie = (c - E.pied).dot(E.n) + profond / 2 - E.dy
    bas = 0.0
    for rang, (tete, part) in enumerate(C["ressauts"]):
        tete, y = tete * haut, E.dy + saillie * part
        suivant = E.dy + saillie * (C["ressauts"][rang + 1][1] if rang + 1 < len(C["ressauts"]) else 0.0)
        nombre = max(1, round((tete - bas) / C["assise"]))
        pas = (tete - bas) / nombre
        joint = pas * C["joint"]
        for k in range(nombre):
            face, demi = y - saillie * a.uniform(*C["parement"]), large / 2 - saillie * a.uniform(*C["parement"])
            decoupee(m, [lieu(E, x + demi * sx, bas + pas * k + joint, face if sy > 0 else dos) for sx, sy in ANGLES],
                     HAUT, (0.0, pas - 2 * joint), pas * C["arete"], "pierre")
        coque(m, [[lieu(E, x + s * large * C["noyau"], z, p) for z, p in
                   ((bas, dos), (bas, y - 2 * joint), (tete, y - 2 * joint), (tete, dos))] for s in COTES], "pierre")
        monte = (y - suivant) * C["glacis"]
        decoupee(m, [lieu(E, 0, z, p) for z, p in ((tete, dos), (tete, y), (tete + monte, suivant), (tete + monte, dos))],
                 E.u, (x - large / 2, x + large / 2), pas * C["arete"], "pierre")
        bas = tete + monte


def gravats(m, E, places, C, a):
    """Des pierres tombées aux `places` [(x, devant le mur, taille)], en parts de la demi-longueur du mur `E`, d'après
    `C` : `pans`, leurs côtés ; `jeu` de leurs rayons ; `haut`, leur hauteur (parts de leur taille) ; `tete`, ce que
    garde leur dessus et ce dont il se déporte ; `arete`."""
    for x, y, taille in places:
        rayon = taille * E.dx / 2
        sol = lieu(E, x * E.dx, 0, E.dy + y * E.dx)
        tour = a.uniform(0, 360)
        pied = [sol + cap(tour + 360 * j / C["pans"]) * (rayon * a.uniform(*C["jeu"])) for j in range(C["pans"])]
        centre = sum(pied, Vector()) / len(pied)
        haut, garde = rayon * 2 * a.uniform(*C["haut"]), a.uniform(*C["tete"])
        deport = cap(a.uniform(0, 360)) * (rayon * C["deport"])
        penche = [a.uniform(1 - C["penche"], 1) for _ in pied]
        dessus = [centre.lerp(p, garde) + deport + HAUT * (haut * k) for p, k in zip(pied, penche)]
        arete = C["arete"]
        coque(m, [pied, [p.lerp(q, 1 - arete) for p, q in zip(pied, dessus)],
                  [q.lerp(centre + deport + HAUT * q.z, arete) for q in dessus]], "pierre")


def lierre(m, E, x, haut, L, a):
    """Un lierre au pied du mur `E`, à l'abscisse `x`, grimpé jusqu'à `haut` (parts de sa demi-longueur et de sa
    hauteur), d'après `L` : `brins` et leur `ecart` (m), `noeuds` d'un brin, `tige` (rayon, côtés), `feuilles` par
    mètre, leur `semis` autour du brin et leur demi-`taille` (m, tirées)."""
    for k in range(L["brins"]):
        monte = haut * E.h * a.uniform(*L["monte"])
        points = [lieu(E, x * E.dx + L["ecart"] * (k - (L["brins"] - 1) / 2) * 2 * t + L["ecart"] * a.uniform(-1, 1) * t,
                       monte * t, E.dy) for t in (j / L["noeuds"] for j in range(L["noeuds"] + 1))]
        chemin = lisse(points, 2)
        tube(m, chemin, *L["tige"], "lierre")
        for _ in range(round(monte * L["feuilles"])):
            p = chemin[a.randrange(1, len(chemin))]
            p = p + E.u * a.uniform(-L["semis"], L["semis"]) + HAUT * a.uniform(-L["semis"], L["semis"]) + E.n * L["tige"][0]
            t, r = a.uniform(0, 2 * math.pi), a.uniform(*L["taille"])
            d, v = autour(E.u, HAUT, t), autour(HAUT, -E.u, t)
            coque(m, [[p + d * r, p + v * (r * L["large"]), p - d * (r * L["large"]), p - v * (r * L["large"])]], "lierre",
                  p + E.n * (r * L["bombe"]))


def comete(m, centre, u, n, rayon, C, mat):
    """La comète à deux queues de Sigmar, son astre au `centre`, de `rayon`, dans le plan de `u` et du haut, en saillie
    de `C["saillie"]` (parts du rayon) vers `n` : `C["queues"]` contours et `C["pointes"]`, creux de l'astre."""
    e = rayon * C["saillie"]
    for contour in C["queues"]:
        decoupee(m, [centre + (u * x + HAUT * z) * rayon for x, z in contour], n, (0.0, e * C["plat"]), e * C["arete"], mat)
    nombre, creux = C["pointes"]
    astre = [centre + autour(HAUT, u, math.pi * k / nombre) * (rayon * (creux if k % 2 else 1)) for k in range(2 * nombre)]
    coque(m, [astre], mat, centre + n * e)


def pan_gothique(D, G, pieces, a):
    """Un pan de mur gothique d'après `GOTHIQUE` : mur à crête ébréchée, baie en arc brisé, son encadrement, son
    remplage et ce qui reste du vitrail, bandeau, deux contreforts, lierre, pierres tombées."""
    P, m = D["GOTHIQUE"], pieces["pierre"]
    E = emprise(G, P["mur"])
    B = baie(E, P["baie"])
    mur(m, E, P["crete"], [B], D["MUR"], a)
    encadrement(m, E, B, D["ENCADREMENT"])
    reseau(m, E, B, D["RESEAU"])
    verriere(pieces, E, B, D["VITRAIL"], a)
    garnir(D, G, pieces, E, P, a)


def garnir(D, G, pieces, E, P, a):
    """Ce que partagent les pans de mur, d'après leur table `P` : leurs `bandeaux` (hauteur, épaisseur et saillie, en
    parts de la hauteur du mur, de x à x), leurs `contreforts`, leur `lierre` et leurs `gravats`."""
    m = pieces["pierre"]
    for x0, x1, z, epais, avance in P.get("bandeaux", ()):
        bloc(m, E, (x0 + x1) / 2 * E.dx, z * E.h, (z + epais) * E.h, (x1 - x0) / 2 * E.dx, avance * E.h, epais * E.h * 0.2)
    for rang in P.get("contreforts", ()):
        contrefort(m, E, G.primitives[rang], D["CONTREFORT"], a)
    for x, haut in P.get("lierre", ()):
        lierre(pieces["lierre"], E, x, haut, D["LIERRE"], a)
    gravats(m, E, P["gravats"], D["GRAVATS"], a)


def pan_gothique_brise(D, G, pieces, a):
    """Un pan de mur gothique brisé d'après `BRISE` : la baie ouverte par le haut, ses deux jambages dont l'un garde le
    départ de l'arc, un meneau rompu, des verres au bord."""
    P, m = D["BRISE"], pieces["pierre"]
    E = emprise(G, P["mur"])
    B = baie(E, P["baie"])
    mur(m, E, P["crete"], [], D["MUR"], a)
    A = D["ENCADREMENT"]
    large = E.dy * A["large"]
    arc = arc_brise(B, large * A["recul"], A["pas"])
    haut, bas = P["jambages"]
    gauche = [(arc[0][0], B.bas)] + arc[:haut]
    droite = [(arc[-1][0], B.bas), (arc[-1][0], B.bas + (B.naissance - B.bas) * bas)]
    for ligne in (gauche, droite):
        ruban(m, [lieu(E, x, z) for x, z in ligne], E.n, large, E.dy * (1 + A["saillie"]), large * A["arete"], "pierre")
    R = D["RESEAU"]
    rompu(m, lieu(E, B.x, B.bas), lieu(E, B.x, B.bas + (B.naissance - B.bas) * P["meneau"]), B.demi * R["large"] / 2, 6,
          D["ROMPU"], a, "pierre")
    verriere(pieces, E, B._replace(naissance=B.bas + (B.naissance - B.bas) * bas, rayon=B.demi),
             {**D["VITRAIL"], "reste": P["reste"]}, a)
    garnir(D, G, pieces, E, P, a)


def fenetre(D, pieces, E, B, F, a):
    """Une fenêtre droite d'un mur d'après `F` (en parts de sa demi-largeur) : `appui` et `linteau` (débord, hauteur,
    saillie), sa `croisee` de bois : largeur de ses fers et part de sa hauteur où croise la traverse, nulle pour
    rien."""
    m = pieces["pierre"]
    for nom, z, sens in (("appui", B.bas, -1), ("linteau", B.naissance, 1)):
        debord, haut, avance = (B.demi * part for part in F[nom])
        z0, z1 = sorted((z, z + sens * haut))
        bloc(m, E, B.x, z0, z1, B.demi + debord, avance, haut * 0.2)
        if sens > 0:
            bloc(m, E._replace(n=-E.n), B.x, z0, z1, B.demi + debord, avance, haut * 0.2)
    large, montant, traverse = F["croisee"]
    e, haut = B.demi * large, B.naissance - B.bas
    if montant:
        planche(pieces[MAT], lieu(E, B.x, B.bas), lieu(E, B.x, B.bas + haut * montant), E.u, E.n, e, e, e * D["ARETE"])
    if traverse:
        z = B.bas + haut * traverse
        planche(pieces[MAT], lieu(E, B.x - B.demi, z), lieu(E, B.x + B.demi, z), HAUT, E.n, e, e * 0.8, e * D["ARETE"])


def pan_a_etages(D, G, pieces, a):
    """Un pan de mur à étages d'après `ETAGES` : fenêtres, trace du plancher et solives rompues, cheminée du bas."""
    P, m, bois, ombre = D["ETAGES"], pieces["pierre"], pieces[MAT], pieces["ombre"]
    E = emprise(G, P["mur"])
    baies = [baie(E, B) for B, _ in P["fenetres"]]
    mur(m, E, P["crete"], baies, D["MUR"], a)
    for B, (_, croisee) in zip(baies, P["fenetres"]):
        fenetre(D, pieces, E, B, {**D["FENETRE"], "croisee": croisee}, a)
    S = P["plancher"]
    z, cote = S["hauteur"] * E.h, S["cote"] * E.dx
    for x, portee, chute in S["solives"]:
        if portee:
            planche(bois, lieu(E, x * E.dx, z, 0.0), lieu(E, x * E.dx, z - chute * E.dx, E.dy + portee * E.dx), E.u, HAUT,
                    cote, cote, cote * D["ARETE"] * 2)
        else:
            bloc(ombre, E, x * E.dx, z - cote, z + cote, cote, S["trou"] * E.dx, cote * 0.05, "ombre")
    C = P["cheminee"]
    c, (large, profond, haut) = pave(G.primitives[C["corps"]])
    x, face, pied = c.x - E.pied.x, E.dy, E.dy + profond * C["saillie"]
    jambe = large / 2 * C["jambage"]
    for cote in COTES:
        planche(m, lieu(E, x + cote * (large / 2 - jambe), 0, face + (pied - face) / 2),
                lieu(E, x + cote * (large / 2 - jambe), haut * C["linteau"][0], face + (pied - face) / 2), E.u, E.n, jambe,
                (pied - face) / 2, jambe * 0.12, "pierre")
    bloc(m, E, x, haut * C["linteau"][0], haut * C["linteau"][1], large / 2, pied - face, haut * 0.02)
    bloc(m, E, x, 0.0, haut * C["sole"], large / 2 * C["avant_sole"], (pied - face) * C["avant_sole"], haut * 0.01)
    bloc(ombre, E, x, haut * C["sole"], haut * C["linteau"][0], large / 2 - jambe, (pied - face) * C["fond"], 0.002, "ombre")
    anneaux = []
    for t, part_x, part_y in C["hotte"]:
        demi, y = large / 2 * part_x, face + (pied - face) * part_y
        anneaux.append([lieu(E, x + s * demi, haut * t, p) for s, p in ((-1, 0), (1, 0), (1, y), (-1, y))])
    coque(m, anneaux, "pierre")
    garnir(D, G, pieces, E, P, a)


def pan_ecroule(D, G, pieces, a):
    """Un pan de mur écroulé d'après `ECROULE` : sa crête en escalier, sa fenêtre, son éboulis."""
    P = D["ECROULE"]
    E = emprise(G, P["mur"])
    B = baie(E, P["fenetre"])
    mur(pieces["pierre"], E, P["crete"], [B], D["MUR"], a)
    fenetre(D, pieces, E, B, {**D["FENETRE"], "croisee": (0, 0, 0)}, a)
    garnir(D, G, pieces, E, P, a)


def rayonnage(pieces, E, primitive, R, D, a):
    """Un corps de rayonnages devant le mur `E`, à la place de la boîte `primitive` de la recette, d'après `R` : ses
    montants tous les `travee`, ses tablettes tous les `rang` (m), sa `corniche`, son fond, et ses livres : `livre`,
    largeur et hauteur tirées (m, part du rang), part des places `vides`, `cuirs`, un matériau chacun."""
    c, (large, _, haut) = pave(primitive)
    x, bas = c.x - E.pied.x, c.z - haut / 2
    face, e = E.dy + (pave(primitive)[1][1]) * R["profondeur"], R["planche"]
    m, arete = pieces[MAT], R["planche"] * D["ARETE"] * 2
    milieu, creux = (E.dy + face) / 2, (face - E.dy) / 2
    travees = max(1, round(large / R["travee"]))
    rangs = max(1, round(haut / R["rang"]))
    for k in range(travees + 1):
        px = x - large / 2 + e + (large - 2 * e) * k / travees
        planche(m, lieu(E, px, bas, milieu), lieu(E, px, bas + haut, milieu), E.u, E.n, e, creux, arete)
    bloc(m, E, x, bas, bas + haut, large / 2 - e, creux * R["fond"], 0.002, MAT)
    for k in range(rangs + 1):
        z = bas + e + (haut - 2 * e) * k / rangs
        bloc(m, E, x, z - e, z + e, large / 2 + (R["corniche"] if k == rangs else 0), face - E.dy + (R["corniche"] if k == rangs else 0), arete, MAT)
    pas = (haut - 2 * e) / rangs
    for t in range(travees):
        x0 = x - large / 2 + 2 * e + (large - 2 * e) * t / travees
        x1 = x - large / 2 + (large - 2 * e) * (t + 1) / travees
        for k in range(rangs):
            z, p = bas + 2 * e + pas * k, x0
            while p < x1 - R["livre"][0][0]:
                dos = min(a.uniform(*R["livre"][0]), x1 - p)
                haute, recul, cuir = (pas - 2 * e) * a.uniform(*R["livre"][1]), a.uniform(0.1, 0.35), a.choice(R["cuirs"])
                if a.random() > R["vides"]:
                    y = face - (face - E.dy) * recul
                    poutre(pieces[cuir], lieu(E, p + dos / 2, z, (y + milieu) / 2), lieu(E, p + dos / 2, z + haute, (y + milieu) / 2),
                           y - milieu, dos * 0.94, E.u, cuir)
                p += dos


def pan_de_bibliotheque(D, G, pieces, a):
    """Un pan de mur de bibliothèque d'après `BIBLIOTHEQUE` : la haute baie entre deux corps de rayonnages, un corps
    bas, la coursive rompue et sa rambarde, l'échelle."""
    P, m, bois = D["BIBLIOTHEQUE"], pieces["pierre"], pieces[MAT]
    E = emprise(G, P["mur"])
    B = baie(E, P["baie"])
    mur(m, E, P["crete"], [B], D["MUR"], a)
    encadrement(m, E, B, D["ENCADREMENT"])
    reseau(m, E, B, D["RESEAU"])
    verriere(pieces, E, B, D["VITRAIL"], a)
    for rang in P["corps"]:
        rayonnage(pieces, E, G.primitives[rang], D["RAYONNAGE"], D, a)
    C = P["coursive"]
    c, (large, profond, epais) = pave(G.primitives[C["rang"]])
    x0, y1 = c.x - large / 2, E.dy + profond
    bornes = [E.dy + profond * part for part in partage(a, C["planches"], 0.1)]
    fins = [(x0, c.x + large / 2 - large * a.uniform(*C["rompt"])) for _ in bornes[1:]]
    bouts = [(E.dx * C["reste"] + large * a.uniform(0, C["rompt"][1]), E.dx) for _ in bornes[1:]]
    for rang, ((p0, p1), long_, court) in enumerate(zip(zip(bornes, bornes[1:]), fins, bouts)):
        for g, d in (long_, court)[:2 if rang < C["prises"] else 1]:
            planche(bois, lieu(E, g, c.z, (p0 + p1) / 2), lieu(E, d, c.z, (p0 + p1) / 2), E.n, HAUT, (p1 - p0) / 2 * 0.97,
                    epais / 2, epais * 0.08)
    R = C["rambarde"]
    places = [x0 + large * part for part in R["poteaux"]]
    y, tete, r = y1 - R["rayon"] * 2, c.z + epais / 2 + R["hauteur"], R["rayon"]
    for k, x in enumerate(places):
        gros = r * (1.5 if k % 2 == 0 else 1)
        planche(bois, lieu(E, x, c.z, y), lieu(E, x, tete, y), E.u, E.n, gros, gros, gros * 0.2)
    planche(bois, lieu(E, x0, tete, y), lieu(E, places[-1] + r, tete, y), E.n, HAUT, r * 1.6, r * 1.2, r * 0.3)
    H = P["echelle"]
    y, haut = E.dy + H["devant"], c.z - epais / 2
    for s in COTES:
        planche(bois, lieu(E, (H["x"] + s * H["demi"]) * E.dx, 0, y), lieu(E, (H["x"] + s * H["demi"]) * E.dx, haut, y), E.u,
                E.n, H["bois"], H["bois"], H["bois"] * 0.2)
    for k in range(1, H["barreaux"] + 1):
        z = haut * k / (H["barreaux"] + 1)
        planche(bois, lieu(E, (H["x"] - H["demi"]) * E.dx, z, y), lieu(E, (H["x"] + H["demi"]) * E.dx, z, y), E.n, HAUT,
                H["bois"] * 0.7, H["bois"] * 0.7, H["bois"] * 0.2)


def angle_de_mur(D, G, pieces, a):
    """L'angle de deux murs d'après `ANGLE` : l'un d'un bout à l'autre, l'autre qui bute contre lui."""
    P, m = D["ANGLE"], pieces["pierre"]
    E = emprise(G, P["long"])
    mur(m, E, P["crete"], [], D["MUR"], a)
    F = emprise(G, P["retour"], FRONT, X)
    mur(m, F, P["crete_du_retour"], [], D["MUR"], a)
    gravats(m, E, P["gravats"], D["GRAVATS"], a)


def souche_de_mur(D, G, pieces, a):
    """Une souche de mur d'après `SOUCHE` : crête en marches, lierre, éboulis."""
    P = D["SOUCHE"]
    E = emprise(G, P["mur"])
    mur(pieces["pierre"], E, P["crete"], [], {**D["MUR"], **P["taille"]}, a)
    garnir(D, G, pieces, E, P, a)


def rompu(m, a0, a1, rayon, cotes, R, a, mat):
    """Un fût de `rayon` à `cotes` côtés dressé de `a0`, rompu autour de `a1` d'après `R` (en fractions de son
    rayon) : `jeu`, hauteur tirée de chaque arête de la cassure ; `coeur`, son creux."""
    tete = [p + HAUT * (rayon * a.uniform(-R["jeu"], R["jeu"])) for p in anneau(a1, X, Y, rayon, cotes)]
    coque(m, [anneau(a0, X, Y, rayon, cotes), tete], mat, a1 - HAUT * (rayon * R["coeur"]))


def faisceau(m, pied, rayon, F):
    """Les pieds des colonnettes d'un pilier fasciculé d'après `F` (en fractions de son `rayon`), et leur rayon : le
    noyau, puis `colonnettes` autour de lui."""
    nombre, place, fin = F["colonnettes"]
    return [(pied, rayon * F["noyau"])] + [(pied + cap(F["cap"] + 360 * k / nombre) * (rayon * place), rayon * fin)
                                          for k in range(nombre)]


def pilier_gothique(D, G, pieces, a):
    """Un pilier gothique d'après `PILIER` : socle à pans, faisceau de colonnettes bagué, chapiteau, tailloir, le
    départ rompu des nervures de la voûte."""
    P, F, m = D["PILIER"], D["FAISCEAU"], pieces["pierre"]
    socle, fut, chapiteau, tailloir, sommier = (G.primitives[P[nom]] for nom in ("socle", "fut", "chapiteau", "tailloir",
                                                                                "sommier"))
    tourne(m, socle, F["socle"], socle["sides"], "pierre")
    f, _, long = rond(fut)
    rayon = apotheme(fut)
    pied = f - HAUT * (long / 2)
    for p, r in faisceau(m, pied, rayon, F):
        tournee(m, p, p + HAUT * long, X, Y, r, F["fut"], F["cotes"], "pierre")
    for rang in P["bagues"]:
        tourne(m, G.primitives[rang], F["bague"], F["cotes_bague"], "pierre")
    tourne(m, chapiteau, P["corbeille"], P["cotes"], "pierre")
    tourne(m, tailloir, P["abaque"], tailloir["sides"], "pierre")
    s, r, haut = rond(sommier)
    base = s - HAUT * (haut / 2)
    rompu(m, base, base + HAUT * (haut * P["reste"]), r * P["coeur"], P["pans"], D["ROMPU"], a, "pierre")
    _, r_tailloir, _ = rond(tailloir)
    N = P["nervures"]
    for azimut, garde in N["reste"]:
        d = cap(azimut)
        chemin = [base + d * (r_tailloir * (N["depart"] + N["portee"] * t * garde)) + HAUT * (haut * garde * N["monte"] * t * (1.6 - 0.6 * t))
                  for t in (k / N["pas"] for k in range(N["pas"] + 1))]
        ruban(m, chemin, d.cross(HAUT), r_tailloir * N["large"], r_tailloir * N["large"] / 2, r_tailloir * N["large"] * 0.2, "pierre")


def pilier_brise(D, G, pieces, a):
    """Un pilier gothique brisé d'après `PILIER_BRISE` : socle à pans, faisceau rompu à des hauteurs inégales, bague."""
    P, F, m = D["PILIER_BRISE"], D["FAISCEAU"], pieces["pierre"]
    socle, fut = G.primitives[P["socle"]], G.primitives[P["fut"]]
    tourne(m, socle, F["socle"], socle["sides"], "pierre")
    f, _, long = rond(fut)
    h, _, long_h = rond(G.primitives[P["colonnette"]])
    pied = f - HAUT * (long / 2)
    vers = (h - f)
    vers = Vector((vers.x, vers.y, 0)).normalized()
    for k, (p, r) in enumerate(faisceau(m, pied, apotheme(fut), F)):
        haute = P["noyau"] if k == 0 else 0.0
        if k:
            haute = P["restes"][(k - 1) % len(P["restes"])]
            if (p - pied).normalized().dot(vers) > P["haute"]:
                haute = (h.z + long_h / 2 - pied.z) / long
        rompu(m, p, p + HAUT * (long * haute), r, F["cotes"], D["ROMPU"], a, "pierre")
    z, demi = P["bague"]
    tournee(m, pied + HAUT * (long * (z - demi)), pied + HAUT * (long * (z + demi)), X, Y, apotheme(fut), F["bague"],
            F["cotes_bague"], "pierre")
    gravats(m, Emprise(Vector((f.x, f.y, 0)), X, FRONT, 1.0, 0.0, 1.0), P["gravats"], D["GRAVATS"], a)


def tambours(D, G, pieces, a):
    """Des tambours de colonne d'après `TAMBOURS` : l'un debout, à pans, deux couchés, leurs lits creusés, des éclats."""
    P, m = D["TAMBOURS"], pieces["pierre"]
    debout = G.primitives[P["debout"]]
    tourne(m, debout, P["lits"], P["cotes"], "pierre")
    for rang, azimut in P["couches"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        fil, rayon = cap(azimut), lz / 2 * P["rayon"]
        demi = min(lx, ly) / 2 * P["long"]
        axe = Vector((c.x, c.y, rayon * math.cos(math.pi / P["cotes"])))
        tournee(m, axe - fil * demi, axe + fil * demi, *normales(fil), rayon, P["lits"], P["cotes"], "pierre")
    gravats(m, Emprise(Vector((0, 0, 0)), X, FRONT, 1.0, 0.0, 1.0), P["gravats"], D["GRAVATS"], a)


def voute(D, G, pieces, a):
    """Une voûte tombée d'après `VOUTE` : un quartier de voile appareillé, posé sur ses rives, ses nervures, la clef
    dorée, son éboulis."""
    P, m = D["VOUTE"], pieces["pierre"]
    E = emprise(G, P["blocs"])
    n, k = P["rangs"]
    s0, s1 = P["profil"]

    def voile(u, v, sous=0.0):
        """Le point du voile aux parts `u` et `v` de ses deux sens, à `sous` (m) sous son extrados, au sol au plus bas."""
        z = E.h * (P["rive"] + (1 - P["rive"]) * math.sin(math.pi * (s0 + (s1 - s0) * u)) * (1 - P["chute"] * abs(2 * v - 1) ** P["galbe"]))
        return lieu(E, E.dx * P["portee"] * (2 * u - 1), max(z - sous, 0.0), E.dy * P["portee"] * (2 * v - 1))
    e, jour = P["epais"], P["joint"]
    for i in range(n):
        for j in range(k):
            if (i, j) in P["manque"]:
                continue
            coins = [((i + jour) / n, (j + jour) / k), ((i + 1 - jour) / n, (j + jour) / k),
                     ((i + 1 - jour) / n, (j + 1 - jour) / k), ((i + jour) / n, (j + 1 - jour) / k)]
            leve = e * a.uniform(0, P["jeu"])
            coque(m, [[voile(u, v, e) for u, v in coins], [voile(u, v, leve) for u, v in coins]], "pierre")
    N = P["nervures"]
    for (u0, v0), (u1, v1) in N["lignes"]:
        chemin = [voile(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, -N["saillie"]) for t in (i / N["pas"] for i in range(N["pas"] + 1))]
        travers = (chemin[-1] - chemin[0]).cross(HAUT).normalized()
        ruban(m, chemin, travers, N["large"], N["large"] / 2, N["large"] * 0.2, "pierre")
    u, v, rayon, haut = P["clef"]
    p = voile(u, v, haut / 2)
    tournee(pieces["or"], p, p + HAUT * haut, X, Y, rayon, P["bouton"], 10, "or")
    gravats(m, E, P["gravats"], D["GRAVATS"], a)


def portail(D, G, pieces, a):
    """Un portail gothique d'après `PORTAIL` : piédroits et gâble en ruine, voussures étagées sur leurs colonnettes,
    linteau, tympan à la comète, rose aveugle, contreforts, seuil."""
    P, m = D["PORTAIL"], pieces["pierre"]
    E = emprise(G, P["mur"])
    B = baie(E, P["baie"])
    mur(m, E, P["crete"], [B], D["MUR"], a)
    for ecart, large, avance in P["voussures"]:
        ligne = arc_brise(B, ecart * E.dx, P["pas"])
        ligne = [(ligne[0][0], 0.0)] + ligne + [(ligne[-1][0], 0.0)]
        demi = E.dy * avance
        ruban(m, [lieu(E, x, z) for x, z in ligne], E.n, large * E.dx, demi, large * E.dx * 0.25, "pierre")
    haut_l, demi_l = P["linteau"]
    bloc_ = lieu(E, 0, B.naissance)
    planche(m, bloc_ - E.u * B.demi, bloc_ + E.u * B.demi, E.n, HAUT, E.dy * demi_l, haut_l * E.h, haut_l * E.h * 0.2, "pierre")
    tympan = [lieu(E, x, z) for x, z in arc_brise(B, 0.0, P["pas"])]
    decoupee(m, tympan, E.n, (-E.dy * P["tympan"], E.dy * P["tympan"]), 0.01, "pierre")
    x, z, rayon = P["comete"]
    comete(pieces["or"], lieu(E, x * E.dx, B.naissance + z * E.h, E.dy * P["tympan"]), E.u, E.n, rayon * E.dx, D["COMETE"], "or")
    C = P["colonnettes"]
    for cote in COTES:
        for part in C["places"]:
            pied = lieu(E, cote * part * E.dx, 0, E.dy + C["avance"] * E.dx)
            tournee(m, pied, pied + HAUT * (B.naissance * C["tete"]), X, Y, C["rayon"] * E.dx, C["profil"], C["cotes"], "pierre")
    x, z, rayon, epais, rais = P["rose"]
    c, r = lieu(E, x * E.dx, z * E.h, E.dy), rayon * E.dx
    e = epais * E.dx
    tournee(pieces["ombre"], c - E.n * e, c + E.n * (e * 0.3), E.u, HAUT, r, CYLINDRE, 20, "ombre")
    tore(m, "y", tuple(c), r, e, 20, 5, "pierre")
    tournee(m, c, c + E.n * e, E.u, HAUT, r * 0.28, CYLINDRE, 10, "pierre")
    for k in range(rais):
        d = autour(E.u, HAUT, math.pi * (2 * k / rais) + 0.26)
        ruban(m, [c + d * (r * 0.15), c + d * r], E.n, e * 0.9, e * 0.9, e * 0.2, "pierre")
    for ligne in P["rampants"]:
        ruban(m, [lieu(E, x * E.dx, z * E.h) for x, z in ligne], E.n, P["chaperon"][0] * E.dx, E.dy * P["chaperon"][1],
              P["chaperon"][0] * E.dx * 0.2, "pierre")
    garnir(D, G, pieces, E, P, a)
    profile(m, G.primitives[P["seuil"]], "h", D["DEGRE"], "pierre")


def maitre_autel(D, G, pieces, a):
    """Le maître-autel de Sigmar d'après `AUTEL` : degrés, retable au gâble ébréché et sa tenture, comète d'or,
    pinacles, autel et sa nappe, le marteau dressé, des cierges."""
    P, m, or_, fer = D["AUTEL"], pieces["pierre"], pieces["or"], pieces["fer"]
    for rang in P["degres"]:
        profile(m, G.primitives[rang], "h", D["DEGRE"], "pierre")
    E = emprise(G, P["retable"])
    decoupee(m, [lieu(E, x * E.dx, z * E.h) for x, z in P["gable"]], E.n, (-E.dy, E.dy * P["corps"]), 0.02, "pierre")
    tenture = [lieu(E, x * E.dx, z * E.h) for x, z in P["tenture"]]
    decoupee(pieces["toile"], tenture, E.n, (0.0, E.dy * P["toile"]), 0.008, "toile")
    ruban(or_, tenture[1:-1], E.n, P["galon"] * E.dx, E.dy * (P["toile"] + 0.06), P["galon"] * E.dx * 0.25, "or")
    ruban(m, [lieu(E, x * E.dx, z * E.h) for x, z in P["rampant"]], E.n, P["chaperon"] * E.dx, E.dy * 1.02, 0.015, "pierre")
    x, z, rayon = P["comete"]
    comete(or_, lieu(E, x * E.dx, z * E.h, E.dy * P["toile"]), E.u, E.n, rayon * E.dx, D["COMETE"], "or")
    x, tete, pointe, rayon = P["pinacle"]
    for cote in COTES:
        p = lieu(E, cote * x * E.dx, 0, E.dy)
        r = rayon * E.dx
        tournee(m, p, p + HAUT * (tete * E.h), X, Y, r, CYLINDRE, 8, "pierre")
        tournee(or_, p + HAUT * (tete * E.h), p + HAUT * (pointe * E.h), X, Y, r * 1.35, P["fleche"], 8, "or")
    corps, table = G.primitives[P["massif"]], G.primitives[P["table"]]
    profile(m, corps, "h", P["pilier"], "pierre")
    profile(m, table, "h", D["DEGRE"], "pierre")
    c, (tx, ty, tz) = pave(table)
    N = P["nappe"]
    dessus, face, e = c.z + tz / 2, c - Y * (ty / 2 + N["epais"] / 2), N["epais"]
    demi = tx / 2 * N["demi"]
    planche(pieces["toile"], Vector((c.x - demi, c.y, dessus)), Vector((c.x + demi, c.y, dessus)), Y, HAUT, ty / 2 + e, e / 2,
            e * 0.2, "toile")
    decoupee(pieces["toile"], [Vector((c.x + demi * x, face.y, dessus - N["chute"] * z)) for x, z in N["bord"]], Y,
             (-e / 2, e / 2), e * 0.2, "toile")
    planche(or_, Vector((c.x - demi, face.y, dessus - N["chute"] * 0.3)), Vector((c.x + demi, face.y, dessus - N["chute"] * 0.3)),
            Y, HAUT, e * 0.8, N["chute"] * 0.03, e * 0.1, "or")
    manche, _ = pave(G.primitives[P["manche"]])
    r = pave(G.primitives[P["manche"]])[1][0] / 2
    t, (hx, hy, hz) = pave(G.primitives[P["tete"]])
    tournee(pieces[MAT], Vector((manche.x, manche.y, dessus)), Vector((manche.x, manche.y, t.z)), X, Y, r * 0.75, CYLINDRE, 8)
    for part in P["viroles"]:
        z = dessus + (t.z - hz / 2 - dessus) * part
        tournee(or_, Vector((manche.x, manche.y, z - r * 0.3)), Vector((manche.x, manche.y, z + r * 0.3)), X, Y, r, CYLINDRE, 8, "or")
    for x0, x1, part, mat in P["marteau"]:
        planche(or_ if mat == "or" else fer, t + X * (hx / 2 * x0), t + X * (hx / 2 * x1), Y, HAUT, hy / 2 * part, hz / 2 * part,
                hz * 0.06, mat)
    for x, haut in P["cierges"]:
        p = Vector((c.x + tx / 2 * x, c.y - ty * 0.2, dessus))
        tournee(pieces["cire"], p, p + HAUT * haut, X, Y, P["cire"], ((0.0, 1.5), (0.08, 1.0), (0.9, 0.9), (1.0, 0.3)), 7, "cire")
    F = emprise(G, P["degres"][:1])
    gravats(m, Emprise(F.pied, X, FRONT, 1.0, 0.0, 1.0), P["gravats"], D["GRAVATS"], a)


def charpente(D, G, pieces, a):
    """Une charpente tombée d'après `CHARPENTE` : entraits et chevrons rompus en travers, ardoises semées."""
    P, bois, ardoise = D["CHARPENTE"], pieces[MAT], pieces["ardoise"]
    E = emprise(G, P["bois"])
    for (x0, y0, z0), (x1, y1, z1), cote in P["pieces"]:
        p, q = lieu(E, x0 * E.dx, z0 * E.h, y0 * E.dy), lieu(E, x1 * E.dx, z1 * E.h, y1 * E.dy)
        fil = (q - p).normalized()
        travers = fil.cross(HAUT).normalized()
        v, demi = fil.cross(travers), cote * E.h
        long = (q - p).length
        barre(bois, [(p, demi, demi, demi * 0.15), (p + fil * (long * 0.9), demi, demi, demi * 0.15),
                     (p + fil * (long * 0.95), demi * 0.8, demi * 0.6, demi * 0.15), (q, demi * 0.3, demi * 0.25, demi * 0.05)],
              travers, v)
    T = P["ardoises"]
    for (x0, x1, y0, y1, nombre) in T["semis"]:
        for _ in range(nombre):
            c = lieu(E, a.uniform(x0, x1) * E.dx, 0, a.uniform(y0, y1) * E.dy)
            d = cap(a.uniform(0, 360)) * (T["long"] / 2)
            pose, leve = T["epais"] / 2 + a.uniform(0, T["tas"]), a.uniform(0, T["leve"])
            poutre(ardoise, c - d + HAUT * pose, c + d + HAUT * (pose + leve), T["large"], T["epais"], HAUT, "ardoise")
    gravats(pieces["pierre"], Emprise(E.pied, X, FRONT, 1.0, 0.0, 1.0), P["gravats"], D["GRAVATS"], a)


BATIR = dict(zip(DECORS, (pan_gothique, pan_gothique_brise, pan_a_etages, pan_ecroule, pan_de_bibliotheque, angle_de_mur,
                          souche_de_mur, pilier_gothique, pilier_brise, tambours, voute, portail, maitre_autel, charpente)))


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
