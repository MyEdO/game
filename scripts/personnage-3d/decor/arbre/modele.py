"""Les arbres (#4335) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), où `Gabarit.rentrer` ramène le sommet qui en sortirait. Une branche (tronc, charpentière, rameau, racine,
tige) est une suite d'anneaux le long d'une courbe, au repère transporté, de section striée et vrillée, finie en pointe
ou en cassure ; une masse de feuillage, un icosaèdre subdivisé, lobé, entaillé, facetté ; un œil, une gueule et une
masse ronde, des icosaèdres subdivisés (`globe`) ; une épine, un cône. L'aléa est semé des codes de
caractères de l'id du décor : deux constructions rendent les mêmes octets.

Saisons. Un décor de `CADUCS` (`donnees.py`) perd ses feuilles en hiver : son feuillage est le nœud `sans-hiver`
(`NOEUD_DU_FEUILLAGE`), caché en hiver, et sa ramure nue, des brindilles en éventail là où chaque masse de feuillage se
tient, le nœud `avec-hiver` (`NOEUD_DE_LA_RAMURE`), montré en hiver seulement ; son aléa est à part (`maille.tirage` de l'id suivi
d'« hiver »), si bien que la ramure ne change rien au reste. Un décor que nomme `SELON` (`donnees.py`) porte au
manifeste ce qui change selon la saison : par saison, `{ palette? }` ; `SELON` nomme l'hiver de chaque décor caduc."""
import math

from mathutils import Vector

import habillage
import geometrie
from geometrie import HAUT, X, Y, a_la_hauteur, anneau, apotheme, autour, cap, clou, coque, fil, lisse, normale, normales, pave, rond
from gabarit import Gabarit
from maille import Maille, lineaire, objet, poutre, tirage, tore

DECORS = ("arbre", "grand-chene", "grand-hetre", "tilleul", "bouleau", "epicea", "pommier", "aubepine",
          "hetre", "orme", "saule", "pin", "arbre-mort", "souche", "buisson", "arbre-mutant",
          "racines-tentacules", "ronces-noires", "fromager", "paletuvier", "racines-etrangleuses")
NOEUD_DU_FEUILLAGE = "sans-hiver"
NOEUD_DE_LA_RAMURE = "avec-hiver"


def ecart_d_azimut(direction, azimut):
    """L'écart (radians, de 0 à pi) entre l'azimut de `direction` et `azimut` degrés."""
    return abs((math.atan2(direction.y, direction.x) - math.radians(azimut) + math.pi) % (2 * math.pi) - math.pi)


def courbe(points, rayons, pas, ecart, a):
    """La courbe de Catmull-Rom par `points`, `pas` anneaux par tronçon, chaque anneau intercalé écarté d'au plus
    `ecart` mètres sur chaque axe, et le rayon de chacun, interpolé de `rayons`."""
    lisses = lisse([Vector(p) for p in points], pas)
    chemin = [q + Vector([a.uniform(-ecart, ecart) for _ in range(3)]) if i % pas else q for i, q in enumerate(lisses[:-1])]
    sections = [rayons[i] + (rayons[i + 1] - rayons[i]) * (s / pas) for i in range(len(points) - 1) for s in range(pas)]
    return chemin + lisses[-1:], sections + [rayons[-1]]


def transporter(n, t0, t1):
    """La normale `n` portée par la plus petite rotation qui amène la tangente unitaire `t0` sur `t1`, sans fonction
    trigonométrique (Rodrigues) : le résultat ne dépend pas de la libm."""
    v = t0.cross(t1)
    return n + v.cross(n) + v.cross(v.cross(n)) / (1 + t0.dot(t1))


def evasement(direction, z, contreforts):
    """Le facteur de rayon des `contreforts` (azimuts, saillie, décroissance, exposant) dans `direction` à la hauteur `z`."""
    azimuts, saillie, decroissance, exposant = contreforts
    return 1 + saillie * math.exp(-z / decroissance) * sum(max(0.0, math.cos(ecart_d_azimut(direction, phi))) ** exposant for phi in azimuts)


def branche(m, points, rayons, S, mat, a, cassure=None, contreforts=None, creux=()):
    """Une branche le long de `points`, de section `S` (`SECTIONS`), finie en pointe, ou en `cassure` (éclats, paroi,
    fond) ; `contreforts` l'évase au pied, `creux` (hauteur, azimut, demi-hauteur, demi-ouverture, profondeur) l'entaille.
    Rend son chemin et ses anneaux."""
    chemin, sections = courbe(points, rayons, S["pas"], S["ecart"], a)
    k = S["cotes"]
    stries = [a.uniform(-S["stries"], S["stries"]) for _ in range(k)]
    tangentes = [(chemin[min(i + 1, len(chemin) - 1)] - chemin[max(i - 1, 0)]).normalized() for i in range(len(chemin))]
    n = normale(tangentes[0])
    anneaux, longueur = [], 0.0
    for i, (p, t, r) in enumerate(zip(chemin, tangentes, sections)):
        if i:
            n = transporter(n, tangentes[i - 1], t).normalized()
            longueur += (p - chemin[i - 1]).length
        b = t.cross(n)
        cercle = []
        for j in range(k):
            angle = 2 * math.pi * j / k + S["torsion"] * longueur
            d = autour(n, b, angle)
            f = 1 + stries[j] + a.uniform(-S["grain"], S["grain"])
            if contreforts:
                f *= evasement(d, p.z, contreforts)
            for z, azimut, demi_hauteur, demi_ouverture, profondeur in creux:
                f *= 1 - profondeur * max(0.0, 1 - ((p.z - z) / demi_hauteur) ** 2) * max(0.0, 1 - (ecart_d_azimut(d, azimut) / math.radians(demi_ouverture)) ** 2)
            cercle.append(p + d * r * f)
        anneaux.append(cercle)
    bout, t, r = chemin[-1], tangentes[-1], sections[-1]
    if cassure is None:
        coque(m, anneaux, mat, bout + t * r * S["pointe"])
    else:
        eclats, paroi, fond = cassure
        bord = [v + t * r * a.uniform(*eclats) for v in anneaux[-1]]
        dedans = [bout + (v - bout) * paroi for v in anneaux[-1]]
        coque(m, anneaux + [bord, dedans], mat, bout - t * r * fond)
    return chemin, anneaux


def ecorce(m, chemin, anneaux, E, mat, a):
    """Les lanières d'écorce restées sur un tronc : par côté, une bande close à `epaisseur` de ses anneaux, du pied à la
    hauteur où elle s'arrête, son bord déchiré."""
    epaisseur, hauteurs, dent = E
    k = len(anneaux[0])
    arrets = []
    for _ in range(k):
        h = a.uniform(*hauteurs)
        arrets.append(max(i for i, c in enumerate(chemin[:-1]) if c.z <= h))

    def dessus(i, j, part):
        """Le point du tronc au côté `j`, `part` du tronçon au-delà de l'anneau `i`, et son vis-à-vis sur l'écorce."""
        v = anneaux[i][j % k].lerp(anneaux[i + 1][j % k], part)
        c = chemin[i].lerp(chemin[i + 1], part)
        return v, v + (v - c).normalized() * epaisseur

    for j, n in enumerate(arrets):
        if n == 0:
            continue
        gauche = [dessus(i, j, 0.0) for i in range(n)] + [dessus(n, j, a.uniform(0, dent))]
        droite = [dessus(i, j + 1, 0.0) for i in range(n)] + [dessus(n, j + 1, a.uniform(0, dent))]
        coque(m, [[dedans_g, dehors_g, dehors_d, dedans_d] for (dedans_g, dehors_g), (dedans_d, dehors_d) in zip(gauche, droite)], mat)


def icosaedre(subdivisions):
    """Les sommets unitaires et les faces d'un icosaèdre subdivisé `subdivisions` fois."""
    t = (1 + 5 ** 0.5) / 2
    v = [Vector(p).normalized() for p in ((-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t),
                                          (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1))]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
         (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(subdivisions):
        milieux = {}

        def milieu(i, j):
            cle = (min(i, j), max(i, j))
            if cle not in milieux:
                milieux[cle] = len(v)
                v.append(((v[i] + v[j]) / 2).normalized())
            return milieux[cle]
        f = [g for i, j, k in f for g in ((i, milieu(i, j), milieu(i, k)), (j, milieu(j, k), milieu(i, j)),
                                         (k, milieu(i, k), milieu(j, k)), (milieu(i, j), milieu(j, k), milieu(i, k)))]
    return v, f


def bloc(m, F, centre, taille, mat, a):
    """Un bloc de feuillage de `taille` autour de `centre` : un icosaèdre subdivisé, lobé, entaillé, son dessous aplati."""
    unitaires, faces = icosaedre(1)
    rx, ry = (taille * (1 + a.uniform(-F["variation"], F["variation"])) for _ in range(2))
    rz = taille * F["hauteur"]
    tour = a.uniform(0, 2 * math.pi)
    e1, e2 = Vector((math.cos(tour), math.sin(tour), 0)), Vector((-math.sin(tour), math.cos(tour), 0))

    def bosses(nombre, amplitude, exposant):
        return [(Vector((a.gauss(0, 1), a.gauss(0, 1), a.gauss(0, 1))).normalized(), a.uniform(*F["amplitude"]) * amplitude, exposant)
                for _ in range(nombre)]

    lobes, creux = bosses(*F["lobes"]), bosses(*F["creux"])
    sommets = []
    for d in unitaires:
        r = (1 + sum(amp * max(0.0, d.dot(u)) ** e for u, amp, e in lobes)
             - sum(amp * max(0.0, d.dot(u)) ** e for u, amp, e in creux) + a.uniform(-F["grain"], F["grain"]))
        sommets.append(tuple(centre + (e1 * d.x * rx + e2 * d.y * ry + HAUT * d.z * rz * (F["aplati"] if d.z < 0 else 1.0)) * r))
    m.ajouter(sommets, faces, mat)


def masse(m, F, bout, taille, mat, a):
    """Une masse de feuillage de `taille` au-dessus de `bout`, le bout du bois qui la porte, d'après `F` (`FEUILLAGE`) :
    un bloc, et autour de lui un satellite par seuil de `satellites` que sa taille atteint."""
    centre = Vector(bout) + HAUT * taille * F["hauteur"] * F["assise"]
    bloc(m, F, centre, taille, mat, a)
    seuils, ecart, hauteurs, tailles = F["satellites"]
    nombre = sum(taille >= seuil for seuil in seuils)
    tour = a.uniform(0, 360)
    for k in range(nombre):
        azimut = tour + (k + a.random()) * 360 / nombre
        bloc(m, F, centre + (cap(azimut) * ecart + HAUT * a.uniform(*hauteurs)) * taille, taille * a.uniform(*tailles), mat, a)


def brin(m, points, rayons, cotes, mat):
    """Un brin droit ou coudé : un anneau de `cotes` côtés à chacun de ses `points` sauf le dernier, sa pointe ; une
    coque convexe par tronçon."""
    pts = [Vector(p) for p in points]
    anneaux = [anneau(pts[i], *normales((pts[i + 1] - pts[max(i - 1, 0)]).normalized()), r, cotes) for i, r in enumerate(rayons)]
    for troncon in zip(anneaux, anneaux[1:]):
        coque(m, troncon, mat)
    coque(m, anneaux[-1:], mat, pts[-1])


def ramure(m, R, F, bout, taille, mat, a):
    """La ramure nue de la masse de feuillage de `taille` au-dessus de `bout`, d'après `R` (`RAMURE`) : des brindilles en
    éventail de `bout` jusqu'au bord de la masse et de ses satellites, coudées, chacune fourchue d'un côté puis de
    l'autre, ses fourches coudées comme elle."""
    bout = Vector(bout)
    centre = bout + HAUT * taille * F["hauteur"] * F["assise"]
    nombre = max(R["minimum"], round(taille * R["par_metre"]))
    tour = a.uniform(0, 360)

    def au_bord(azimut, elevations, portees):
        elevation = math.radians(a.uniform(*elevations))
        return centre + (cap(azimut) * math.cos(elevation) + HAUT * math.sin(elevation) * F["hauteur"]) * taille * a.uniform(*portees)

    for k in range(nombre):
        azimut = tour + (k + a.random()) * 360 / nombre
        fin = au_bord(azimut, R["elevation"], R["portee"])
        coude = bout.lerp(fin, R["coude"]) + HAUT * taille * R["bombe"] + cap(azimut + 90) * taille * a.uniform(-R["travers"], R["travers"])
        brin(m, [bout, coude, fin], [r * taille for r in R["rayons"]], R["cotes"], mat)
        for rang, part in enumerate(R["fourches"]):
            depart = sur([bout, coude, fin], part)
            vise = au_bord(azimut + (1 if (k + rang) % 2 else -1) * a.uniform(*R["ecart"]), R["elevation_des_fourches"], R["portee_des_fourches"])
            brin(m, [depart, depart.lerp(vise, R["coude"]) + HAUT * taille * R["bombe"], vise], [r * taille for r in R["rayons_des_fourches"]], R["cotes"], mat)


def sur(chemin, part):
    """Le point de `chemin` à `part` (0 à 1) de ses tronçons."""
    x = part * (len(chemin) - 1)
    i = min(int(x), len(chemin) - 2)
    return chemin[i].lerp(chemin[i + 1], x - i)


def rayon_a(points, rayons, z):
    """Le rayon nominal, à la hauteur `z`, d'une branche qui monte par `points` avec `rayons`."""
    return lineaire(list(zip((p[2] for p in points), rayons)), z)


def bourrelet(m, chemin, rayon, creux, B, mat, a):
    """Le bourrelet qui cerne la cavité `creux` d'un tronc de chemin `chemin` et de rayon `rayon(z)` : un tore de trois
    anneaux autour d'elle, le pied dans le bois, la crête en saillie, la gorge vers le fond, d'après `B` (part de
    l'ouverture où court la crête, saillie et largeur en fractions, côtés, grain)."""
    z, azimut, demi_hauteur, demi_ouverture, _ = creux
    part, saillie, largeur, cotes, grain = B
    anneaux = []
    for echelle, relief in ((part + largeur, -saillie), (part, saillie), (part - largeur, -2 * saillie)):
        for k in range(cotes):
            t = 2 * math.pi * k / cotes
            h = z + demi_hauteur * echelle * math.sin(t)
            anneaux.append(tuple(a_la_hauteur(chemin, h) + cap(azimut + demi_ouverture * echelle * math.cos(t)) * rayon(h) * (1 + relief + a.uniform(-grain, grain))))
    m.ajouter(anneaux, [[i * cotes + k, i * cotes + (k + 1) % cotes, (i + 1) % 3 * cotes + (k + 1) % cotes, (i + 1) % 3 * cotes + k]
                        for i in range(3) for k in range(cotes)], mat)


def arbre(A, D, F, bois, feuilles, nues, a, hiver):
    """L'arbre `A` (`ARBRES`) au feuillage `F` : le tronc et sa flèche, les charpentières en arc, leurs rameaux, une
    masse de feuillage à chaque bout, et sous elle sa ramure d'hiver dans `nues` (aucune si `None`) ; ses moignons."""
    S = D["SECTIONS"]
    fut, _ = branche(bois, A["chemin"], A["rayons"], S[A["tronc"]], "ecorce", a, contreforts=A["contreforts"])

    def garnir(bout, taille):
        masse(feuilles, F, bout, taille, "feuillage", a)
        if nues is not None:
            ramure(nues, D["RAMURE"], F, bout, taille, "ecorce", hiver)

    garnir(fut[-1], A["cime"])

    def rameau(depart, azimut, longueur, montee, taille):
        bout = depart + cap(azimut) * longueur + HAUT * montee
        part, bombe, travers = A["coude"]
        coude = depart.lerp(bout, part) + HAUT * montee * bombe + cap(azimut + 90) * a.uniform(-travers, travers)
        branche(bois, [depart, coude, bout], A["rayons_rameau"], S["rameau"], "ecorce", a)
        garnir(bout, taille)

    for C in A["charpentieres"]:
        pied = a_la_hauteur(fut, C["depart"])
        vers = cap(C["azimut"])
        points = [pied + vers * rayon_a(A["chemin"], A["rayons"], C["depart"]) * A["enfoui"]]
        points += [pied + vers * C["portee"] * fp + HAUT * C["montee"] * fm for fp, fm in A["arc"]]
        points.append(pied + vers * C["portee"] + HAUT * C["montee"])
        chemin, _ = branche(bois, points, [f * C["rayon"] for f in A["rayons_charpentiere"]], S["charpentiere"], "ecorce", a)
        garnir(chemin[-1], C["masse"])
        for part, ecart, longueur, montee, taille in C["rameaux"]:
            rameau(sur(chemin, part), C["azimut"] + ecart, longueur, montee, taille)
    for hauteur, azimut, longueur, montee, taille in A["fleche"]:
        rameau(a_la_hauteur(fut, hauteur), azimut, longueur, montee, taille)
    for hauteur, azimut, longueur, montee, rayon in A["moignons"]:
        pied = a_la_hauteur(fut, hauteur)
        (part, bombe), sections = D["MOIGNON"]
        branche(bois, [pied, pied + cap(azimut) * longueur * part + HAUT * montee * bombe, pied + cap(azimut) * longueur + HAUT * montee],
                [rayon * f for f in sections], S["branche-morte"], "ecorce", a, cassure=D["CASSURE"])


def globe(m, centre, axes, mat):
    """Un volume rond d'axes `axes` (trois vecteurs, longueurs comprises) autour de `centre`."""
    unitaires, faces = icosaedre(1)
    e1, e2, e3 = axes
    m.ajouter([tuple(centre + e1 * d.x + e2 * d.y + e3 * d.z) for d in unitaires], faces, mat)


def oeil(pieces, centre, dehors, rayon, O):
    """Un œil de `rayon` autour de `centre`, tourné vers `dehors`, d'après `O` (`OEIL`) : le blanc et la pupille
    fendue, que `O` place et étire en fractions du rayon."""
    travers = HAUT.cross(dehors).normalized()
    monte = dehors.cross(travers)
    globe(pieces["os"], centre, (travers * rayon, dehors * rayon, monte * rayon), "os")
    saillie, large, mince, haut = O
    globe(pieces["ombre"], centre + dehors * (rayon * saillie),
          (travers * (rayon * large), dehors * (rayon * mince), monte * (rayon * haut)), "ombre")


def visage(D, V, pieces, chemin, rayon, mat, a):
    """Le visage `V` d'un tronc de chemin `chemin` et de rayon `rayon(z)`, dans sa matière `mat` : ses yeux (`oeil`), sa
    gueule d'ombre et ses dents, chacun cerné d'un bourrelet (`bourrelet`)."""
    def sur_le_tronc(z, azimut, part):
        return a_la_hauteur(chemin, z) + cap(azimut) * (rayon(z) * part)

    for z, azimut, r in V["yeux"]:
        oeil(pieces, sur_le_tronc(z, azimut, V["enfonce"]), cap(azimut), r, D["OEIL"])
        bourrelet(pieces[mat], chemin, rayon, (z, azimut, r, math.degrees(r / rayon(z)), 0), V["bourrelet"], mat, a)
    z, azimut, demi_haut, demi_large, profond = V["gueule"]
    travers = HAUT.cross(cap(azimut))
    globe(pieces["ombre"], sur_le_tronc(z, azimut, V["enfonce"]),
          (travers * demi_large, cap(azimut) * profond, HAUT * demi_haut), "ombre")
    bourrelet(pieces[mat], chemin, rayon, (z, azimut, demi_haut, math.degrees(demi_large / rayon(z)), 0), V["bourrelet"], mat,
              a)
    for sens, places, demi, long in V["dents"]:
        for part in places:
            clou(pieces["os"], sur_le_tronc(z, azimut, 1) + travers * (demi_large * part)
                 + HAUT * (sens * demi_haut * math.sqrt(1 - part * part)), HAUT * -sens, (1.0, long), demi_haut * demi, "os")


def arbre_mort(D, A, pieces, mat, a):
    """Le chicot `A`, de la matière `mat` : le tronc vrillé, ses lanières d'écorce et ses cavités cernées d'un
    bourrelet, ou son visage ; ses branches et ses racines."""
    S, bois = D["SECTIONS"], pieces[mat]
    chemin, anneaux = branche(bois, A["chemin"], A["rayons"], S["tronc-mort"], mat, a, contreforts=A["contreforts"], creux=A["creux"])

    def rayon(z):
        return rayon_a(A["chemin"], A["rayons"], z)

    if "ecorce" in A:
        ecorce(bois, chemin, anneaux, A["ecorce"], mat, a)
    for creux in A["creux"]:
        bourrelet(bois, chemin, rayon, creux, A["bourrelet"], mat, a)
    if "visage" in A:
        visage(D, A["visage"], pieces, chemin, rayon, mat, a)
    for B in A["branches"]:
        branche(bois, B["chemin"], B["rayons"], S[A["section"]], mat, a, cassure=D["CASSURE"] if B["casse"] else None)
    for R in A["racines"]:
        branche(bois, R["chemin"], R["rayons"], S["racine"], mat, a)


def souche(D, bois, a):
    """Le fût et la coupe d'une seule peau, sur les rayons d'un plan polaire où chaque gerce a les siens."""
    C, S = D["SOUCHE"], D["SECTIONS"]
    mat = "bois-mort"
    azimuts = [(360 * k / C["rayons"], None) for k in range(C["rayons"])]
    for gerce in C["gerces"]:
        azimut, ouverture = gerce[:2]
        azimuts = [(x, g) for x, g in azimuts if abs((x - azimut + 180) % 360 - 180) > 2 * ouverture]
        azimuts += [(azimut - ouverture, None), (azimut, gerce), (azimut + ouverture, None)]
    azimuts.sort(key=lambda x: x[0])
    stries = [a.uniform(-C["stries"], C["stries"]) for _ in azimuts]
    pente, vers = C["pente"]
    chute, debut, raideur = C["entaille"]
    rentrant, decroissance = C["gerce_au_flanc"]
    sommet = C["profil"][-1][0]

    def dessus(p):
        """La hauteur de la coupe au point `p` du plan : sa pente, puis l'entaille au-delà de sa lèvre."""
        return C["coupe"] + pente * p.dot(cap(vers)) - raideur * max(0.0, p.dot(cap(chute)) - debut)

    def au_fut(j, z, r):
        azimut, gerce = azimuts[j]
        d = cap(azimut)
        f = (1 + stries[j] + a.uniform(-C["grain"], C["grain"])) * evasement(d, z, C["contreforts"])
        return d * r * f * (1 - (rentrant * math.exp(-(sommet - z) / decroissance) if gerce else 0))

    anneaux = [[au_fut(j, z, r) + HAUT * z for j in range(len(azimuts))] for z, r in C["profil"]]
    bord = [au_fut(j, sommet, C["profil"][-1][1]) for j in range(len(azimuts))]
    lisiere = []
    for j, p in enumerate(bord):
        gerce = azimuts[j][1]
        lisiere.append(p + HAUT * (dessus(p) + a.uniform(-C["lisiere"], C["lisiere"]) - (gerce[3] if gerce else 0)))
    anneaux.append(lisiere)
    for rang, part in enumerate(C["cernes"]):
        for marche in (rang, rang + 1):
            cercle = []
            for j, p in enumerate(bord):
                gerce = azimuts[j][1]
                q = p * part
                fond = gerce[3] if gerce and part >= gerce[2] else 0
                cercle.append(q + HAUT * (dessus(q) - marche * C["gradin"] - fond + a.uniform(-C["relief"], C["relief"])))
            anneaux.append(cercle)
    coque(bois, anneaux, mat, HAUT * (dessus(Vector((0, 0, 0))) - (len(C["cernes"]) + 1) * C["gradin"] - C["coeur"]))

    nombre, demi_longueur, largeurs, epaisseur, hauteurs, devers, couche = C["charniere"]
    levre, travers = cap(chute) * debut, cap(chute + 90)
    for k in range(nombre):
        c = levre + travers * demi_longueur * (2 * (k + a.random()) / nombre - 1)
        largeur = a.uniform(*largeurs)
        pied = [c + travers * i * largeur / 2 + cap(chute) * j * epaisseur / 2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        pointe = c + HAUT * (dessus(c) + a.uniform(*hauteurs)) + travers * a.uniform(-devers, devers) + cap(chute) * a.uniform(*couche)
        coque(bois, [[p + HAUT * (dessus(p) - C["gradin"]) for p in pied]], mat, pointe)
    for R in C["racines"]:
        branche(bois, R["chemin"], R["rayons"], S["racine"], mat, a)


def buisson(D, tiges, feuilles, nues, a, hiver):
    """La touffe : une tige par masse de feuillage, du pied à son dessous, sa ramure d'hiver dans `nues`, et les
    brindilles nues."""
    B, S, F = D["BUISSON"], D["SECTIONS"], D["FEUILLAGE"]["buisson"]
    part_portee, part_montee = B["coude"]

    def tige(bout):
        pied = cap(math.degrees(math.atan2(bout.y, bout.x))) * a.uniform(*B["pied"])
        coude = Vector((pied.x + (bout.x - pied.x) * part_portee, pied.y + (bout.y - pied.y) * part_portee, bout.z * part_montee))
        branche(tiges, [pied, coude, bout], B["rayons_tige"], S["tige"], "tiges", a)

    for centre, taille in B["masses"]:
        bout = Vector(centre) - HAUT * taille * F["hauteur"] * F["assise"]
        tige(bout)
        masse(feuilles, F, bout, taille, "feuillage", a)
        ramure(nues, D["RAMURE"], F, bout, taille, "tiges", hiver)
    for azimut, portee, hauteur in B["brindilles"]:
        tige(cap(azimut) * portee + HAUT * hauteur)


def tentacules(D, pieces, a):
    """Les racines rampantes : une masse ronde et son œil, ses tentacules, chacun sur un cap, son bout enroulé."""
    T, m = D["TENTACULES"], pieces["ecorce"]
    centre, (rx, ry, rz) = Vector(T["masse"][0]), T["masse"][1]
    globe(m, centre, (X * rx, Y * ry, HAUT * rz), "ecorce")
    place, azimut, site, rayon, brin = T["oeil"]
    regard = (cap(azimut) + HAUT * site).normalized()
    oeil(pieces, Vector(place), regard, rayon, D["OEIL"])
    travers = HAUT.cross(regard).normalized()
    tore(m, (regard, travers, regard.cross(travers)), tuple(place), rayon, rayon * brin, 12, 5, "ecorce")
    for azimut, points in T["bras"]:
        d, n = cap(azimut), cap(azimut + 90)
        branche(m, [d * portee + n * ecart + HAUT * h for portee, ecart, h in points], [r * T["rayon"] for r in T["fuseau"]],
                D["SECTIONS"]["tentacule"], "ecorce", a)


def ronces(D, pieces, a):
    """Les ronces : une masse d'ombre, des tiges en arc d'un bord à l'autre, leurs épines, des baies."""
    R, m = D["RONCES"], pieces["ecorce"]
    rx, rz = R["ombre"]
    globe(pieces["ombre"], Vector(), (X * rx, Y * rx, HAUT * rz), "ombre")
    for k in range(R["nombre"]):
        depart = 360 * (k + a.random()) / R["nombre"]
        arrivee, haut, creux = depart + 180 + a.uniform(-R["ecart"], R["ecart"]), a.uniform(*R["hauteur"]), a.uniform(*R["passe"])
        travers, rayon = cap((depart + arrivee) / 2), a.uniform(*R["rayon"])
        points = [(cap(depart) * part if part > 0 else cap(arrivee) * -part) * rayon + travers * (creux * poids) + HAUT * (haut * h)
                  for part, h, poids in R["arc"]]
        chemin, _ = branche(m, points, R["rayons"], D["SECTIONS"]["ronce"], "ecorce", a)
        for i in range(1 + k % 2, len(chemin) - 1, R["pas"]):
            t = (chemin[i + 1] - chemin[i - 1]).normalized()
            dehors = chemin[i] - Vector((0, 0, R["foyer"]))
            dehors = (dehors - t * dehors.dot(t)).normalized()
            d = (dehors + t.cross(dehors) * a.uniform(-1, 1)).normalized()
            pied, long = R["epine"]
            coque(pieces["epine"], [anneau(chemin[i], t, d.cross(t), pied, 3)], "epine", chemin[i] + d * long)
        if k in R["baies"]:
            globe(pieces["baie"], chemin[len(chemin) // 2 + a.randint(-3, 3)],
                  tuple(axe * R["baie"] for axe in (X, Y, HAUT)), "baie")


def lianes(m, L, a):
    """Les lianes `L` (`LIANES`) pendues sous un houppier, fléchies, chacune ses feuilles deux à deux."""
    nombre, hauteurs, longueurs, portees, ventres, rayon, cotes, (paires, taille) = L
    for k in range(nombre):
        azimut = (k + a.random()) * 360 / nombre
        tete = cap(azimut) * a.uniform(*portees) + HAUT * a.uniform(*hauteurs)
        long = a.uniform(*longueurs)
        milieu = tete - HAUT * (long / 2) + cap(azimut + 90) * (long * a.uniform(*ventres))
        pied = tete - HAUT * long
        fil(m, tete, milieu, rayon, cotes, "feuillage")
        fil(m, milieu, pied, rayon, cotes, "feuillage")
        for i in range(1, paires + 1):
            p = sur([tete, milieu, pied], i / (paires + 1))
            for cote in (0, 180):
                d = (cap(azimut + 90 * i + cote) - HAUT * 0.6).normalized()
                n, b = normales(d)
                coque(m, [[p, p + d * (taille / 2) + n * (taille / 3), p + d * taille, p + d * (taille / 2) - n * (taille / 3)]],
                      "feuillage", p + d * (taille / 2) - b * (taille / 8))


def echasses(D, G, bois, a):
    """Les racines échasses d'un palétuvier d'après `ECHASSES`, et les pousses plantées entre elles."""
    E, S = D["ECHASSES"], D["SECTIONS"]["echasse"]
    for rang, haut in zip(E["rangs"], E["hauteurs"]):
        c, _, _ = rond(G.primitives[rang])
        r = apotheme(G.primitives[rang])
        branche(bois, [(c.x * p, c.y * p, haut * h) for p, h in E["arc"]], [r * f for f in E["rayons"]], S, "bois-mort", a)
    for azimut, portee, haut in E["pousses"]:
        branche(bois, [cap(azimut) * (portee * p) + HAUT * (haut * h) for p, h in E["arc"]], [r * f / 2 for f in E["rayons"]], S,
                "bois-mort", a)


def ruine(D, G, pieces, a):
    """Le socle de temple d'après `RUINE` : son massif harpé (`geometrie.appareil`), sa porte d'ombre, et les racines qui
    coulent du fût le long de ses murs."""
    R, S = D["RUINE"], D["SECTIONS"]["racine"]
    c, (lx, ly, lz) = pave(G.primitives[R["massif"]])
    cotes = (lx - 2 * R["retrait"], ly - 2 * R["retrait"], lz)
    tete = c.z + lz / 2
    o, (ox, _, oz) = pave(G.primitives[R["porte"]])
    _, queue = geometrie.appareil(pieces["pierre"], c, cotes, c.z - lz / 2, tete, R["appareil"], R["taille"], a,
                                  {-1: ((-ox / 2, ox / 2), (0.0, oz))})
    fond = Vector((o.x, c.y - (cotes[1] - queue) / 2, 0.0))
    poutre(pieces["ombre"], fond, fond + HAUT * oz, ox, queue / 2, Y, "ombre")
    portee, depart = R["depart"]
    for azimut, ecart, rayon in R["coulees"]:
        def au_mur(angle, marge):
            """Le point du mur, à `marge` au-dehors de lui, dans l'azimut `angle`."""
            d = cap(angle)
            return d * min((cote / 2 + marge) / abs(e) for cote, e in zip(cotes, d) if abs(e) > 1e-6)
        arete, milieu, pied = au_mur(azimut, 0.0), au_mur(azimut + ecart / 2, rayon / 3), au_mur(azimut + ecart, R["sol"])
        points = [cap(azimut) * portee + HAUT * depart, arete * 0.62 + HAUT * (tete + rayon * 0.8), arete + HAUT * (tete + rayon * R["crete"]),
                  milieu + HAUT * (tete / 2), pied + HAUT * (tete * 0.03)]
        branche(pieces["ecorce"], points, [rayon * f for f in R["rayons"]], S, "ecorce", a)


def construire(D, id_):
    G, a, hiver = Gabarit(id_), tirage(id_), tirage(f"{id_} hiver")
    mats = habillage.materiaux(D["MATERIAUX"][id_])
    pieces = {nom: Maille([mat]) for nom, mat in mats.items()}
    caduc = id_ in D["CADUCS"]
    nues = Maille([mats["tiges" if id_ == "buisson" else "ecorce"]]) if caduc else None
    if id_ in D["ARBRES"]:
        arbre(D["ARBRES"][id_], D, D["FEUILLAGE"][id_], pieces["ecorce"], pieces["feuillage"], nues, a, hiver)
        if id_ in D["LIANES"]:
            lianes(pieces["feuillage"], D["LIANES"][id_], a)
        if id_ == "paletuvier":
            echasses(D, G, pieces["bois-mort"], a)
        elif id_ == "racines-etrangleuses":
            ruine(D, G, pieces, a)
    elif id_ == "arbre-mort":
        arbre_mort(D, D["ARBRE_MORT"], pieces, "bois-mort", a)
    elif id_ == "arbre-mutant":
        arbre_mort(D, D["ARBRE_MUTANT"], pieces, "ecorce", a)
    elif id_ == "racines-tentacules":
        tentacules(D, pieces, a)
    elif id_ == "ronces-noires":
        ronces(D, pieces, a)
    elif id_ == "souche":
        souche(D, pieces["bois-mort"], a)
    else:
        buisson(D, pieces["tiges"], pieces["feuillage"], nues, a, hiver)
    noeuds = [(NOEUD_DU_FEUILLAGE if caduc and nom == "feuillage" else nom, maille) for nom, maille in pieces.items()]
    if caduc:
        noeuds.append((NOEUD_DE_LA_RAMURE, nues))
    objets = []
    for nom, maille in noeuds:
        maille.v = [tuple(p) for p in G.rentrer(maille.v, D["RETRAIT"])]
        objets.append(objet(nom, maille, (0.0, 0.0, 0.0), D["ANGLE_LISSE"][maille.materiaux[0].name]))
    triangles = sum(len(o.data.polygons) for o in objets) - min((len(o.data.polygons) for o in objets if o.name in (NOEUD_DU_FEUILLAGE, NOEUD_DE_LA_RAMURE)), default=0)
    if triangles > D["BUDGET_TRIANGLES"][id_]:
        raise ValueError(f"{id_} : {triangles} triangles, budget {D['BUDGET_TRIANGLES'][id_]}")
    selon = D["SELON"].get(id_)
    return {"selon": selon} if selon else {}


def elements(D):
    return geometrie.elements(D, DECORS, construire)
