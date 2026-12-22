"""La boulangerie (#7142, #7260) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa
recette (`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le
sommet qui en sortirait. Chaque pièce est une coque close : un pain et un sac, leurs anneaux aplatis dessous ; un plat,
un profil tourné ; les massifs, l'arc, les planches et les charbons, ceux de `geometrie`. Chaque matériau est un nœud à
son nom, les braises celui qui luit (`gabarit.NOEUD_EMISSIF`). L'aléa est semé des codes de caractères de l'id du
décor : deux constructions rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (BRAISES, COTES, FRONT, HAUT, MAT, X, Y, appareil, assise, autour, barre, bordage, charbons,
                       claveau, coque, cylindre, pave, planche, profilee, rond, tore, tour)
from gabarit import NOEUD_EMISSIF

DECORS = ("four-a-pain", "comptoir-de-boutique", "etageres-de-pains", "sacs-de-grain")


def four(D, G, pieces, a):
    """Un four à pain d'après `FOUR` : socle et sole de pierre, massif de briques percé de sa gueule en plein cintre,
    voûte enduite, conduit, noir du four, braises et seuil de fer."""
    F, pierre, brique = D["FOUR"], pieces["pierre"], pieces["brique"]
    boites = {nom: pave(G.primitives[F[nom]]) for nom in ("socle", "sole", "corps", "bandeau", "noir", "braises", "seuil",
                                                          "gradin", "conduit")}

    c, cotes = boites["socle"]
    dessus, _ = appareil(pierre, c, cotes, c.z - cotes[2] / 2, c.z + cotes[2] / 2, F["pied"], D["TAILLE"], a, {})
    c, (lx, ly, lz) = boites["sole"]
    seuil = c.z + lz / 2
    profilee(pierre, Vector((c.x, c.y, dessus)), Vector((c.x, c.y, seuil)), (lx / 2, ly / 2), F["dalle"], "pierre")

    c, (lx, ly, lz) = boites["corps"]
    cb, (bx, by, bz) = boites["bandeau"]
    devant, derriere = cb.y - by / 2, c.y + ly / 2
    tete = c.z + lz / 2
    centre, cotes = Vector((c.x, (devant + derriere) / 2, c.z)), (lx, derriere - devant, tete - seuil)
    N, K = F["gueule"], D["TAILLE_DE_BRIQUE"]
    cn, (nx, ny, nz) = boites["noir"]
    haut_d_assise = cotes[2] / F["massif"]["assises"]
    linteau = seuil + haut_d_assise * math.ceil((cn.z + nz / 2 - seuil) / haut_d_assise - 1e-6)
    appareil(brique, centre, cotes, seuil, tete, F["massif"], K, a,
             {-1: ((-bx / 2, bx / 2), (seuil, linteau))}, "brique")

    naissance = seuil + (linteau - seuil) * N["naissance"]
    rayon, demi = (linteau - naissance) * 0.76, by * N["profondeur"]
    foyer = Vector((c.x, devant + demi, naissance))
    coin = math.atan2(linteau - naissance, bx / 2)
    joints = [coin * k / N["cote"] for k in range(N["cote"])]
    joints += [coin + (math.pi - 2 * coin) * k / N["tete"] for k in range(N["tete"] + 1)]
    joints += [math.pi - coin * k / N["cote"] for k in reversed(range(N["cote"]))]

    def bornes(t):
        """L'intrados du plein cintre et l'extrados arasé au pourtour de la baie, à l'angle `t`."""
        return rayon, min(bx / 2 / max(abs(math.cos(t)), 1e-9), (linteau - naissance) / max(math.sin(t), 1e-9))
    for paire in zip(joints, joints[1:]):
        claveau(brique, foyer, bornes, paire, demi, K, a, "brique")
    for cote in COTES:
        milieu = c.x + cote * (rayon + bx / 2) / 2
        assise(brique, Vector((milieu, devant, (seuil + naissance) / 2)), FRONT, X,
               (-(bx / 2 - rayon) / 2, (bx / 2 - rayon) / 2), 1, 0, (naissance - seuil) / 2, demi * 2, K, a, "brique")
    planche(pieces["ombre"], Vector((cn.x, cn.y, seuil)), Vector((cn.x, cn.y, linteau)), X, Y, nx / 2, ny / 2,
            ny * D["ARETE"], "ombre")

    cg, (_, _, gz) = boites["gradin"]
    cc, (hx, hy, hz) = boites["conduit"]
    faite = cg.z + gz / 2
    base, but = Vector((centre.x, centre.y, 0)), Vector((cc.x, cc.y, 0))
    barre(pieces["enduit"], [(base.lerp(but, part) + HAUT * (tete + (faite - tete) * t),
                              lx / 2 + (hx / 2 - lx / 2) * part, cotes[1] / 2 + (hy / 2 - cotes[1] / 2) * part, chanfrein)
                             for t, part, chanfrein in F["voute"]], X, Y, "enduit")
    sommet = cc.z + hz / 2
    appareil(brique, cc, (hx, hy, hz), faite - hz * F["ancrage"], sommet, F["fut"], K, a, {}, "brique")

    L = F["lit"]
    cl, (bx, by, bz) = boites["braises"]
    profilee(pieces[NOEUD_EMISSIF], Vector((cl.x, cl.y, seuil)), cl + HAUT * (bz / 2), (bx / 2 * L["semis"], by / 2),
             L["profil"], BRAISES)
    charbons(pieces[NOEUD_EMISSIF], cl + HAUT * (bz / 2), bx / 2 * L["semis"] * L["semis"], by / 2 * L["semis"], L, a)
    cs, (sx, sy, sz) = boites["seuil"]
    planche(pieces["fer"], cs - X * (sx / 2), cs + X * (sx / 2), Y, HAUT, sy / 2, sz / 2, sz * D["ARETE"], "fer")


def pain(m, primitive, P, a):
    """Un pain long d'après `PAIN`, le long de l'axe du cylindre `primitive`, posé sur le dessous de celui-ci."""
    c, rayon, long = rond(primitive)
    sol = c.z - rayon * math.cos(math.pi / primitive["sides"])
    rayon, long = (cote * (1 - a.uniform(0, P["variation"])) for cote in (rayon, long))
    rangs, creux = P["grignes"]
    axe = Vector((c.x, c.y, sol + rayon * P["assise"]))
    anneaux = []
    for rang, (t, part) in enumerate(P["profil"]):
        centre, points = axe + FRONT * (long * (t - 1 / 2)), []
        for j in range(P["cotes"]):
            angle = 2 * math.pi * j / P["cotes"]
            x, z = math.cos(angle), math.sin(angle)
            entaille = creux if z > 0.4 and any(rang == r + (x < -0.2) - (x > 0.2) for r in rangs) else 0
            points.append(centre + X * (rayon * part * x * (1 - entaille))
                          + HAUT * max(rayon * part * z * (1 - entaille), -rayon * P["assise"]))
        anneaux.append(points)
    coque(m, anneaux, "croute")


def boule(m, primitive, B, a):
    """Une boule de pain d'après `BOULE`, sur le dessous du cylindre d'axe vertical `primitive`, entaillée en croix."""
    c, rayon, haut = rond(primitive)
    sol = Vector((c.x, c.y, c.z - haut / 2))
    rayon, haut = (cote * (1 - a.uniform(0, B["variation"])) for cote in (rayon, haut))
    n, (creux, premier) = B["cotes"], B["croix"]
    anneaux = [[sol + autour(X, Y, 2 * math.pi * j / n) * (rayon * part)
                + HAUT * (haut * (h - (creux if rang >= premier and j % (n // 4) == 0 else 0))) for j in range(n)]
               for rang, (h, part) in enumerate(B["profil"])]
    coque(m, anneaux, "croute")


def tourte(pieces, plat, garniture, T):
    """Une tourte aux fruits d'après `TOURTE`, dans son plat tourné : `plat` et `garniture`, ses deux cylindres."""
    c, rayon, haut = rond(plat)
    fond = c.z - haut / 2
    tour(pieces["terre-cuite"], [(h * haut, r * rayon) for h, r in T["plat"]], "z", (c.x, c.y, fond), T["cotes"],
         "terre-cuite")
    cg, r, h = rond(garniture)
    bas = cg.z - h / 2
    part, large = T["fruits"]
    cylindre(pieces["fruits"], bas - haut / 2, bas + h * part, r * large, "z", (cg.x, cg.y, 0), T["cotes"], "fruits")
    place, grosseur, crans = T["bord"]
    tore(pieces["croute"], "z", (cg.x, cg.y, bas), r * place, r * grosseur, crans, 6, "croute")
    nombre, largeur, epais = T["croisillon"]
    for sens, travers, niveau in ((X, Y, 0), (Y, X, 1)):
        for k in range(nombre):
            ecart = r * place * (2 * (k + 1) / (nombre + 1) - 1)
            demi = math.sqrt((r * place) ** 2 - ecart ** 2)
            p = Vector((cg.x, cg.y, bas + h * part + r * epais * (niveau + 1) / 2)) + travers * ecart
            planche(pieces["croute"], p - sens * demi, p + sens * demi, travers, HAUT, r * largeur / 2, r * epais / 2,
                    r * epais / 4, "croute")


def comptoir(D, G, pieces, a):
    """Un comptoir de boutique d'après `COMPTOIR` : plinthe, corps de planches, panneaux encadrés, plateau, corbeille de
    pains et tourte."""
    C, bois = D["COMPTOIR"], pieces[MAT]
    c, (lx, ly, lz) = pave(G.primitives[C["plinthe"]])
    planche(bois, c - X * (lx / 2), c + X * (lx / 2), Y, HAUT, ly / 2, lz / 2, lz * D["ARETE"])
    c, (lx, ly, lz) = pave(G.primitives[C["corps"]])
    bornes = [c.x + lx * (part - 1 / 2) for part in geometrie.partage(a, C["planches"], C["ecart"])]
    for x0, x1 in zip(bornes, bornes[1:]):
        milieu = Vector(((x0 + x1) / 2, c.y, c.z))
        planche(bois, milieu - HAUT * (lz / 2), milieu + HAUT * (lz / 2), X, Y, (x1 - x0) / 2, ly / 2, lx * 0.004)
    P = C["panneau"]
    for rang in C["panneaux"]:
        cp, (px, py, pz) = pave(G.primitives[rang])
        cadre = px / 2 * P["cadre"]
        for cote in COTES:
            montant = cp + X * (cote * (px / 2 - cadre / 2))
            planche(bois, montant - HAUT * (pz / 2), montant + HAUT * (pz / 2), X, Y, cadre / 2, py / 2, py * 0.2)
            traverse = cp + HAUT * (cote * (pz / 2 - cadre / 2))
            planche(bois, traverse - X * (px / 2 - cadre), traverse + X * (px / 2 - cadre), Y, HAUT, py / 2, cadre / 2,
                    py * 0.2)
        dx, dz, biseau = px / 2 - cadre * 1.5, pz / 2 - cadre * 1.5, px / 2 * P["biseau"]
        pied = Vector((cp.x, cp.y + py / 2, cp.z))
        barre(bois, [(pied, dx, dz, py * 0.1), (pied + FRONT * (py * 0.45), dx, dz, py * 0.1),
                     (pied + FRONT * (py * P["champ"] * 1.5), dx - biseau, dz - biseau, py * 0.1)], X, HAUT)
    c, (lx, ly, lz) = pave(G.primitives[C["plateau"]])
    bordage(bois, c, X, Y, lx, ly, lz, C["dessus"], D, a)

    V, osier = C["rive"], pieces["osier"]
    c, (lx, ly, lz) = pave(G.primitives[C["corbeille"]])
    planche(osier, c - X * (lx / 2), c + X * (lx / 2), Y, HAUT, ly / 2, lz / 2, lz * D["ARETE"], "osier")
    haut = G.primitives[C["pains"][0]]["radiusM"] * V["haut"]
    brin = haut / V["brins"]
    for k in range(V["brins"]):
        z = c.z + lz / 2 + brin * (k + 0.5)
        demi_x, demi_y = (cote / 2 - V["epais"] * (1 - 0.35 * k) for cote in (lx, ly))
        for cote in COTES:
            for milieu, fil, demi, dehors in ((Y * (cote * demi_y), X, demi_x, Y), (X * (cote * demi_x), Y, demi_y, X)):
                p = Vector((c.x, c.y, z)) + milieu
                planche(osier, p - fil * demi, p + fil * demi, dehors, HAUT, V["epais"] / 2, brin / 2, brin * 0.3, "osier")
    for rang in C["pains"]:
        pain(pieces["croute"], G.primitives[rang], D["PAIN"], a)
    tourte(pieces, G.primitives[C["plat"]], G.primitives[C["tourte"]], D["TOURTE"])


def etageres(D, G, pieces, a):
    """Des étagères de boulanger d'après `ETAGERES` : joues, fond de planches, tablettes à rive, et leur fournée."""
    E, bois = D["ETAGERES"], pieces[MAT]
    for rang in E["joues"]:
        geometrie.profile(bois, G.primitives[rang], "h", geometrie.POTEAU, MAT)
    c, (lx, ly, lz) = pave(G.primitives[E["fond"]])
    bornes = [c.x + lx * (part - 1 / 2) for part in geometrie.partage(a, E["fond_planches"], E["ecart"])]
    for x0, x1 in zip(bornes, bornes[1:]):
        milieu = Vector(((x0 + x1) / 2, c.y, c.z))
        planche(bois, milieu - HAUT * (lz / 2), milieu + HAUT * (lz / 2), X, Y, (x1 - x0) / 2, ly / 2, ly * 0.1)
    haut, epais = E["rive"]
    for rang in E["tablettes"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        dos = c - FRONT * (ly * epais / 2)
        planche(bois, dos - X * (lx / 2), dos + X * (lx / 2), Y, HAUT, ly * (1 - epais) / 2, lz / 2, lz * D["ARETE"])
        rive = c + FRONT * (ly / 2 * (1 - epais)) - HAUT * (lz * (haut - 1) / 2)
        planche(bois, rive - X * (lx / 2), rive + X * (lx / 2), Y, HAUT, ly * epais / 2, lz * haut / 2, lz * D["ARETE"] * 2)
    for rang in E["boules"]:
        boule(pieces["croute"], G.primitives[rang], D["BOULE"], a)
    for plat, garniture in zip(E["plats"], E["tourtes"]):
        tourte(pieces, G.primitives[plat], G.primitives[garniture], D["TOURTE"])
    for rang in E["pains"]:
        pain(pieces["croute"], G.primitives[rang], D["PAIN"], a)


def sacs(D, G, pieces, a):
    """Des sacs couchés d'après `SACS`, chacun sur ses trois cylindres d'axe x : le corps, le lien et le col."""
    S, n = D["SACS"], D["SACS"]["cotes"]
    plis, creux = S["plis"]
    tours, grosseur, grand, petit = S["lien"]
    for rangs in S["sacs"]:
        (c, rayon, long), (cl, rl, ll), (cc, rc, lc) = (rond(G.primitives[rang]) for rang in rangs)
        axe = c.z - rayon * (1 - S["assise"])
        phase = a.uniform(0, 2 * math.pi)
        ondes = [a.uniform(0, 2 * math.pi) for _ in range(3)]

        def section(x, r, hauteur, pli, phase=phase, ondes=ondes, c=c, rayon=rayon, axe=axe):
            """L'anneau du sac à l'abscisse `x`, de rayon `r`, ses plis creusés de `pli`, aplati sur son appui."""
            points = []
            for j in range(n):
                t = 2 * math.pi * j / n
                bosse = 1 + S["bosse"] * math.sin(2 * t + ondes[0] + 7 * x) * math.sin(3 * t + ondes[1] + 11 * x + ondes[2])
                q = r * bosse * (1 - pli * (1 - math.cos(plis * t + phase)) / 2)
                points.append(Vector((x, c.y - q * math.cos(t), axe + max(q * math.sin(t) * hauteur, -rayon * S["assise"]))))
            return points
        fond, bout = c.x - long / 2, cl.x - ll / 2
        coque(pieces["toile"], [section(fond + (bout - fond) * t, rayon * part, hauteur, creux * max(0.0, (t - 0.45) / 0.55))
                                for t, part, hauteur in S["profil"]]
              + [section(bout + ll, rl * 0.76, 1.0, creux)], "toile")
        for k in range(tours):
            tore(pieces["corde"], "x", (bout + ll * (k + 0.5) / tours, cl.y, axe), rl * 0.86, rl * grosseur,
                 grand, petit, "corde")
        profil, creux_du_col = S["col"]
        coque(pieces["toile"], [section(cc.x - lc / 2 + lc * t, rc * part, 1.0, creux_du_col * t) for t, part in profil], "toile")


BATIR = {"four-a-pain": four, "comptoir-de-boutique": comptoir, "etageres-de-pains": etageres, "sacs-de-grain": sacs}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], BRAISES), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
