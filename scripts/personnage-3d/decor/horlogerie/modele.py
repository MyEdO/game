"""L'horlogerie (#5215) : un GLB par décor de `DECORS`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rond`) et où `Gabarit.rentrer` ramène le sommet qui
en sortirait. Chaque pièce est une coque close : un secteur d'anneau (`secteur`), une lame posée dans un plan
(`lame`), une pierre ébranlée (`pierre`), une pièce plate découpée, une pièce tournée, une planche, ceux de `geometrie`.
Chaque matériau du décor est un nœud à son nom. L'aléa est semé des codes de caractères de l'id du décor : deux
constructions rendent les mêmes octets."""
import math
from collections import namedtuple

from mathutils import Vector

import geometrie
from geometrie import (CYLINDRE, FRONT, HAUT, MAT, X, Y, cap, clou, coque, decoupee, pave, planche, rond, tournee)
from maille import poutre

DECORS = ("cadran-d-horloge", "engrenage-geant")

Plan = namedtuple("Plan", "c u v n")
"""Un plan : son centre, ses deux axes unitaires, le second vers midi, et sa normale."""


def lieu(P, r, angle, e=0.0):
    """Le point du plan `P` au rayon `r`, à `angle` degrés de midi dans le sens des aiguilles, à `e` au-dessus."""
    t = math.radians(angle)
    return P.c + P.u * (r * math.sin(t)) + P.v * (r * math.cos(t)) + P.n * e


def secteur(m, P, r0, r1, a0, a1, e0, e1, pas, mat):
    """Le secteur d'anneau du plan `P` de `r0` à `r1`, de `a0` à `a1` degrés, épais de `e0` à `e1`, un côté tous les
    `pas` degrés."""
    n = max(1, round((a1 - a0) / pas))
    coque(m, [[lieu(P, r, a0 + (a1 - a0) * k / n, e) for r, e in ((r0, e0), (r1, e0), (r1, e1), (r0, e1))]
              for k in range(n + 1)], mat)


def lame(m, P, p, q, large, e, epais, mat):
    """Une lame droite de `p` à `q` (u, v du plan `P`), large de `large`, épaisse d'`epais` au-dessus de `e`."""
    a, b = (P.c + P.u * x + P.v * y + P.n * (e + epais / 2) for x, y in (p, q))
    poutre(m, a, b, large, epais, P.n, mat)


def pierre(m, primitive, R, a):
    """Une pierre ébranlée à la place de la boîte `primitive`, d'après `R` : son contour à `pans` côtés, le `jeu` de ses
    rayons, ses lits (part de la hauteur, part du contour), ce dont son dessus `penche`."""
    c, (lx, ly, lz) = pave(primitive)
    tour = a.uniform(0, 360)
    rayons = [a.uniform(*R["jeu"]) for _ in range(R["pans"])]
    vers = [cap(tour + 360 * j / R["pans"]) for j in range(R["pans"])]
    penche = [a.uniform(1 - R["penche"], 1) for _ in vers]
    coque(m, [[Vector((c.x + d.x * lx / 2 * r * garde, c.y + d.y * ly / 2 * r * garde, c.z - lz / 2 + lz * t * (p if t else 1)))
               for d, r, p in zip(vers, rayons, penche)] for t, garde in R["lits"]], "pierre")


def romain(m, P, angle, mot, bornes, C, mat):
    """Le nombre romain `mot` à `angle` degrés, debout entre les rayons `bornes`, d'après `C` : largeur de chaque
    signe (`chasse`), leur `jour`, la graisse d'un trait et son épaisseur."""
    r0, r1 = bornes
    large = sum(C["chasse"][s] + C["jour"] for s in mot) - C["jour"]
    t = math.radians(angle)
    radial, travers = P.u * math.sin(t) + P.v * math.cos(t), P.u * math.cos(t) - P.v * math.sin(t)
    x = -large / 2
    for s in mot:
        l = C["chasse"][s]
        traits = {"I": (((l / 2, r0), (l / 2, r1)),), "V": (((0, r1), (l / 2, r0)), ((l, r1), (l / 2, r0))),
                  "X": (((0, r1), (l, r0)), ((l, r1), (0, r0)))}[s]
        for k, ((x0, y0), (x1, y1)) in enumerate(traits):
            a, b = (P.c + travers * (x + px) + radial * py + P.n * (C["pose"] + C["epais"] * (1 + 0.3 * k) / 2) for px, py in ((x0, y0), (x1, y1)))
            poutre(m, a, b, C["graisse"], C["epais"] * (1 + 0.3 * k), P.n, mat)
        x += l + C["jour"]


def aiguille(m, P, points, large, epais, mat):
    """Une aiguille tordue le long de `points` [(rayon, angle, levée, part de `large`)] du plan `P`."""
    chemin = [lieu(P, r, angle, e) for r, angle, e, _ in points]
    anneaux = []
    for k, (p, (_, _, _, part)) in enumerate(zip(chemin, points)):
        fil = (chemin[min(k + 1, len(chemin) - 1)] - chemin[max(k - 1, 0)]).normalized()
        w = fil.cross(P.n).normalized() * (large * part / 2)
        anneaux.append([p - w, p + w, p + w + P.n * epais, p - w + P.n * epais])
    coque(m, anneaux, mat)


def cadran(D, G, pieces, a):
    """Un cadran d'horloge tombé d'après `CADRAN` : le disque de bronze appuyé sur ses gravats, un quartier rompu et
    tombé à plat devant, l'anneau des heures, le soleil gravé, la fente, les deux aiguilles tordues, la poutre."""
    K, bronze, or_, anneau_, fer = D["CADRAN"], pieces["bronze"], pieces["or"], pieces["email"], pieces["fer"]
    tranches = [pave(G.primitives[rang]) for rang in K["tranches"]]
    c = sum((t[0] for t in tranches), Vector()) / len(tranches)
    v = (tranches[-1][0] - tranches[0][0]).normalized()
    P = Plan(c, X, v, X.cross(v))
    R = max(t[1][0] for t in tranches) / 2 * K["rayon"]
    g0, g1 = K["breche"]
    contour = [(R, g1 + (360 + g0 - g1) * k / K["cotes"]) for k in range(K["cotes"] + 1)]
    contour += [(R * r, g0 + (g1 - g0) * t) for t, r in K["cassure"]]
    e = R * K["epais"]
    decoupee(bronze, [lieu(P, r, angle) for r, angle in contour], P.n, (-e, e), e * 0.15, "bronze")
    for r0, r1, haut, nom in K["anneaux"]:
        secteur(pieces[nom], P, R * r0, R * r1, g1 + K["marge"], 360 + g0 - K["marge"], e * 0.8, e + R * haut, 7.5, nom)
    S = K["soleil"]
    secteur(or_, P, R * S["moyeu"] * 0.5, R * S["moyeu"], 0, 360 - 360 / 24, e * 0.8, e + R * S["haut"], 15, "or")
    for k in range(S["rais"]):
        t = 360 * (k + 0.5) / S["rais"]
        if g0 - 6 < t < g1 + 6:
            continue
        base = [lieu(P, R * r, t + d, e * 0.9) for r, d in ((S["moyeu"], -S["ouvre"]), (S["bout"], 0), (S["moyeu"], S["ouvre"]))]
        coque(or_, [base, [p + P.n * (R * S["haut"] + e * 0.1) for p in base]], "or")
    N = K["chiffres"]
    pose = e + R * K["anneaux"][0][2]
    C = {**{nom: R * N[nom] for nom in ("jour", "graisse", "epais")}, "chasse": {s: R * l for s, l in N["chasse"].items()}, "pose": pose}
    for h, mot in enumerate(K["heures"]):
        if not g0 - 8 < h * 30 < g1 + 8:
            romain(pieces["encre"], P, h * 30, mot, [R * r for r in N["bornes"]], C, "encre")
    for k in range(K["minutes"]):
        t = 360 * k / K["minutes"]
        if not g0 - 4 < t < g1 + 4:
            r0, r1 = K["graduation"]
            secteur(pieces["encre"], P, R * r0, R * r1, t - 0.5, t + 0.5, pose, pose + C["epais"], 2, "encre")
    F = K["fente"]
    for (r0, t0), (r1, t1) in zip(F["ligne"], F["ligne"][1:]):
        p, q = ((R * r * math.sin(math.radians(t)), R * r * math.cos(math.radians(t))) for r, t in ((r0, t0), (r1, t1)))
        lame(pieces["encre"], P, p, q, R * F["large"], e, pose - e + R * F["haut"], "encre")
    for points, large in K["aiguilles"]:
        aiguille(fer, P, [(R * r, t, e + R * h, part) for r, t, h, part in points], R * large, R * K["lame"], "fer")
    axe = pose
    for r, haut, nom in K["axe"]:
        tournee(pieces[nom], P.c + P.n * e, P.c + P.n * (axe + R * haut), P.u, P.v, R * r, CYLINDRE, 16, nom)
    for rang in K["pierres"]:
        pierre(pieces["pierre"], G.primitives[rang], D["PIERRE"], a)
    b, (bx, by, bz) = pave(G.primitives[K["poutre"]])
    planche(pieces[MAT], b - X * (bx / 2), b + X * (bx / 2), Y, HAUT, by / 2, bz / 2, bz * 0.08)
    q, (qx, qy, qz) = pave(G.primitives[K["quartier"]])
    T = K["tombe"]
    bas = q.z - qz / 2
    sol = Plan(Vector((q.x, q.y, bas)), X, -FRONT, HAUT)
    tour = [sol.c + sol.u * (x * qx / 2) + sol.v * (y * qy / 2) for x, y in T["contour"]]
    decoupee(bronze, tour, HAUT, (0.0, qz * T["epais"]), qz * 0.08, "bronze")
    milieu = sum(tour, Vector()) / len(tour)
    decoupee(anneau_, [milieu.lerp(p, T["email"]) for p in tour], HAUT, (qz * T["epais"] * 0.8, qz * (T["epais"] + 0.05)), qz * 0.03, "email")
    romain(pieces["encre"], sol._replace(c=milieu), T["tourne"], T["mot"], (-qy * 0.22, qy * 0.22), {**C, "pose": qz * (T["epais"] + 0.05)}, "encre")


def engrenage(D, G, pieces, a):
    """Un engrenage géant d'après `ENGRENAGE` : la roue dentée prise dans le pavé, son voile, ses rais, son moyeu, son
    arbre de fer rompu, les pierres soulevées."""
    K, bronze, fer = D["ENGRENAGE"], pieces["bronze"], pieces["fer"]
    moyeu = G.primitives[K["moyeu"]]
    c, rm, long = rond_couche(moyeu)
    dents = [pave(G.primitives[rang]) for rang in K["dents"]]
    R = max(d.z + h / 2 for d, (_, _, h) in dents) - c.z
    e = dents[0][1][1] / 2
    P = Plan(c, X, HAUT, FRONT)

    def au_sol(points):
        """Les points, ceux qui passent sous le pavé ramenés à lui."""
        return [Vector((p.x, p.y, max(p.z, 0.0))) for p in points]
    n, tourne_ = K["nombre"], K["tour"]
    pas = 360 / n
    for k in range(n):
        base = tourne_ + pas * k
        section = [(R * r, base + pas * t) for t, r in K["dent"]] + [(R * K["jante"], base + pas), (R * K["jante"], base + pas / 2), (R * K["jante"], base)]
        if min(lieu(P, r, t).z for r, t in section) < 0 and max(lieu(P, r, t).z for r, t in section) < R * 0.05:
            continue
        coque(bronze, [au_sol(lieu(P, r, t, f * e) for r, t in section) for f in (-1, 1)], "bronze")
    r0, r1, saillie = K["listel"]
    demi = math.degrees(math.acos((0.02 - c.z) / (R * r1)))
    for sens in (1, -1):
        secteur(bronze, Plan(P.c, P.u * sens, P.v, P.n * sens), R * r0, R * r1, -demi, demi, e * 0.9, e * (1 + saillie), 10, "bronze")
    voile = [lieu(P, R * K["jante"] * 1.01, 360 * k / 32) for k in range(32)]
    coque(fer, [au_sol(p + P.n * (s * e * K["voile"]) for p in voile) for s in (-1, 1)], "fer")
    for k in range(K["rais"]):
        t = tourne_ + 360 * k / K["rais"]
        d, w = lieu(P, 1.0, t) - P.c, lieu(P, 1.0, t + 90) - P.c
        fin = R * K["jante"] * 1.02
        if d.z < 0:
            fin = min(fin, c.z / -d.z - 0.05)
        geometrie.barre(bronze, [(P.c + d * (rm * 0.8), R * K["rai"][0], e * 0.8, e * 0.1), (P.c + d * fin, R * K["rai"][1], e * 0.8, e * 0.1)], w, P.n, "bronze")
    for k in range(K["rivets"]):
        t = 360 * (k + 0.5) / K["rivets"]
        p = lieu(P, R * (r0 + r1) / 2, t, e * (1 + saillie))
        if p.z > 0.1:
            clou(bronze, p, P.n, (1.0, 0.7), R * K["rivet"], "bronze")
    tournee(bronze, P.c - P.n * (long / 2), P.c + P.n * (long / 2), P.u, P.v, rm, K["profil"], 20, "bronze")
    arbre = G.primitives[K["arbre"]]
    ca, ra, la = rond_couche(arbre)
    tournee(fer, ca - P.n * (la / 2), ca + P.n * (la / 2), P.u, P.v, ra, K["fusee"], 12, "fer")
    for rang in K["pierres"]:
        pierre(pieces["pierre"], G.primitives[rang], D["PIERRE"], a)


def rond_couche(primitive):
    """Le centre, l'apothème et la longueur du cylindre `primitive` d'axe horizontal de la recette."""
    centre, _, longueur = rond(primitive)
    return centre, geometrie.apotheme(primitive), longueur


BATIR = {"cadran-d-horloge": cadran, "engrenage-geant": engrenage}


def construire(D, id_):
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), BATIR[id_])


def elements(D):
    return geometrie.elements(D, DECORS, construire)
