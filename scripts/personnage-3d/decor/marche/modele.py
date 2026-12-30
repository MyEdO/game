"""Les places de marché (#7264) : un GLB par décor de `MATERIAUX`, bâti dans l'enveloppe convexe des primitives de sa
recette (`gabarit.py`), dont il lit les cotes (`geometrie.pave`, `geometrie.rampant`). Chaque pièce est une coque close,
chaque matériau un nœud à son nom. L'aléa est semé des codes de caractères de l'id du décor : deux constructions rendent les
mêmes octets."""
import math

from mathutils import Vector

import geometrie
from gestes import chou
from geometrie import (COTES, FRONT, HAUT, MAT, POTEAU, X, Y, autour, bordage, coque, decoupee, fil, pave, piece, planche, profilee, rampant,
                       rond, sous_le_rampant, tour, tournee)


def boule(m, c, r, profil, mat, cotes, a):
    """Un fruit de rayon `r` autour de `c`, tourné et aplati d'un rien au hasard."""
    haut = HAUT * (r * a.uniform(0.86, 1.0))
    t = a.uniform(0, math.pi)
    tournee(m, c - haut, c + haut, autour(X, Y, t), autour(X, Y, t + math.pi / 2), r, profil, cotes, mat)


def jambon(pieces, jarret, sens, large, long, rayon, J, a):
    """Un jambon fumé d'après `J`, du `jarret` à sa coupe le long de `sens`, sa largeur sur `large` : sa couenne bosselée, l'os qui
    sort du jarret, la coupe et son lard, un lien."""
    plat = sens.cross(large)
    bosse = [a.uniform(0.94, 1.04) for _ in range(J["cotes"])]
    pose = lambda t, part, ventre: [jarret + sens * (long * t) + large * (rayon * (ventre + part * b * math.cos(s))) + plat * (rayon * J["epais"] * part * b * math.sin(s))
                                    for b, s in ((b, 2 * math.pi * j / J["cotes"]) for j, b in enumerate(bosse))]
    coque(pieces["jambon"], [pose(*rang) for rang in J["profil"]], "jambon")
    fin, part, ventre = J["profil"][-1]
    for mat, retrait, saillie in J["coupe"]:
        coque(pieces[mat], [pose(fin - 0.02, part * retrait, ventre), pose(fin + saillie, part * retrait, ventre)], mat)
    os, gros = jarret - sens * (long * 0.07), rayon * J["os"]
    tournee(pieces["os"], jarret + sens * (long * 0.05), os, large, plat, gros, ((0.0, 0.9), (0.55, 0.8), (0.8, 1.25), (1.0, 0.8)), 9, "os")
    noeud, serre = jarret + sens * (long * 0.07), J["profil"][1][1]
    tournee(pieces["corde"], noeud, noeud + sens * 0.018, large, plat, rayon * serre * 1.12, ((0.0, 0.85), (0.5, 1.0), (1.0, 0.85)), 10, "corde")


def toile(pieces, primitive, lambrequin, les, T):
    """La toile à `les` lés de deux couleurs du rampant `primitive`, sa retombée à festons haute de la boîte `lambrequin`,
    d'après `TOILE`. Rend le rampant."""
    pente = rampant(primitive)
    descend, crete, egout, _, large = pente
    travers = descend.cross(HAUT)
    n = travers.cross((egout - crete).normalized())
    tombee, le = pave(lambrequin)[1][2], large / les
    bas = egout - descend * (T["epais"] + T["bombe"] + 0.004)

    for k in range(les):
        def rang(p, vers, bombe, chute):
            pts = []
            for j in range(T["pas"] + 1):
                u = j / T["pas"]
                arc = math.sin(math.pi * u)
                pts.append(p + travers * (large * -0.5 + le * (k + u)) + vers * (bombe * arc) - HAUT * (chute * (1 - T["feston"] * (1 - arc))))
            return [q + vers * (T["epais"] / 2) for q in pts] + [q - vers * (T["epais"] / 2) for q in reversed(pts)]
        rangs = [rang(crete.lerp(bas, t) - n * (T["epais"] + T["bombe"]) - HAUT * (T["fleche"] * math.sin(math.pi * t)), n, T["bombe"], 0.0) for t in T["pente"]]
        rangs += [rang(bas - HAUT * (T["epais"] + T["bombe"]), descend, T["bombe"] / 2, tombee * t) for t in T["lambrequin"]]
        nom = "rayure" if k % 2 == 0 else "fond"
        coque(pieces[nom], rangs, nom)
    return pente


def cageot(bois, c, lx, ly, K):
    """Un cageot de côtés `lx`, `ly` posé en `c`, penché vers le front. Rend son repère et le centre de son fond."""
    t = math.radians(K["pente"])
    sens, n = FRONT * math.cos(t) - HAUT * math.sin(t), HAUT * math.cos(t) + FRONT * math.sin(t)
    fond = c + HAUT * (ly / 2 * math.sin(t) + K["ais"])
    e = K["ais"] / 2
    planche(bois, fond - X * (lx / 2), fond + X * (lx / 2), sens, n, ly / 2, e, 0.002)
    for cote in COTES:
        q = fond + sens * (cote * (ly / 2 - e)) + n * (K["haut"] / 2)
        planche(bois, q - X * (lx / 2), q + X * (lx / 2), n, sens, K["haut"] / 2, e, 0.002)
        q = fond + X * (cote * (lx / 2 - e)) + n * (K["haut"] / 2)
        planche(bois, q - sens * (ly / 2 - 2 * e), q + sens * (ly / 2 - 2 * e), n, X, K["haut"] / 2, e, 0.002)
    return fond, sens, n


def garnir(D, pieces, fond, u, v, n, lx, ly, sol, r, mat, a):
    """Des denrées `mat` de rayon `r` dans le rectangle `lx`, `ly` autour de `fond`, à la hauteur `sol` : une couche, puis un tas
    plus serré par-dessus, qui cache le cœur de la première, laissé vide."""
    for couche, serre in ((0, 1.0), (1, 0.72)):
        nx, ny = max(1, int(lx * serre / (2.05 * r))), max(1, int(ly * serre / (2.05 * r)))
        for i in range(nx):
            for j in range(ny):
                if couche == 0 and 2 <= i < nx - 2 and 2 <= j < ny - 2:
                    continue
                p = fond + u * (lx * serre * ((i + 0.5) / nx - 0.5) + a.uniform(-0.12, 0.12) * r) + v * (ly * serre * ((j + 0.5) / ny - 0.5) + a.uniform(-0.12, 0.12) * r)
                c, rayon = p + n * (sol + r * (1 + 1.3 * couche)), r * a.uniform(0.92, 1.04)
                if mat == "chou":
                    chou(pieces, a, c, rayon * 0.9, a.uniform(0.0, 0.6), 4)
                else:
                    boule(pieces[mat], c, rayon, D["BOULE"], mat, 6, a)


def pose(x, y, h):
    """Le point `x`, `y` de la recette, y vers le front, à la hauteur `h`."""
    return X * x + FRONT * y + HAUT * h


def denrees(D, E, pieces, a, dessus):
    """Les denrées de la fiche `E`, celles du comptoir à la hauteur `dessus`."""
    bois, K = pieces[MAT], D["CAGEOT"]
    for x, y, large, long, mat, r in E.get("cageots", ()):
        fond, v, n = cageot(bois, pose(x, y, dessus), large, long, K)
        garnir(D, pieces, fond, X, v, n, large - 0.04, long - 0.05, K["ais"] / 2, r, mat, a)
    for x, y, sol, r, haut, mat, fruit in E.get("paniers", ()):
        pied = pose(x, y, sol)
        tour(pieces["osier"], [(pied.z + haut * h, r * part) for h, part in D["PANIER"]], "z", (pied.x, pied.y, 0), 16, "osier")
        cote = r * 1.36
        garnir(D, pieces, pied + HAUT * (haut * 0.74), X, Y, HAUT, cote, cote, 0.0, fruit, mat, a)
    for x, y, pose_dessus, forme, r, haut, mat in E.get("pots", ()):
        q = pose(x + a.uniform(-0.03, 0.03), y, dessus if pose_dessus else 0.0)
        tour(pieces[mat], [(q.z + haut * h, r * part) for h, part in D["POTS"][forme]], "z", (q.x, q.y, 0), 14, mat)
        if not pose_dessus:
            continue
        for _ in range(3):
            v = autour(X, Y, a.uniform(0, math.pi)) * 0.11
            p = q + autour(X, Y, a.uniform(0, 6.28)) * (r * 0.8) + HAUT * 0.006
            geometrie.poutre(pieces["paille"], p - v, p + v, 0.008, 0.006, HAUT, "paille")
    for x, y, r, haut, nombre in E.get("meules", ()):
        for rang in range(nombre):
            q = pose(x + a.uniform(-0.01, 0.01), y, dessus + haut * rang)
            tournee(pieces["fromage"], q, q + HAUT * haut, X, Y, r * (1 - 0.05 * rang), ((0.0, 0.9), (0.14, 1.0), (0.86, 1.0), (1.0, 0.9)), 20, "fromage")
    for x, y in E.get("pains", ()):
        q = pose(x, y, dessus + 0.062)
        tournee(pieces["pain"], q - Y * 0.24, q + Y * 0.24, X, HAUT, 0.07, D["PAIN"], 10, "pain")


def etal(D, G, pieces, a):
    """Un étal d'après sa fiche d'`ETALS`."""
    E, T, C, bois = D["ETALS"][G.id], D["TOILE"], D["CHARPENTE"], pieces[MAT]
    P = G.primitives
    c, (lx, ly, lz) = pave(P[E["plateau"]])
    dessus = c.z + lz / 2
    bordage(bois, c, X, Y, lx, ly, lz, D["COMPTOIR"]["madriers"], D, a)
    k, (kx, ky, kz) = pave(P[E["coffre"]])
    e = D["COMPTOIR"]["epais"]
    bordage(bois, k + FRONT * (ky / 2 - e / 2), X, HAUT, kx, kz, e, D["COMPTOIR"]["panneau"], D, a)
    for cote in COTES:
        bordage(bois, k + X * (cote * (kx / 2 - e / 2)), Y, HAUT, ky - 2 * e, kz, e, D["COMPTOIR"]["panneau"], D, a)

    pentes = [toile(pieces, P[pan], P[bord], E["les"], T) for pan, bord in E["versants"]]
    demi, (du, dv) = C["poteau"], C["sabliere"]
    sous = T["sous"] + T["bombe"] + T["epais"] + T["fleche"]
    tetes = []
    for rang in E["poteaux"]:
        p, (_, _, haut) = pave(P[rang])
        pente = next(q for q in pentes if q[0].dot(p - q[1]) > 0)
        tete = sous_le_rampant(pente, p, sous)
        profilee(bois, Vector((p.x, p.y, 0)), tete, (demi, demi), POTEAU)
        tetes.append((pente, tete))
    faite = pentes[0][1] - HAUT * (T["sous"] + T["bombe"] * 2 + T["epais"] + dv)
    planche(bois, faite - X * (pentes[0][4] * 0.485), faite + X * (pentes[0][4] * 0.485), Y, HAUT, du, dv, 0.006)
    sablieres = []
    for pente in pentes:
        g, d = sorted((t for q, t in tetes if q is pente), key=lambda t: t.x)
        g, d = g - HAUT * dv, d - HAUT * dv
        planche(bois, g - X * 0.12, d + X * 0.12, Y, HAUT, du, dv, 0.006)
        for q in (g, d):
            planche(bois, Vector((q.x, faite.y, faite.z - dv)), q + HAUT * (dv * 0.6), X, Y, du * 0.8, du * 0.8, 0.005)
        sablieres.append((g, d))
    for rang in E.get("mats", ()):
        p, (_, _, haut) = pave(P[rang])
        profilee(bois, Vector((p.x, p.y, 0)), Vector((p.x, p.y, haut - E["boule"] * 1.6)), (demi, demi), POTEAU)
        boule(pieces["laiton"], Vector((p.x, p.y, haut - E["boule"])), E["boule"], D["BOULE"], "laiton", 12, a)

    denrees(D, E, pieces, a, dessus)
    for x, mats in E.get("rouleaux", ()):
        r, long = 0.075, ly * 0.88
        for rang, mat in enumerate(mats):
            ligne = 0 if rang < 3 else 1 if rang < 5 else 2
            i = rang - (0, 3, 5)[ligne]
            axe = pose(x + (i - (2 - ligne) / 2) * 2.02 * r + 0.15, 0, dessus + r + ligne * r * 1.75) + Y * c.y
            demi_l = Y * (long / 2 * a.uniform(0.88, 1.0))
            tournee(pieces[mat], axe - demi_l, axe + demi_l, X, HAUT, r, D["ROULEAU"], 14, mat)
            tournee(bois, axe - demi_l * 1.06, axe + demi_l * 1.06, X, HAUT, 0.014, geometrie.CYLINDRE, 6)
    for x, y, mats in E.get("piles", ()):
        for rang, mat in enumerate(mats):
            q = pose(x + a.uniform(-0.015, 0.015), y, dessus + 0.03 + 0.055 * rang)
            planche(pieces[mat], q - X * 0.22, q + X * 0.22, Y, HAUT, 0.27, 0.026, 0.012, mat)
    g, d = sablieres[1]
    for x, mat in E.get("tentures", ()):
        V = D["TENTURE"]
        tete = Vector((x, g.y, g.z - dv))
        coque(pieces[mat], [geometrie.onde(tete - HAUT * (V["haut"] * t) + FRONT * 0.05, X, FRONT, V["large"] / 2, 0.01, 0.008 + 0.022 * t, V["plis"], 0.4, 6, 1, Vector())
                            for t in (0.0, 0.4, 0.75, 1.0)], mat)
    g, d = sablieres[0]
    for x in E.get("jambons", ()):
        corde, haut = 0.1, 0.42
        q = Vector((x, d.y, g.z - dv - corde))
        fil(pieces["corde"], q, q + HAUT * (corde + 0.02), 0.006, 5, "corde")
        jambon(pieces, q, -HAUT, autour(X, Y, a.uniform(-0.5, 0.5)), haut, 0.115, D["JAMBON"], a)
    H = D["CHAPELET"]
    for x0, x1 in E.get("chapelets", ()):
        nombre = round((x1 - x0) / H["maillon"]) + 2
        points = [Vector((x0 + (x1 - x0) * t, sablieres[1][0].y, g.z + 0.1 - H["creux"] * 2 * math.sin(math.pi * t))) for t in (i / nombre for i in range(nombre + 1))]
        for p, q in zip(points, points[1:]):
            axe = (q - p).normalized()
            tournee(pieces["saucisse"], p, q, *geometrie.normales(axe), H["rayon"], ((0.0, 0.25), (0.12, 0.85), (0.5, 1.0), (0.88, 0.85), (1.0, 0.25)), 7, "saucisse")
    for x, y, r in E.get("pieces", ()):
        sens = autour(X, FRONT, a.uniform(-0.5, 0.5)) * a.choice(COTES)
        jambon(pieces, pose(x, y, dessus + r * 0.55) - sens * (r * 1.4), sens, sens.cross(HAUT), r * 2.8, r * 0.8, D["JAMBON"], a)
    if "billot" in E:
        x, y, r, haut = E["billot"]
        q = pose(x, y, dessus)
        tournee(bois, q, q + HAUT * haut, X, Y, r, ((0.0, 0.94), (0.1, 1.0), (0.94, 1.0), (1.0, 0.95)), 18)
        lame = q + HAUT * (haut + 0.05)
        planche(pieces["fer"], lame - X * 0.11, lame + X * 0.09, HAUT, Y, 0.05, 0.004, 0.002, "fer")
        planche(bois, lame + X * 0.09 + HAUT * 0.03, lame + X * 0.23 + HAUT * 0.05, HAUT, Y, 0.013, 0.011, 0.003)


def nappe(D, G, pieces, a):
    """La table nappée d'après `NAPPE` : quatre pieds, la nappe à plat puis tombant en plis de ses quatre bords, ses denrées."""
    N, bois = D["NAPPE"], pieces[MAT]
    k, (kx, ky, kz) = pave(G.primitives[N["table"]])
    c, (lx, ly, lz) = pave(G.primitives[N["plateau"]])
    dessus, e = c.z + lz / 2, N["epais"]
    demi = D["CHARPENTE"]["poteau"]
    for sx in COTES:
        for sy in COTES:
            p = Vector((k.x + sx * (kx / 2 - demi), k.y + sy * (ky / 2 - demi), 0))
            profilee(bois, p, p + HAUT * (dessus - e * 2), (demi, demi), POTEAU)
    planche(bois, k - X * (kx / 2) + HAUT * (kz / 2 - 0.03), k + X * (kx / 2) + HAUT * (kz / 2 - 0.03), Y, HAUT, ky / 2, 0.02, 0.004)
    creux, pas = N["creux"], N["pas"]
    tours = []
    for t in (0.0, 0.12, 0.45, 1.0):
        rang = []
        for axe, dehors, large, fond, plis in ((X, -Y, lx, ly, N["plis"][0]), (Y, X, ly, lx, N["plis"][1]), (-X, Y, lx, ly, N["plis"][0]), (-Y, -X, ly, lx, N["plis"][1])):
            n = plis * pas
            for i in range(n):
                u = i / n
                pli = creux * (0.15 + 0.85 * t) * (0.5 - 0.5 * math.cos(2 * math.pi * plis * u)) if t else 0.0
                rang.append(Vector((c.x, c.y, 0)) + axe * ((u - 0.5) * (large - 2 * creux)) + dehors * (fond / 2 - creux + pli) + HAUT * (dessus - (dessus - N["pied"]) * t))
        tours.append(rang)
    dedans = [[Vector((c.x, c.y, p.z)) + (p - Vector((c.x, c.y, p.z))) * 0.975 for p in rang] for rang in reversed(tours[1:])]
    dessous = [Vector((c.x, c.y, dessus - e)) + (p - Vector((c.x, c.y, p.z))) * 0.975 for p in tours[0]]
    coque(pieces["nappe"], [dessous, *reversed(dedans), *reversed(tours)], "nappe")
    denrees(D, {**N, "cageots": (N["cageot"],), "paniers": ((*N["panier"][:2], dessus, *N["panier"][2:]),)}, pieces, a, dessus)


def pavillon(D, G, pieces, a):
    """Le pavillon à toile carrée d'après `PAVILLON`."""
    V, T, C, bois, P = D["PAVILLON"], D["PAVILLON"]["toile"], D["CHARPENTE"], pieces[MAT], G.primitives
    tours = ((X, FRONT), (FRONT, -X), (-X, -FRONT), (-FRONT, X))
    k, (kx, ky, kz) = pave(P[V["coffre"]])
    e = D["COMPTOIR"]["epais"]
    for (dehors, sens), (demi, long) in zip(tours, ((kx / 2, ky), (ky / 2, kx)) * 2):
        bordage(bois, k + dehors * (demi - e / 2), sens, HAUT, long - 2 * e, kz, e, D["COMPTOIR"]["panneau"], D, a)
    for rang in V["plateaux"]:
        c, (lx, ly, lz) = pave(P[rang])
        sens, travers, long, large = (X, Y, lx, ly) if lx > ly else (Y, X, ly, lx)
        bordage(bois, c, sens, travers, long, large, lz, D["COMPTOIR"]["madriers"], D, a)
    denrees(D, V, pieces, a, c.z + lz / 2)

    geometrie.pointe(pieces, [n + t * (2 * j / V["les"] - 1) for n, t in tours for j in range(V["les"])], T)
    demi, (du, dv) = C["poteau"], C["sabliere"]
    part = (V["poteaux"] - T["pointe"]) / (T["rayon"] - T["pointe"])
    tete = T["faite"] + (T["egout"] - T["faite"]) * part - T["creux"] * math.sin(math.pi * part) - T["epais"] * 2
    for n, t in tours:
        p, q = (n + t * cote for cote in (-1, 1))
        p, q = p * V["poteaux"], q * V["poteaux"]
        profilee(bois, p, p + HAUT * tete, (demi, demi), POTEAU)
        planche(bois, p + HAUT * (tete - dv), q + HAUT * (tete - dv), n, HAUT, du, dv, 0.006)
    sommet = HAUT * (T["faite"] + 0.02)
    profilee(bois, HAUT * 0, sommet, (demi, demi), POTEAU)
    boule(bois, sommet + HAUT * (V["boule"] * 0.6), V["boule"], D["BOULE"], MAT, 10, a)


def souche(D, G, pieces, a):
    """La souche géante d'après `SOUCHE`."""
    S, ecorce, coeur = D["SOUCHE"], pieces["ecorce"], pieces["coeur"]
    r, haut, n = S["rayon"], S["haut"], S["cotes"]
    nombre, pied, tete = S["contreforts"]
    phases = [a.uniform(-0.25, 0.25) for _ in range(nombre)]
    forces = [a.uniform(0.6, 1.0) for _ in range(nombre)]
    bosses = [a.uniform(-1, 1) * S["bosse"] for _ in range(n)]

    def lobe(t):
        return sum(forces[k] * max(0.0, math.cos((t - 2 * math.pi * k / nombre - phases[k] + math.pi) % (2 * math.pi) - math.pi)) ** 14 for k in range(nombre))

    def rayon(h, part, j):
        racine = lobe(2 * math.pi * j / n) * (tete + (pied - tete) * (1 - h) ** 2)
        return r * (part * 0.93 + racine + bosses[j] * (1 - h * 0.4) - (S["gercure"] if j % 3 == 0 else 0.0))
    anneaux = [[autour(X, Y, 2 * math.pi * j / n) * rayon(h, part, j) + HAUT * (haut * h + (bosses[j] * 1.2 if h > 0.9 else 0)) for j in range(n)] for h, part in S["profil"]]
    coque(ecorce, anneaux, "ecorce")
    # Le fil de l'écorce monte le long du fût : la hauteur, puis le tour.
    ecorce.uv = [[(ecorce.v[i][2] * 1.0, r * 2 * math.pi * (i % n + (n if i % n < f[0] % n else 0)) / n) for i in f] for f in ecorce.f]
    bord = [(p - HAUT * p.z).length * 0.965 for p in anneaux[-1]]
    cernes = []
    for i in range(S["cernes"] * 2, 0, -1):
        part = i / (S["cernes"] * 2)
        z = haut + 0.004 + (S["relief"] if i % 2 else 0.0) - 0.03 * (1 - part) + S["relief"]
        cernes.append([autour(X, Y, 2 * math.pi * j / n) * (bord[j] * part + (r * 0.93 * 0.96 * part - bord[j] * part) * (1 - part)) + HAUT * z for j in range(n)])
    bas = [p - HAUT * 0.05 for p in cernes[0]]
    coque(coeur, [bas, *cernes], "coeur", HAUT * (haut - 0.03))
    angle, dx, dy, h = S["marche"]
    v = autour(FRONT, X, math.radians(angle))
    u = v.cross(HAUT)
    c = v * (r * 1.16)
    planche(coeur, c, c + HAUT * h, u, v, dx, dy, 0.03, "coeur")


def banniere(D, G, pieces, a):
    """La bannière noire à couronne de laurier d'après `BANNIERE`."""
    B, bois, P = D["BANNIERE"], pieces[MAT], G.primitives
    c, r, haut = rond(P[0])
    tournee(pieces["pierre"], c - HAUT * (haut / 2), c + HAUT * (haut / 2), X, Y, r, ((0.0, 1.0), (0.7, 1.0), (1.0, 0.8)), 16, "pierre")
    m, rm, hm = rond(P[1])
    tournee(bois, m - HAUT * (hm / 2), m + HAUT * (hm / 2), X, Y, rm, ((0.0, 1.0), (1.0, 0.8)), 8)
    piece(bois, P[2], 0.008)
    d, (_, epais, dh) = pave(P[B["drap"]])
    tete = d + HAUT * (dh / 2)
    n = 6 * B["plis"] * 2
    face = []

    def rang(t):
        pts = []
        for j in range(n + 1):
            u = j / n
            queue = B["queue"] * (1 - abs(2 * u - 1)) * max(0.0, (t - 0.6) / 0.4)
            pts.append(Vector((d.x + B["large"] * (u - 0.5), d.y + math.sin(2 * math.pi * B["plis"] * u + 0.6) * B["creux"] * (0.25 + 0.75 * t), tete.z - B["haut"] * t + queue)))
        return pts
    for t in (0.0, 0.3, 0.6, 0.8, 1.0):
        pts = rang(t)
        face.append([p + FRONT * 0.006 for p in pts] + [p - FRONT * 0.006 for p in reversed(pts)])
    coque(pieces["drap"], face, "drap")
    rayon, nombre = B["couronne"]
    long, large = B["feuille"]
    for vers in (FRONT, -FRONT):
        o = Vector((d.x, d.y, tete.z - B["sous"])) + vers * (B["creux"] + 0.012)
        for k in range(nombre):
            t = -math.pi / 2 + math.pi * 2 * (k + 0.5) / nombre
            sens = 1 if math.cos(t) >= 0 else -1
            for ecart in (-1, 1):
                q = o + autour(X, HAUT, t) * rayon
                axe = autour(X, HAUT, t + sens * (math.pi / 2) - sens * ecart * 0.5)
                lat = axe.cross(vers)
                decoupee(pieces["or"], [q, q + axe * long * 0.45 + lat * large, q + axe * long, q + axe * long * 0.45 - lat * large], vers, (0.0, 0.008), 0.003, "or")


def construire(D, id_):
    batir = {"etal-nappe": nappe, "etal-pavillon": pavillon, "souche-geante": souche, "banniere-au-laurier": banniere}.get(id_, etal)
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), batir)


def elements(D):
    return geometrie.elements(D, D["MATERIAUX"], construire)
