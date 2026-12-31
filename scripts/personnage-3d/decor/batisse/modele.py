"""Les éléments de bâtiment (#4335) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa
recette (`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`, `geometrie.rampant`) et où
`Gabarit.rentrer` ramène le sommet qui en sortirait. Chaque pièce est une coque close : les assises d'un parement
(`pan`) ; le claveau d'un arc (`claveau`) ; un massif en assises harpées, une
pièce plate découpée d'après son contour, des ardoises en rangs, des charbons, une rampe, des planches côte à côte,
des brins de paille semés, une section bosselée, une pièce tournée, une planche, une pièce profilée, une cheville, un clou et une chaîne, ceux de
`geometrie` ; une poutre de `maille`. Chaque matériau du décor est un nœud à son nom, les braises celui qui luit
(`gabarit.NOEUD_EMISSIF`). L'aléa est semé des codes de caractères de l'id du décor : deux constructions rendent les
mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (ANGLES, AXES, BRAISES, COTES, CYLINDRE, HAUT, MAT, FRONT, POTEAU, X, Y, appareil, autour, brins,
                       cap, cercle, chaine, charbons, cheville, claveau, clou, coque, courbee, decoupee, fil, lisse,
                       normales, partage, pave, planche, profile, profilee, rampant, rond, tore, tour, tourne, tournee)
from gabarit import NOEUD_EMISSIF
from maille import poutre

DECORS = ("cheminee", "cheminee-interieure", "clocheton", "arche-ruine", "escalier-bois", "stalle-ecurie", "grille",
          "paravent", "portique-a-fronton", "beffroi", "estrade", "atre-a-chaudron", "atre-a-broche",
          "fourneau-de-cuisine", "porte-des-egouts")


def pan(m, milieu, dehors, u, du, dv, queue, assises, pierres, ecart, K, a):
    """Le parement de la face de `milieu` et de normale `dehors`, de demi-côtés `du` sur `u` et `dv` en travers :
    ses `assises` (`geometrie.assise`), chacune de `pierres` moellons enfoncés de `queue`, leurs joints écartés d'au
    plus `ecart`, taillés d'après `K`. Rend le plus grand recul d'un de ses parements."""
    v = dehors.cross(u)
    haut = 2 * dv / assises
    for k in range(assises):
        geometrie.assise(m, milieu + v * (haut * (k + 0.5) - dv), dehors, u, (-du, du), pierres, ecart, haut / 2, queue,
                         K, a)
    return haut / 2 * K["parement"][1]


def cheminee(D, G, pieces, a):
    """Une souche de cheminée d'après `CHEMINEE` : souche en assises harpées, couronnement à larmier posé sur son
    blocage, mitre de fer (collier, quatre pieds, chapeau en pointe)."""
    C, pierre, fer = D["CHEMINEE"], pieces["pierre"], pieces["fer"]
    c, cotes = pave(G.primitives[C["souche"]])
    dessus, _ = appareil(pierre, c, cotes, c.z - cotes[2] / 2, c.z + cotes[2] / 2, C["parement"], D["TAILLE"], a, {})
    cc, (lx, ly, lz) = pave(G.primitives[C["couronnement"]])
    tete = cc + HAUT * (lz / 2)
    profilee(pierre, Vector((cc.x, cc.y, dessus)), tete, (lx / 2, ly / 2), C["larmier"], "pierre")

    M = C["chapeau"]
    cm, (mx, my, mz) = pave(G.primitives[C["mitre"]])
    part, haut = M["collier"]
    col = tete + HAUT * (mz * haut)
    profilee(fer, tete - HAUT * (mz * M["ancrage"]), col, (mx / 2 * part, my / 2 * part), M["col"], "fer")
    assise = Vector((cm.x, cm.y, cm.z - mz / 2 + mz * M["assise"]))
    profilee(fer, assise, cm + HAUT * (mz / 2), (mx / 2 * M["debord"], my / 2 * M["debord"]), M["toit"], "fer")
    place, rayon, cotes_pied = M["pieds"]
    for sx, sy in ANGLES:
        pied = Vector((cm.x + sx * mx / 2 * place, cm.y + sy * my / 2 * place, col.z - mz * M["ancrage"]))
        tournee(fer, pied, Vector((pied.x, pied.y, assise.z + mz * M["ancrage"])), X, Y, mx / 2 * rayon, CYLINDRE,
                cotes_pied, "fer")


def maconnerie_d_atre(D, G, pieces, a):
    """La maçonnerie d'un âtre d'après `ATRE` : sole dallée sur son socle ; deux jambages en assises harpées, dressés
    du fond des dalles ; contrecœur à deux parements devant son blocage, sa taque de fer ; linteau en plate-bande à
    clé pendante entre les jambages, sous une tablette moulurée posée sur leur blocage. Rend la hauteur du fond de ses
    dalles, le sens de son front le long de y et l'abscisse du milieu de son foyer."""
    A, pierre, fer, K = D["ATRE"], pieces["pierre"], pieces["fer"], D["TAILLE"]
    c, (lx, ly, lz) = pave(G.primitives[A["sole"]])
    S = A["dallage"]
    seuil, epais = c.z + lz / 2, lz * S["epaisseur"]
    profilee(pierre, c - HAUT * (lz / 2), Vector((c.x, c.y, seuil - epais / 2)), (lx / 2, ly / 2), S["socle"],
             "pierre")
    fond = seuil - pan(pierre, Vector((c.x, c.y, seuil)), HAUT, X, lx / 2, ly / 2, epais, S["rangs"], S["dalles"],
                       S["ecart"], K, a)

    jambages = [pave(G.primitives[rang]) for rang in A["jambages"]]
    appui = min(appareil(pierre, cj, cotes, fond, cj.z + cotes[2] / 2, A["jambage"], K, a, {})[0]
                for cj, cotes in jambages)
    (g, (jx, jy, _)), (d, _) = jambages
    cm, (mx, my, mz) = pave(G.primitives[A["manteau"]])
    profilee(pierre, Vector((cm.x, cm.y, appui)), cm + HAUT * (mz / 2), (mx / 2, my / 2), A["tablette"], "pierre")

    W = A["mur"]
    cc, (wx, wy, wz) = pave(G.primitives[A["contrecoeur"]])
    devant = math.copysign(1, c.y - cc.y)
    faite = cc.z + wz / 2
    queue = wy * W["queue"]
    reculs = [pan(pierre, Vector((cc.x, cc.y + cote * wy / 2, (fond + faite) / 2)), Y * cote, X, wx / 2,
                  (faite - fond) / 2, queue, assises, pierres, W["ecart"], K, a)
              for cote, (assises, pierres) in zip((devant, -devant), W["faces"])]
    poutre(pierre, (cc.x, cc.y, fond), (cc.x, cc.y, faite), wx, wy - queue, Y, "pierre")
    T = A["taque"]
    e = wy * T["epaisseur"]
    plaque = Vector((cc.x, cc.y + devant * (wy + e - reculs[0]) / 2, fond))
    decoupee(fer, [plaque + X * (wx / 2 * T["largeur"] * px) + HAUT * (wz * T["hauteur"] * pz)
                   for px, pz in T["contour"]], Y, (-(e + reculs[0]) / 2, (e + reculs[0]) / 2), e * D["ARETE"], "fer")

    L = A["linteau"]
    portee = (abs(d.x - g.x) - jx) / 2
    extrados = cm.z - mz / 2
    intrados = extrados - (extrados - fond) * L["hauteur"]
    demi = jy / 2 * L["profondeur"]
    saillie = ((cm.y - g.y) * devant + (my - jy) / 2) * L["saillie"]
    foyer = Vector(((g.x + d.x) / 2, g.y + devant * (jy / 2 + saillie - demi), intrados - portee * L["foyer"]))
    joints = [math.atan2(intrados - foyer.z, portee * (2 * k / len(L["claveaux"]) - 1))
              for k in range(len(L["claveaux"]) + 1)]
    for paire, (chute, avance) in zip(zip(joints, joints[1:]), L["claveaux"]):
        bas = intrados - (extrados - intrados) * chute - foyer.z
        claveau(pierre, foyer, lambda t, bas=bas: (bas / math.sin(t), (extrados - foyer.z) / math.sin(t)), paire,
                demi * avance, K, a)
    return fond, devant, foyer.x


def lit_de_braises(G, emet, primitive, fond, F, a):
    """Le lit de braises et ses charbons d'après `F` dans la boîte `primitive`, posé à la hauteur `fond`."""
    cb, (bx, by, bz) = pave(primitive)
    dessus = Vector((cb.x, cb.y, fond + bz * F["hauteur"]))
    profilee(emet, Vector((cb.x, cb.y, fond)), dessus, (bx / 2, by / 2), F["lit"], BRAISES)
    charbons(emet, dessus, bx / 2 * F["semis"], by / 2 * F["semis"], F, a)


def atre(D, G, pieces, a):
    """Une cheminée intérieure d'après `ATRE` : sa maçonnerie (`maconnerie_d_atre`) ; deux chenets ; lit de braises,
    charbons et bûches ardentes couchées sur les chenets."""
    A, fer = D["ATRE"], pieces["fer"]
    fond, devant, milieu = maconnerie_d_atre(D, G, pieces, a)
    N = A["chenet"]
    chenets = [pave(G.primitives[rang]) for rang in A["chenets"]]
    _, (hx, hy, hz) = chenets[0]
    hauteur, section, pied = N["barre"]
    sur_barre = fond + (chenets[0][0].z + hz / 2 - fond) * hauteur
    cote, gros = hx / 2 * section, hx / 2 * pied
    for ch, _ in chenets:
        nez = Vector((ch.x, ch.y + devant * (hy / 2 - hx / 2), fond))
        talon = Vector((ch.x, ch.y - devant * (hy / 2 - gros), fond))
        profilee(fer, nez, Vector((nez.x, nez.y, ch.z + hz / 2)), (hx / 2, hx / 2), N["montant"], "fer")
        planche(fer, nez + HAUT * (sur_barre - fond - cote), talon + HAUT * (sur_barre - fond - cote), X, HAUT, cote,
                cote, hx * D["ARETE"], "fer")
        planche(fer, talon, Vector((talon.x, talon.y, sur_barre + gros - cote)), X, Y, gros, gros, hx * D["ARETE"],
                "fer")

    F, emet = A["feu"], pieces[NOEUD_EMISSIF]
    lit_de_braises(G, emet, G.primitives[A["braises"]], fond, F, a)
    debord, pose, cotes_buche = F["couche"]
    for place, part in F["buches"]:
        rayon = hx * part
        axe = Vector((milieu, chenets[0][0].y + hy / 2 * place, sur_barre + rayon * pose))
        portee_buche = X * (abs(chenets[1][0].x - chenets[0][0].x) / 2 + hx * debord)
        tournee(emet, axe - portee_buche, axe + portee_buche, Y, HAUT, rayon, F["buche"], cotes_buche, BRAISES)


def hotte(D, G, pieces, a):
    """Le bas de la gaine d'un âtre d'après `HOTTE`, en assises harpées dans la boîte de sa recette."""
    H = D["HOTTE"]
    c, cotes = pave(G.primitives[H["rang"]])
    appareil(pieces["pierre"], c, cotes, c.z - cotes[2] / 2, c.z + cotes[2] / 2, H["parement"], D["TAILLE"], a, {})


def atre_a_chaudron(D, G, pieces, a):
    """Un âtre de cuisine d'après `CHAUDRON` : sa maçonnerie, sa hotte, son lit de braises ; un chaudron de fer à trois
    pieds pendu par son anse à une crémaillère, plein de soupe ; une tringle d'ustensiles devant le foyer, une louche
    et une cuiller."""
    C, fer, P = D["CHAUDRON"], pieces["fer"], G.primitives
    fond, devant, _ = maconnerie_d_atre(D, G, pieces, a)
    hotte(D, G, pieces, a)
    lit_de_braises(G, pieces[NOEUD_EMISSIF], P[C["braises"]], fond, D["ATRE"]["feu"], a)
    pot, rayon, haut = rond(P[C["pot"]])
    pied = pot - HAUT * (haut / 2)
    tour(fer, [(pied.z + h * haut, r * rayon) for h, r in C["panse"]], "z", (pot.x, pot.y, 0), 20, "fer")
    for k in range(3):
        p = pied + autour(X, Y, math.pi / 2 + 2 * math.pi * k / 3) * (rayon * 0.55)
        fil(fer, p + HAUT * 0.03, p - HAUT * C["patte"], 0.018, 7, "fer")
    e, r, h = rond(P[C["soupe"]])
    fil(pieces["potage"], e - HAUT * (h / 2), e + HAUT * (h / 2), r, 18, "potage")
    c, (lx, _, lz) = pave(P[C["anse"]])
    bord, sommet, demi = pied.z + haut * 0.94, c.z + lz / 2, rayon * 0.86
    arc = [Vector((c.x + demi * math.cos(t), c.y, bord + (c.z - bord + lz * 0.1) * math.sin(t))) for t in (math.pi * k / 10 for k in range(11))]
    courbee(fer, arc, Y, (0.011, 0.011), 6, "fer")
    haut_de_l_anse = arc[5]
    planche(fer, haut_de_l_anse + HAUT * 0.02, Vector((c.x, c.y, sommet)), X, Y, 0.016, 0.006, 0.002, "fer")
    courbee(fer, lisse([haut_de_l_anse + HAUT * z + X * x for x, z in ((0.0, 0.05), (0.03, 0.03), (0.022, -0.012), (-0.012, -0.018))], 3), Y, (0.009, 0.006), 6, "fer")
    ustensiles(D, G, pieces, a)


def ustensiles(D, G, pieces, a):
    """La tringle d'ustensiles d'après `CHAUDRON`, scellée aux jambages : une louche de fer, une cuiller de bois."""
    C, fer, P = D["CHAUDRON"], pieces["fer"], G.primitives
    t, (long, _, _) = pave(P[C["tringle"]])
    fil(fer, t - X * (long / 2), t + X * (long / 2), 0.011, 8, "fer")
    for rang, mat in ((C["louche"], "fer"), (C["cuiller"], MAT)):
        m = pieces[mat]
        c, (lx, ly, lz) = pave(P[rang])
        tete, bas = c.z + lz / 2, c.z - lz / 2
        cuilleron = lx * 0.46
        q = Vector((c.x, c.y, bas + cuilleron))
        fil(m, q + HAUT * (cuilleron * 0.5), Vector((c.x, c.y, tete - 0.02)), 0.008, 7, mat)
        tournee(m, q + Y * (ly * 0.42), q - Y * (ly * 0.42), X, HAUT, cuilleron, C["cuilleron"], 12, mat)
        tore(fer, "x", Vector((c.x, c.y, tete - 0.005)), 0.016, 0.004, 10, 4, "fer")


def atre_a_broche(D, G, pieces, a):
    """Un âtre de cuisine d'après `BROCHE` : sa maçonnerie, sa hotte, son lit de braises ; deux hâtiers à crochets ; une
    broche et sa manivelle, un cochon de lait ficelé dessus ; une lèchefrite dessous."""
    C, fer, P = D["BROCHE"], pieces["fer"], G.primitives
    fond, devant, _ = maconnerie_d_atre(D, G, pieces, a)
    hotte(D, G, pieces, a)
    lit_de_braises(G, pieces[NOEUD_EMISSIF], P[C["braises"]], fond, D["ATRE"]["feu"], a)
    axe, _, long = rond({**P[C["broche"]], "axis": "h"})
    fer_de_broche = C["fer"]
    for rang in C["hatiers"]:
        c, (lx, ly, lz) = pave(P[rang])
        sol, tete = c.z - lz / 2, c.z + lz / 2
        for cote in COTES:
            planche(fer, Vector((c.x, c.y + cote * ly * 0.46, sol)), Vector((c.x, c.y + cote * ly * 0.06, tete - 0.02)), X, Y, lx * 0.24, 0.016, 0.004, "fer")
        planche(fer, Vector((c.x, c.y - ly * 0.32, sol + lz * 0.32)), Vector((c.x, c.y + ly * 0.32, sol + lz * 0.32)), X, HAUT, lx * 0.2, 0.01, 0.003, "fer")
        for z in (axe.z, sol + lz * 0.6):
            courbee(fer, lisse([Vector((c.x, axe.y + devant * y, z + h)) for y, h in ((-0.05, 0.0), (-0.01, -0.028), (0.03, -0.024), (0.046, 0.012))], 3), X, (0.011, 0.008), 6, "fer")
        tournee(fer, Vector((c.x, c.y, tete - 0.05)), Vector((c.x, c.y, tete)), X, Y, lx / 2, ((0.0, 0.4), (0.3, 1.0), (0.7, 1.0), (1.0, 0.5)), 9, "fer")
    fil(fer, axe - X * (long / 2), axe + X * (long / 2), fer_de_broche, 8, "fer")
    m, (_, _, mz) = pave(P[C["manivelle"]])
    planche(fer, Vector((m.x, axe.y, axe.z + 0.02)), Vector((m.x, axe.y, m.z - mz / 2 + 0.02)), X, Y, 0.007, 0.014, 0.003, "fer")
    fil(fer, Vector((m.x - 0.022, axe.y, m.z - mz / 2 + 0.028)), Vector((m.x + 0.024, axe.y, m.z - mz / 2 + 0.028)), 0.014, 8, "fer")
    c, rayon, corps = rond({**P[C["roti"]], "axis": "h"})
    chair = pieces["chair"]
    tournee(chair, c - X * (corps / 2), c + X * (corps / 2), Y, HAUT, rayon, C["corps"], 14, "chair")
    for x, sens in C["pattes"]:
        for cote in COTES:
            q = c + X * (corps * x) + Y * (cote * rayon * 0.42) - HAUT * (rayon * 0.5)
            tournee(chair, q, q + X * (corps * 0.17 * sens) - HAUT * (rayon * 0.42), Y, HAUT, rayon * 0.22, ((0.0, 0.6), (0.2, 1.0), (0.7, 0.62), (1.0, 0.5)), 8, "chair")
    for cote in COTES:
        q = c + X * (corps * 0.3) + Y * (cote * rayon * 0.42) + HAUT * (rayon * 0.45)
        tournee(chair, q, q - X * (corps * 0.07) + Y * (cote * rayon * 0.18) + HAUT * (rayon * 0.26), Y, HAUT, rayon * 0.2, ((0.0, 0.8), (0.4, 1.0), (1.0, 0.1)), 6, "chair")
    for x, part in C["ficelles"]:
        cercle(pieces["corde"], "x", c + X * (corps * x), rayon * part, 0.012, 0.008, 14, "corde")
    l, demi, large = rond({**P[C["lechefrite"]], "axis": "h"})
    planche(fer, l - X * (large / 2) - HAUT * (demi * 0.4), l + X * (large / 2) - HAUT * (demi * 0.4), Y, HAUT, demi * 0.8, 0.006, 0.003, "fer")
    for cote in COTES:
        q = l + Y * (cote * demi * 0.8) - HAUT * (demi * 0.18)
        planche(fer, q - X * (large / 2), q + X * (large / 2), Y, HAUT, 0.006, demi * 0.26, 0.003, "fer")
        q = l + X * (cote * (large / 2 - 0.006)) - HAUT * (demi * 0.18)
        planche(fer, q - Y * (demi * 0.8), q + Y * (demi * 0.8), X, HAUT, 0.006, demi * 0.26, 0.003, "fer")


def clocheton(D, G, pieces, a):
    """Un clocheton d'après `CLOCHETON` : plinthe à glacis ; tour en assises harpées, ouverte d'une baie sur chaque
    face d'abat-sons ; corniche moulurée posée sur son blocage ; dans chaque baie un cadre de fers plats et des lames
    inclinées, pris dans le blocage ; une cloche de laiton et son battant, pendus par une chaîne à une potence de fer
    scellée au-dessus de la baie ; un comble à deux versants, ses ardoises en rangs sur un massif, deux pignons de
    pierre en assises, une faîtière ; la croix de laiton, plantée dans la faîtière."""
    C, pierre, fer, laiton, ardoise = (D["CLOCHETON"], pieces["pierre"], pieces["fer"], pieces["laiton"],
                                       pieces["ardoise"])
    K = D["TAILLE"]
    socle = G.primitives[C["socle"]]
    geometrie.profile(pierre, socle, "h", C["plinthe"], "pierre")
    _, (_, _, sz) = pave(socle)
    ct, cotes = pave(G.primitives[C["tour"]])
    _, ty, tz = cotes
    lit, tete = ct.z - tz / 2 - sz * C["ancrage"], ct.z + tz / 2
    abats = [(math.copysign(1, cb.y - ct.y), cb, boite) for cb, boite in
             (pave(G.primitives[rang]) for rang in C["abat_sons"])]
    baies = {cote: ((cb.x - ct.x - bx / 2, cb.x - ct.x + bx / 2), (cb.z - bz / 2, cb.z + bz / 2))
             for cote, cb, (bx, _, bz) in abats}
    dessus, queue = appareil(pierre, ct, cotes, lit, tete, C["parement"], K, a, baies)
    cc, (kx, ky, kz) = pave(G.primitives[C["corniche"]])
    egout = cc.z + kz / 2
    profilee(pierre, Vector((cc.x, cc.y, dessus)), Vector((cc.x, cc.y, egout)), (kx / 2, ky / 2), C["moulure"],
             "pierre")

    F = C["abat_son"]
    for cote, cb, (bx, by, bz) in abats:
        nu, scelle = cb.y + cote * by / 2, ct.y + cote * ((ty - queue) / 2 - by * F["ancrage"])
        axe, demi, w = Vector((cb.x, (nu + scelle) / 2, cb.z)), abs(nu - scelle) / 2, bx * F["fer"]
        for s in COTES:
            montant = axe + X * (s * (bx / 2 - w))
            planche(fer, montant - HAUT * (bz / 2), montant + HAUT * (bz / 2), X, Y, w, demi, w * D["ARETE"], "fer")
            traverse = axe + HAUT * (s * (bz / 2 - w))
            planche(fer, traverse - X * (bx / 2 - w), traverse + X * (bx / 2 - w), Y, HAUT, demi * F["traverse"], w,
                    w * D["ARETE"], "fer")
        pas = bz / F["lames"]
        fil = (Y * (cote * 2 * demi) - HAUT * (pas * F["pente"])).normalized()
        for k in range(F["lames"]):
            lame = axe + HAUT * (pas * (k + 0.5) - bz / 2)
            poutre(fer, lame - X * (bx / 2 - w), lame + X * (bx / 2 - w), 2 * demi * F["portee"] / abs(fil.y),
                   by * F["tole"], X.cross(fil), "fer")

    B = C["sonnerie"]
    cloche = G.primitives[C["cloche"]]
    cl, _, h = rond(cloche)
    apotheme = geometrie.apotheme(cloche)
    cote = math.copysign(1, cl.y - ct.y)
    pied, cerveau = cl - HAUT * (h / 2), cl + HAUT * (h / 2)
    tournee(laiton, pied + HAUT * (h * B["levre"]), cerveau, X, Y, apotheme, B["robe"], B["cotes"], "laiton")
    part, haut = B["battant"]
    tournee(fer, pied, pied + HAUT * (h * haut), X, Y, apotheme * part, B["poire"], B["cotes"], "fer")
    hauteur, portee, section = B["potence"]
    linteau = baies[cote][1][1]
    bras = Vector((cl.x, ct.y + cote * ((ty - queue) / 2 - apotheme * section), linteau + (tete - linteau) * hauteur))
    planche(fer, bras, Vector((cl.x, cl.y + cote * apotheme * portee, bras.z)), X, HAUT, apotheme * section,
            apotheme * section, apotheme * section * D["ARETE"], "fer")
    grand, petit, serre, segments = B["maillons"]
    grand, petit = apotheme * grand, apotheme * petit
    bas, sommet = cerveau.z + grand * serre, bras.z - apotheme * section - grand * serre
    chaine(fer, cl.x, cl.y, bas, sommet, math.ceil((sommet - bas) / (2 * (grand - petit) * serre)) + 1, grand, petit,
           segments, "fer")

    T = C["toit"]
    versants = [rampant(G.primitives[rang]) for rang in C["versants"]]
    faite = (versants[0][1] + versants[1][1]) / 2
    large = versants[0][4]
    e, jeu = large * T["epaisseur"], large * T["jeu"]
    rives = []
    for descend, crete, bord, long, _ in versants:
        travers = descend.cross(HAUT)
        fil = (bord - crete).normalized()
        n = travers.cross(fil)
        debut, pente = (faite - crete).dot(descend) / long, (bord - crete).length
        geometrie.ardoises(ardoise, crete + fil * (pente * debut), fil, travers, n, pente * (1 - debut), large, large,
                           T, a)
        sous = jeu + e * T["lit"]
        rives.append((bord - n * sous, crete + fil * (pente * debut) - HAUT * (sous / n.z)))
    (devant, tete_devant), (derriere, tete_derriere) = rives
    pointe = (tete_devant + tete_derriere) / 2
    N = T["pignon"]
    epais = large * N["epaisseur"]
    travers = X * (large / 2 - epais + epais * N["ancrage"])
    coque(ardoise, [[p + travers * s for p in (devant, pointe, derriere)] for s in COTES], "ardoise")
    joint = epais / 2 * K["joint"]
    niveaux = [N["tete"] * k / len(N["assises"]) for k in range(len(N["assises"]) + 1)]
    for s in COTES:
        nu = X * (s * (large - epais) / 2)
        for (z0, z1), pierres in zip(zip(niveaux, niveaux[1:]), N["assises"]):
            limites = geometrie.partage(a, pierres, N["ecart"])
            for x0, x1 in zip(limites, limites[1:]):
                coins = [devant.lerp(pointe, z).lerp(derriere.lerp(pointe, z), x)
                         for z, x in ((z0, x0), (z0, x1), (z1, x1), (z1, x0))]
                centre = sum(coins, Vector()) / len(coins)
                face = epais / 2 - epais / 2 * a.uniform(*K["parement"])
                decoupee(pierre, [nu + p + (centre - p).normalized() * joint for p in coins], X, (-face, face),
                         epais / 2 * K["arete"], "pierre")
    ch, (hx, hy, hz) = pave(G.primitives[C["hampe"]])
    rouleau = (versants[0][1] - versants[1][1]).length * T["faitiere"]
    axe = faite - HAUT * rouleau
    tournee(ardoise, axe - X * (large / 2), axe + X * (large / 2), Y, HAUT, rouleau, CYLINDRE, T["pans"], "ardoise")
    profilee(laiton, Vector((ch.x, ch.y, axe.z)), ch + HAUT * (hz / 2), (hx / 2, hy / 2), C["croix"], "laiton")
    cv, (vx, vy, vz) = pave(G.primitives[C["traverse"]])
    planche(laiton, cv - X * (vx / 2), cv + X * (vx / 2), Y, HAUT, vy / 2 * C["bras"], vz / 2, vz * D["ARETE"],
            "laiton")


def arche(D, G, pieces, a):
    """Une arche en ruine d'après `ARCHE` : deux piédroits en assises harpées, arasés à la naissance ; un arc en
    plein cintre dont restent les claveaux du côté du piédroit de la recette le plus haut, clé comprise, et le
    sommier de l'autre, pris dans son blocage ; un tas de charge de pierres taillées contre l'extrados ; derrière
    eux un blocage d'un seul tenant, pris dans le premier piédroit ; un claveau tombé."""
    A, m = D["ARCHE"], pieces["pierre"]
    K = A["taille"]
    piedroits = [pave(G.primitives[rang]) for rang in A["piedroits"]]
    (g, (gx, gy, _)), (d, (dx, _, _)) = piedroits
    naissance = min(c.z + cotes[2] / 2 for c, cotes in piedroits)
    blocages = [appareil(m, c, cotes, c.z - cotes[2] / 2, naissance, A["parement"], K, a, {})[0]
                for c, cotes in piedroits]
    ct, (lx, _, lz) = pave(G.primitives[A["linteau"]])
    sens = math.copysign(1, d.x - g.x)
    centre = Vector(((g.x + sens * gx / 2 + d.x - sens * dx / 2) / 2, g.y, naissance))
    dedans = abs(d.x - g.x) / 2 - (gx + dx) / 4
    sommet = ct.z + lz / 2
    dehors = (sommet - naissance) * A["extrados"]
    demi = gy / 2
    joint = demi * K["joint"]
    nombre, restent, charges = A["claveaux"]

    def angle(k):
        """L'angle du joint de rang `k` de l'arc, compté depuis le premier piédroit."""
        return math.pi / 2 + sens * (math.pi / 2) * (1 - 2 * k / nombre)

    def rayon(t):
        """Le rayon unitaire de l'arc à l'élévation `t` au-dessus de la naissance, du côté du premier piédroit."""
        return HAUT * math.sin(t) - X * (sens * math.cos(t))

    for k in range(restent):
        claveau(m, centre, lambda t: (dedans, dehors), (angle(k), angle(k + 1)), demi, K, a)
    _, (_, sy, _) = pave(G.primitives[A["sommier"]])
    prise = [math.asin(min(1.0, A["prise"] * (naissance - blocage) / dedans)) for blocage in blocages]
    claveau(m, centre, lambda t: (dedans, dehors), (angle(nombre - 1), angle(nombre) - sens * prise[1]), sy / 2, K, a)

    rive = min(abs(g.x - sens * gx / 2 - centre.x), abs(ct.x - sens * lx / 2 - centre.x))
    butee = math.pi * charges / nombre

    def dos(r, t0, haut, marge):
        """Le contour d'une pierre adossée à l'arc : le long du cercle de rayon `r` depuis l'élévation `t0` jusqu'à
        la hauteur `haut` ou la butée du tas de charge, puis à l'aplomb jusqu'à `haut`, la rive à `marge` du bord et
        retour à la hauteur du départ."""
        t1 = min(math.asin(min(1.0, (haut - naissance) / r)), butee)
        arc = [centre + rayon(t0 + (t1 - t0) * k / A["pas"]) * r for k in range(A["pas"] + 1)]
        if haut - arc[-1].z > joint:
            arc.append(Vector((arc[-1].x, arc[-1].y, haut)))
        bord = centre.x - sens * (rive - marge)
        return arc + [Vector((bord, centre.y, haut)), Vector((bord, centre.y, arc[0].z))]

    niveaux = [naissance + (sommet - naissance) * part for part in A["tas_de_charge"]]
    for z0, z1 in zip(niveaux, niveaux[1:]):
        face = demi - demi * a.uniform(*K["parement"])
        decoupee(m, dos(dehors + joint, math.asin((z0 + joint - naissance) / (dehors + joint)), z1 - joint, joint), Y,
                 (-face, face), demi * K["arete"], "pierre")
    retrait = (dehors - dedans) * A["blocage"][0]
    bout = math.pi * restent / nombre - retrait / dedans
    cintre = [centre + rayon(-prise[0] + (bout + prise[0]) * k / (restent * A["pas"])) * (dedans + retrait)
              for k in range(restent * A["pas"] + 1)]
    queue = [centre + rayon(butee + (bout - butee) * k / A["pas"]) * (dehors - retrait)
             for k in range(A["pas"], 0, -1)]
    massif = cintre + queue + dos(dehors - retrait, butee, sommet - retrait, retrait)[A["pas"]:-1]
    massif.append(Vector((massif[-1].x, centre.y, cintre[0].z)))
    decoupee(m, massif, Y, (-demi * A["blocage"][1], demi * A["blocage"][1]), joint, "pierre")

    cb, (bx, by, bz) = pave(G.primitives[A["bloc"]])
    decoupee(m, [cb + X * (bx / 2 * px) + Y * (by / 2 * py) for px, py in A["tombe"]], HAUT, (-bz / 2, bz / 2),
             bz / 2 * K["arete"], "pierre")


def escalier(D, G, pieces, a):
    """Un escalier de bois d'après `ESCALIER` : deux limons à crémaillère du sol au palier, un poteau sous la tête
    de chacun ; quatre marches posées dans leurs crans, chacune glissée sous le nez de la suivante ; une contremarche
    par marche, en retrait sous le nez ; à gauche, la lisse basse de la recette, deux poteaux à chanfreins arrêtés
    coiffés d'un pommeau tourné, une main courante et une lisse rampantes, des balustres tournés entre elles."""
    E, bois = D["ESCALIER"], pieces[MAT]
    marches = [pave(G.primitives[rang]) for rang in E["marches"]]
    (c0, (lx, ly, lz)), (c1, _) = marches[:2]
    monte = Vector((c1.x - c0.x, c1.y - c0.y, 0)).normalized()
    travers = monte.cross(HAUT)
    giron = abs(monte.dot(Vector((lx, ly, 0))))
    large, sol = lx + ly - giron, c0.z - lz / 2
    M, L = E["marche"], E["limon"]
    e, plat = giron * M["epaisseur"], giron * M["contremarche"]
    recul, prise = giron * M["retrait"], e * M["ancrage"]
    origine = Vector((c0.x, c0.y, 0)) - monte * (giron / 2)
    fronts = [(c - c0).dot(monte) for c, _ in marches]
    fin, cote = fronts[-1] + giron, giron * L["poteau"]
    bout = fin - cote - prise
    sieges = [c.z + cotes[2] / 2 - e + prise for c, cotes in marches]
    crans = [front + recul + plat * (1 - M["ancrage"]) for front in fronts] + [bout]
    sous = sol
    for front, siege in zip(fronts, sieges):
        arriere = min(front + giron + recul + plat * M["ancrage"], fin)
        axe = origine + monte * ((front + arriere) / 2) + HAUT * (siege - prise + e / 2)
        planche(bois, axe - travers * (large / 2), axe + travers * (large / 2), monte, HAUT, (arriere - front) / 2,
                e / 2, e * D["ARETE"])
        face = origine + monte * (front + recul + plat / 2) + HAUT * ((sous + siege) / 2)
        planche(bois, face - travers * (large / 2 * M["largeur"]), face + travers * (large / 2 * M["largeur"]), HAUT,
                monte, (siege - sous) / 2, plat / 2, plat * D["ARETE"])
        sous = siege - prise

    pente = (sieges[1] - sieges[0]) / (crans[1] - crans[0])
    gorge = sieges[0] - (sieges[1] - sieges[0]) * L["gorge"]
    profil = [(crans[0], sol)]
    for k, siege in enumerate(sieges):
        profil += [(crans[k], siege), (crans[k + 1], siege)]
    profil += [(bout, gorge + (bout - crans[1]) * pente), (crans[1] - (gorge - sol) / pente, sol)]
    demi = giron * L["epaisseur"]
    for s in COTES:
        rive = origine + travers * (s * large / 2 * L["place"])
        decoupee(bois, [rive + monte * x + HAUT * z for x, z in profil], travers, (-demi, demi), demi * D["ARETE"],
                 MAT)
        pied = rive + monte * bout
        profilee(bois, pied + HAUT * sol, pied + HAUT * sieges[-1], (cote, cote), POTEAU)
    geometrie.rampe(bois, G, E["rampe"], D["ARETE"], (bois, MAT))


def stalle(D, G, pieces, a):
    """Une stalle d'écurie d'après `STALLE` : une litière de paille et ses brins ; deux cloisons, chacune de poteaux
    à chanfreins arrêtés plantés au sol, d'une lisse haute entre eux et de planches inégales chevillées du côté de la
    litière ; le poteau cornier, à tête taillée, sa patère ; une mangeoire de planches (fond, devant incliné, dos,
    deux joues) sur deux pieds, garnie d'un tas de foin bosselé qui déborde les rives, des brins qui en sortent."""
    S, bois, paille = D["STALLE"], pieces[MAT], pieces["paille"]
    cl, (lx, ly, lz) = pave(G.primitives[S["litiere"]])
    sol = cl - HAUT * (lz / 2)
    L = S["lit"]
    couche = lz * L["hauteur"]
    profilee(paille, sol, sol + HAUT * couche, (lx / 2, ly / 2), L["profil"], "paille")
    brins(paille, sol, lx / 2, ly / 2, couche, L["brins"], a)

    C = S["cloison"]
    for rang, places in zip(S["cloisons"], S["poteaux"]):
        c, (bx, by, bz) = pave(G.primitives[rang])
        (u, long), (n, epais) = sorted(((X, bx), (Y, by)), key=lambda cote: -cote[1])
        dedans = n * math.copysign(1, (cl - c).dot(n))
        bas, haut = c.z - bz / 2, c.z + bz / 2
        portee = u * ((long - epais) / 2)
        demi = epais / 2 * C["poteau"]
        pieds = [Vector((c.x, c.y, sol.z)) + portee * part for part in places]
        for pied in pieds:
            profilee(bois, pied, Vector((pied.x, pied.y, haut)), (demi, demi), POTEAU)
        large, haute, sous = (epais * part for part in C["lisse"])
        axe = Vector((c.x, c.y, haut - sous - haute / 2))
        planche(bois, axe - portee, axe + portee, n, HAUT, large / 2, haute / 2, haute * D["ARETE"])
        for fil in geometrie.bordage(bois, Vector((c.x, c.y, (bas + axe.z) / 2)), u, HAUT, long - epais, axe.z - bas,
                                     epais * C["planche"], C["planches"], D, a):
            for pied in pieds:
                cheville(bois, Vector((pied.x, pied.y, fil.z)) + dedans * demi, dedans, epais * C["cheville"], a)

    cp, (px, _, pz) = pave(G.primitives[S["cornier"]])
    geometrie.profile(bois, G.primitives[S["cornier"]], "h", S["tete"], MAT)
    hauteur, enfonce, longueur, rayon, pans = S["patere"]
    vers = X * math.copysign(1, cl.x - cp.x)
    face = cp + vers * (px / 2) + HAUT * (pz * (hauteur - 1 / 2))
    tournee(bois, face - vers * (px * enfonce), face + vers * (px * longueur), *normales(vers), px * rayon,
            S["crochet"], pans)

    A = S["mangeoire"]
    descend, crete, bord, long, large = rampant(G.primitives[S["auge"]])
    travers = descend.cross(HAUT)
    e = long * A["epaisseur"]
    portee = travers * ((large - e) / 2)

    def lieu(s, z):
        """Le point de la coupe de l'auge à la part `s` de sa profondeur depuis son dos et à la part `z` de sa
        hauteur depuis son fond."""
        return crete + descend * (long * s) + HAUT * ((crete.z - bord.z) * (z - 1))

    for s in COTES:
        decoupee(bois, [lieu(*coin) + portee * s for coin in A["joue"]], travers, (-e / 2, e / 2), e * D["ARETE"], MAT)
    for coins in A["planches"]:
        p0, p1 = (lieu(*coin) for coin in coins)
        fil = (p1 - p0).normalized()
        planche(bois, (p0 + p1) / 2 - portee, (p0 + p1) / 2 + portee, fil, travers.cross(fil), (p1 - p0).length / 2,
                e / 2, e * D["ARETE"])
    place, cote = A["pied"]
    for s in COTES:
        pied = lieu(place, 0) + portee * s
        profilee(bois, Vector((pied.x, pied.y, sol.z)), pied, (e * cote, e * cote), POTEAU)
    F = A["foin"]
    creux = crete.z - bord.z
    (s0, z0), (s1, z1) = A["planches"][F["devant"]]
    marge, sol_auge = e / long, e / creux

    def dans_l_auge(p):
        """`p`, ramené sous les rives dans le dedans de l'auge, entre ses planches."""
        s, z = (p - crete).dot(descend) / long, (p.z - bord.z) / creux
        if z >= 1:
            return p
        z = max(z, sol_auge)
        s = min(max(s, marge), s0 + (s1 - s0) * (z - z0) / (z1 - z0) - marge)
        return lieu(s, z) + travers * (p - crete).dot(travers)

    rive, bombe = lieu(F["place"], 1), creux * F["bombe"]
    dedans = portee - travers * (e / 2)
    anneaux = []
    for t, part in F["profil"]:
        centre = rive - dedans + dedans * (2 * t)
        tour = geometrie.bosselee(a, descend * (long * F["debord"]), HAUT * bombe, F["cotes"], F["bosse"])(centre, part)
        premier = min(range(F["cotes"]),
                      key=lambda j: math.atan2((tour[j] - centre).z, (tour[j] - centre).dot(descend)) % (2 * math.pi))
        anneaux.append([dans_l_auge(p) for p in tour[premier:] + tour[:premier]])
    coque(paille, anneaux, "paille")
    emprise = dedans + descend * (long * F["debord"])
    brins(paille, rive, abs(emprise.x), abs(emprise.y), bombe, F["brins"], a)


def grille(D, G, pieces, a):
    """Une grille d'égout d'après `GRILLE` : la fosse d'ombre ; un cadre de quatre fers plats, deux longerons et deux
    traverses prises entre eux, rivés ; trois barreaux à trous renflés, traversés par trois barreaux ronds, leurs
    bouts pris dans le cadre."""
    R, fer = D["GRILLE"], pieces["fer"]
    c, (lx, ly, lz) = pave(G.primitives[R["fosse"]])
    profilee(pieces["ombre"], c - HAUT * (lz / 2), c + HAUT * (lz * (R["fond"] - 1 / 2)), (lx / 2, ly / 2),
             R["plaque"], "ombre")

    K = R["fers"]
    cadre = [pave(G.primitives[rang]) for rang in R["cadre"]]
    longeron, (x0, y0, _) = cadre[0]
    for cb, (bx, by, bz) in cadre:
        long, travers = (X, Y) if bx > by else (Y, X)
        traverse = (bx > by) != (x0 > y0)
        large, haut = min(bx, by), bz * K["hauteur"][traverse]
        portee = max(bx, by) / 2
        if traverse:
            portee = abs((longeron - cb).dot(long)) - min(x0, y0) * (1 / 2 - K["ancrage"])
        axe = cb + HAUT * ((haut - bz) / 2)
        profilee(fer, axe - long * portee, axe + long * portee, (large / 2, haut / 2), K["profil"], "fer", travers,
                 HAUT)
        for part in K["rivets"]:
            clou(fer, axe + long * (portee * part) + HAUT * (haut / 2), HAUT, K["rivet"], large / 2, "fer")

    B = R["barreau"]
    barreaux = [(primitive, *rond(primitive)) for primitive in (G.primitives[rang] for rang in R["barreaux"])]
    perce = barreaux[0][0]["axis"]
    for primitive, cb, _, long in barreaux:
        _, axe = AXES[primitive["axis"]]
        apotheme = geometrie.apotheme(primitive)
        profil = [(0.0, B["passant"]), (1.0, B["passant"])]
        if primitive["axis"] == perce:
            croises = sorted((autre - cb).dot(axe) / long + 1 / 2 for p, autre, _, _ in barreaux
                             if p["axis"] != perce)
            profil = ([(0.0, B["corps"])]
                      + [(t + pas * apotheme / long, part) for t in croises for pas, part in B["renflement"]]
                      + [(1.0, B["corps"])])
        tournee(fer, cb - axe * (long / 2), cb + axe * (long / 2), *normales(axe), apotheme, profil, primitive["sides"],
                "fer")


def paravent(D, G, pieces, a):
    """Un paravent d'après `PARAVENT` : trois feuilles, celle du milieu droite, les deux autres ouvertes vers le
    front depuis ses montants ; par feuille deux montants à chanfreins arrêtés, trois traverses et une toile tendue
    dans leur épaisseur ; entre deux feuilles voisines, des gonds de bois tournés pris dans leurs deux montants."""
    P, bois = D["PARAVENT"], pieces[MAT]
    (ag, (mx, my, mz)), (ad, _) = (pave(G.primitives[rang]) for rang in P["montants"])
    panneaux = [pave(G.primitives[rang]) for rang in P["panneaux"]]
    (hg, _), (hd, _) = (pave(G.primitives[rang]) for rang in P["charnieres"])
    plan = panneaux[len(panneaux) // 2][0].y
    sol, tete = ag.z - mz / 2, ag.z + mz / 2
    demi, e = mx / 2, my / 2 * P["epaisseur"]
    noeuds = [Vector((ag.x, ag.y, 0)), Vector((hg.x, plan, 0)), Vector((hd.x, plan, 0)), Vector((ad.x, ad.y, 0))]
    feuilles = []
    for p, q, (debut, fin) in zip(noeuds, noeuds[1:], P["retraits"]):
        fil = (q - p).normalized()
        feuilles.append((p + fil * (demi * debut), q - fil * (demi * fin), fil))
    for (p, q, fil), (cp, (_, py, pz)) in zip(feuilles, panneaux):
        n = HAUT.cross(fil)
        for pied in (p, q):
            profilee(bois, pied + HAUT * sol, pied + HAUT * tete, (demi, e), P["montant"], MAT, fil, n)
        for z0, z1 in P["traverses"]:
            axe = HAUT * (cp.z + pz * ((z0 + z1) / 2 - 1 / 2))
            planche(bois, p + axe, q + axe, n, HAUT, e * P["traverse"], pz * (z1 - z0) / 2, e * D["ARETE"])
        toile = py / 2 * P["toile"]
        planche(pieces["toile"], p + HAUT * cp.z, q + HAUT * cp.z, n, HAUT, toile, pz / 2, toile / 2, "toile")
    rayon, haut, cotes = P["gond"]
    for (_, q, f0), (p, _, f1) in zip(feuilles, feuilles[1:]):
        axe = (q + f0 * demi + p - f1 * demi) / 2
        for part in P["gonds"]:
            z = sol + (tete - sol) * part
            tournee(bois, axe + HAUT * (z - demi * haut), axe + HAUT * (z + demi * haut), X, Y, demi * rayon,
                    P["broche"], cotes)


def ecu(champ, bord, c, n, demi, epais, E):
    """Un écu nu de centre `c`, de demi-largeur `demi`, tourné vers `n`, d'après `E` : son `contour`, son champ dans
    `champ` (maille, matériau) devant sa bordure dans `bord`, plus grande d'`orle`."""
    for (m, mat), part, faces in ((bord, 1 + E["orle"], (0.0, epais * 0.7)), (champ, 1.0, (0.0, epais))):
        decoupee(m, [c + (X * x + HAUT * z) * (demi * part) for x, z in E["contour"]], n, faces, epais * 0.15, mat)


def portique(D, G, pieces, a):
    """Un portique à fronton d'après `PORTIQUE` : perron de trois degrés, quatre colonnes, entablement, fronton
    et son écu nu, toit d'ardoises ; le passage libre dessous."""
    P, m = D["PORTIQUE"], pieces["pierre"]
    for rang in P["degres"]:
        profile(m, G.primitives[rang], "h", P["degre"], "pierre")
    for rang in P["colonnes"]:
        tourne(m, G.primitives[rang], P["fut"], P["cotes"], "pierre")
        f, r, h = rond(G.primitives[rang])
        for z0, z1 in P["plinthes"]:
            planche(m, Vector((f.x, f.y, f.z - h / 2 + h * z0)), Vector((f.x, f.y, f.z - h / 2 + h * z1)), X, Y, r * P["carre"], r * P["carre"], r * 0.1, "pierre")
    profile(m, G.primitives[P["entablement"]], "h", P["corniche"], "pierre")
    b, (bx, by, bz) = pave(G.primitives[P["entablement"]])
    faite = max(pave(G.primitives[rang])[0].z + pave(G.primitives[rang])[1][2] / 2 for rang in P["fronton"])
    pied, demi_b = b.z + bz / 2, bx / 2
    monte = faite - pied
    F = P["gable"]
    coins = [Vector((b.x - demi_b * F["retrait"], b.y, pied - 0.02)), Vector((b.x + demi_b * F["retrait"], b.y, pied - 0.02)),
             Vector((b.x, b.y, pied + monte * F["tete"]))]
    decoupee(m, coins, FRONT, (-by / 2 * 0.96, by / 2 * F["tympan"]), 0.02, "pierre")
    for s in COTES:
        egout, crete = Vector((b.x + s * demi_b, b.y, pied)), Vector((b.x, b.y, faite))
        fil = (egout - crete).normalized()
        n = Y.cross(fil) if Y.cross(fil).z > 0 else -Y.cross(fil)
        haut = monte * F["rampant"]
        for y0, y1 in ((by / 2 * F["corniche"], by / 2 * (1 - F["onglet"] * (s > 0))), (-by / 2 * (1 - F["onglet"] * (s > 0)), -by / 2 * F["corniche"])):
            q0, q1 = (p - n * (haut / 2) + FRONT * ((y0 + y1) / 2) for p in (crete, egout))
            planche(m, q0, q1, Y, n, abs(y1 - y0) / 2, haut / 2, haut * 0.12, "pierre")
        geometrie.ardoises(pieces["ardoise"], crete - n * (haut * 0.15), fil, FRONT, n,
                           (egout - crete).length, by * F["corniche"], monte, P["ardoises"], a)
    q, (qx, _, qz) = pave(G.primitives[P["ecu"]])
    champ = Vector((q.x, (b + FRONT * (by / 2 * F["tympan"])).y, q.z + qz * F["ecu"][1]))
    ecu((pieces["toile"], "toile"), (pieces["or"], "or"), champ, FRONT, qx / 2 * F["ecu"][0], by / 2 * (1 - F["tympan"]) * 0.95, D["ECU"])


def horloge(pieces, c, u, n, rayon, H):
    """Un cadran d'horloge de `rayon`, de centre `c` contre un mur de normale `n`, midi en haut, d'après `H` : ses
    disques (rayon, saillie, matériau), ses `heures` et ses deux aiguilles (longueur, angle, largeur)."""
    for part, saillie, nom in H["disques"]:
        tournee(pieces[nom], c - n * 0.02, c + n * (rayon * saillie), u, HAUT, rayon * part, CYLINDRE, 28, nom)
    fond = max(s for _, s, _ in H["disques"])

    def trait(r0, r1, angle, large, e):
        d = autour(HAUT, u, math.radians(angle))
        poutre(pieces["ombre"], c + d * (rayon * r0) + n * (rayon * (fond + e / 2)), c + d * (rayon * r1) + n * (rayon * (fond + e / 2)),
               rayon * large, rayon * e, n, "ombre")
    r0, r1, large, e = H["heures"]
    for k in range(12):
        trait(r0, r1, 30 * k, large * (1.5 if k % 3 == 0 else 1), e)
    for long, angle, large, e in H["aiguilles"]:
        trait(-0.12, long, angle, large, e)


def beffroi(D, G, pieces, a):
    """Un beffroi d'après `BEFFROI` : soubassement, tour en assises harpées, ses meurtrières et ses deux cadrans,
    corniche, chambre à jour sur quatre piles liées d'arcs, deux cloches sous leur poutre, flèche d'ardoises percée,
    son épi et sa girouette."""
    B, m, bois, ardoise = D["BEFFROI"], pieces["pierre"], pieces[MAT], pieces["ardoise"]
    profile(m, G.primitives[B["socle"]], "h", B["plinthe"], "pierre")
    c, cotes = pave(G.primitives[B["tour"]])
    demi, lit, tete = cotes[0] / 2, c.z - cotes[2] / 2, c.z + cotes[2] / 2
    appareil(m, c, cotes, lit, tete, B["parement"], D["TAILLE"], a, {})
    profile(m, G.primitives[B["corniche"]], "h", B["moulure"], "pierre")
    for rang, u, n in B["cadrans"]:
        p, taille = pave(G.primitives[rang])
        u, n = Vector(u), Vector(n)
        horloge(pieces, c + n * demi + HAUT * (p.z - c.z), u, n, taille[2] / 2, D["HORLOGE"])
    M = B["meurtriere"]
    for u, n in ((X, FRONT), (Y, X), (X, -FRONT), (Y, -X)):
        p = c + n * demi
        contour = [p + u * (x * M["demi"]) + HAUT * (lit + M["bas"] + z * M["haut"] - c.z) for x, z in M["contour"]]
        decoupee(pieces["ombre"], contour, n, (-0.02, 0.012), 0.004, "ombre")
    piles = [pave(G.primitives[rang]) for rang in B["piles"]]
    (_, (cote, _, haut)), sol = piles[0], piles[0][0].z - piles[0][1][2] / 2
    for p, _ in piles:
        profilee(m, Vector((p.x, p.y, sol - 0.02)), Vector((p.x, p.y, sol + haut)), (cote / 2, cote / 2), B["pile"], "pierre")
    ecart, A = abs(piles[0][0].x), B["arc"]
    vide = ecart - cote / 2
    for u, n in ((X, Y), (Y, X)):
        for s in COTES:
            plan = Vector((c.x, c.y, sol)) + n * (s * ecart)
            for cote_ in COTES:
                courbe = [plan + u * (cote_ * vide * x) + HAUT * (haut * z) for x, z in A["contour"]]
                decoupee(m, courbe, n, (-cote / 2 * A["epais"], cote / 2 * A["epais"]), 0.015, "pierre")
            garde = plan + HAUT * (haut * A["garde"][0])
            planche(m, garde - u * vide, garde + u * vide, n, HAUT, cote / 2 * 0.7, haut * A["garde"][1], 0.02, "pierre")
    S = D["CLOCHETON"]["sonnerie"]
    cloches = [G.primitives[rang] for rang in B["cloches"]]
    centres = [rond(cloche)[0] for cloche in cloches]
    fil = (centres[1] - centres[0]).normalized()
    axe = Vector((c.x, c.y, sol + haut * B["joug"][0]))
    portee = (centres[1] - centres[0]).length / 2 * B["joug"][1]
    planche(bois, axe - fil * portee, axe + fil * portee, fil.cross(HAUT), HAUT, B["joug"][2], B["joug"][2], 0.02)
    for cloche, p in zip(cloches, centres):
        _, _, h = rond(cloche)
        r = geometrie.apotheme(cloche)
        tournee(pieces["bronze"], p - HAUT * (h / 2 * 0.9), p + HAUT * (h / 2), X, Y, r, S["robe"], 14, "bronze")
        tournee(pieces["bronze"], p + HAUT * (h * 0.45), Vector((p.x, p.y, axe.z)), X, Y, r * 0.14, CYLINDRE, 6, "bronze")
        tournee(pieces["ombre"], p - HAUT * (h / 2), p, X, Y, r * 0.2, S["poire"], 8, "ombre")
    F = B["fleche"]
    e0, e2 = pave(G.primitives[F["rangs"][0]]), pave(G.primitives[F["rangs"][-1]])
    base, large = e0[0].z - e0[1][2] / 2, e0[1][0] / 2
    pointe = Vector((c.x, c.y, e2[0].z + e2[1][2] / 2))
    egout = base + F["sabliere"]
    planche(m, Vector((c.x, c.y, base)), Vector((c.x, c.y, egout + 0.02)), X, Y, large * F["debord"], large * F["debord"], 0.02, "pierre")
    creux = large * F["dessous"]
    coque(bois, [[Vector((c.x + sx * creux, c.y + sy * creux, egout)) for sx, sy in ANGLES]], MAT, pointe - HAUT * F["ardoise"] * 4)
    for u, n in ((X, FRONT), (Y, X), (X, -FRONT), (Y, -X)):
        bas = Vector((c.x, c.y, egout)) + n * large
        monte = pointe - bas
        dehors = u.cross(monte).normalized()
        dehors *= math.copysign(1, dehors.dot(n))
        for rang in range(F["lits"]):
            t0, t1 = rang / F["lits"], min(1.0, (rang + 1 + F["recouvrement"]) / F["lits"])
            nombre = max(1, round(F["nombre"] * (1 - t0)))
            bornes = partage(a, nombre, 0.18)
            if rang % 2 and nombre > 1:
                bornes = [0.0] + [(x0 + x1) / 2 for x0, x1 in zip(bornes, bornes[1:])] + [1.0]
            for x0, x1 in zip(bornes, bornes[1:]):
                x = (x0 + x1) - 1
                if any(x_ - dx < x < x_ + dx and t_ <= rang <= t2 for x_, dx, t_, t2 in F["manque"]):
                    continue
                g0, g1 = (2 * x0 - 1) + F["jour"], (2 * x1 - 1) - F["jour"]
                dessus = dehors * (F["ardoise"] * a.uniform(0.9, 1.2))
                q = [bas + monte * t + u * (large * (1 - t) * g) for t, g in ((t0, g0), (t0, g1), (t1, g1), (t1, g0))]
                leve = [dehors * 0, dehors * 0, dehors * (-F["ardoise"]), dehors * (-F["ardoise"])]
                coque(ardoise, [[p + d - dehors * F["ardoise"] * 2 for p, d in zip(q, leve)], [p + d + dessus - dehors * F["ardoise"] * 2 for p, d in zip(q, leve)]], "ardoise")
    r, bas_ = F["epi"]
    tournee(pieces["or"], pointe - HAUT * bas_, pointe, X, Y, r, F["profil"], 8, "or")


def estrade(D, G, pieces, a):
    """Une estrade d'après `ESTRADE` : poteaux, plancher, planches de rive, degrés pris dans elle, garde-corps,
    portique et bannière à l'écu nu, une proclamation."""
    E, m = D["ESTRADE"], pieces[MAT]
    c, (lx, ly, lz) = pave(G.primitives[E["corps"]])
    sol, dessus = c.z - lz / 2, c.z + lz / 2
    e, cote = lz * E["plancher"], lz * E["poteau"]
    avant, arriere = ly / 2, -ly / 2

    def p(x, y, z):
        """Le point à `x` le long de l'estrade, à `y` vers son front, à `z` du sol."""
        return Vector((c.x + x, c.y, sol + z)) + FRONT * y
    x0, x1, fond = (part * lx / 2 for part in E["degres"]["place"])
    n = E["degres"]["nombre"]
    bornes = [-lx / 2 + lx * t for t in partage(a, E["planches"], 0.1)]
    for g, d in zip(bornes, bornes[1:]):
        bout = avant if (g + d) / 2 < x0 or (g + d) / 2 > x1 else avant - fond
        planche(m, p((g + d) / 2, arriere, lz - e / 2), p((g + d) / 2, bout, lz - e / 2), X, HAUT, (d - g) / 2 * 0.97, e / 2, e * 0.12)
    places = [(-lx / 2 + cote, y) for y in (avant - cote, 0, arriere + cote)] + [(lx / 2 - cote, y) for y in (avant - cote, 0, arriere + cote)]
    places += [(x0 - cote, avant - cote), (x1 + cote, avant - cote), (x0 - cote, avant - fond), (x1 + cote, avant - fond), (0, arriere + cote),
               (-lx / 4, avant - cote)]
    for x, y in places:
        planche(m, p(x, y, 0), p(x, y, lz - e), X, Y, cote, cote, cote * 0.15)
    r = cote * 0.35
    for z0, z1 in E["rives"]:
        z, dv = lz * (z0 + z1) / 2, lz * (z1 - z0) / 2 * 0.96
        for q0, q1, u in ((p(-lx / 2 + cote, avant - cote * 1.3, z), p(x0 - cote, avant - cote * 1.3, z), Y),
                          (p(x1 + cote, avant - cote * 1.3, z), p(lx / 2 - cote, avant - cote * 1.3, z), Y),
                          (p(-lx / 2 + cote, arriere + cote, z), p(lx / 2 - cote, arriere + cote, z), Y),
                          (p(-lx / 2 + cote * 1.3, arriere + cote, z), p(-lx / 2 + cote * 1.3, avant - cote, z), X),
                          (p(lx / 2 - cote * 1.3, arriere + cote, z), p(lx / 2 - cote * 1.3, avant - cote, z), X)):
            planche(m, q0, q1, u, HAUT, r, dv, r * 0.2)
    for k in range(n):
        z, y0, y1 = (lz - e) * (k + 1) / (n + 1), avant - fond * k / n, avant - fond * (k + 1) / n
        planche(m, p(x0, (y0 + y1) / 2, z), p(x1, (y0 + y1) / 2, z), Y, HAUT, (y0 - y1) / 2 * 1.08, e / 2, e * 0.12)
        planche(m, p(x0, y1 + r, z / 2), p(x1, y1 + r, z / 2), Y, HAUT, r, z / 2 - e * 0.3, r * 0.2)
    for rang in E["mats"]:
        profile(m, G.primitives[rang], "h", POTEAU, MAT)
    profile(m, G.primitives[E["traverse"]], "x", ((0.0, 1.0, 1.0, 0.2), (1.0, 1.0, 1.0, 0.2)), MAT)
    B = E["banniere"]
    t, (tx, ty, tz) = pave(G.primitives[B["rang"]])
    haut, ondes = t.z + tz / 2, []
    for z in range(B["pas"][1] + 1):
        ligne = []
        for k in range(B["pas"][0] + 1):
            u = k / B["pas"][0]
            chute = tz * (1 - B["dechire"][k]) * z / B["pas"][1]
            ligne.append(Vector((t.x + tx * (u - 1 / 2), t.y + ty * B["pli"] * math.sin(2 * math.pi * B["plis"] * u) * (0.3 + 0.7 * z / B["pas"][1]), haut - chute)))
        ondes.append([q + Y * (ty * 0.15) for q in ligne] + [q - Y * (ty * 0.15) for q in reversed(ligne)])
    coque(pieces["toile"], ondes, "toile")
    ecu((pieces["fond"], "fond"), (pieces["or"], "or"), Vector((t.x, t.y, haut - tz * B["ecu"][0])) + FRONT * (ty * 0.5), FRONT, tx / 2 * B["ecu"][1], ty * 0.9,
        D["ECU"])
    g, (gx, gy, gz) = pave(G.primitives[E["garde"]])
    demi = gy / 2 * 0.8
    for part in E["balustres"]:
        x = g.x + gx * (part - 1 / 2)
        planche(m, Vector((x, g.y, dessus - e)), Vector((x, g.y, g.z + gz / 2)), X, Y, demi, demi, demi * 0.2)
    for z in E["lisses"]:
        q = Vector((g.x, g.y, dessus + (g.z + gz / 2 - dessus) * z))
        planche(m, q - X * (gx / 2), q + X * (gx / 2), Y, HAUT, demi * 1.1, demi, demi * 0.2)
    x, z, du, dv = E["avis"]
    q = p(x * lx / 2, avant - cote * 0.5, lz * z)
    planche(pieces["papier"], q - HAUT * (lz * dv), q + HAUT * (lz * dv), X, Y, lz * du, cote * 0.52, 0.004, "papier")
    for k in range(4):
        w = q + HAUT * (lz * dv * (0.6 - 0.35 * k)) + FRONT * (cote * 0.52)
        planche(pieces["ombre"], w - X * (lz * du * 0.7), w + X * (lz * du * 0.7), Y, HAUT, 0.003, 0.012, 0.001, "ombre")
def cuivrerie(m, primitive, profil):
    """Une pièce de cuivre tournée debout dans le cylindre `primitive`. Rend son dessous, son rayon et sa hauteur."""
    c, r, h = rond(primitive)
    pied = c - HAUT * (h / 2)
    tour(m, [(pied.z + h * z, r * x) for z, x in profil], "z", (c.x, c.y, 0), 18, "cuivre")
    return pied, r, h


def coiffe(m, primitive, P, D, a, mat="pierre"):
    """Un massif d'`appareil` dans la boîte `primitive`, fermé d'une dalle."""
    c, (lx, ly, lz) = pave(primitive)
    tete, demi = c.z + lz / 2, D["DALLE"] / 2
    appareil(m, c, (lx, ly, lz), c.z - lz / 2, tete - 2 * demi, P, D["TAILLE"], a, {}, mat)
    dalle = Vector((c.x, c.y, tete - demi))
    planche(m, dalle - X * (lx / 2), dalle + X * (lx / 2), Y, HAUT, ly / 2, demi, 0.006, mat)


def fourneau(D, G, pieces, a):
    """Un fourneau de cuisine d'après `FOURNEAU` : un massif de brique à deux portes de fer, son plan de pierre à deux foyers ;
    une marmite, une bouilloire, un pot ; une hotte, sa gaine ; une tringle et ses trois poêlons."""
    F, brique, pierre, fer, cuivre, P = D["FOURNEAU"], pieces["brique"], pieces["pierre"], pieces["fer"], pieces["cuivre"], G.primitives
    c, cotes = pave(P[F["massif"]])
    portes = [pave(P[rang]) for rang in F["cendriers"]]
    appareil(brique, c, cotes, c.z - cotes[2] / 2, c.z + cotes[2] / 2, F["parement"], D["TAILLE"], a, {}, "brique")
    for q, (lx, ly, lz) in portes:
        planche(fer, q - HAUT * (lz / 2), q + HAUT * (lz / 2 - 0.04), X, Y, lx / 2 - 0.045, ly / 2, 0.004, "fer")
        face = q + FRONT * (ly / 2 + 0.004)
        for z in (-0.28, 0.24):
            penture = face + HAUT * (lz * z)
            planche(fer, penture - X * (lx / 2 - 0.02), penture + X * (lx * 0.22), Y, HAUT, 0.006, 0.014, 0.002, "fer")
        loquet = face + X * (lx * 0.3)
        fil(fer, loquet, loquet + FRONT * 0.03, 0.007, 8, "fer")
        fil(fer, loquet + FRONT * 0.03 - HAUT * 0.045, loquet + FRONT * 0.03 + HAUT * 0.03, 0.009, 8, "fer")
        for cote in COTES:
            planche(pierre, q + X * (cote * (lx / 2 - 0.02)) - HAUT * (lz / 2), q + X * (cote * (lx / 2 - 0.02)) + HAUT * (lz / 2), X, Y, 0.02, ly / 2 + 0.006, 0.003, "pierre")
        planche(pierre, q + HAUT * (lz / 2 - 0.02) - X * (lx / 2), q + HAUT * (lz / 2 - 0.02) + X * (lx / 2), Y, HAUT, ly / 2 + 0.006, 0.02, 0.003, "pierre")
    c, (lx, ly, lz) = pave(P[F["plan"]])
    planche(pierre, c - X * (lx / 2), c + X * (lx / 2), Y, HAUT, ly / 2, lz / 2, 0.008, "pierre")
    for rang in F["foyers"]:
        q, r, h = rond(P[rang])
        cercle(fer, "z", (q.x, q.y, q.z - h / 2 + 0.008), r * 0.98, 0.016, 0.02, 20, "fer")
        fil(pieces[NOEUD_EMISSIF], q - HAUT * (h / 2), q - HAUT * (h * 0.2), r * 0.82, 18, BRAISES)
    pied, r, h = cuivrerie(cuivre, P[F["marmite"]], F["panse"])
    for cote in COTES:
        tore(cuivre, "x", pied + X * (cote * r * 0.86) + HAUT * (h * 0.78), 0.03, 0.007, 10, 5, "cuivre")
    pied, r, h = cuivrerie(cuivre, P[F["bouilloire"]], F["bouille"])
    b, (bx, _, bz) = pave(P[F["bec"]])
    courbee(cuivre, lisse([pied + X * (r * 0.75) + HAUT * (h * 0.4), Vector((b.x, b.y, b.z)), Vector((b.x + bx * 0.4, b.y, b.z + bz * 0.42))], 4), Y, (0.024, 0.012), 8, "cuivre")
    coiffe(pierre, P[F["hotte"]], F["linteau"], D, a)
    coiffe(brique, P[F["gaine"]], F["conduit"], D, a, "brique")
    t, (long, _, _) = pave(P[F["tringle"]])
    fil(fer, t - X * (long / 2), t + X * (long / 2), 0.011, 8, "fer")
    for rang in F["poelons"]:
        q, r, e = rond({**P[rang], "axis": "h"})
        tournee(cuivre, q + Y * (e * 0.4), q - Y * (e * 0.4), X, HAUT, r, F["poelon"], 18, "cuivre")
        planche(fer, q + HAUT * (r * 0.8), Vector((q.x, q.y, t.z + 0.008)), X, Y, 0.011, 0.005, 0.001, "fer")
    c, r, h = rond(P[F["pot"]])
    tour(pieces["gres"], [(c.z + h * (z - 0.5), r * x) for z, x in F["jarre"]], "z", (c.x, c.y, 0), 16, "gres")


def porte_des_egouts(D, G, pieces, a):
    """La porte d'un égout d'après `EGOUTS` : deux piédroits et un linteau de pierre ; un vantail de planches à trois
    pentures cloutées et un judas grillé ; une barre dans ses deux crochets, une serrure."""
    E, bois, fer, pierre, P = D["EGOUTS"], pieces[MAT], pieces["fer"], pieces["pierre"], G.primitives
    for rang, parement in ((E["piedroits"][0], "piedroit"), (E["piedroits"][1], "piedroit"), (E["linteau"], "linteau_")):
        coiffe(pierre, P[rang], E[parement], D, a)
    c, (lx, ly, lz) = pave(P[E["ombre"]])
    planche(pieces["ombre"], c - HAUT * (lz / 2), c + HAUT * (lz / 2), X, Y, lx / 2, ly / 2, 0.004, "ombre")
    c, (lx, ly, lz) = pave(P[E["vantail"]])
    j, (jx, jy, jz) = pave(P[E["judas"]])
    for k in range(E["planches"]):
        x0, x1 = (c.x + lx * (part - 0.5) for part in (k / E["planches"], (k + 1) / E["planches"]))
        x, demi = (x0 + x1) / 2, (x1 - x0) / 2 - 0.003
        coupe = abs(x - j.x) < jx / 2 - 0.02
        for bas, haut in (((c.z - lz / 2, j.z - jz * 0.4), (j.z + jz * 0.4, c.z + lz / 2)) if coupe else ((c.z - lz / 2, c.z + lz / 2),)):
            planche(bois, Vector((x, c.y, bas)), Vector((x, c.y, haut)), X, Y, demi, ly / 2, 0.006)
    for cote in COTES:
        planche(fer, j + HAUT * (cote * jz * 0.43) - X * (jx / 2), j + HAUT * (cote * jz * 0.43) + X * (jx / 2), Y, HAUT, jy / 2, jz * 0.07, 0.003, "fer")
        planche(fer, j + X * (cote * jx * 0.45) - HAUT * (jz * 0.4), j + X * (cote * jx * 0.45) + HAUT * (jz * 0.4), X, Y, jx * 0.05, jy / 2, 0.003, "fer")
    for k in range(E["barreaux"]):
        q = j + X * (jx * 0.8 * ((k + 0.5) / E["barreaux"] - 0.5)) - (j - c).dot(Y) * Y * 0.5
        fil(fer, q - HAUT * (jz * 0.42), q + HAUT * (jz * 0.42), 0.008, 7, "fer")
    for rang in E["pentures"]:
        q, (px, py, pz) = pave(P[rang])
        profilee(fer, q - X * (px / 2), q + X * (px / 2), (py / 2, pz / 2), E["penture"], "fer", Y, HAUT)
        for t in E["clous"]:
            clou(fer, q + X * (px * t) - Y * (py * 0.3), -Y, (0.8, 0.5), pz * 0.26, "fer")
    q, (px, py, pz) = pave(P[E["barre"]])
    planche(bois, q - X * (px / 2), q + X * (px / 2), Y, HAUT, py / 2 - 0.006, pz / 2, 0.008)
    for rang in E["crochets"]:
        q, (px, py, pz) = pave(P[rang])
        sol = q.z - pz / 2
        planche(fer, Vector((q.x, q.y + py / 2, sol + 0.016)), Vector((q.x, q.y - py / 2, sol + 0.016)), X, HAUT, px * 0.4, 0.012, 0.003, "fer")
        planche(fer, Vector((q.x, q.y - py / 2 + 0.012, sol + 0.006)), Vector((q.x, q.y - py / 2 + 0.012, sol + pz)), X, Y, px * 0.4, 0.01, 0.003, "fer")
    q, (px, py, pz) = pave(P[E["serrure"]])
    planche(fer, q - HAUT * (pz / 2), q + HAUT * (pz / 2), X, Y, px / 2, py / 2 - 0.012, 0.006, "fer")
    trou = q - Y * (py / 2 - 0.012)
    tournee(pieces["ombre"], trou + Y * 0.004, trou - Y * 0.004, X, HAUT, 0.014, CYLINDRE, 9, "ombre")
    planche(pieces["ombre"], trou - HAUT * 0.04, trou, X, Y, 0.006, 0.004, 0.001, "ombre")


BATIR = {"cheminee": cheminee, "cheminee-interieure": atre, "clocheton": clocheton, "arche-ruine": arche,
         "escalier-bois": escalier, "stalle-ecurie": stalle, "grille": grille, "paravent": paravent,
         "portique-a-fronton": portique, "beffroi": beffroi, "estrade": estrade,
         "atre-a-chaudron": atre_a_chaudron, "atre-a-broche": atre_a_broche,
         "fourneau-de-cuisine": fourneau, "porte-des-egouts": porte_des_egouts}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], BRAISES), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
