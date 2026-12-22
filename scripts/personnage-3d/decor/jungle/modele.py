"""Les plantes de la jungle (#7460) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa
recette (`gabarit.py`), dont il lit les cotes (`geometrie.rond`) et où `Gabarit.rentrer` ramène le sommet qui en
sortirait. Une fronde est un rachis courbé (`geometrie.courbee`) et ses folioles, des lames en losange fermées en pointe ;
une grande feuille, `geometrie.feuille` ; un stipe, une suite d'anneaux cernés le long d'une courbe. Chaque pièce est une
coque close, chaque matériau du décor un nœud à son nom. L'aléa est semé des codes de caractères de l'id du décor : deux
constructions rendent les mêmes octets."""
import math

import geometrie
from geometrie import COTES, HAUT, X, Y, anneau, cap, coque, courbee, feuille, lisse, rond, tournee
from maille import lineaire

DECORS = ("fougere-arborescente", "palmier", "bananier", "fougeres", "mais")
VERT = "feuillage"


def foliole(m, pied, d, fil, long, portee, F):
    """Une foliole de `long` depuis `pied`, vers `d` unitaire, sa largeur dans le plan de `d` et du `fil` du rachis,
    d'après `F` (`fronde`), sa pointe retombée."""
    dos = d.cross(fil).normalized()
    u, v = dos.cross(d) * (portee * F["large"]), dos * (portee * F["epais"])
    sections = [[pied + d * (long * t) + s for s in (u * part, -v, -u * part, v)] for t, part in F["limbe"]]
    coque(m, sections, VERT, pied + d * long - HAUT * (long * F["retombe"]))


def fronde(m, depart, azimut, portee, montee, F, a):
    """Une fronde de `portee` (m) et de `montee` (m) depuis `depart`, vers `azimut`, d'après `F` : rachis, une paire de
    folioles à chacun de ses points depuis `F["debut"]`."""
    vers, travers = cap(azimut), cap(azimut + 90)
    rachis = lisse([depart + vers * (portee * p) + HAUT * (montee * h) for p, h in F["arc"]], F["pas"])
    courbee(m, rachis, travers, [portee * r for r in F["rachis"]], F["cotes"], VERT)
    dernier = len(rachis) - 1
    for i in range(F["debut"], dernier):
        fil = (rachis[i + 1] - rachis[i - 1]).normalized()
        for cote in COTES:
            d = (travers * cote + fil * F["couche"] - HAUT * F["tombe"]).normalized()
            foliole(m, rachis[i], d, fil, portee * lineaire(F["foliole"], i / dernier) * a.uniform(*F["jeu"]), portee, F)


def gerbe(m, G, primitive, E, D, a):
    """La gerbe de frondes du cylindre `primitive` de la recette d'après `E` (`GERBES`), chacune arrêtée à la part `D["BORD"]`
    de ce que l'enveloppe de `G` lui laisse."""
    c, rayon, haut = rond(primitive)
    for nombre, portees, montees, pied in E["couronnes"]:
        tour = a.uniform(0, 360)
        for k in range(nombre):
            azimut = tour + (k + a.uniform(-E["ecart"], E["ecart"])) * 360 / nombre
            depart = c + HAUT * (haut * (pied - 0.5)) + cap(azimut) * (rayon * E["coeur"])
            portee = min(rayon * a.uniform(*portees), G.portee(depart, cap(azimut), 0.0) * D["BORD"])
            fronde(m, depart, azimut, portee, haut * a.uniform(*montees), E["fronde"], a)


def stipe(m, primitive, S):
    """Le stipe du cylindre `primitive` de la recette d'après `S` (`STIPES`) : ses cernes en lèvres, de bas en haut."""
    c, rayon, haut = rond(primitive)
    pied = c - HAUT * (haut / 2)
    axe = lisse([pied + X * (rayon * x) + Y * (rayon * y) + HAUT * (haut * h) for h, x, y in S["fleche"]], S["cernes"])
    anneaux = []
    for k in range(S["cernes"]):
        for part, levre in ((0.0, 1 + S["levre"]), (0.85, 1.0)):
            h = (k + part) / S["cernes"]
            p = geometrie.a_la_hauteur(axe, pied.z + haut * h)
            anneaux.append(anneau(p, X, Y, rayon * lineaire(S["galbe"], h) * levre, S["cotes"]))
    anneaux.append(anneau(axe[-1], X, Y, rayon * S["galbe"][-1][1], S["cotes"]))
    coque(m, anneaux, "ecorce")


def palmier(D, G, pieces, a):
    """Un palmier d'après `STIPES`, `GERBES` et `NOIX`."""
    stipe(pieces["ecorce"], G.primitives[D["STIPES"][G.id]["fut"]], D["STIPES"][G.id])
    gerbe(pieces[VERT], G, G.primitives[D["GERBES"][G.id]["rang"]], D["GERBES"][G.id], D, a)
    N = D["NOIX"]
    c, rayon, haut = rond(G.primitives[N["rang"]])
    for x, y, z, part in N["places"]:
        r = rayon * part
        centre = c + X * (rayon * x) + Y * (rayon * y) + HAUT * (haut / 2 * z)
        demi = HAUT * (r * N["allonge"])
        sections = [anneau((centre + demi).lerp(centre - demi, t), Y, X, r * e, N["cotes"]) for t, e in N["forme"]]
        coque(pieces["noix"], sections, "noix", centre - demi)


def fougere_arborescente(D, G, pieces, a):
    """Une fougère arborescente d'après `STIPES`, `GERBES` et `CROSSES`."""
    stipe(pieces["ecorce"], G.primitives[D["STIPES"][G.id]["fut"]], D["STIPES"][G.id])
    gerbe(pieces[VERT], G, G.primitives[D["GERBES"][G.id]["rang"]], D["GERBES"][G.id], D, a)
    C = D["CROSSES"]
    c, rayon, haut = rond(G.primitives[C["rang"]])
    pied = c - HAUT * haut
    for k in range(C["nombre"]):
        azimut = 360 * (k + a.uniform(-0.2, 0.2)) / C["nombre"]
        h = 1.5 * haut * a.uniform(*C["haut"])
        chemin = lisse([pied + cap(azimut) * (rayon * C["coeur"] + h * r) + HAUT * (h * z) for z, r in C["spirale"]], C["pas"])
        courbee(pieces[VERT], chemin, cap(azimut + 90), [h * r for r in C["rayons"]], C["cotes"], VERT)


def fougeres(D, G, pieces, a):
    """Trois touffes de fougères d'après `TOUFFES`."""
    for touffe in G.primitives:
        gerbe(pieces[VERT], G, touffe, D["TOUFFES"], D, a)


def bananier(D, G, pieces, a):
    """Des bananiers d'après `BANANIER` : faux troncs gainés, grandes feuilles."""
    B, m = D["BANANIER"], pieces[VERT]
    _, portee, _ = rond(G.primitives[B["couvert"]])
    nombre, depart, elevations, longueurs, large, epais = B["feuilles"]
    for rang in B["pieds"]:
        c, rayon, haut = rond(G.primitives[rang])
        pied, tete = c - HAUT * (haut / 2), c + HAUT * (haut / 2)
        tournee(m, pied, tete, X, Y, rayon, B["gaine"], B["cotes"], VERT)
        tour = a.uniform(0, 360)
        for k in range(nombre):
            azimut = tour + (k + a.uniform(-0.2, 0.2)) * 360 / nombre
            leve = math.radians(a.uniform(*elevations))
            d = cap(azimut) * math.cos(leve) + HAUT * math.sin(leve)
            aisselle = pied.lerp(tete, depart)
            long = min(portee * a.uniform(*longueurs), G.portee(aisselle, d, 0.0) * D["BORD"])
            feuille(m, aisselle, d, cap(azimut + 90), long, B["lame"], long * large, long * epais, VERT)


def mais(D, G, pieces, a):
    """Un carré de maïs d'après `MAIS` : par pied, tige, feuilles, épi, panicule."""
    M, vert, paille = D["MAIS"], pieces[VERT], pieces["paille"]
    tige, part, cotes = M["tige"]
    departs, elevations, longueurs, large, epais = M["feuilles"]
    niveau, long_epi, penche, demi, forme, pans = M["epi"]
    base, brins, portee, montee, fin = M["panicule"]
    for primitive in G.primitives:
        c, rayon, haut = rond(primitive)
        pied, tete = c - HAUT * (haut / 2), c + HAUT * (haut / 2)
        tournee(vert, pied, tete, X, Y, rayon * part, tige, cotes, VERT)
        azimut = a.uniform(0, 360)
        for k, h in enumerate(departs):
            noeud = pied.lerp(tete, h)
            cote = max((azimut + k * M["quart"] + a.uniform(-M["ecart"], M["ecart"]) + t for t in M["replis"]),
                       key=lambda t: min(G.portee(noeud, cap(t), 0.0), haut * longueurs[0]))
            leve = math.radians(a.uniform(*elevations))
            d = cap(cote) * math.cos(leve) + HAUT * math.sin(leve)
            long = min(haut * a.uniform(*longueurs), G.portee(noeud, d, 0.0) * D["BORD"])
            feuille(vert, noeud, d, cap(cote + 90), long, M["lame"], long * large, long * epais, VERT)
        leve = math.radians(penche)
        d = cap(azimut + 90) * math.cos(leve) + HAUT * math.sin(leve)
        depart = pied.lerp(tete, niveau)
        tournee(paille, depart, depart + d * (haut * long_epi), *geometrie.normales(d), haut * demi, forme, pans, "paille")
        for k in range(brins):
            sens = cap(360 * k / brins + azimut)
            racine = pied.lerp(tete, base)
            geometrie.fil(paille, racine, racine + sens * (haut * portee) + HAUT * (haut * montee), haut * fin, 3, "paille")


BATIR = {"fougere-arborescente": fougere_arborescente, "palmier": palmier, "bananier": bananier, "fougeres": fougeres,
         "mais": mais}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
