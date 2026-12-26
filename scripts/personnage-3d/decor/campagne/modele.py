"""La campagne (#6477) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`, `geometrie.bouts`) et où `Gabarit.rentrer`
ramène le sommet qui en sortirait. Chaque pièce est une coque close : une motte bosselée, ses anneaux ovales en dôme
(`motte`) ; une grume, son écorce bosselée et la coupe du bois à chaque bout (`grume`) ; une pièce fuselée, une
bête, une étoffe froncée, une étoffe qui ondule, une pièce tournée, une pièce
profilée, un fil, une tête de clou, ceux de `geometrie` ; un tube de `maille`. Chaque matériau du décor est un nœud à
son nom. L'aléa est semé des codes de caractères de l'id du décor : deux constructions rendent les mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (ANGLES, COTES, CYLINDRE, HAUT, MAT, POTEAU, X, Y, apotheme, bete, bosselee, bossue, bouts, cadre,
                       cap, clou, coque, fil, froncee, fuselee, onde, pave, profile, rond, tourne, tournee)
from maille import tube

DECORS = ("epouvantail", "haie-vive", "tronc-couche", "tas-de-bois", "bruyere", "oie", "poule", "meule-de-foin",
          "tas-de-fumier", "linge-tendu", "filet", "corbeaux", "tas-de-charbon", "gibier-pendu", "affut-de-chasse",
          "carre-de-ble", "rang-de-choux")


def motte(m, a, pied, demi, F, mat):
    """Une motte bosselée dressée sur `pied`, de demi-axes `demi[0]` (x) et `demi[1]` (y), haute de `demi[2]`, d'après
    `F` : ses anneaux ovales (`geometrie.bosselee`), fermée en cône vers son sommet."""
    dx, dy, haut = demi
    section = bosselee(a, (dx, 0.0, 0.0), (0.0, dy, 0.0), F["cotes"], F["bosse"])
    coque(m, [section(pied + HAUT * (haut * h), part) for h, part in F["profil"]], mat,
          pied + HAUT * (haut * F["sommet"]))


def grume(pieces, debut, fin, u, w, rayon, E, a):
    """Une grume de `debut` à `fin`, de `rayon`, ses sections dans le plan de `u` et `w`, d'après `E` : son écorce
    bosselée (`geometrie.bossue`), en retrait de chaque bout, et à chaque bout le disque de la coupe du bois."""
    part, epais = E["coupe"]
    ecorce = bossue(pieces["ecorce"], debut.lerp(fin, epais), fin.lerp(debut, epais), bosselee(a, u, w, E["cotes"], E["bosse"]),
                    rayon, E["profil"], "ecorce", fin.lerp(debut, epais))
    for bout, autre, anneau in ((debut, fin, ecorce[0]), (fin, debut, ecorce[-1])):
        centre = bout.lerp(autre, epais)
        tranche = [centre.lerp(p, part) for p in anneau]
        coque(pieces[MAT], [[p + (bout - centre) for p in tranche], [p + (centre - bout) for p in tranche]], MAT)


def couchee(primitive):
    """Les bouts de l'axe, le repère et l'apothème d'une grume couchée dans le cylindre `primitive` de la recette, son
    axe abaissé pour qu'elle repose sur le sol que touchent les sommets de ce cylindre."""
    debut, fin, u, w, rayon = bouts(primitive)
    pose = HAUT * (apotheme(primitive) - rayon)
    return debut + pose, fin + pose, u, w, apotheme(primitive)


def epouvantail(D, G, pieces, a):
    """Un épouvantail d'après `EPOUVANTAIL` : pieu, traverse, manteau froncé et ses manches, tête en sac, chapeau,
    pierre de calage."""
    E, bois, drap = D["EPOUVANTAIL"], pieces[MAT], pieces["drap"]
    cotes, fut = E["fut"]
    tourne(bois, G.primitives[E["pieu"]], fut, cotes, MAT)
    traverse = G.primitives[E["traverse"]]
    profile(bois, traverse, "x", E["barre"], MAT)
    c, (lx, ly, lz) = pave(G.primitives[E["habit"]])
    Ma = E["manteau"]
    froncee(drap, [(c + HAUT * (lz * (t - 1 / 2)), (lx / 2 * large, ly / 2 * profond), creux)
                   for t, large, profond, creux in Ma["stations"]], Ma["plis"], Ma["pas"], a, "drap")
    tr, (tx, _, _) = pave(traverse)
    (depart, bout), rayon, profil, pans = E["manches"]
    for cote in COTES:
        tournee(drap, tr + X * (cote * tx / 2 * depart), tr + X * (cote * tx / 2 * bout), Y, HAUT, ly / 2 * rayon,
                profil, pans, "drap")
    tete = G.primitives[E["tete"]]
    t, _, haut = rond(tete)
    motte(pieces["toile"], a, t - HAUT * (haut / 2), (apotheme(tete), apotheme(tete), haut), E["sac"], "toile")
    bord, calotte, ancrage, cotes = E["chapeau"]
    tourne(drap, G.primitives[E["bord"]], bord, cotes, "drap")
    tourne(drap, G.primitives[E["calotte"]], calotte, cotes, "drap", (ancrage, 0.0))
    pierre = G.primitives[E["pierre"]]
    p, _, haut = rond(pierre)
    motte(pieces["pierre"], a, p - HAUT * (haut / 2), (apotheme(pierre), apotheme(pierre), haut), E["calage"], "pierre")


def haie(D, G, pieces, a):
    """Une haie vive d'après `HAIE` : talus, masse de feuillage d'un seul tenant, touffes du dessus."""
    H, m = D["HAIE"], pieces["feuillage"]
    talus = G.primitives[H["talus"]]
    profile(pieces["terre"], talus, "h", H["butte"], "terre")
    _, (_, _, haut_talus) = pave(talus)
    c, (lx, ly, lz) = pave(G.primitives[H["masse"]])
    Ma = H["charmille"]
    dans_le_talus, dans_la_masse = H["enfonce"]
    bas = haut_talus * dans_le_talus
    milieu = c - HAUT * (bas / 2)
    profil = [(k / Ma["troncons"], Ma["bouts"] if k in (0, Ma["troncons"]) else a.uniform(*Ma["garde"]))
              for k in range(Ma["troncons"] + 1)]
    bossue(m, milieu - X * (lx / 2), milieu + X * (lx / 2),
           bosselee(a, (0.0, ly / 2, 0.0), (0.0, 0.0, (lz + bas) / 2), Ma["cotes"], Ma["bosse"]), 1.0, profil, "feuillage",
           milieu + X * (lx / 2))
    for rang in H["touffes"]:
        t, (tx, ty, tz) = pave(G.primitives[rang])
        motte(m, a, t - HAUT * (tz / 2 + lz * dans_la_masse), (tx / 2, ty / 2, tz + lz * dans_la_masse), D["FEUILLU"],
              "feuillage")


def tronc(D, G, pieces, a):
    """Un tronc couché d'après `TRONC` : grume au sol, chicot de branche."""
    T = D["TRONC"]
    grume(pieces, *couchee(G.primitives[T["fut"]]), T["grume"], a)
    profil, ancrage, cotes = T["branche"]
    tourne(pieces[MAT], G.primitives[T["chicot"]], profil, cotes, MAT, (ancrage, 0.0))


def bucher(D, G, pieces, a):
    """Un tas de bois d'après `BUCHER` : bûches cordées en quinconce, piquets, bûche tombée."""
    B = D["BUCHER"]
    c, (lx, ly, lz) = pave(G.primitives[B["pile"]])
    demi = lx / B["par_rang"] / 2
    for rang in range(B["rangs"]):
        z = c.z - lz / 2 + demi + (lz - 2 * demi) * rang / (B["rangs"] - 1)
        for k in range(B["par_rang"] - rang % 2):
            axe = Vector((c.x - lx / 2 + demi * (2 * k + 1 + rang % 2), c.y, z))
            debut, fin = (axe + Y * (cote * ly / 2 * (1 - a.uniform(*B["retrait"]))) for cote in COTES)
            grume(pieces, debut, fin, HAUT, X, demi * a.uniform(*B["rayon"]), D["BUCHE"], a)
    for rang in B["piquets"]:
        profile(pieces[MAT], G.primitives[rang], "h", POTEAU, MAT)
    grume(pieces, *couchee(G.primitives[B["buche"]]), D["BUCHE"], a)


def epi(m, a, centre, rayon, pied, tete, grosseur, portee):
    """Un épi de fleurs en pointe (`geometrie.clou`), tiré dans le disque de `centre` et de `rayon`, à `portee` de
    lui : son pied à la hauteur `pied`, sa tête à `tete`, son demi-côté `grosseur` (fraction du rayon)."""
    demi = rayon * grosseur
    place = cap(a.uniform(0, 360)) * (rayon * portee * math.sqrt(a.random()))
    clou(m, Vector((centre.x + place.x, centre.y + place.y, pied)), HAUT, (1.0, (tete - pied) / demi), demi, "fleur")


def bruyere(D, G, pieces, a):
    """Une bruyère d'après `BRUYERE` : coussins, épis de fleurs."""
    B, E = D["BRUYERE"], D["BRUYERE"]["epis"]
    for rang in B["coussins"]:
        coussin = G.primitives[rang]
        c, _, haut = rond(coussin)
        rayon, sol = apotheme(coussin), c.z - haut / 2
        motte(pieces["feuillage"], a, c - HAUT * (haut / 2), (rayon, rayon, haut), B["coussin"], "feuillage")
        for _ in range(E["nombre"]):
            epi(pieces["fleur"], a, c, rayon, sol + haut * E["pied"], sol + haut * a.uniform(*E["tete"]),
                a.uniform(*E["grosseur"]), E["portee"])
    fleurs = G.primitives[B["fleurs"]]
    f, _, haut = rond(fleurs)
    nombre, portee, pied = B["bouquet"]
    for _ in range(nombre):
        epi(pieces["fleur"], a, f, apotheme(fleurs), f.z - haut / 2 - haut * pied, f.z + haut / 2,
            a.uniform(*E["grosseur"]), portee)


def oiseaux(D, G, pieces, a):
    """Les oiseaux immobiles du décor (`oiseau`), chacun d'après sa table de `OISEAUX`."""
    for O in D["OISEAUX"][G.id]:
        oiseau(G.primitives[O["corps"]], pieces, O)


def oiseau(corps, pieces, O):
    """Un oiseau immobile sur le cylindre ou la boîte `corps` de la recette, d'après `O` : corps, cou, tête et ailes de
    plume, bec et pattes de corne, yeux d'os."""
    plume, corne = pieces["plume"], pieces["corne"]
    if corps["kind"] == "cylinder":
        c, _, long = rond(corps)
        rayon = apotheme(corps)
    else:
        c, (long, _, haut) = pave(corps)
        rayon = haut / 2

    def lieu(p):
        return c + X * (p[0] * long / 2) + Y * (p[1] * rayon) + HAUT * (p[2] * rayon)

    def piece(m, forme, mat, cote=1):
        stations, pointe = forme
        fuselee(m, [lieu((p[0], cote * p[1], p[2])) for p, _, _ in stations],
                [(ru * rayon, rv * rayon) for _, ru, rv in stations], O["cotes"], mat,
                pointe and lieu((pointe[0], cote * pointe[1], pointe[2])))

    for nom in ("tronc", "cou", "tete"):
        piece(plume, O[nom], "plume")
    for nom in ("bec", "bec_du_bas"):
        if nom in O:
            piece(corne, O[nom], "corne")
    hanche, r_patte, long_pied, large_pied, cou_de_pied = O["pattes"]
    for cote in COTES:
        piece(plume, O["aile"], "plume", cote)
        haut = lieu((hanche[0], cote * hanche[1], hanche[2]))
        sol = Vector((haut.x, haut.y, c.z + rayon * O["sol"]))
        fil(corne, sol, haut, rayon * r_patte, 5, "corne")
        coque(corne, [[sol + X * (rayon * long_pied) + Y * (rayon * large_pied),
                       sol + X * (rayon * long_pied) - Y * (rayon * large_pied), sol - X * (rayon * long_pied / 3)]],
              "corne", sol + HAUT * (rayon * cou_de_pied))
        if "oeil" in O:
            (x, y, z), r_oeil = O["oeil"]
            clou(pieces["os"], lieu((x, cote * y, z)), Y * cote, (1.0, 1.0), rayon * r_oeil, "os")


def meule(D, G, pieces, a):
    """Une meule de foin d'après `MEULE` : meule en ruche à jupes dentelées, perche."""
    M, F = D["MEULE"], D["MEULE"]["foin"]
    assises = []
    for rang in M["assises"]:
        assise = G.primitives[rang]
        c, _, haut = rond(assise)
        assises.append((c - HAUT * (haut / 2), apotheme(assise), haut))
    section = bosselee(a, X, Y, F["cotes"], F["bosse"])
    anneaux = []
    for (rang, part), garde, frange in F["profil"]:
        pied, rayon, haut = assises[rang]
        anneaux.append([p - HAUT * (haut * frange * a.uniform(*F["dentelure"]))
                        for p in section(pied + HAUT * (haut * part), rayon * garde)])
    pied, _, haut = assises[F["pointe"][0]]
    coque(pieces["paille"], anneaux, "paille", pied + HAUT * (haut * F["pointe"][1]))
    profil, ancrage, cotes = M["fut"]
    tourne(pieces[MAT], G.primitives[M["perche"]], profil, cotes, MAT, (ancrage, 0.0))


def tas(D, G, m, rangs, enfonces, a, mat):
    """Des mottes de terre (`TERREAU`) l'une sur l'autre, une par cylindre de `rangs` de la recette, chacune descendue de
    la part `enfonces` de sa hauteur dans celle qui la porte."""
    for rang, enfonce in zip(rangs, enfonces):
        assise = G.primitives[rang]
        c, _, haut = rond(assise)
        motte(m, a, c - HAUT * (haut / 2 + haut * enfonce), (apotheme(assise), apotheme(assise), haut * (1 + enfonce)),
              D["TERREAU"], mat)


def fumier(D, G, pieces, a):
    """Un tas de fumier d'après `FUMIER` : deux mottes de terre, litière de paille et ses brins."""
    F, paille = D["FUMIER"], pieces["paille"]
    bas, sous = F["enfonce"]
    tas(D, G, pieces["terre"], F["mottes"], (0.0, bas), a, "terre")
    litiere = G.primitives[F["litiere"]]
    c, _, haut = rond(litiere)
    rayon = apotheme(litiere)
    motte(paille, a, c - HAUT * (haut / 2 + haut * sous), (rayon, rayon, haut * (1 + sous)), F["paillis"], "paille")
    B = F["brins"]
    for _ in range(B["nombre"]):
        milieu = c + cap(a.uniform(0, 360)) * (rayon * B["portee"] * math.sqrt(a.random()))
        demi = cap(a.uniform(0, 360)) * (rayon * a.uniform(*B["long"]))
        leve = HAUT * (demi.length * a.uniform(*B["leve"]))
        fil(paille, milieu - demi - leve, milieu + demi + leve, rayon * B["rayon"], B["cotes"], "paille")


def etendoir(D, G, pieces, L, a):
    """L'étendoir du décor de données `L`, d'après `ETENDOIR` : ses deux poteaux, la corde qui fléchit de l'un à
    l'autre, son panier d'osier et la brassée, du matériau `L["brassee"]`, qui le remplit."""
    E = D["ETENDOIR"]
    cotes, fut = E["fut"]
    for rang in L["poteaux"]:
        tourne(pieces[MAT], G.primitives[rang], fut, cotes, MAT)
    k, (kx, _, kz) = pave(G.primitives[L["corde"]])
    fleche, troncons, pans = E["fleche"]
    tube(pieces["corde"], [k + X * (kx * (j / troncons - 1 / 2)) - HAUT * (kx * fleche * 4 * j * (troncons - j) / troncons ** 2)
                           for j in range(troncons + 1)], kz / 2, pans, "corde")
    panier = G.primitives[L["panier"]]
    p, _, haut = rond(panier)
    cotes, osier = E["osier"]
    tourne(pieces["osier"], panier, osier, cotes, "osier")
    pied, monte, part, forme = E["brassee"]
    rayon = apotheme(panier) * part
    motte(pieces[L["brassee"]], a, p + HAUT * (haut * (pied - 1 / 2)), (rayon, rayon, haut * monte), forme, L["brassee"])


def linge(D, G, pieces, a):
    """Un linge tendu d'après `LINGE` : étendoir (`etendoir`), linges qui ondulent."""
    L = D["LINGE"]
    etendoir(D, G, pieces, L, a)
    E = L["etoffe"]
    for rang, mat in L["linges"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        phase = a.uniform(0, 2 * math.pi)
        coque(pieces[mat], [onde(c + HAUT * (lz * (part - 1 / 2)), X, Y, lx / 2, ly * E["epaisseur"], ly * creux, E["plis"],
                                 phase, E["pas"], 0, Vector()) for part, creux in E["rangs"]], mat)


def filet(D, G, pieces, a):
    """Un filet de pêche d'après `FILET` : étendoir (`etendoir`), fourche en tête de chaque poteau, nappe de mailles
    en losange entre ses ralingues."""
    F, corde = D["FILET"], pieces["corde"]
    etendoir(D, G, pieces, F, a)
    bas, ecart, rayon, pans = F["fourche"]
    for rang in F["poteaux"]:
        poteau = G.primitives[rang]
        p, _, haut = rond(poteau)
        tete = p + HAUT * (haut / 2)
        for cote in COTES:
            fil(pieces[MAT], tete - HAUT * (haut * bas), tete + Y * (cote * apotheme(poteau) * ecart), apotheme(poteau) * rayon,
                pans, MAT)
    c, (lx, _, lz) = pave(G.primitives[F["nappe"]])
    pas, brin, ralingue, pans = F["mailles"]
    pas *= lx
    for sens in COTES:
        for k in range(-int((lx + lz) / 2 / pas), int((lx + lz) / 2 / pas) + 1):
            debut, fin = max(-lx / 2, -lz / 2 - k * pas), min(lx / 2, lz / 2 - k * pas)
            if fin - debut > pas / 2:
                fil(corde, *(c + X * (sens * u) + HAUT * (u + k * pas) for u in (debut, fin)), lx * brin, pans, "corde")
    for cote in COTES:
        fil(corde, c - X * (lx / 2) + HAUT * (cote * lz / 2), c + X * (lx / 2) + HAUT * (cote * lz / 2), lx * ralingue, pans,
            "corde")


def charbon(D, G, pieces, a):
    """Un tas de charbon d'après `CHARBON` : mottes l'une sur l'autre, blocs semés sur leurs pentes."""
    C, m = D["CHARBON"], pieces["charbon"]
    tas(D, G, m, C["mottes"], C["enfonces"], a, "charbon")
    B, profil = C["blocs"], D["TERREAU"]["profil"]
    for rang, nombre, enfonce in zip(C["mottes"], B["nombres"], C["enfonces"]):
        c, _, haut = rond(G.primitives[rang])
        rayon, total = apotheme(G.primitives[rang]) * B["assise"], haut * (1 + enfonce)
        for _ in range(nombre):
            dehors, monte = cap(a.uniform(0, 360)), a.uniform(enfonce / (1 + enfonce), profil[-1][0])
            (h0, r0), (h1, r1) = next(z for z in zip(profil, profil[1:]) if monte <= z[1][0])
            large = r0 + (r1 - r0) * (monte - h0) / (h1 - h0)
            clou(m, c + HAUT * (haut / 2 - total * (1 - monte)) + dehors * (rayon * large),
                 (dehors * (1 - monte) + HAUT * (monte + B["leve"])).normalized(), B["bloc"],
                 rayon * a.uniform(*B["grosseur"]) / B["reduit"] ** rang, "charbon")


def gibier(D, G, pieces, a):
    """Du gibier pendu d'après `GIBIER` : deux perches et leur traverse ; un chevreuil, un lièvre et un faisan, la tête en
    bas, chacun à sa corde."""
    B, bois = D["GIBIER"], pieces[MAT]
    fut, ancrage, cotes = B["fut"]
    for rang in B["perches"]:
        tourne(bois, G.primitives[rang], fut, cotes, MAT)
    t, (lx, _, lz) = pave(G.primitives[B["traverse"]])
    fil(bois, t - X * (lx / 2), t + X * (lx / 2), lz / 2, cotes)
    for rang, mat, forme in B["betes"]:
        boite = G.primitives[rang]
        bete(pieces[mat], cadre(boite, 1), pave(boite)[1][0] / 2, D[forme], mat)
    for rang in B["cordes"]:
        tourne(pieces["corde"], G.primitives[rang], CYLINDRE, B["cotes_corde"], "corde", ancrage)


def rameau(m, bois, pied, tete, rayon, cotes, dehors, haut, F, a):
    """Un rameau feuillu de `pied` à `tete`, sa tige de `rayon` à `cotes` côtés, d'après `F` (`AFFUT["feuilles"]`) : ses
    feuilles d'un côté puis de l'autre, dans le plan normal à `dehors` ; `haut` : la hauteur dont leurs cotes sont
    fraction."""
    fil(bois, pied, tete, rayon, cotes)
    travers = dehors.cross((tete - pied).normalized())
    for k in range(F["nombre"]):
        part = F["pied"] + (1 - F["pied"]) * (k + a.random()) / F["nombre"]
        d = (travers * COTES[k % 2] + HAUT * a.uniform(*F["monte"]) + dehors * a.uniform(*F["sort"])).normalized()
        plat = d.cross(dehors).normalized()
        dessus = plat.cross(d)
        base, long, large = pied.lerp(tete, part), haut * a.uniform(*F["longueur"]), haut * F["largeur"]
        section = lambda p, r: [p + plat * r, p + dessus * (r * F["pli"]), p - plat * r]
        coque(m, [section(base, large * F["pli"]), section(base + d * (long * F["ventre"]), large)], "feuillage", base + d * long)


def affut(D, G, pieces, a):
    """Un affût de chasse d'après `AFFUT` : claies de rameaux feuillus entre leurs gaules, deux poteaux, la lisse de tir,
    un tronc pour siège."""
    A, bois = D["AFFUT"], pieces[MAT]
    r_rameau, r_gaule, cotes = A["perches"]
    for rang in A["poteaux"]:
        c, (lx, _, lz) = pave(G.primitives[rang])
        fil(bois, c - HAUT * (lz / 2), c + HAUT * (lz / 2), lx / 2, cotes)
    c, (lx, _, lz) = pave(G.primitives[A["lisse"]])
    fil(bois, c - X * (lx / 2), c + X * (lx / 2), lz / 2, cotes)
    for rang, nombre in A["claies"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        long, travers, epais = (X, Y, ly) if lx > ly else (Y, X, lx)
        portee, sol, pas = max(lx, ly), c - HAUT * (lz / 2), max(lx, ly) / nombre
        for k in range(nombre):
            pied = sol + long * (pas * (k + 1 / 2) - portee / 2) + travers * (epais / 4 * COTES[k % 2])
            tete = pied + long * (pas * a.uniform(-A["penche"], A["penche"])) + HAUT * (lz * a.uniform(*A["rameau"]))
            rameau(pieces["feuillage"], bois, pied, tete, epais * r_rameau, cotes, travers, lz, A["feuilles"], a)
        for part in A["gaules"]:
            for cote in COTES:
                axe = sol + HAUT * (lz * part) + travers * (cote * epais / 2 * A["parement"])
                fil(bois, axe - long * (portee / 2), axe + long * (portee / 2), epais * r_gaule, cotes)
    grume(pieces, *couchee(G.primitives[A["siege"]]), D["TRONC"]["grume"], a)


def ble(D, G, pieces, a):
    """Un carré de blé mûr d'après `BLE` : sa terre, la masse des tiges, ses touffes en rangs, chaque tige sous son épi penché."""
    B = D["BLE"]
    profile(pieces["terre"], G.primitives[B["terre"]], "h", B["butte"], "terre")
    c, (lx, ly, lz) = pave(G.primitives[B["epis"]])
    m, marge = pieces["paille"], lz * B["penche"]
    profile(m, G.primitives[B["epis"]], "h", B["masse"], "paille")
    for r in range(B["rangs"]):
        for t in range(B["touffes"]):
            coin = Vector((c.x + (lx - 2 * marge) * ((t + 1 / 2) / B["touffes"] - 1 / 2),
                           c.y + (ly - 2 * marge) * ((r + 1 / 2) / B["rangs"] - 1 / 2), c.z - lz / 2))
            for _ in range(B["tiges"]):
                pied = coin + X * a.uniform(-B["ecart"], B["ecart"]) + Y * a.uniform(-B["ecart"], B["ecart"])
                tete = pied + HAUT * (lz * a.uniform(*B["hauteur"])) + cap(a.uniform(0, 360)) * (marge * a.random())
                col = pied.lerp(tete, B["naissance"])
                coque(m, [[pied + cap(k) * B["tige"] for k in (0, 120, 240)]], "paille", col)
                coque(m, [[col + cap(k) * B["epi"] for k in (0, 120, 240)]], "paille", tete)


def choux(D, G, pieces, a):
    """Un rang de choux d'après `CHOU` : sa butte, chaque pomme dans sa couronne de feuilles."""
    C, m = D["CHOU"], pieces["feuillage"]
    profile(pieces["terre"], G.primitives[C["butte"]], "h", C["profil"], "terre")
    for rang in C["pieds"]:
        pied = G.primitives[rang]
        c, _, haut = rond(pied)
        rayon, sol = apotheme(pied), c - HAUT * (haut / 2)
        motte(m, a, sol, (rayon * C["pomme"], rayon * C["pomme"], haut), C["tete"], "feuillage")
        for k in range(C["feuilles"]):
            angle = 360 * (k + a.uniform(-0.2, 0.2)) / C["feuilles"]
            dehors, travers = cap(angle), cap(angle + 90) * (rayon * C["large"])
            creux, bout = sol + dehors * (rayon * 0.45) + HAUT * (haut * 0.1), sol + dehors * rayon + HAUT * (haut * a.uniform(*C["retombee"]))
            ventre = creux.lerp(bout, 0.6) - HAUT * (haut * C["galbe"])
            coque(m, [[creux - travers * 0.4, creux + travers * 0.4, ventre + travers, ventre - travers]], "feuillage", bout)


BATIR = {"epouvantail": epouvantail, "haie-vive": haie, "tronc-couche": tronc, "tas-de-bois": bucher,
         "bruyere": bruyere, "oie": oiseaux, "poule": oiseaux, "corbeaux": oiseaux, "meule-de-foin": meule, "tas-de-fumier": fumier,
         "linge-tendu": linge, "filet": filet, "tas-de-charbon": charbon, "gibier-pendu": gibier,
         "affut-de-chasse": affut, "carre-de-ble": ble, "rang-de-choux": choux}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
