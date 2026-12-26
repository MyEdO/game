"""La malepierre (#5215) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`, `geometrie.bouts`) et où `Gabarit.rentrer`
ramène le sommet qui en sortirait. Chaque pièce est une coque close : un cristal à pans, sa pointe de biais
(`cristal`), et ses rejets (`rejets`) ; une fente en ligne brisée entre ses lèvres (`fente`) ; une nappe au bord lobé
(`nappe`), une traînée en arc ; un lobe de chair bosselé (`lobe`), un œil en calottes (`oeil`), un tentacule
(`tentacule`) ; une motte bosselée, une pointe de diamant et un cercle, ceux de `geometrie` ; un tore de `maille`. Chaque
matériau du décor est un nœud à son nom, les cristaux du bloc celui qui luit (`gabarit.NOEUD_EMISSIF`). L'aléa est semé
des codes de caractères de l'id du décor : deux constructions rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (COTES, HAUT, X, Y, anneau, bosselee, bossue, bouts, cap, cercle, clou, coque, lisse, normales,
                       pave, rond)
from gabarit import NOEUD_EMISSIF
from maille import tore

DECORS = ("eclats-de-malepierre", "bloc-de-malepierre", "fissure-de-malepierre", "mare-empoisonnee",
          "excroissance-de-chair")
MAT = "malepierre"


def cristal(m, pied, cime, rayon, C, a):
    """Un cristal de `pied` à `cime`, de `rayon`, d'après `C` (`CRISTAL`) : un prisme à pans bosselés qui s'évase, sa
    pointe à une distance tirée de son axe."""
    n, b = normales((cime - pied).normalized())
    pointe = cime + (n * a.uniform(-1, 1) + b * a.uniform(-1, 1)) * (rayon * C["biais"])
    bossue(m, pied, cime, bosselee(a, n, b, C["cotes"], C["bosse"]), rayon, C["profil"], MAT, pointe)


def rejets(D, m, pied, dehors, longueur, rayon, a):
    """Les rejets d'un cristal de `longueur` et de `rayon` au `pied`, d'après `REJETS`, autour du sens `dehors`."""
    R = D["REJETS"]
    for _ in range(a.randint(*R["nombre"])):
        d = (dehors + cap(a.uniform(0, 360)) * R["ouvre"]).normalized()
        long, monte = longueur * a.uniform(*R["longueur"]), a.uniform(*R["monte"])
        depart = pied + d * (rayon * R["depart"])
        cristal(m, depart, depart + d * (long * math.sqrt(1 - monte * monte)) + HAUT * (long * monte),
                rayon * a.uniform(*R["rayon"]), D["CRISTAL"], a)


def dans_le_cylindre(D, m, primitive, centre, penche, part, a):
    """Un cristal du pied à la tête du cylindre `primitive` de la recette, sa cime écartée de son pied de `penche` (part
    de sa longueur) à l'opposé de `centre`, son rayon la part `part` du sien ; rend son pied, son sens et ses cotes."""
    pied, cime, _, _, rayon = bouts(primitive)
    long = (cime - pied).length
    dehors = Vector((pied.x - centre.x, pied.y - centre.y, 0)).normalized()
    cristal(m, pied - dehors * (long * penche / 2), cime + dehors * (long * penche / 2), rayon * part, D["CRISTAL"], a)
    return pied, dehors, long, rayon


def eclats(D, G, pieces, a):
    """Des éclats d'après `ECLATS` : un cristal et ses rejets par cylindre, des miettes."""
    E, m = D["ECLATS"], pieces[MAT]
    centre = sum((rond(p)[0] for p in G.primitives), Vector()) / len(G.primitives)
    for p in G.primitives:
        rejets(D, m, *dans_le_cylindre(D, m, p, centre, E["penche"], E["rayon"], a), a)
    nombre, demis, hauts, parts, devers = E["miettes"]
    sol = Vector((centre.x, centre.y, 0))
    for _ in range(nombre):
        d, demi = cap(a.uniform(0, 360)), a.uniform(*demis)
        clou(m, sol + d * (G.portee(sol, d, demi) * a.uniform(*parts)),
             (HAUT + cap(a.uniform(0, 360)) * devers).normalized(), (1.0, a.uniform(*hauts)), demi, MAT)


def bloc(D, G, pieces, a):
    """Un bloc d'après `BLOC` : gangue en mottes de roche, grand cristal dressé, couronne de cristaux et leurs
    rejets."""
    B, m = D["BLOC"], pieces[NOEUD_EMISSIF]
    c, (lx, ly, lz) = pave(G.primitives[B["gangue"]])
    R = B["roche"]
    for (px, py), part, haut in B["roches"]:
        pied = Vector((c.x + lx / 2 * px, c.y + ly / 2 * py, c.z - lz / 2))
        bossue(pieces["pierre"], pied, pied + HAUT * (lz * haut), bosselee(a, X, Y, R["cotes"], R["bosse"]),
               min(lx, ly) / 2 * part, R["profil"], "pierre", pied + HAUT * (lz * haut))
    grand = G.primitives[B["grand"]]
    pied, cime, _, _, rayon = bouts(grand)
    cristal(m, pied, cime, rayon * B["rayon"], D["CRISTAL"], a)
    for rang in B["cristaux"]:
        depart, dehors, long, gros = dans_le_cylindre(D, m, G.primitives[rang], pied, B["penche"], B["rayon"], a)
        rejets(D, m, depart + HAUT * (lz / 2), dehors, long * B["rejets"], gros * B["rejets"], a)


def fente(pieces, primitive, coudes, F):
    """Une fente en ligne brisée sur la boîte `primitive` de la recette, d'après ses `coudes` et `F` (`FISSURE`) : son
    lit de malepierre et ses deux lèvres. Rend la fonction du point de son fil à une part de sa demi-longueur."""
    c, (lx, ly, lz) = pave(primitive)
    fil, travers = (X, Y) if lx > ly else (Y, -X)
    long, large = max(lx, ly), min(lx, ly)
    sol = c - HAUT * (lz / 2)
    points = [(sol + fil * (long / 2 * t) + travers * (long * ecart), large * demi) for t, ecart, demi in coudes]
    lit = HAUT * (lz * F["lit"])
    coque(pieces[MAT], [[p - travers * demi, p + travers * demi, p + travers * demi + lit, p - travers * demi + lit]
                        for p, demi in points], MAT)
    epais, bout, (dedans, dehors) = F["levre"]
    larges = [large * epais * part for part in (bout, *[1.0] * (len(points) - 2), bout)]
    for s in COTES:
        coque(pieces["pierre"], [[p + travers * (s * demi), p + travers * (s * (demi + e)),
                                  p + travers * (s * (demi + e)) + HAUT * (lz * dehors),
                                  p + travers * (s * demi) + HAUT * (lz * dedans)]
                                 for (p, demi), e in zip(points, larges)], "pierre")

    def au_fil(part):
        i = max(i for i, (t, _, _) in enumerate(coudes[:-1]) if t <= part)
        return points[i][0].lerp(points[i + 1][0], (part - coudes[i][0]) / (coudes[i + 1][0] - coudes[i][0]))
    return au_fil


def fissure(D, G, pieces, a):
    """Une fissure d'après `FISSURE` : trois fentes, les cristaux de la recette et leurs rejets, d'autres sur la fente
    longue."""
    F, m = D["FISSURE"], pieces[MAT]
    au_fil, *_ = [fente(pieces, G.primitives[rang], coudes, F) for rang, coudes in zip(F["fentes"], F["coudes"])]
    for rang in F["cristaux"]:
        pose = dans_le_cylindre(D, m, G.primitives[rang], Vector(), D["ECLATS"]["penche"], 1.0, a)
        rejets(D, m, *pose, a)
    _, _, long, rayon = pose
    for part, haut, gros in F["rejets"]:
        pied = au_fil(part)
        cristal(m, pied, pied + (cap(a.uniform(0, 360)) * F["devers"] + HAUT) * (long * haut), rayon * gros,
                D["CRISTAL"], a)


def nappe(m, bord, haut, rive, mat):
    """Une nappe de contour `bord` (points au sol), haute de `haut`, son dessus en retrait de la part `rive`."""
    centre = sum(bord, Vector()) / len(bord)
    coque(m, [bord, [p + HAUT * (haut / 2) for p in bord], [centre.lerp(p, 1 - rive) + HAUT * haut for p in bord]], mat)


def mare(D, G, pieces, a):
    """Une mare d'après `MARE` : liseré, nappe lobée, traînées en arc, bulles crevées en anneaux."""
    M, m = D["MARE"], pieces[MAT]
    c, _, h = rond(G.primitives[M["disque"]])
    sol = c - HAUT * (h / 2)
    phases = [a.uniform(0, 2 * math.pi) for _ in M["lobes"]]
    lisere, eau, trait = (h * part for part in M["hauteurs"])
    bord = []
    for j in range(M["cotes"]):
        d, t = cap(360 * j / M["cotes"]), 2 * math.pi * j / M["cotes"]
        creux = sum(poids * (1 - math.cos(n * t + phase)) / 2 for (n, poids), phase in zip(M["lobes"], phases))
        bord.append(d * (G.portee(sol, d, D["RETRAIT"]) * (1 - M["creux"] * creux)))
    for part, haut, mat in zip(M["portee"], (lisere, eau), ("pierre", "eau")):
        nappe(pieces[mat], [sol + p * part for p in bord], haut, M["rive"], mat)
    pied = eau / 2
    for (x, y), rayon, milieu, demi, large in M["trainees"]:
        o, tranches = sol + X * x + Y * y, []
        for k in range(M["pas"] + 1):
            t = 2 * k / M["pas"] - 1
            d, e = cap(milieu + demi * t), large * max(0.08, 1 - t * t)
            tranches.append([o + d * (rayon + s * e) + HAUT * z
                             for s, z in ((-1, pied), (1, pied), (1, trait), (-1, trait))])
        coque(m, tranches, MAT)
    dedans, cotes = M["anneau"]
    for (x, y), rayon in M["bulles"]:
        cercle(m, "z", tuple(sol + X * x + Y * y + HAUT * ((pied + trait) / 2)), rayon * (1 + dedans) / 2, trait - pied,
               rayon * (1 - dedans), cotes, MAT)


def lobe(m, centre, demi, taille, P, a, mat):
    """Un lobe, l'ellipsoïde de demi-axes `demi` autour de `centre`, de `taille` (méridiens, parallèles), bosselé
    d'après `P` (écart tiré de chaque sommet, sillons au tour, leur creux)."""
    meridiens, paralleles = taille
    grain, sillons, creux = P
    phase = a.uniform(0, 2 * math.pi)
    anneaux = []
    for i in range(1, paralleles):
        site = math.pi * (i / paralleles - 1 / 2)
        tour = []
        for t in (2 * math.pi * j / meridiens for j in range(meridiens)):
            part = 1 + a.uniform(-grain, grain) - creux * math.cos(site) * math.sin((sillons * t + site + phase) / 2) ** 6
            tour.append(centre + sur_l_ellipsoide(demi, t, site) * part)
        anneaux.append(tour)
    coque(m, anneaux, mat, centre + HAUT * demi[2])


def sur_l_ellipsoide(demi, azimut, site):
    """Le point, depuis son centre, de l'ellipsoïde de demi-axes `demi` à `azimut` et `site` (radians)."""
    return Vector((demi[0] * math.cos(site) * math.cos(azimut), demi[1] * math.cos(site) * math.sin(azimut),
                   demi[2] * math.sin(site)))


def oeil(pieces, centre, rayon, azimut, site, E):
    """Un œil de `rayon` autour de `centre` qui regarde vers `azimut` et `site` (degrés), d'après `E` : ses calottes
    (blanc, iris, pupille fendue) et sa paupière en bourrelet."""
    fil = cap(azimut) * math.cos(math.radians(site)) + HAUT * math.sin(math.radians(site))
    u = HAUT.cross(fil).normalized()
    v = fil.cross(u)
    for mat, large, haute, base, sommet, cotes in E["oeil"]:
        tour = [(math.cos(2 * math.pi * j / cotes) * large, math.sin(2 * math.pi * j / cotes) * haute)
                for j in range(cotes)]
        coque(pieces[mat], [[centre + (u * (x * part) + v * (y * part) + fil * (base + (sommet - base) * h)) * rayon
                             for x, y in tour] for part, h in ((1.0, 0.0), (0.92, 0.45), (0.62, 0.82))], mat,
              centre + fil * (rayon * sommet))
    place, grand, brin, segments = E["paupiere"]
    tore(pieces["peau"], (fil, u, v), centre + fil * (rayon * place), rayon * grand, rayon * brin, *segments, "peau")


def tentacule(m, points, rayons, taille, mat):
    """Un tentacule le long de la courbe lissée par `points`, de `rayons` au pied et au bout, sa section ramenée d'un
    point au suivant dans le plan normal au fil ; `taille` : côtés, points par tronçon."""
    cotes, pas = taille
    chemin = lisse([Vector(p) for p in points], pas)
    dernier = len(chemin) - 1
    anneaux, n = [], None
    for i, p in enumerate(chemin):
        t = (chemin[min(i + 1, dernier)] - chemin[max(i - 1, 0)]).normalized()
        n = normales(t)[0] if n is None else (n - t * n.dot(t)).normalized()
        anneaux.append(anneau(p, n, t.cross(n), rayons[0] + (rayons[1] - rayons[0]) * i / dernier, cotes))
    coque(m, anneaux, mat, chemin[-1] + (chemin[-1] - chemin[-2]).normalized() * rayons[1])


def excroissance(D, G, pieces, a):
    """Une excroissance d'après `EXCROISSANCE` : lobes de chair, gueule et dents, yeux, pustules, tentacules."""
    E, peau = D["EXCROISSANCE"], pieces["peau"]
    for centre, demi in E["lobes"]:
        lobe(peau, Vector(centre), demi, E["taille"], E["peau"], a, "peau")
    centre, (large, profond, haute), taille, forme = E["gueule"]
    c = Vector(centre)
    lobe(pieces["ombre"], c, (large, profond, haute), taille, forme, a, "ombre")
    tour, section, rayon = E["levre"]
    sommets, faces = [], []
    for i in range(tour):
        t = 2 * math.pi * i / tour
        dehors = X * math.cos(t) + HAUT * math.sin(t)
        sommets += anneau(c + X * (large * math.cos(t)) + HAUT * (haute * math.sin(t)), dehors, -Y, rayon, section)
        faces += [[i * section + j, (i + 1) % tour * section + j, (i + 1) % tour * section + (j + 1) % section,
                   i * section + (j + 1) % section] for j in range(section)]
    peau.ajouter(sommets, faces, "peau")
    for sens, places, demi, long in E["dents"]:
        for part in places:
            clou(pieces["os"], c + X * (large * part) - Y * profond + HAUT * (sens * haute * math.sqrt(1 - part * part)),
                 -HAUT * sens, (1.0, long), haute * demi, "os")
    for centre, rayon, azimut, site in E["yeux"]:
        oeil(pieces, Vector(centre), rayon, azimut, site, E)
    for rang, azimut, site, rayon in E["pustules"]:
        centre, demi = E["lobes"][rang]
        lobe(pieces["sang"], Vector(centre) + sur_l_ellipsoide(demi, math.radians(azimut), math.radians(site)),
             (rayon,) * 3, E["pustule"], D["LISSE"], a, "sang")
    for points, rayons in E["tentacules"]:
        tentacule(peau, points, rayons, E["membre"], "peau")


BATIR = {"eclats-de-malepierre": eclats, "bloc-de-malepierre": bloc, "fissure-de-malepierre": fissure,
         "mare-empoisonnee": mare, "excroissance-de-chair": excroissance}


def construire(D, id_):
    emissif = MAT if id_ == "bloc-de-malepierre" else None
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], emissif), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
