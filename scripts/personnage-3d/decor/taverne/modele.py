"""Bahut en chêne, quincaillerie et deux services sur les tablettes."""
from mathutils import Vector

import geometrie
from geometrie import COTES, FRONT, HAUT, X, Y, clou, courbee, pave, planche
from maille import cylindre, tore, tour


def bois(m, x, y, z, largeur, profondeur, hauteur):
    c = Vector((x, y, z))
    chanfrein = min(.005, min(largeur, profondeur, hauteur) * .17)
    if hauteur > largeur:
        d = HAUT * (hauteur / 2)
        planche(m, c - d, c + d, X, Y, largeur / 2, profondeur / 2, chanfrein)
    else:
        d = X * (largeur / 2)
        planche(m, c - d, c + d, Y, HAUT, profondeur / 2, hauteur / 2, chanfrein)


def bahut(m, fer, primitive):
    centre, (largeur, profondeur, haut) = pave(primitive)
    sol = centre.z - haut / 2
    hx, hy = largeur / 2, profondeur / 2
    bois(m, 0, 0, sol + haut * .55, largeur * .93, profondeur * .72, haut * .79)
    for cote in COTES:
        for sens in COTES:
            pied = (cote * hx * .889, sens * hy * .693, sol)
            tour(m, [(h * haut, r * hy) for h, r in (
                (0, 0), (0, .246), (.042, .29), (.092, .227), (.134, .31), (.164, .31), (.164, 0))],
                 "z", pied, 8, "bois")
        bois(m, cote * hx * .915, 0, sol + haut * .56, .09, profondeur * .86, haut * .86)
    for h, epaisseur, part in ((.15, .076, .976), (.204, .05, .953), (.949, .063, .974), (.985, .03, .993)):
        bois(m, 0, 0, sol + haut * h, largeur * part, profondeur * part, haut * epaisseur)
    for cote in COTES:
        axe = cote * hx * .436
        longueur = hx * .845
        niveau = sol + haut * .574
        battant = haut * .667
        for i in range(5):
            bois(m, axe + (i - 2) * longueur / 5, -.762 * hy, niveau, longueur / 5 - .003, .033, battant)
        for sens in COTES:
            bois(m, axe + sens * (longueur / 2 - .034), -.832 * hy, niveau, .067, .034, battant)
            bois(m, axe, -.832 * hy, niveau + sens * (battant / 2 - .037), longueur - .133, .034, .074)
            z = niveau + sens * (battant / 2 - .042)
            bord = axe + cote * (longueur / 2 + .03)
            depart = Vector((bord, -.913 * hy, z))
            planche(fer, depart, depart - X * cote * .265, Y, HAUT, .006, .021, .002, "fer")
            cylindre(fer, -.04, .04, .014, "z", depart, 8, "fer")
            for position in (.059, .162, .232):
                clou(fer, depart - X * cote * position + FRONT * .006, FRONT, (.75, .52), .012, "laiton")
        bouton = Vector((axe - cote * (longueur / 2 - .037), -.905 * hy, niveau + .048))
        cylindre(fer, -.01, .006, .03, "y", bouton, 10, "fer")
        tore(fer, "y", bouton + FRONT * .012 - HAUT * .033, .035, .007, 10, 5, "laiton")


def verrerie(D, m, sol, article):
    forme, mat, x, avant, hauteur, rayon, cote = article
    origine = Vector((x, -avant, sol))
    tour(m, [(h * hauteur, r * rayon) for h, r in D["PROFILS"][forme]], "z", origine, 12, mat)
    if cote:
        chemin = [origine + X * (cote * r * rayon) + HAUT * (h * hauteur) for r, h in D["ANSES"][forme]]
        courbee(m, chemin, Y, (rayon * .137, rayon * .12), 6, mat)
        if forme == "cruche":
            bande = "gres" if mat == "engobe" else "engobe"
            tore(m, "z", origine + HAUT * (hauteur * .45), rayon, rayon * .044, 12, 4, bande)
    else:
        cylindre(m, hauteur * .994, hauteur * 1.068, rayon * .242, "z", origine, 8, "bois")


def batir(D, G, pieces, rng):
    m = pieces["menuiserie"]
    caisse, dessus, gauche, droite, fond, tablette, corniche = G.primitives
    bahut(m, pieces["ferrures"], caisse)
    c, (largeur, profondeur, haut) = pave(fond)
    for i in range(10):
        bois(m, c.x + largeur * ((i + .5) / 10 - .5), c.y, c.z, largeur / 10 - .002, profondeur, haut)
    for joue in (gauche, droite):
        c, (largeur, profondeur, haut) = pave(joue)
        bois(m, c.x, c.y, c.z, largeur * .72, profondeur * .83, haut)
        bois(m, c.x, c.y - profondeur * .391, c.z, largeur * .958, profondeur * .172, haut)
        for part in (-.446, -.086, .444):
            bois(m, c.x, c.y - profondeur * .391, c.z + part * haut, largeur * .994, profondeur * .21, .044)
    c, (largeur, profondeur, haut) = pave(corniche)
    for part, taille in ((-.79, .947), (-.41, .978), (.06, .962), (.328, 1)):
        bois(m, c.x, c.y, c.z + part * haut, largeur * taille, profondeur * taille,
             haut * (.344 if taille == 1 else .635))
    for support, objets in zip((dessus, tablette), D["SERVICE"]):
        c, (largeur, profondeur, haut) = pave(support)
        bois(m, c.x, c.y, c.z, largeur, profondeur, haut)
        bois(m, c.x, c.y - profondeur * .414, c.z - haut * .73, largeur * .985, .045, .032)
        for article in objets:
            verrerie(D, pieces["vaisselle"], c.z + haut / 2, article)


def construire(D, id_):
    noeuds = {"menuiserie": ("bois",), "ferrures": ("fer", "laiton"),
              "vaisselle": ("gres", "engobe", "vert", "ambre", "etain", "bois")}
    return geometrie.par_noeuds(D, id_, noeuds, batir)


def elements(D):
    return geometrie.elements(D, D["MATERIAUX"], construire)
