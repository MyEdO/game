"""Les tapis d'Ubersreik (#7264) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque
close (`geometrie.par_noeuds`), par les gestes de `gestes.py`. Un tapis noué superpose ses couleurs comme des velours de
hauteurs voisines ; un tapis tissé, une natte et une peau suivent une même ondulation du sol."""
import math

import geometrie
from geometrie import coque
from gestes import Gestes, P

TOUR = 2 * math.pi
HAUT = (0, 0, 1)


def velours(g, mat, pts, z, e=.0025):
    """Une plage de couleur nouée de contour `pts`, son dessus à la hauteur `z`."""
    if sum(a * d - c * b for (a, b), (c, d) in zip(pts, pts[1:] + pts[:1])) > 0:
        pts = pts[::-1]
    n = len(pts)
    g.m[mat].ajouter([tuple(P(x, f, h)) for h in (z, z - e) for x, f in pts], [list(range(n)), [n + k for k in range(n)][::-1]] + [[k, n + k, n + (k + 1) % n, (k + 1) % n] for k in range(n)], mat)


def cadre(g, mat, lx, lf, large, z):
    """Un galon large de `large`, au bord d'un rectangle de `lx` par `lf`."""
    for s in (-1, 1):
        velours(g, mat, [(-lx / 2, s * lf / 2), (lx / 2, s * lf / 2), (lx / 2, s * (lf / 2 - large)), (-lx / 2, s * (lf / 2 - large))], z)
        velours(g, mat, [(s * lx / 2, -lf / 2 + large), (s * lx / 2, lf / 2 - large), (s * (lx / 2 - large), lf / 2 - large), (s * (lx / 2 - large), -lf / 2 + large)], z)


def franges(g, mat, lx, lf, long, n):
    """Des franges nouées aux deux bouts, un peu emmêlées."""
    for s in (-1, 1):
        for k in range(n):
            f = lf * ((k + .5) / n - .5); d = g.a.uniform(-.012, .012); e = lf / n * .34
            velours(g, mat, [(s * (lx / 2 - .012), f - e), (s * (lx / 2 + long * g.a.uniform(.8, 1)), f + d - e * .5), (s * (lx / 2 + long * g.a.uniform(.8, 1)), f + d + e * .5), (s * (lx / 2 - .012), f + e)], .006, .004)


def fleur(g, x, f, r, z, coeur, petale, n=8):
    """Une rosace nouée : ses pétales, puis son cœur."""
    velours(g, petale, [(x + r * (1 if k % 2 else .62) * math.cos(TOUR * k / (2 * n)), f + r * (1 if k % 2 else .62) * math.sin(TOUR * k / (2 * n))) for k in range(2 * n)], z)
    velours(g, coeur, [(x + r * .36 * math.cos(TOUR * k / 6), f + r * .36 * math.sin(TOUR * k / 6)) for k in range(6)], z + .0012)


def lobes(cx, cf, a, b, n, creux, pas=5, debut=0., tour=TOUR):
    """Le contour d'un médaillon à `n` lobes, de demi-axes `a` et `b`, entre deux angles."""
    m = round(n * pas * tour / TOUR)
    return [(cx + a * q * math.cos(t), cf + b * q * math.sin(t)) for q, t in ((1 - creux * (1 - abs(math.sin(n * t / 2)) ** .6), t) for t in (debut + tour * k / m for k in range(m + (tour < TOUR))))]


def rinceau(g, mat, pts, z, e):
    """Une tige nouée, large de `e`, le long de `pts`."""
    bords = []
    for k, (x, f) in enumerate(pts):
        (a, b), (c, d) = pts[max(0, k - 1)], pts[min(len(pts) - 1, k + 1)]
        l = math.dist((a, b), (c, d)); bords.append((x, f, (d - b) / l * e / 2, (a - c) / l * e / 2))
    velours(g, mat, [(x + u, f + v) for x, f, u, v in bords] + [(x - u, f - v) for x, f, u, v in bords[::-1]], z)


def bordure(g, lx, lf, retrait, z, coeur, petale, r, pas):
    """La ronde des rosaces d'une bordure, une à chaque coin."""
    x, f = lx / 2 - retrait, lf / 2 - retrait
    nx, nf = round(2 * x / pas), round(2 * f / pas)
    for k in range(nx + 1):
        for s in (-1, 1):
            fleur(g, -x + 2 * x * k / nx, s * f, r * (1 if k % 2 == 0 else .7), z, coeur, petale, 6)
    for k in range(1, nf):
        for s in (-1, 1):
            fleur(g, s * x, -f + 2 * f * k / nf, r * (1 if k % 2 == 0 else .7), z, coeur, petale, 6)


def tapis_d_arabie(g):
    """Le grand tapis à médaillon : seize lobes, deux pendants, des écoinçons, des rinceaux fleuris et une large bordure à rosaces."""
    lx, lf = 2.86, 1.96
    g.b("velours", 0, 0, 0, lx, lf, .009)
    franges(g, "ecru", lx, lf, .066, 40)
    cadre(g, "ocre", lx - .08, lf - .08, .018, .0105); cadre(g, "nuit", lx - .13, lf - .13, .23, .0105); cadre(g, "ecru", lx - .59, lf - .59, .02, .0105); cadre(g, "canard", lx - .63, lf - .63, .032, .0105); cadre(g, "ocre", lx - .7, lf - .7, .012, .0105)
    bordure(g, lx, lf, .18, .0122, "velours", "ocre", .068, .2)
    champ = (lx / 2 - .37, lf / 2 - .37)
    for sx in (-1, 1):
        for sf in (-1, 1):
            c = (sx * champ[0], sf * champ[1])
            debut = {(1, 1): math.pi, (-1, 1): 1.5 * math.pi, (-1, -1): 0., (1, -1): .5 * math.pi}[sx, sf]
            for k, mat, z in ((1, "ocre", .0118), (.94, "nuit", .013), (.56, "canard", .0142), (.34, "ecru", .0154)):
                velours(g, mat, [c] + lobes(*c, .42 * k, .34 * k, 12, .13, 4, debut, math.pi / 2), z)
    for k, mat, z in ((1, "ocre", .012), (.955, "nuit", .0132), (.7, "ocre", .0144), (.665, "canard", .0154), (.42, "ecru", .0166), (.375, "velours", .0178)):
        velours(g, mat, lobes(0, 0, .56 * k, .43 * k, 16, .12, 4), z)
    fleur(g, 0, 0, .1, .019, "nuit", "ocre", 8)
    for k in range(8):
        a = TOUR * (k + .5) / 8
        fleur(g, .47 * math.cos(a), .355 * math.sin(a), .036, .0144, "velours", "ecru", 5)
    for s in (-1, 1):  # les pendants, sur le grand axe
        pendant = lambda k: [(s * (.58 + k * u), k * v) for u, v in ((0, 0), (.1, .06), (.16, .13), (.24, .07), (.34, 0), (.24, -.07), (.16, -.13), (.1, -.06))]
        velours(g, "ocre", pendant(1), .012); velours(g, "nuit", [(x + s * .02, f * .8) for x, f in pendant(.86)], .0132); fleur(g, s * .76, 0, .045, .0144, "velours", "ecru", 5)
        for d in (-1, 1):  # les rinceaux du champ
            q = [(s * (.12 + .11 * k), d * (.46 + .055 * math.sin(k * 1.25 + .4) - .012 * k)) for k in range(8)]
            rinceau(g, "canard", q, .0112, .011)
            for k, (x, f) in enumerate(q[1:-1]):
                fleur(g, x, f + d * (.032 if k % 2 else -.03), .03, .0124, "nuit" if k % 2 else "ocre", "ecru", 5)


def tapis_aux_etoiles(g):
    """Un tapis de steppe : trois rangs d'étoiles à huit pointes dans leurs octogones, sur fond bleu nuit, et sa bordure de créneaux."""
    lx, lf = 2.46, 1.66
    g.b("nuit", 0, 0, 0, lx, lf, .009)
    franges(g, "ecru", lx, lf, .066, 34)
    cadre(g, "velours", lx - .06, lf - .06, .17, .0105); cadre(g, "ecru", lx - .42, lf - .42, .018, .0105); cadre(g, "ocre", lx - .06, lf - .06, .014, .0118)
    x, f = lx / 2 - .12, lf / 2 - .12
    for axe, demi, autre, n in (("x", x, f, 19), ("f", f, x, 11)):  # les créneaux de la bordure
        for k in range(n):
            long = demi - .08; t = -long + 2 * long * (k + .5) / n; e = long / n * .92
            for s in (-1, 1):
                c = [(t - e, s * autre - .04), (t + e, s * autre - .04), (t, s * autre + .045)] if k % 2 else [(t - e, s * autre + .045), (t, s * autre - .04), (t + e, s * autre + .045)]
                velours(g, "ocre" if k % 2 else "ecru", c if axe == "x" else [(b, a) for a, b in c], .012)
    def octogone(cx, cf, r):
        return [(cx + r * math.cos(TOUR * (k + .5) / 8), cf + r * math.sin(TOUR * (k + .5) / 8)) for k in range(8)]
    def etoile(cx, cf, r, creux=.62, n=8):
        return [(cx + r * (creux if k % 2 else 1) * math.cos(TOUR * k / (2 * n)), cf + r * (creux if k % 2 else 1) * math.sin(TOUR * k / (2 * n))) for k in range(2 * n)]
    for sx in (-1, 1):
        for sf in (-1, 1):
            fleur(g, sx * x, sf * f, .055, .012, "nuit", "ocre", 4)
    px, pf = .39, .375
    for i in range(-2, 3):
        for j in range(-1, 2):
            c, d = i * px, j * pf; pair = (i + j) % 2 == 0
            velours(g, "ocre", octogone(c, d, .19), .0112); velours(g, "velours" if pair else "canard", octogone(c, d, .172), .0124)
            velours(g, "ecru", etoile(c, d, .15), .0136); velours(g, "nuit" if pair else "velours", etoile(c, d, .1), .0148)
            fleur(g, c, d, .046, .016, "velours" if pair else "nuit", "ocre", 4)
    for i in range(-3, 3):
        for j in range(-2, 2):
            c, d = (i + .5) * px, (j + .5) * pf
            if abs(c) < lx / 2 - .26 and abs(d) < lf / 2 - .26:
                velours(g, "velours", [(c - .062, d), (c, d - .062), (c + .062, d), (c, d + .062)], .0112); velours(g, "ecru", [(c - .028, d), (c, d - .028), (c + .028, d), (c, d + .028)], .0124)


def troncon(g, mat, sections, n, axe="f"):
    """Une pièce pleine le long de l'axe `axe`, par ses sections (abscisse, milieu en travers, hauteur, demi-largeur, demi-hauteur)."""
    rang = lambda t, c, z, a, b: [(c + a * math.cos(TOUR * k / n), t, z + b * math.sin(TOUR * k / n)) for k in range(n)]
    coque(g.m[mat], [[P(x, f, z) if axe == "f" else P(f, x, z) for x, f, z in rang(*q)] for q in sections], mat)


def onde(x, f):
    """Ce que le sol et les pas font onduler d'une étoffe posée."""
    return .0135 + .0045 * math.sin(3.1 * x + 1.7 * f) + .003 * math.sin(7.3 * x - 2.2 * f)


def le_long(g, mat, x0, x1, f0, f1, z=0., e=.005, n=8, k=2):
    """Une bande tissée qui suit l'`onde`."""
    g.nappe(mat, [[(x0 + (x1 - x0) * i / k, f0 + (f1 - f0) * j / n, z + onde(x0 + (x1 - x0) * i / k, f0 + (f1 - f0) * j / n)) for i in range(k + 1)] for j in range(n + 1)][::-1], (0, 0, -e))


def tapis_raye(g):
    """Un tapis de laine tissé à la maison : ses rayures inégales, deux bandes de losanges et ses nœuds aux deux bouts."""
    bandes = (("brique", .16), ("ecru", .03), ("canard", .1), ("ocre", .04), ("laine", .13), ("ecru", .03), ("brique", .2), ("ecru", .03), ("laine", .13), ("ocre", .04), ("canard", .1), ("ecru", .03), ("brique", .2),
              ("ocre", .04), ("laine", .13), ("ecru", .03), ("canard", .13), ("ocre", .04), ("brique", .16))
    large = sum(l for _, l in bandes); x = -large / 2; lf = 1.22
    for rang, (mat, l) in enumerate(bandes):
        le_long(g, mat, x, x + l, -lf / 2, lf / 2)
        if mat == "brique":
            for k in range(7):
                c, d = x + l / 2, lf * ((k + .5) / 7 - .5)
                for r, m, h in ((.44, "ecru", .003), (.24, "canard", .0045)):
                    q = [(c - l * r, d), (c, d - .07 * r / .44), (c + l * r, d), (c, d + .07 * r / .44)]
                    g.plaque(m, [(a, b, onde(a, b) - .001) for a, b in q], HAUT, h, .0006)
        x += l
    for s in (-1, 1):
        for k in range(24):
            f = lf * ((k + .5) / 24 - .5); u = s * large / 2; z = onde(u, f)
            g.fil("ecru", (u - s * .01, f, z - .002), (u + s * .022, f, .008), .0055, 4); g.fil("ecru", (u + s * .02, f, .008), (u + s * g.a.uniform(.055, .075), f + g.a.uniform(-.014, .014), .0045), .004, 3)


def chemin_de_couloir(g):
    """Le chemin d'un long couloir : fond rouge, double galon, une file de losanges et de rosaces."""
    lx, lf = 3.66, .86
    g.b("velours", 0, 0, 0, lx, lf, .009)
    franges(g, "ecru", lx, lf, .06, 20)
    cadre(g, "ocre", lx - .04, lf - .04, .02, .0105); cadre(g, "nuit", lx - .1, lf - .1, .09, .0105); cadre(g, "ecru", lx - .3, lf - .3, .014, .0105)
    n = 9
    for k in range(n):
        x = (lx - .62) * (k / (n - 1) - .5); a, b = .17, .2
        if k % 2 == 0:
            for q, mat, z in ((1, "ocre", .0112), (.86, "nuit", .0124), (.5, "ecru", .0136), (.32, "velours", .0148)):
                velours(g, mat, [(x - a * q, 0), (x, -b * q), (x + a * q, 0), (x, b * q)], z)
        else:
            fleur(g, x, 0, .1, .0112, "nuit", "ocre", 8)
            for s in (-1, 1):
                fleur(g, x, s * .19, .038, .0112, "nuit", "ecru", 5)
    for k in range(37):
        for s in (-1, 1):
            x = (lx - .24) * (k / 36 - .5); c = .022
            velours(g, "ecru" if k % 2 else "ocre", [(x - c, s * .335), (x, s * .335 - c), (x + c, s * .335), (x, s * .335 + c)], .0122)


def natte_de_jonc(g):
    """Une natte de jonc tressé : trois brins couchés, trois brins debout, en damier, son bord cousu de corde de jute."""
    n, k, c = 11, 7, .155; lx, lf = n * c, k * c
    g.b("jute", 0, 0, 0, lx, lf, .006)
    for i in range(n):
        for j in range(k):
            x, f = (i - (n - 1) / 2) * c, (j - (k - 1) / 2) * c
            for t in (-1, 0, 1):
                d = t * c * .32 + g.a.uniform(-.003, .003); l = c * .56; z = .009 + .002 * g.a.random(); r = c * .165
                a, b = ((x - l, f + d), (x + l, f + d)) if (i + j) % 2 else ((x + d, f - l), (x + d, f + l))
                debout = (i + j) % 2 == 0; milieu, u, v = (x + d, a[1], b[1]) if debout else (f + d, a[0], b[0])
                troncon(g, "ble", [(u, milieu, .008, r * .8, .004), ((u + v) / 2, milieu, z + .005, r, .006), (v, milieu, .008, r * .8, .004)], 4, "f" if debout else "x")
    bord = [(-lx / 2, -lf / 2), (lx / 2, -lf / 2), (lx / 2, lf / 2), (-lx / 2, lf / 2)]
    for (a, b), (d, e) in zip(bord, bord[1:] + bord[:1]):
        m = 7
        g.tube("jute", [(a + (d - a) * q / m, b + (e - b) * q / m, .013 + .003 * math.sin(q * 2.1)) for q in range(m + 1)], .012, 5)
        p = round(math.dist((a, b), (d, e)) / .16)
        for q in range(p):
            u, v = a + (d - a) * (q + .5) / p, b + (e - b) * (q + .5) / p
            g.tore("jute", "x" if a != d else "f", u, v, .015, .013, .004, (6, 3))


def peau_d_ours(g):
    """La peau d'un ours, pattes étalées, la tête gardée : ses oreilles, ses crocs, ses griffes, le poil en mèches au bord."""
    droite = g.D["PEAU"]; brut = [(x, f) for x, f in droite] + [(-x, f) for x, f in droite[-2:0:-1]]
    tour = []
    for (a, b), (c, d) in zip(brut, brut[1:] + brut[:1]):
        l = math.dist((a, b), (c, d)); m = max(1, round(l / .034)); u, v = (b - d) / l, (c - a) / l
        for q in range(m):  # une mèche sur deux dépasse du bord
            s = g.a.uniform(.004, .03) if len(tour) % 2 else g.a.uniform(-.012, .002); t = (q + g.a.uniform(-.25, .25)) / m
            tour.append((a + (c - a) * t + u * s, b + (d - b) * t + v * s))
    n = len(tour); axe = lambda f: (0, max(-.42, min(.42, f)))
    anneaux = [(1, .003), (.965, .017), (.86, .028), (.6, .036), (.3, .042)]
    points = []
    for q, z in anneaux:
        for k, (x, f) in enumerate(tour):
            c = axe(f); points.append(P(c[0] + (x - c[0]) * q, c[1] + (f - c[1]) * q, z + (.006 * g.a.random() if q < 1 else 0)))
    dos, dessous = len(points), len(points) + n; cran = .12  # l'échine, aux mêmes points des deux flancs : la peau s'y ferme
    points += [P(0, cran * round(axe(f)[1] / cran), .046) for _, f in tour] + [P(axe(f)[0] + (x - axe(f)[0]) * .97, axe(f)[1] + (f - axe(f)[1]) * .97, .0005) for x, f in tour]
    sens = 1 if sum(a * d - c * b for (a, b), (c, d) in zip(tour, tour[1:] + tour[:1])) > 0 else -1
    faces = []
    for r in range(len(anneaux)):
        for k in range(n):
            i, j = r * n + k, r * n + (k + 1) % n
            faces.append([i, i + n, j + n, j][::sens])
    for k in range(n):
        faces.append([k, (k + 1) % n, dessous + (k + 1) % n, dessous + k][::sens])
    faces.append([dessous + k for k in range(n)][::sens])
    g.m["poil"].ajouter([tuple(p) for p in points], faces, "poil")
    # la tête, posée sur sa mâchoire
    troncon(g, "poil", [(.4, 0, .04, .21, .025), (.5, 0, .085, .185, .075), (.6, 0, .112, .165, .105), (.7, 0, .112, .14, .105), (.76, 0, .09, .095, .083), (.84, 0, .075, .075, .064), (.92, 0, .066, .06, .052), (.945, 0, .064, .035, .032)], 14)
    g.t("noir", 0, .935, .092, [(0, .026), (.018, .028), (.026, .016)], 8, "f")
    for s in (-1, 1):
        troncon(g, "poil", [(.55, s * .125, .2, .03, .03), (.562, s * .13, .208, .05, .048), (.582, s * .13, .208, .048, .045), (.59, s * .13, .206, .03, .028)], 9)
        g.t("noir", s * .068, .735, .152, [(0, .016), (.014, .011)], 7, "f")
        g.b("noir", s * .046, .86, .042, .05, .13, .008)
        for d, h in ((.035, .032), (.018, .018)):
            g.fus("ivoire", [(s * d, .935, .044), (s * d, .944, .044 - h * .55), (s * d, .946, .044 - h)], [(.008, .008), (.005, .005), (.0012, .0012)], 5)
        for (x, y), (u, v) in (((.735, .8), (.75, .65)), ((.77, -.77), (.75, -.65))):  # cinq griffes au bout de chaque patte
            l = math.hypot(u, v); u, v = u / l, v / l
            for k in range(-2, 3):
                a, b = x - v * k * .026 - u * abs(k) * .012, y + u * k * .026 - v * abs(k) * .012
                g.fus("ivoire", [(s * a, b, .016), (s * (a + u * .03), b + v * .03, .022), (s * (a + u * .055), b + v * .055, .007)], [(.008, .007), (.006, .006), (.0015, .0015)], 5)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
