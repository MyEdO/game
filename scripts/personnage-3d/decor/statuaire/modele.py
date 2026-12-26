"""La statuaire (#4335) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`, `geometrie.bouts`, `geometrie.rampant`) et
où `Gabarit.rentrer` ramène le sommet qui en sortirait. Chaque pièce est une coque close : un volume modelé, ses
anneaux horizontaux gonflés ou creusés par des reliefs (`modelee`) ; un membre, ses sections ovales le long d'un chemin
lissé (`membre`) ; un corps de socle mouluré, une étoffe froncée, une pièce tournée, une pièce profilée, une pièce plate
découpée, une pièce ronde courbée, ceux de `geometrie` ; un membre rompu (`rompu`), une veine posée sur une surface
(`veine`), une pierre dégrossie (`calage`), une bougie (`chandelle`) ; un tour, un tore et un tube de `maille`. Chaque matériau du
décor est un nœud à son nom. L'aléa est semé des codes de caractères de l'id du décor : deux constructions rendent les
mêmes octets."""
import math

from mathutils import Vector

import geometrie
from geometrie import (AXES, COTES, CYLINDRE, FRONT, HAUT, X, Y, apotheme, bosselee, bouts, cadre, cap, cercle, coque,
                       courbee, decoupee, froncee, lisse, onde, pave, profile, profilee, rampant, rond, tourne, tournee)
from gabarit import NOEUD_EMISSIF, boite
from maille import lineaire, tore, tour, tube

DECORS = ("statue", "statue-d-ancetre-nain", "gargouille", "idole-chaos", "urne", "oeuf-dragon", "crane-monstre",
          "trophee-cranes", "ossements", "cranes-aux-bougies", "trophee-de-piques", "tete-de-colosse",
          "statue-de-sorcier", "jambes-de-colosse", "tete-monolithique")


def pose(primitive, cote, stations):
    """Les points et les rayons d'un membre (`membre`) de `stations` [(position dans la boîte de `primitive`, du côté
    `cote` (`cadre`), rayon sur le travers, rayon en travers de lui)], ces rayons en fractions du demi-côté x de la
    boîte."""
    lieu = cadre(primitive, cote)
    _, (lx, _, _) = pave(primitive)
    return [lieu(p) for p, _, _ in stations], [(lx / 2 * du, lx / 2 * dv) for _, du, dv in stations]


def sections(points, rayons, travers, taille):
    """Le chemin et les anneaux d'un membre le long de la courbe lissée par `points` (`geometrie.lisse`), ses sections
    ovales de `rayons` [(sur `travers`, ramené dans le plan normal au fil ; en travers de lui)], lissés de même ;
    `taille` : côtés d'une section, points par tronçon."""
    cotes, pas = taille
    chemin = lisse(points, pas)
    galbe = lisse([Vector((du, dv, 0)) for du, dv in rayons], pas)
    dernier = len(chemin) - 1
    anneaux = []
    for i, (p, s) in enumerate(zip(chemin, galbe)):
        fil = (chemin[min(i + 1, dernier)] - chemin[max(i - 1, 0)]).normalized()
        u = (travers - fil * travers.dot(fil)).normalized()
        v = fil.cross(u)
        angles = [2 * math.pi * j / cotes for j in range(cotes)]
        anneaux.append([p + u * (s.x * math.cos(t)) + v * (s.y * math.sin(t)) for t in angles])
    return chemin, anneaux


def membre(m, points, rayons, travers, taille, mat, pointe=False, assise=None):
    """Un membre le long de `points` (`sections`), fermé à plat à ses deux bouts, ou, `pointe`, en cône vers son dernier
    point. `assise` : la hauteur où repose sa première section, déplacée pour cela à la verticale."""
    chemin, anneaux = sections(points, rayons, travers, taille)
    if assise is not None:
        anneaux[0] = [p + HAUT * (assise - min(q.z for q in anneaux[0])) for p in anneaux[0]]
    if pointe:
        coque(m, anneaux[:-1], mat, chemin[-1])
    else:
        coque(m, anneaux, mat)


def modelee(m, centre, demi, F, mat):
    """Un volume modelé autour de la verticale de `centre`, dans la boîte de demi-côtés `demi` (x, y, z), d'après
    `F` : `profil` [(hauteur en demi-hauteurs depuis `centre`, part des demi-côtés que garde son anneau ovale)], du bas
    en haut ; `sommet`, la hauteur de sa pointe ; `cotes` sommets par anneau, serrés vers le front de l'exposant
    `resserre` ; `reliefs` [(azimut, hauteur, demi-largeur en degrés, demi-hauteur, part)] : chacun gonfle le rayon
    de `part` en son milieu, ou le creuse si elle est négative, jusqu'à rien à son bord. Rend la fonction du point de
    sa surface à un azimut (degrés) et une hauteur, déplacé de `saillie` (m) vers le dehors."""
    centre = Vector(centre)
    dx, dy, dz = demi
    travers = FRONT.cross(HAUT)

    def surface(azimut, hauteur, saillie=0.0):
        part = lineaire(F["profil"], hauteur)
        for milieu, h, large, haut, relief in F["reliefs"]:
            part *= geometrie.relief((abs(azimut) - milieu) / large, (hauteur - h) / haut, relief)
        t = math.radians(azimut)
        return (centre + FRONT * (math.cos(t) * (dy * part + saillie)) + travers * (math.sin(t) * (dx * part + saillie))
                + HAUT * (dz * hauteur))

    tours = [2 * j / F["cotes"] - 1 for j in range(F["cotes"])]
    azimuts = [180 * math.copysign(abs(s) ** F["resserre"], s) for s in tours]
    coque(m, [[surface(az, h) for az in azimuts] for h, _ in F["profil"]], mat, centre + HAUT * (dz * F["sommet"]))
    return surface


def corne(pieces, G, rangs, K):
    """Une corne le long des deux cylindres de rangs `rangs` de la recette, le couché puis le dressé, d'après
    `K` : de sa racine, prolongée de la part `ancrage` de la longueur du couché dans ce qui la porte, par la part
    `coude` du couché et la part `montee` du dressé, à sa pointe, au bout du dressé ; ses `rayons` en parts du plus
    petit de leurs deux apothèmes."""
    couche, dresse = (G.primitives[rang] for rang in rangs)
    centre, _, _ = rond(dresse)
    racine, coude = sorted(bouts(couche)[:2], key=lambda p: -(p - centre).length)
    pied, cime = sorted(bouts(dresse)[:2], key=lambda p: (p - coude).length)
    rayon = min(apotheme(couche), apotheme(dresse))
    points = [racine + (racine - coude) * K["ancrage"], racine.lerp(coude, K["coude"]), pied.lerp(cime, K["montee"]),
              cime]
    membre(pieces["corne"], points, [(rayon * part, rayon * part) for part in K["rayons"]],
           (coude - racine).cross(cime - pied).normalized(), K["taille"], "corne", True)


def ombre_au_fond(m, surface, signe, creux, O, profondeur):
    """L'ombre au fond du creux `creux` (relief de `modelee`) de la surface `surface`, du côté `signe`, en cône bas
    d'après `O` : ce que son pourtour garde des demi-côtés du creux, ce dont il s'enfonce et dont son milieu remonte
    (parts de `profondeur`), ses côtés."""
    milieu, h, l_az, l_h, _ = creux
    garde, enfonce, remonte, cotes = O
    angles = [2 * math.pi * j / cotes for j in range(cotes)]
    coque(m, [[surface(signe * milieu + l_az * garde * math.cos(t), h + l_h * garde * math.sin(t),
                       -profondeur * enfonce) for t in angles]], "ombre",
          surface(signe * milieu, h, profondeur * remonte))


def boites_du_crane(G, rangs):
    """Les boîtes (`geometrie.pave`) d'un crâne (`crane`) de la recette, de rangs `rangs` (voûte, mâchoire, les deux
    orbites)."""
    voute, machoire, orbites = rangs
    return pave(G.primitives[voute]), pave(G.primitives[machoire]), [pave(G.primitives[rang]) for rang in orbites]


def crane(pieces, boites, C):
    """Un crâne dans ses `boites` (`boites_du_crane`), tourné vers le front, d'après `C` (`CRANE`) : la voûte, ses
    orbites creusées à la place des leurs et sa cavité nasale ; au fond de chaque creux, une ombre en cône bas ; la
    mâchoire et ses dents, si `C` en a."""
    os, ombre = pieces["os"], pieces["ombre"]
    (centre, (lx, ly, lz)), (cm, (mx, my, mz)), yeux = boites
    oeil, (ox, _, oz) = yeux[0]
    large, haute, creux = C["orbite"]
    azimut = math.degrees(math.atan2(sum(abs(o.x - centre.x) for o, _ in yeux) / len(yeux), ly / 2))
    orbite = (azimut, (oeil.z - centre.z) / (lz / 2), math.degrees(math.atan2(ox / 2, ly / 2)) * large,
              oz / lz * haute, -creux)
    hauteur, demi_large, demi_haut, fond = C["nez"]
    nez = (0, hauteur, demi_large, demi_haut, -fond)
    surface = modelee(os, centre, (lx / 2, ly / 2, lz / 2),
                      {**C["voute"], "reliefs": C["voute"]["reliefs"] + (orbite, nez)}, "os")
    for signe, relief in ((-1, orbite), (1, orbite), (1, nez)):
        ombre_au_fond(ombre, surface, signe, relief, C["ombre"], -relief[-1] * ly / 2)

    gencive = modelee(os, cm, (mx / 2, my / 2, mz / 2), C["machoire"], "os")
    if "dents" not in C:
        return
    T = C["dents"]
    dedans, dehors = -my / 2 * T["enfonce"], my / 2 * T["saillie"]
    for az in T["azimuts"]:
        coque(os, [[gencive(az + s * T["demi"], T["collet"], e)
                    for s, e in ((-1, dedans), (1, dedans), (1, dehors), (-1, dehors))]], "os",
              gencive(az, T["pointe"], dehors))


def crane_pose(D, pieces, centre, large, azimut):
    """Un petit crâne (`PETIT_CRANE`), sa voûte large de `large` autour de `centre`, tourné vers `azimut` (degrés)."""
    C = D["PETIT_CRANE"]
    debuts = [len(pieces[nom].v) for nom in ("os", "ombre")]

    def boite_posee(place, cotes, cote=1):
        x, y, z = place
        return centre + (X * (x * cote) + FRONT * y + HAUT * z) * large, tuple(e * large for e in cotes)
    voute, machoire, orbite = (C["boites"][nom] for nom in ("voute", "machoire", "orbite"))
    crane(pieces, (boite_posee(*voute), boite_posee(*machoire), [boite_posee(*orbite, cote) for cote in COTES]), C)
    for nom, debut in zip(("os", "ombre"), debuts):
        tourner(pieces[nom], debut, centre, (X, Y), azimut + 90)


def tourner(m, debut, pivot, plan, angle):
    """Les sommets de `m` ajoutés depuis le rang `debut`, tournés de `angle` degrés autour de `pivot` dans le plan
    `plan` (deux axes unitaires normaux), du premier vers le second."""
    u, v = plan
    c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    for i in range(debut, len(m.v)):
        p = Vector(m.v[i]) - pivot
        x, y = p.dot(u), p.dot(v)
        m.v[i] = tuple(Vector(m.v[i]) + u * (x * (c - 1) - y * s) + v * (x * s + y * (c - 1)))


def rompu(m, points, rayons, travers, taille, R, a, mat):
    """Un membre (`sections`) rompu net à son dernier point, d'après `R` : les éclats de son bord (hauteurs tirées, en
    parts de son rayon), la pente de la cassure et le fond (parts du rayon)."""
    chemin, anneaux = sections(points, rayons, travers, taille)
    eclats, pente, fond = R
    bout, rayon = chemin[-1], rayons[-1][0]
    bord = [p + HAUT * (rayon * a.uniform(*eclats) + (p - bout).dot(travers) * pente) for p in anneaux[-1]]
    coque(m, anneaux + [bord], mat, bout - HAUT * (rayon * fond))


def veine(m, points, demi, saillie, mat):
    """Une veine en ligne brisée le long de `points` [(point d'une surface, sens de son dehors)], de demi-largeur `demi`,
    effilée à ses deux bouts, sortie de `saillie` et enfoncée d'autant."""
    dernier, tranches = len(points) - 1, []
    for i, (p, dehors) in enumerate(points):
        fil = (points[min(i + 1, dernier)][0] - points[max(i - 1, 0)][0]).normalized()
        travers = fil.cross(dehors).normalized() * (demi * (0.25 if i in (0, dernier) else 1))
        tranches.append([p + travers * s + dehors * (saillie * e) for s, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    coque(m, tranches, mat)


def calage(m, pied, rayon, haut, C, a, mat):
    """Une pierre dégrossie posée sur `pied`, de `rayon` et haute de `haut`, d'après `C` : `cotes` et `bosse` de sa
    section (`geometrie.bosselee`), ses `anneaux` (part de la hauteur, part du rayon)."""
    section = bosselee(a, X, Y, C["cotes"], C["bosse"])
    coque(m, [section(tuple(pied + HAUT * (haut * t)), rayon * part) for t, part in C["anneaux"]], mat)


def chandelle(pieces, primitive, C):
    """Une bougie allumée dans le cylindre `primitive` de la recette, d'après `C` : la cire et ses coulures, son profil ;
    la flamme, posée sur elle, son profil."""
    pied, tete, u, w, _ = bouts(primitive)
    part, cotes = C["cire"], C["cotes"]
    rayon = apotheme(primitive)
    sommet = pied.lerp(tete, part)
    tournee(pieces["cire"], pied - (tete - pied) * C["ancrage"], sommet, u, w, rayon, C["profil"], cotes, "cire")
    haut = (tete - sommet).length
    tour(pieces[NOEUD_EMISSIF], [(haut * t, rayon * r) for t, r in C["flamme"]], "z", tuple(sommet), C["pans"], "flamme")


def statue(D, G, pieces, a):
    """Une statue d'après `STATUE` : socle à deux corps, figure drapée, tête barbue, un bras replié sur la poitrine,
    l'autre levé sur un marteau de guerre."""
    S, marbre = D["STATUE"], pieces["marbre"]
    for rang, profil in S["socle"]:
        profile(pieces["pierre"], G.primitives[rang], "h", profil, "pierre")
    corps = G.primitives[S["corps"]]
    c, _ = pave(corps)
    R = S["robe"]
    pentes = [rampant(G.primitives[rang]) for rang in S["jupe"]]
    stations = []
    for t, large, profond, creux in R["jupe"]:
        gauche, droit, devant, dos = (egout.lerp(crete, t) for _, crete, egout, _, _ in pentes)
        stations.append(((gauche + droit + devant + dos) / 4,
                         ((droit - gauche).length / 2 * large, (dos - devant).length / 2 * profond), creux))
    for nom, t, large, profond, creux in R["coupe"]:
        p, (lx, ly, lz) = pave(G.primitives[S[nom]])
        stations.append((p + HAUT * (lz * (t - 1 / 2)), (lx / 2 * large, ly / 2 * profond), creux))
    e, (_, _, ez) = pave(G.primitives[S["epaules"]])
    froncee(marbre, stations, R["plis"], R["pas"], a, "marbre", e + HAUT * (ez * (R["pointe"] - 1 / 2)))

    cou, (kx, _, kz) = pave(G.primitives[S["cou"]])
    depasse, part, cotes = S["cou_tourne"]
    tournee(marbre, cou - HAUT * (kz / 2 + kz * depasse), cou + HAUT * (kz / 2 + kz * depasse), X, Y, kx / 2 * part,
            CYLINDRE, cotes, "marbre")
    tete = G.primitives[S["tete"]]
    modelee(marbre, *boite(tete), S["visage"], "marbre")
    _, (tx, _, _) = pave(tete)
    lieu, B = cadre(tete, 1), S["barbe"]
    froncee(marbre, [(lieu(p), (tx / 2 * du, tx / 2 * dv), creux) for p, du, dv, creux in B["stations"]], B["plis"],
            B["pas"], a, "marbre", lieu(B["pointe"]))

    bras = G.primitives[S["bras"]]
    b, _ = pave(bras)
    membre(marbre, *pose(bras, 1, S["bras_leve"]["stations"]), FRONT, S["bras_leve"]["taille"], "marbre")
    membre(marbre, *pose(corps, -math.copysign(1, b.x - c.x), S["bras_replie"]["stations"]), X,
           S["bras_replie"]["taille"], "marbre")

    M = S["marteau"]
    h, (hx, _, hz) = pave(G.primitives[S["manche"]])
    tournee(marbre, h - HAUT * (hz / 2 + hz * M["pommeau"]), h + HAUT * (hz / 2 + hz * M["emmanche"]), X, Y, hx / 2,
            M["manche"], M["cotes"], "marbre")
    profile(marbre, G.primitives[S["masse"]], "y", M["tete"], "marbre")


def ancetre(D, G, pieces, a):
    """Une statue d'ancêtre nain d'après `ANCETRE` : socle à deux corps, tronc trapu, tête casquée à deux cornes,
    barbe, un bras sur un bouclier rond, l'autre sur une hache à deux fers."""
    S, m = D["ANCETRE"], pieces["sculpture"]
    for rang, profil in S["socle"]:
        profile(pieces["pierre"], G.primitives[rang], "h", profil, "pierre")
    corps, tete = G.primitives[S["corps"]], G.primitives[S["tete"]]
    modelee(m, *boite(corps), S["tronc"], "sculpture")
    modelee(m, *boite(tete), D["STATUE"]["visage"], "sculpture")
    t, (tx, _, tz) = pave(tete)
    bord, calotte, cotes = S["casque"]
    tournee(m, t + HAUT * (tz / 2 * bord), t + HAUT * (tz / 2), X, Y, tx / 2, calotte, cotes, "sculpture")
    C = S["cornes"]
    for rang in C["rangs"]:
        prisme = G.primitives[rang]
        descend, _, egout, long, large = rampant(prisme)
        _, (_, _, haut) = pave(prisme)
        fil = lisse([egout - descend * (long * part) + HAUT * (haut * z) for part, z in C["points"]], C["pas"])
        courbee(m, fil, Y, tuple(large * r for r in C["rayons"]), C["cotes"], "sculpture")
    lieu, B = cadre(tete, 1), S["barbe"]
    froncee(m, [(lieu(p), (tx / 2 * du, tx / 2 * dv), creux) for p, du, dv, creux in B["stations"]], B["plis"],
            B["pas"], a, "sculpture", lieu(B["pointe"]))
    for cote, bras in zip(COTES, S["bras"]):
        membre(m, *pose(corps, cote, bras), FRONT, S["taille"], "sculpture")

    bouclier = G.primitives[S["bouclier"]]
    b, _, epais = rond(bouclier)
    cotes, umbo = S["umbo"]
    tournee(m, b - FRONT * (epais / 2), b + FRONT * (epais / 2), HAUT, X, apotheme(bouclier), umbo, cotes, "sculpture")
    h, (hx, _, hz) = pave(G.primitives[S["manche"]])
    hampe, cotes = S["hampe"]
    tournee(m, h - HAUT * (hz / 2), h + HAUT * (hz / 2), X, Y, hx / 2, hampe, cotes, "sculpture")
    f, (fx, fy, fz) = pave(G.primitives[S["fer"]])
    for cote in COTES:
        contour = [Vector((f.x + cote * px * fx / 2, 0, f.z + pz * fz / 2)) for px, pz in S["lame"]]
        decoupee(m, contour, Y, (f.y - fy / 2 * S["epaisseur"], f.y + fy / 2 * S["epaisseur"]), fy * S["arete"],
                 "sculpture")


def gargouille(D, G, pieces, a):
    """Une gargouille d'après `GARGOUILLE` : pilier mouluré, bête accroupie (échine, pattes, griffes, gueule, cornes),
    deux ailes à demi ouvertes."""
    Ga, m = D["GARGOUILLE"], pieces["sculpture"]
    _, dessus = profile(pieces["pierre"], G.primitives[Ga["pilier"]], "h", Ga["pilier_profil"], "pierre")
    corps = G.primitives[Ga["corps"]]
    membre(m, *pose(corps, 1, Ga["echine"]["stations"]), X, Ga["echine"]["taille"], "sculpture", assise=dessus.z)
    for cote in COTES:
        for patte in Ga["pattes"]:
            membre(m, *pose(corps, cote, patte["stations"]), X, patte["taille"], "sculpture")
        for griffe in Ga["griffes"]["doigts"]:
            points, rayons = pose(corps, cote, [((x, y, 0.0), du, dv) for (x, y), du, dv in griffe])
            membre(m, [Vector((p.x, p.y, dessus.z + dv)) for p, (_, dv) in zip(points, rayons)], rayons, X,
                   Ga["griffes"]["taille"], "sculpture", True)
    tete = G.primitives[Ga["tete"]]
    modelee(m, *boite(tete), Ga["gueule"], "sculpture")
    milieu, _ = pave(tete)
    for rang in Ga["cornes"]:
        p = G.primitives[rang]
        membre(m, *pose(p, math.copysign(1, pave(p)[0].x - milieu.x), Ga["corne"]["stations"]), FRONT,
               Ga["corne"]["taille"], "sculpture", True)

    A = Ga["aile"]
    for rang in Ga["ailes"]:
        descend, crete, egout, _, large = rampant(G.primitives[rang])
        pente = egout - crete
        n = pente.cross(FRONT).normalized()
        n *= math.copysign(1, n.z)
        ame = crete - n * (large * (A["sous"] + A["epais"] / 2))
        decoupee(m, [crete + FRONT * (large * u) + pente * v for u, v in A["voile"]], n,
                 (-large * (A["sous"] + A["epais"]), -large * A["sous"]), large * A["arete"], "sculpture")
        for doigt in A["doigts"]["chemins"]:
            membre(m, [ame + FRONT * (large * u) + pente * v for (u, v), _, _ in doigt],
                   [(large * du, large * dv) for _, du, dv in doigt], n, A["doigts"]["taille"], "sculpture", True)
        lieu = cadre(corps, math.copysign(1, descend.x))
        B, Do = A["bras"], A["dos"]
        large_p, pente_p = B["poignet"]
        membre(m, [lieu(B["epaule"]), ame + FRONT * (large * large_p) + pente * pente_p],
               [(large * du, large * dv) for du, dv in B["rayons"]], FRONT, B["taille"], "sculpture")
        contour = [ame + FRONT * (large * u) + pente * v for u, v in Do["faite"]] + [lieu(p) for p in Do["attache"]]
        decoupee(m, contour, (contour[0] - contour[3]).cross(contour[1] - contour[0]).normalized(),
                 (-large * Do["epais"] / 2, large * Do["epais"] / 2), large * A["arete"], "sculpture")


def idole(D, G, pieces, a):
    """Une idole du Chaos d'après `IDOLE` : emmarchement, piédestal, colosse (jambes, pagne, torse, cou, bras et
    griffes, tête), bandeau de rune, cornes."""
    Id, m = D["IDOLE"], pieces["chaos"]
    profile(pieces["pierre"], G.primitives[Id["marches"]], "h", Id["emmarchement"], "pierre")
    profile(m, G.primitives[Id["piedestal"]], "h", D["DE"], "chaos")
    corps = G.primitives[Id["corps"]]
    c, (lx, ly, lz) = pave(corps)
    lieu = cadre(corps, 1)
    for cote in COTES:
        membre(m, *pose(corps, cote, Id["jambe"]["stations"]), X, Id["jambe"]["taille"], "chaos")
    Pa, To = Id["pagne"], Id["torse"]
    froncee(m, [(lieu(p), (lx / 2 * du, ly / 2 * dv), creux) for p, du, dv, creux in Pa["stations"]], Pa["plis"],
            Pa["pas"], a, "chaos")
    fx, fy, fz = To["demi"]
    modelee(m, lieu(To["centre"]), (lx / 2 * fx, ly / 2 * fy, lz / 2 * fz), To["forme"], "chaos")
    pied, tete_du_cou, part, cotes, trapezes = Id["cou"]
    tournee(m, lieu((0, 0, pied)), lieu((0, 0, tete_du_cou)), X, Y, ly / 2 * part, trapezes, cotes, "chaos")
    for rang in Id["bras"]:
        p = G.primitives[rang]
        cote = math.copysign(1, pave(p)[0].x - c.x)
        membre(m, *pose(p, cote, Id["bras_pendant"]["stations"]), FRONT, Id["bras_pendant"]["taille"], "chaos")
        for griffe in Id["griffes"]["doigts"]:
            membre(m, *pose(p, cote, griffe), FRONT, Id["griffes"]["taille"], "chaos", True)

    tete = G.primitives[Id["tete"]]
    surface = modelee(m, *boite(tete), Id["face"], "chaos")
    t, (_, ty, tz) = pave(tete)
    r, (rx, ry, rz) = pave(G.primitives[Id["rune"]])
    arc, fond, saillie = Id["bandeau"]
    ouverture, milieu, demi = math.degrees(math.atan2(rx / 2, ty / 2)), (r.z - t.z) / (tz / 2), rz / tz
    coque(pieces["rune"], [[surface(az, h, e) for h, e in ((milieu - demi, -ry * fond), (milieu + demi, -ry * fond),
                                                            (milieu + demi, ry * saillie),
                                                            (milieu - demi, ry * saillie))]
                           for az in (ouverture * (2 * k / arc - 1) for k in range(arc + 1))], "rune")
    for rangs in Id["cornes"]:
        corne(pieces, G, rangs, Id["corne"])
    for cote in COTES:
        membre(pieces["os"], *pose(tete, cote, Id["defenses"]["stations"]), X, Id["defenses"]["taille"], "os", True)


def urne(D, G, pieces, a):
    """Une urne funéraire d'après `URNE` : socle à deux corps, panse à godrons, épaule, col, couvercle et bouton
    tournés, deux anses."""
    U, marbre = D["URNE"], pieces["marbre"]
    for rang, profil in U["socle"]:
        profile(pieces["pierre"], G.primitives[rang], "h", profil, "pierre")
    panse = G.primitives[U["panse"]]
    c, _, h = rond(panse)
    rayon, Go = apotheme(panse), U["godrons"]
    froncee(marbre, [(c + HAUT * (h * (t - 1 / 2)), (rayon * part, rayon * part), creux)
                     for t, part, creux in Go["stations"]], Go["plis"], Go["pas"], a, "marbre")
    for rang, profil in U["tournes"]:
        tourne(marbre, G.primitives[rang], profil, U["cotes"], "marbre")
    for rang in U["anses"]:
        p = G.primitives[rang]
        membre(marbre, *pose(p, math.copysign(1, pave(p)[0].x - c.x), U["anse"]["stations"]), FRONT,
               U["anse"]["taille"], "marbre")


def oeuf(D, G, pieces, a):
    """Un œuf de dragon d'après `OEUF` : nid de paille, son bourrelet et ses brins ; œuf, ses rangs d'écailles."""
    O, paille, ecaille = D["OEUF"], pieces["paille"], pieces["ecaille"]
    nid = G.primitives[O["nid"]]
    centre, _, haut = rond(nid)
    sol, rayon = centre - HAUT * (haut / 2), apotheme(nid)
    tour(paille, [(haut * h, rayon * r) for h, r in O["flanc"]] + [(haut * h, rayon * r) for r, h in O["dessus"]],
         AXES[nid["axis"]][0], tuple(sol), O["segments"], "paille")
    B, dessus = O["brins"], O["dessus"][::-1]
    for _ in range(B["nombre"]):
        depart, arc = a.uniform(0, 360), a.uniform(*B["arc"])
        r0, r1 = a.uniform(*B["rayon"]), a.uniform(*B["rayon"])
        parts = [r0 + (r1 - r0) * k / B["troncons"] for k in range(B["troncons"] + 1)]
        gros = rayon * a.uniform(*B["grosseur"])
        courbee(paille, [sol + cap(depart + arc * k / B["troncons"]) * (rayon * part)
                         + HAUT * (haut * lineaire(dessus, part)) for k, part in enumerate(parts)], HAUT, (gros, gros),
                B["cotes"], "paille")

    K = O["coquille"]
    cylindres = [G.primitives[rang] for rang in O["oeuf"]]
    bas, cime = bouts(cylindres[0])[0], bouts(cylindres[-1])[1]
    profil = lisse([Vector((0, 0, bas.z))] + [Vector((apotheme(p) * part, 0, rond(p)[0].z))
                                              for p, part in zip(cylindres, K["parts"])]
                   + [Vector((0, 0, cime.z))], K["pas"])
    tour(ecaille, [(p.z - bas.z, p.x) for p in profil], AXES[cylindres[0]["axis"]][0], tuple(bas), K["segments"],
         "ecaille")
    galbe = [(p.z, p.x) for p in profil]
    E = O["ecailles"]
    bas_des_rangs, haut_des_rangs = E["hauteurs"]
    hauteur = cime.z - bas.z
    for rang in range(E["rangs"]):
        z = bas.z + hauteur * (bas_des_rangs + (haut_des_rangs - bas_des_rangs) * rang / (E["rangs"] - 1))
        r = lineaire(galbe, z)
        nombre = round(math.pi * r / (hauteur * E["demi"]))
        demi = math.pi * r / nombre
        pente = (lineaire(galbe, z + demi) - lineaire(galbe, z - demi)) / (2 * demi)
        for k in range(nombre):
            dehors = cap(360 * (k + rang % 2 / 2) / nombre)
            travers = HAUT.cross(dehors)
            monte = (HAUT + dehors * pente).normalized()
            n = travers.cross(monte)
            p = Vector((bas.x, bas.y, z)) + dehors * r
            fond = p - n * (demi * E["enfonce"])
            coque(ecaille, [[fond + monte * (demi * E["haut"]), fond + travers * demi,
                             fond - monte * (demi * E["haut"]), fond - travers * demi]], "ecaille",
                  p + n * (demi * E["saillie"]) - monte * (demi * E["descend"]))


def crane_monstre(D, G, pieces, a):
    """Un crâne de monstre d'après `CRANE_MONSTRE` : crâne (`crane`), deux cornes, deux paires de crocs."""
    K, os = D["CRANE_MONSTRE"], pieces["os"]
    crane(pieces, boites_du_crane(G, K["crane"]), D["GRAND_CRANE"])
    for rangs in K["cornes"]:
        corne(pieces, G, rangs, K["corne"])
    for cote in COTES:
        for croc in K["crocs"]["dents"]:
            membre(os, *pose(G.primitives[K["dents"]], cote, croc), X, K["crocs"]["taille"], "os", True)


def trophee(D, G, pieces, a):
    """Un trophée de crânes d'après `TROPHEE` : pierre de calage, pieu, traverse, quatre crânes (`crane`), les deux
    pendus à leur corde."""
    T, bois, corde = D["TROPHEE"], pieces["bois"], pieces["corde"]
    pierre = G.primitives[T["pierre"]]
    c, _, h = rond(pierre)
    calage(pieces["pierre"], c - HAUT * (h / 2), apotheme(pierre), h, T["calage"], a, "pierre")
    for rangs in T["cranes"]:
        crane(pieces, boites_du_crane(G, rangs), D["CRANE"])
    voutes = [pave(G.primitives[voute]) for voute, _, _ in T["cranes"]]
    pieu = G.primitives[T["pieu"]]
    pied, tete, u, w, _ = bouts(pieu)
    profil, cotes = T["fut"]
    tournee(bois, pied, Vector((tete.x, tete.y, voutes[0][0].z)), u, w, apotheme(pieu), profil, cotes, "bois")
    traverse = G.primitives[T["traverse"]]
    gauche, droite, u, w, _ = bouts(traverse)
    part, cotes = T["barre"]
    tournee(bois, gauche, droite, u, w, apotheme(traverse) * part, CYLINDRE, cotes, "bois")
    Co = T["corde"]
    axe, fil = AXES[traverse["axis"]]
    brin = apotheme(traverse) * Co["brin"]
    for rang in T["pendus"]:
        v, (_, _, vz) = voutes[rang]
        noeud = gauche + fil * (v - gauche).dot(fil)
        tore(corde, axe, tuple(noeud), apotheme(traverse) * part + brin, brin, *Co["segments"], "corde")
        tube(corde, [noeud, v + HAUT * (vz / 2 * (1 - Co["ancrage"]))], brin, Co["segments"][1], "corde")


def ossements(D, G, pieces, a):
    """Un tas d'ossements d'après `OSSEMENTS` : quatre os longs, un crâne (`crane`), une file de vertèbres et ses
    côtes."""
    O, os = D["OSSEMENTS"], pieces["os"]
    for rang, profil in O["os"]:
        p = G.primitives[rang]
        bout, autre, u, w, rayon = bouts(p)
        tournee(os, bout, autre, u, w, rayon, profil, p["sides"], "os")
    crane(pieces, boites_du_crane(G, O["crane"]), D["CRANE"])

    c, (lx, ly, lz) = pave(G.primitives[O["cage"]])
    long, court = (X, FRONT) if lx > ly else (FRONT, X)
    nombre, vertebre, part, cotes = O["vertebres"]
    rayon, demi = lz / 2 * part, max(lx, ly) / 2
    file_ = Vector((c.x, c.y, c.z - lz / 2 + rayon))
    tournee(os, file_ - long * demi, file_ + long * demi, HAUT, long.cross(HAUT), rayon,
            [((k + t) / nombre, r) for k in range(nombre) for t, r in vertebre], cotes, "os")
    K = O["cotes"]
    for k in range(nombre):
        pied = Vector((c.x, c.y, c.z - lz / 2)) + long * (demi * ((2 * k + 1) / nombre - 1))
        fleche = G.portee(pied, HAUT, D["RETRAIT"]) * K["fleche"]
        for cote in COTES:
            membre(os, [pied + court * (cote * min(lx, ly) / 2 * ecart) + HAUT * (fleche * haut + rayon * r)
                        for ecart, haut, r in K["stations"]],
                   [(rayon * r, rayon * r) for _, _, r in K["stations"]], long, K["taille"], "os", assise=pied.z)


def cranes_aux_bougies(D, G, pieces, a):
    """Des crânes aux bougies d'après `CRANES` : un cœur d'ombre, des rangs de crânes tournés vers le dehors, un crâne au
    faîte, les bougies de la recette."""
    K = D["CRANES"]
    coeur, cotes = K["coeur"]
    tour(pieces["ombre"], [(z, r) for z, r in coeur], "z", (0, 0, 0), cotes, "ombre")
    for rayon, hauteur, nombre, large, phase in K["rangs"]:
        for k in range(nombre):
            azimut = phase + 360 * k / nombre + a.uniform(-1, 1) * K["jeu"]
            crane_pose(D, pieces, cap(azimut) * rayon + HAUT * hauteur, large, azimut + a.uniform(-1, 1) * K["jeu"])
    for rang in K["bougies"]:
        chandelle(pieces, G.primitives[rang], K["bougie"])


def piques(D, G, pieces, a):
    """Un trophée de piques d'après `PIQUES` : cinq hampes en gerbe et leurs fers, un étendard en loques, un fanion, un
    crâne enfilé, un écu fendu, un casque."""
    P, bois, acier = D["PIQUES"], pieces["bois"], pieces["acier"]
    for (hampe, fer), forme in zip(P["piques"], P["fers"]):
        pied, tete, _, _, _ = bouts(G.primitives[hampe])
        rayon = apotheme(G.primitives[hampe])
        pied.x *= P["serre"]
        fil = (tete - pied).normalized()
        n = (X - fil * X.dot(fil)).normalized()
        tournee(bois, pied, tete, n, fil.cross(n), rayon, CYLINDRE, P["cotes"], "bois")
        long, large = (cote * part for cote, part in zip((rond(G.primitives[fer])[2], rayon), P["fer"]))
        douille = tete - fil * (long * P["douille"])
        tournee(acier, douille, tete + fil * rayon, n, fil.cross(n), rayon * 1.25, CYLINDRE, P["cotes"], "acier")
        decoupee(acier, [tete + n * (large * x) + fil * (long * z) for x, z in forme], fil.cross(n),
                 (-rayon * P["epais"], rayon * P["epais"]), rayon * P["epais"] / 2, "acier")
    for rang, mat, etoffe in P["etoffes"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        phase = a.uniform(0, 2 * math.pi)
        rangees = []
        for t, g, d, creux in etoffe["rangs"]:
            z = c.z + lz / 2 - lz * t
            x0, x1 = c.x - lx / 2, c.x + lx / 2
            bords = [x0 + (x1 - x0) * part for part in (g, d)]
            rangees.append(onde(Vector((sum(bords) / 2, c.y, z)), X, Y, (bords[1] - bords[0]) / 2, ly / 3, ly * creux,
                                etoffe["plis"], phase, etoffe["pas"], etoffe["festons"], -HAUT * (lz * etoffe["chute"] * (t == 1))))
        coque(pieces[mat], rangees, mat)
    c, (large, _, _) = pave(G.primitives[P["crane"]])
    crane_pose(D, pieces, c, large, -90)

    E = P["ecu"]
    c, (lx, ly, lz) = pave(G.primitives[E["rang"]])
    contour = [c + X * (lx / 2 * x) + HAUT * (lz / 2 * z) for x, z in E["contour"]]
    decoupee(acier, contour, Y, (-ly / 4, ly / 2), ly * E["arete"], "acier")
    for mat, champ in E["champs"]:
        decoupee(pieces[mat], [c + X * (lx / 2 * x) + HAUT * (lz / 2 * z) for x, z in champ], Y, (0, -ly / 2), ly * E["arete"],
                 mat)
    K = P["casque"]
    casque = G.primitives[K["rang"]]
    c, _, h = rond(casque)
    tournee(acier, c - HAUT * (h / 2), c + HAUT * (h / 2), X, Y, apotheme(casque), K["profil"], K["cotes"], "acier")
    for mat, (x, y, z), (dx, dy, dz) in K["pieces"]:
        profilee(pieces[mat], c + (X * x + FRONT * y) * apotheme(casque) + HAUT * (h / 2 * (z - dz)),
                 c + (X * x + FRONT * y) * apotheme(casque) + HAUT * (h / 2 * (z + dz)),
                 (apotheme(casque) * dx, apotheme(casque) * dy), ((0, 1, 1, 0.1), (1, 1, 1, 0.1)), mat)


def tete_de_colosse(D, G, pieces, a):
    """Une tête de colosse d'après `COLOSSE` : visage, ombres des orbites et de la bouche, nez, arcades, moustache et barbe, bandeau et fleurons
    brisés d'une couronne, veine de malepierre, le tout penché ; pierres au pied."""
    C, m = D["COLOSSE"], pieces["sculpture"]
    centre, demi = Vector(C["centre"]), C["demi"]
    surface = modelee(m, centre, demi, C["visage"], "sculpture")
    for signe, creux in C["ombres"]:
        ombre_au_fond(pieces["ombre"], surface, signe, creux, C["ombre"], -creux[-1] * demi[1])
    B = C["barbe"]
    froncee(m, [(centre + FRONT * y + HAUT * z, (dx, dy), creux) for y, z, dx, dy, creux in B["stations"]], B["plis"],
            B["pas"], a, "sculpture")

    def trait(points, cote):
        membre(m, [surface(cote * az, h, e) for (az, h, e), _, _ in points], [(du, dv) for _, du, dv in points],
               X if points is C["nez"] else HAUT, C["taille"], "sculpture")
    trait(C["nez"], 1)
    for cote in COTES:
        for points in C["traits"]:
            trait(points, cote)
    bandeau = modelee(m, centre, demi, C["bandeau"], "sculpture")
    bas, dedans, demi_az = C["fleuron"]
    for azimut, haut in C["fleurons"]:
        coque(m, [[bandeau(azimut + s * demi_az, bas, e) for s, e in ((-1, -dedans), (1, -dedans), (1, 0), (-1, 0))]],
              "sculpture", bandeau(azimut, haut, -dedans / 2))
    points, large, saillie = C["veine"]
    veine(pieces["malepierre"], [(surface(az, h), (surface(az, h, 1.0) - surface(az, h)).normalized()) for az, h in points], large,
          saillie, "malepierre")
    for nom in ("sculpture", "ombre", "malepierre"):
        tourner(pieces[nom], 0, Vector(C["pivot"]), (X, HAUT), C["penche"])
    for rang in C["pierres"]:
        c, (lx, ly, lz) = pave(G.primitives[rang])
        calage(pieces["pierre"], c - HAUT * (lz / 2), min(lx, ly) / 2, lz, D["TROPHEE"]["calage"], a, "pierre")


def sorcier(D, G, pieces, a):
    """Un sorcier pétrifié d'après `SORCIER` : socle à deux corps, robe froncée et ceinture, capuche et son ombre, yeux ;
    un bras levé, la main ouverte, l'autre en travers de la poitrine ; des veines de malepierre."""
    S, m, vert = D["SORCIER"], pieces["sculpture"], pieces["malepierre"]
    for rang, profil in S["socle"]:
        profile(pieces["pierre"], G.primitives[rang], "h", profil, "pierre")
    R = S["robe"]
    stations = [(HAUT * z, (dx, dy), creux) for z, dx, dy, creux in R["stations"]]
    robe = froncee(m, stations, R["plis"], R["pas"], a, "sculpture", HAUT * R["pointe"])
    capuche = modelee(m, Vector(S["tete"]), S["demi_tete"], S["capuche"], "sculpture")
    ombre_au_fond(pieces["ombre"], capuche, 1, S["face"], S["ombre"], -S["face"][-1] * S["demi_tete"][1])
    x, y, z, rayon = S["yeux"]
    for cote in COTES:
        coque(vert, [[Vector((cote * x, y, z)) + X * (rayon * i) + HAUT * (rayon * k)
                      for i, k in ((1, 0), (0, 1), (-1, 0), (0, -1))]], "malepierre", Vector((cote * x, y - rayon, z)))
    for bras in S["bras"]:
        for pointe, stations_du_bras in bras:
            membre(m, [Vector(p) for p, _ in stations_du_bras], [(r, r) for _, r in stations_du_bras], FRONT, S["taille"],
                   "sculpture", pointe)
    large, saillie = S["veine"]
    for points in S["veines"]:
        chemin = []
        for z, azimut in points:
            i = max(i for i, (c, _, _) in enumerate(stations[:-1]) if c.z <= z)
            part = (z - stations[i][0].z) / (stations[i + 1][0].z - stations[i][0].z)
            p, q = (robe(stations[i], math.radians(azimut), e).lerp(robe(stations[i + 1], math.radians(azimut), e), part)
                    for e in (0.0, 1.0))
            chemin.append((p, (q - p).normalized()))
        veine(vert, chemin, large, saillie, "malepierre")


def jambes(D, G, pieces, a):
    """Des jambes de colosse d'après `JAMBES` : socle à deux corps, deux pieds chaussés, deux jambes rompues à des
    hauteurs inégales, leurs lanières, deux éclats tombés sur le socle."""
    J, m = D["JAMBES"], pieces["sculpture"]
    for rang, profil in J["socle"]:
        profile(pieces["pierre"], G.primitives[rang], "h", profil, "pierre")
    for rang, stations in J["jambes"]:
        c, rayon, h = rond(G.primitives[rang])
        pied = c - HAUT * (h / 2)
        rompu(m, [pied + HAUT * z + FRONT * (rayon * y) for z, y, _ in stations], [(rayon * r, rayon * r) for _, _, r in stations],
              X, J["taille"], J["cassure"], a, "sculpture")
        membre(m, [pied + FRONT * (rayon * y) + HAUT * (rayon * z) for y, z, _, _ in J["pied"]],
               [(rayon * du, rayon * dv) for _, _, du, dv in J["pied"]], X, J["taille"], "sculpture", assise=pied.z)
        for z, part, epais in J["lanieres"]:
            cercle(m, "z", tuple(pied + HAUT * z), rayon * part, epais, epais, J["taille"][0], "sculpture")
    for pied, rayon, haut in J["eclats"]:
        calage(m, Vector(pied), rayon, haut, D["TROPHEE"]["calage"], a, "sculpture")


def pastille(m, surface, P, cotes, mat):
    """Une pièce ovale appliquée sur `surface` (`modelee`), de `cotes` sommets, d'après `P` : son azimut, sa hauteur, ses
    demi-étendues, ce dont elle entre dans la surface et en sort, son bombé."""
    azimut, hauteur, (large, haut), fond, saillie, bombe = P
    angles = [2 * math.pi * j / cotes for j in range(cotes)]
    coque(m, [[surface(azimut - large * math.cos(t), hauteur + haut * math.sin(t), s) for t in angles] for s in (-fond, saillie)],
          mat, surface(azimut, hauteur, saillie * bombe))


def tete_monolithique(D, G, pieces, a):
    """Une tête colossale d'après `TETE_MONOLITHIQUE` : dalle, tête casquée, yeux, bouche, oreilles, mousse."""
    T, roche = D["TETE_MONOLITHIQUE"], pieces["sculpture"]
    _, pied = profile(pieces["pierre"], G.primitives[T["dalle"]], "h", T["dalle_profil"], "pierre")
    c, (lx, ly, _) = pave(G.primitives[T["bloc"]])
    k, (_, _, hk) = pave(G.primitives[T["casque"]])
    bas, haut = pied.z, k.z + hk / 2
    demi = (lx / 2 * T["demi"][0], ly / 2 * T["demi"][1], (haut - bas) / 2)
    surface = modelee(roche, Vector((c.x, c.y, (bas + haut) / 2)), demi, T["tete"], "sculpture")
    for piece, mat in (("yeux", "marbre"), ("oreilles", "sculpture"), ("disques", "sculpture")):
        for cote in COTES:
            pastille(pieces[mat], surface, (cote * T[piece][0], *T[piece][1:]), T["cotes"], mat)
    pastille(pieces["ombre"], surface, T["bouche"], T["cotes"], "ombre")
    cotes, bords, fond, saillie, anneaux = T["tapis"]
    bord = [(-360 * k / cotes + 180, a.uniform(*bords)) for k in range(cotes)]
    coque(pieces["mousse"], [[surface(azimut, h, -fond) for azimut, h in bord]]
          + [[surface(azimut, h + (1 - h) * t, saillie) for azimut, h in bord] for t in anneaux], "mousse",
          Vector((c.x, c.y, haut + saillie)))


BATIR = {"statue": statue, "statue-d-ancetre-nain": ancetre, "gargouille": gargouille, "idole-chaos": idole, "urne": urne, "oeuf-dragon": oeuf,
         "crane-monstre": crane_monstre, "trophee-cranes": trophee, "ossements": ossements, "cranes-aux-bougies": cranes_aux_bougies,
         "trophee-de-piques": piques, "tete-de-colosse": tete_de_colosse, "statue-de-sorcier": sorcier,
         "jambes-de-colosse": jambes, "tete-monolithique": tete_monolithique}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
