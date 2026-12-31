"""Les gestes d'un décor : boîte, pièce tournée, fil, plaque, étoffe, chacun une coque close. Leurs points se disent en
(x, front, haut), le front positif vers le regard, en mètres."""
import math

from mathutils import Vector, noise

import geometrie
from gabarit import NOEUD_EMISSIF
from geometrie import X, Y, barre, coque, decoupee, fil, fuselee
from maille import boite, tore, tour, tube


def P(x, f, z):
    return Vector((x, -f, z))


def etoffe(m, mat, g, d):
    """La nappe close de la grille de points `g` et de son double décalé de `d`."""
    n, k = len(g), len(g[0])
    s = [p for r in g for p in r] + [p + d for r in g for p in r]
    i = lambda a, b, c: c * n * k + a * k + b
    faces = [[i(a, b, c), i(a + 1, b, c), i(a + 1, b + 1, c), i(a, b + 1, c)][::1 - 2 * c] for c in (0, 1) for a in range(n - 1) for b in range(k - 1)]
    bord = [(a, 0) for a in range(n)] + [(n - 1, b) for b in range(1, k)] + [(a, k - 1) for a in range(n - 2, -1, -1)] + [(0, b) for b in range(k - 2, 0, -1)]
    faces += [[i(*q, 0), i(*p, 0), i(*p, 1), i(*q, 1)] for p, q in zip(bord, bord[1:] + bord[:1])]
    m.ajouter([tuple(p) for p in s], faces, mat)


def tenture(g, mat, a, b, haut, bas, creux, plis, e=.014, serre=None):
    """Un rideau de `a` à `b` (x, front), suspendu tous les deux plis et mou entre ses attaches, ses plis inégaux qui se creusent, se déplacent et
    se rejoignent en tombant, son ourlet flottant ; serré à mi-hauteur par une embrasse vers la part `serre` de sa largeur."""
    n, m = plis * 9, 14; dx, df = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, df); u, w = dx / L, df / L; rangs, ici = [], a[0] * 3.1 + a[1] * 7.7 + haut
    flou = lambda x, y, k: noise.noise(Vector((x, y, ici + k)))
    for i in range(m + 1):
        t = i / m; z = haut + (bas - haut) * t; r = 1. if serre is None else 1 - .62 * math.exp(-((t - .56) / .2) ** 2) - .25 * max(0, t - .7); rang = []
        for j in range(n + 1):
            s = j / n; q = s if serre is None else serre + (s - serre) * r; bord = min(1, 8 * s, 8 * (1 - s))
            p = math.tau * plis * s + 2.2 * flou(s * plis * .45, .6 * t, 0) + 1.5 * t * flou(s * plis * .3, 1.4 * t, 9); large = .55 + .9 * abs(flou(s * plis * .5, .8 * t, 4))
            o = creux * ((.35 + .75 * t) * large * math.cos(p + .45 * math.sin(p)) + 1.1 * t * flou(s * 2.3, t * 1.3, 17))
            mou = .11 * L / plis * (1 - abs(math.cos(math.pi * s * plis / 2))) ** .7 * (1 - t) ** 3; ourlet = t ** 6 * (.035 * flou(s * plis * .7, 0, 23) + .02 * flou(s * plis * 2.1, 0, 29))
            rang.append((a[0] + dx * q - w * o + u * bord * .05 * creux * flou(s * 5, t * 3, 31), a[1] + df * q + u * o, max(z, bas) - mou + max(ourlet, -.03)))
        rangs.append(rang)
    g.nappe(mat, rangs, (-w * e, u * e, 0))


def adossee(m, mat, faces, au, dos):
    """La peau `faces`, chacune la suite directe de ses sommets vue du dehors, fermée dans la pierre qui la porte : `au(s)` le point du sommet `s`,
    `dos(s)` celui qui lui répond au fond. Deux faces se tiennent par l'arête qu'elles parcourent en sens contraires ; chaque bord libre
    descend au fond, où un éventail le bouche."""
    aretes, coin = {}, {(f, k): (f, k) for f, face in enumerate(faces) for k in range(len(face))}
    for f, face in enumerate(faces):
        for k, s in enumerate(face):
            aretes.setdefault((s, face[(k + 1) % len(face)]), []).append((f, k))

    def tete(c):
        while coin[c] != c:
            c = coin[c]
        return c
    suivant = lambda c: (c[0], (c[1] + 1) % len(faces[c[0]]))
    libres = []
    for (s, t), cotes in aretes.items():
        autres = aretes.get((t, s), [])
        for c, d in zip(cotes, autres):
            coin[tete(c)] = tete(suivant(d))
            coin[tete(suivant(c))] = tete(d)
        libres += cotes[len(autres):]
    tetes = sorted({tete(c) for c in coin}); rang = {c: i for i, c in enumerate(tetes)}; sommet = lambda c: faces[c[0]][c[1]]
    pts = [au(sommet(c)) for c in tetes]
    peau = [[rang[tete((f, k))] for k in range(len(face))] for f, face in enumerate(faces)]
    apres = {tete(c): tete(suivant(c)) for c in libres}
    while apres:
        premier, c = next(iter(apres.items())); bord = [premier]
        del apres[premier]
        while c != premier:
            bord.append(c); c = apres.pop(c)
        fond = [dos(sommet(c)) for c in bord]; base, n = len(pts), len(bord)
        pts += fond + [sum(fond, Vector()) / n]
        for i, c in enumerate(bord):
            j = (i + 1) % n
            peau += [[rang[bord[j]], rang[c], base + i, base + j], [base + j, base + i, base + n]]
    m.ajouter([tuple(p) for p in pts], peau, mat)


# Une feuille du dehors d'un chou, de sa côte à sa rive : l'éloignement de l'axe et la hauteur (parts du rayon), sa demi-largeur (radians).
FEUILLE_DE_CHOU = ((.34, -.9, .3), (.9, -.62, .62), (1.08, -.1, .78), (1.14, .36, .74), (1.36, .66, .52), (1.5, .7, .2))


def chou(pieces, a, c, r, penche=.0, feuilles=5, mats=("chou-pale", "chou")):
    """Un chou de centre `c` (repère du monde) et de rayon `r`, couché de `penche` radians : sa pomme de feuilles serrées qui se recouvrent, puis
    ses feuilles du dehors, creusées en gouttière, qui s'ouvrent et frisent."""
    tour_, coeur, dehors = 2 * math.pi, *mats
    vers = a.uniform(0, tour_); axe = Vector((math.sin(penche) * math.cos(vers), math.sin(penche) * math.sin(vers), math.cos(penche)))
    u = axe.orthogonal().normalized(); v = axe.cross(u); phase = a.random()
    au = lambda d, t, z: c + (u * math.cos(t) + v * math.sin(t)) * (d * r) + axe * (z * r)
    n, anneaux = 20, []
    for i in range(9):
        z = -math.cos(math.pi * (i + .35) / 8.7); large = math.sqrt(1 - z * z) ** .85
        anneaux.append([au(large * (1 + .15 * (((4 * j / n) + .5 * z + phase) % 1 - .6)), tour_ * j / n, .9 * z) for j in range(n)])
    coque(pieces[coeur], anneaux, coeur)
    for k in range(feuilles):
        t0 = tour_ * (k + .3 * a.random()) / feuilles; p, ouvre = a.uniform(0, tour_), a.uniform(.86, 1.1)
        grille = []
        for m, (d, z, large) in enumerate(FEUILLE_DE_CHOU):
            frise = m / (len(FEUILLE_DE_CHOU) - 1)
            grille.append([au((d - .05 * (1 - abs(w))) * (1 + (ouvre - 1) * frise) + .1 * frise * abs(w) * math.sin(6 * w + 2.3 * m + p), t0 + w * large, z + .12 * frise * abs(w) * math.sin(9 * w + 1.7 * m + p) + .03 * (1 - abs(w)))
                           for w in (-1, -.66, -.33, 0, .33, .66, 1)])
        etoffe(pieces[dehors], dehors, grille, (u * math.cos(t0) + v * math.sin(t0)) * (.03 * r) - axe * (.012 * r))


class Gestes:
    """Les gestes d'un décor sur ses mailles `pieces`, une par matériau, et son aléa `a`."""

    def __init__(self, D, pieces, a):
        self.D, self.m, self.a = D, pieces, a

    def b(self, mat, x, f, z, lx, lf, lz, ch=0):
        """Une boîte posée à la hauteur `z`, son milieu en (`x`, `f`), ses arêtes debout abattues de `ch`."""
        if ch:
            barre(self.m[mat], [(P(x, f, z), lx / 2, lf / 2, ch), (P(x, f, z + lz), lx / 2, lf / 2, ch)], X, Y, mat)
        else:
            boite(self.m[mat], (x - lx / 2, -f - lf / 2, z), (x + lx / 2, -f + lf / 2, z + lz), mat)

    def t(self, mat, x, f, z, profil, n=10, axe="z"):
        """Une pièce tournée autour de l'axe `axe` par (`x`, `f`, `z`), de `profil` [(abscisse, rayon)]."""
        s = -1 if axe == "f" else 1
        pts = [(s * h, r) for h, r in profil]
        tour(self.m[mat], [(pts[0][0], 0)] + pts + [(pts[-1][0], 0)], {"f": "y"}.get(axe, axe), (x, -f, z), n, mat)

    def fil(self, mat, p, q, r, n=5):
        fil(self.m[mat], P(*p), P(*q), r, n, mat)

    def tube(self, mat, pts, r, n=5):
        tube(self.m[mat], [P(*p) for p in pts], r, n, mat)

    def fus(self, mat, pts, rayons, n=7):
        """Une pièce fuselée le long de `pts`, ses rayons (en travers, en hauteur)."""
        fuselee(self.m[mat], [P(*p) for p in pts], rayons, n, mat)

    def chaine(self, p, q, mat="fer", pas=.05, r=.017, e=.005):
        """Une chaîne de `p` à `q`, ses maillons en croix."""
        n = max(2, round(math.dist(p, q) / pas)); au = lambda t: tuple(a + (b - a) * t for a, b in zip(p, q))
        for i in range(n):
            self.tore(mat, "x" if i % 2 else "f", *au((i + .5) / n), r, e, (8, 4)); self.fil(mat, au(i / n), au((i + 1) / n), e * .8, 4)

    def tore(self, mat, axe, x, f, z, grand, petit, segments=(12, 4)):
        tore(self.m[mat], {"f": "y"}.get(axe, axe), (x, -f, z), grand, petit, *segments, mat)

    def plaque(self, mat, pts, n, e, arete=.002):
        """Une pièce plate de contour `pts`, épaisse de `e` vers `n`."""
        decoupee(self.m[mat], [P(*p) for p in pts], P(*n).normalized(), (0, e), arete, mat)

    def signe(self, mat, forme, x, f, z, k, e, large=1):
        """Une silhouette `forme` (parts) dressée face au regard, de demi-hauteur `k`, épaisse de `e`."""
        self.plaque(mat, [(x + u * k * large, f, z + v * k) for u, v in forme], (0, 1, 0), e, min(.002, e / 3))

    def nappe(self, mat, grille, e):
        """Une étoffe close : la grille de points et son double décalé de `e` (x, front, haut)."""
        etoffe(self.m[mat], mat, [[P(*p) for p in rang] for rang in grille], P(*e))

    def relief(self, mat, x, f, z, lx, lz, saillie, n, m):
        """Une pierre sculptée adossée au plan `f`, large de `lx` autour de `x` et haute de `lz` depuis `z` : `saillie(u, v)` son avancée, `u`
        depuis son axe et `v` depuis son pied, sur `n` par `m` points."""
        au = [(lx * (j / (n - 1) - .5), lz * i / (m - 1)) for i in range(m) for j in range(n)]
        pts = [P(x + u, f + saillie(u, v), z + v) for u, v in au] + [P(x + u, f, z + v) for u, v in au]; N = n * m
        faces = [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(m - 1) for j in range(n - 1)]
        tour = [j for j in range(n)] + [i * n + n - 1 for i in range(1, m)] + [(m - 1) * n + j for j in range(n - 2, -1, -1)] + [i * n for i in range(m - 2, 0, -1)]
        dos = [N + q for q in tour]; pts.append(P(x, f, z + lz / 2)); c = 2 * N
        faces += [[b, a, N + a, N + b] for a, b in zip(tour, tour[1:] + tour[:1])] + [[c, b, a] for a, b in zip(dos, dos[1:] + dos[:1])]
        utiles = sorted({q for t in faces for q in t}); rang = {q: i for i, q in enumerate(utiles)}
        self.m[mat].ajouter([tuple(pts[q]) for q in utiles], [[rang[q] for q in t] for t in faces], mat)

    def drape(self, mat, x0, x1, f, haut, bas, creux, plis=4, e=.012, pas=4, bout=None):
        """Une tenture pendue de `haut` à `bas`, entre `x0` et `x1`, ses plis creusés de `creux` ; `bout(t)` : ce que
        son bord bas remonte à la part `t` de sa largeur."""
        k = plis * pas
        def rang(z, part):
            return [(x0 + (x1 - x0) * j / k, f + creux * part * math.cos(2 * math.pi * j / pas), z + (bout(j / k) if bout and part == 1 else 0)) for j in range(k + 1)]
        self.nappe(mat, [rang(haut, .35), rang((haut + bas) / 2, .8), rang(bas, 1)], (0, -e, 0))

    def pieds(self, mat, x, f, lx, lf, h, c, tourne=False):
        for sx in (-1, 1):
            for sf in (-1, 1):
                if tourne:
                    self.t(mat, x + sx * lx / 2, f + sf * lf / 2, 0, [(0, c * .5), (h * .08, c * .8), (h * .16, c * .5), (h * .5, c * .85), (h * .84, c * .5), (h * .9, c * .8), (h, c * .8)], 7)
                else:
                    self.b(mat, x + sx * lx / 2, f + sf * lf / 2, 0, c, c, h, c * .15)

    def table(self, mat, x, f, lx, lf, h, e=.05, c=.08, tourne=False):
        """Une table : son plateau, sa ceinture et ses pieds."""
        self.b(mat, x, f, h - e, lx, lf, e, .008)
        self.b(mat, x, f, h - e - .1, lx - .16, lf - .14, .1)
        self.pieds(mat, x, f, lx - .2, lf - .18, h - e, c, tourne)

    def chaise(self, mat, x, f, sens, assise=None, haut=1.02):
        """Une chaise à dossier, tournée de `sens` (0 : dossier vers le fond, 1 : vers la droite, 2 : le front, 3 : la gauche)."""
        c, s = ((1, 0), (0, 1), (-1, 0), (0, -1))[sens]
        q = lambda u, v: (x + u * c - v * s, f + u * s + v * c)
        cotes = lambda l, p: (l, p) if sens % 2 == 0 else (p, l)
        for u, v, h in ((-.19, .18, .44), (.19, .18, .44), (-.19, -.18, haut), (.19, -.18, haut)):
            self.b(mat, *q(u, v), 0, .045, .045, h)
        self.b(mat, *q(0, 0), .42, *cotes(.44, .42), .035, .006)
        for h in (.62, .86):
            self.b(mat, *q(0, -.18), h, *cotes(.36, .022), .09)
        if assise:
            self.b(assise, *q(0, .01), .455, *cotes(.4, .36), .035, .012)

    def bougie(self, x, f, z, h=.12, r=.018, allumee=True):
        self.t("laiton", x, f, z, [(0, r * 2.4), (.008, r * 2.6), (.014, r * 1.2), (.03, r * 1.3)], 8)
        self.t("cire", x, f, z + .028, [(0, r), (h, r * .92), (h + .012, r * .3)], 7)
        if allumee:
            self.flamme(x, f, z + .028 + h + .012)

    def flamme(self, x, f, z, k=.045):
        """La flamme haute de `k` d'une mèche plantée en (`x`, `f`, `z`), au nœud qui luit."""
        tour(self.m[NOEUD_EMISSIF], [(h + z, r) for h, r in ((0, 0), (0, k * .1), (k * .3, k * .22), (k * .6, k * .13), (k, 0))], "z", (x, -f, 0), 7, "flamme")

    def cerf(self, mat, x, f, z, k, e):
        """Le cerf saillant des Jungfreud, de demi-hauteur `k`."""
        self.signe(mat, self.D["CERF"], x, f, z, k, e)
        for branche in self.D["BOIS_DU_CERF"]:
            self.tube(mat, [(x + u * k, f + e / 2, z + v * k) for u, v in branche], k * .03, 4)

    def ramure(self, mat, x, f, z, k, avance=.25):
        """Une paire de bois de cerf d'envergure `k`, plantée en (`x`, `f`, `z`)."""
        for s in (-1, 1):
            q = lambda u, v, w: (x + s * u * k, f + w * k * avance, z + v * k)
            merrain = [q(.05, 0, 0), q(.22, .16, .1), q(.42, .4, .2), (x + s * .46 * k, f + .3 * k * avance, z + .72 * k), q(.36, 1, .5)]
            geometrie.courbee(self.m[mat], geometrie.lisse([P(*p) for p in merrain], 2), Y, (k * .032, k * .012), 6, mat)
            for d, b in ((merrain[1], q(.2, .4, 1.6)), (merrain[2], q(.24, .66, 1.3)), (merrain[2], q(.62, .62, .6)), (merrain[3], q(.62, .9, .2))):
                self.fus(mat, [d, tuple((i + j) / 2 + o for i, j, o in zip(d, b, (0, 0, -.03 * k))), b], [(k * .022,) * 2, (k * .016,) * 2, (k * .005,) * 2], 5)

    def tete_de_cerf(self, x, f, z, k):
        """Une tête de cerf naturalisée, son cou au mur, de hauteur `k`."""
        self.fus("poil", [(x, f, z - .32 * k), (x, f + .22 * k, z - .12 * k), (x, f + .34 * k, z + .14 * k), (x, f + .42 * k, z + .3 * k)],
                 [(.26 * k, .3 * k), (.2 * k, .24 * k), (.13 * k, .17 * k), (.11 * k, .13 * k)], 9)
        self.fus("poil", [(x, f + .34 * k, z + .34 * k), (x, f + .5 * k, z + .3 * k), (x, f + .72 * k, z + .16 * k), (x, f + .84 * k, z + .08 * k)],
                 [(.1 * k, .11 * k), (.12 * k, .13 * k), (.075 * k, .085 * k), (.06 * k, .06 * k)], 9)
        self.t("noir", x, f + .83 * k, z + .1 * k, [(0, .045 * k), (.05 * k, .03 * k)], 7, "f")
        for s in (-1, 1):
            self.t("noir", x + s * .105 * k, f + .54 * k, z + .33 * k, [(-.015 * k, .022 * k), (.015 * k, .016 * k)], 6, "f")
            self.fus("poil", [(x + s * .1 * k, f + .38 * k, z + .4 * k), (x + s * .22 * k, f + .38 * k, z + .46 * k), (x + s * .3 * k, f + .38 * k, z + .44 * k)], [(.03 * k, .05 * k), (.03 * k, .06 * k), (.01 * k, .015 * k)], 5)
        self.ramure("ivoire", x, f + .4 * k, z + .42 * k, .95 * k)

    def coffre(self, x, f, z, lx, lf, lz):
        """Un coffre à couvercle bombé, cerclé de fer."""
        self.b("bois", x, f, z, lx, lf, lz * .66)
        k = [(math.cos(math.pi * j / 6) * lf / 2, math.sin(math.pi * j / 6) * lz * .34) for j in range(7)]
        coque(self.m["bois"], [[P(x + s * lx / 2, f + u, z + lz * .66 + v) for u, v in k] for s in (-1, 1)], "bois")
        for s in (-.36, 0, .36):
            self.b("fer", x + s * lx, f + lf / 2 + .004, z, .035, .012, lz * .66)
        self.b("fer", x, f + lf / 2 + .012, z + lz * .5, .09, .02, .11, .004)

    def sac(self, mat, x, f, z, r, h):
        """Un sac debout, noué au col : son pied affaissé, ses fronces, sa gueule ouverte au-dessus du lien."""
        k, o = 20, [self.a.uniform(0, 2 * math.pi) for _ in range(4)]
        profil = [(0, .72), (.03, .92), (.1, 1.03), (.24, 1.06), (.4, 1), (.55, .84), (.67, .58), (.75, .34), (.8, .27), (.85, .36), (.93, .5), (1, .47), (.9, .3)]

        def rayon(t, b):
            fronce = .02 + .2 * max(0, 1 - abs(t - .78) / .3)
            return r * (1 + .05 * math.sin(2 * b + o[0] + 3 * t) + .03 * math.sin(3 * b + o[1] - 7 * t) + fronce * math.sin(9 * b + o[2]))
        coque(self.m[mat], [[P(x + q * rayon(t, b) * math.cos(b) + .1 * r * t * math.cos(o[3]), f + q * rayon(t, b) * math.sin(b) + .1 * r * t * math.sin(o[3]), z + h * t)
                             for b in (2 * math.pi * j / k for j in range(k))] for t, q in profil], mat)

    def tonneau(self, x, f, z, r, h):
        self.t("bois", x, f, z, [(0, r * .84), (h * .25, r * .97), (h * .5, r), (h * .75, r * .97), (h, r * .84)], 12)
        for t in (.12, .36, .64, .88):
            self.tore("fer", "z", x, f, z + h * t, r * (.84 + .16 * math.sin(math.pi * t) ** .6), .012, (12, 3))


def sac_plein(g, c, cap, l, w, h, mat="jute", penche=0., n=23, k=26):
    """Un sac plein couché, cousu à ses deux bouts : son milieu bas en `c`, sa longueur `l` dans le cap `cap` (radians), sa panse large de `w` et haute de
    `h`, ses quatre oreilles, ses fronces, son dessous à plat ; `penche`, de combien (m) son bout avant est plus haut."""
    a = g.a; phases = [a.uniform(0, (2 * math.pi)) for _ in range(6)]; cos, sin = math.cos(cap), math.sin(cap)
    def au(u, v):
        v = min(max(v, -1), 1); bout = abs(u); plein = max(0., 1 - bout ** 3.2) ** .55
        x = u * l / 2 * (1 - .05 * (1 - v * v) * bout ** 6)
        large = w / 2 * (.8 + .2 * plein) * (1 + .03 * math.sin(3 * u + phases[0])); return x, large, h * plein * .5 + .006
    anneaux = []
    for i in range(n):
        u = math.sin(math.pi / 2 * (2 * i / (n - 1) - 1)); anneau = []
        for j in range(k):
            b = (2 * math.pi) * j / k; co, si = math.cos(b), math.sin(b); v = math.copysign(abs(co) ** .8, co); q = math.copysign(abs(si) ** .85, si)
            x, large, haut = au(u, v)
            fronce = abs(u) ** 2 * .1 * math.sin(9 * v + phases[1]) + .035 * math.sin(5 * u + 2.4 * v + phases[2]) + .03 * math.sin(11 * u - 3 * v + phases[3]) * (1 - abs(u)) + .022 * math.sin(17 * v + 6 * u + phases[4])
            z = haut * (1 + q * (1 + fronce)) - haut * .16
            y = v * large * (1 + .5 * fronce); creux = .06 * h * math.exp(-((u - .25 * math.sin(phases[5])) / .4) ** 2) * max(0, q)
            anneau.append((c[0] + x * cos - y * sin, c[1] + x * sin + y * cos, c[2] + max(z - creux, 0) + penche * (u + 1) / 2 + h * .07 * abs(u) ** 6))
        anneaux.append(anneau)
    coque(g.m[mat], [[P(*p) for p in an] for an in anneaux], mat)
    for bord, dedans in ((anneaux[1], anneaux[2]), (anneaux[-2], anneaux[-3])):  # la couture, à gros points sur la toile
        for j in range(1, k // 2 - 1):
            g.fil("corde", *(tuple(a + (b - a) * f + (.004 if e == 2 else 0) for e, (a, b) in enumerate(zip(bord[m], dedans[m]))) for m, f in ((j, .1), (j + 1, .5))), .0035, 4)


def planches(g, mat, x0, x1, f, z0, z1, n, e=.022, jeu=.006, bave=.012):
    """Des planches debout côte à côte, inégales, dans le plan du front `f`."""
    l = (x1 - x0) / n
    for k in range(n):
        g.b(mat, x0 + l * (k + .5), f + g.a.uniform(-.003, .003), z0, l - jeu, e, z1 - z0 - g.a.uniform(0, bave), .003)


def plateau(g, mat, x, f, z, lx, lf, n, e=.03, jeu=.006, bave=.02):
    """Des planches à plat côte à côte, dans le sens de la longueur."""
    l = lf / n
    for k in range(n):
        g.b(mat, x + g.a.uniform(-bave, bave) / 2, f - lf / 2 + l * (k + .5), z + g.a.uniform(-.002, .002), lx - bave, l - jeu, e, .004)


def tourne(g, mat, x, f, z, h, r, noeuds=3, n=10):
    """Un pied ou un montant tourné : ses boules et ses gorges."""
    profil = [(0, r * .8), (h * .05, r), (h * .09, r * .55)]
    for k in range(noeuds):
        a, b = .1 + .8 * k / noeuds, .1 + .8 * (k + 1) / noeuds
        profil += [(h * (a + .02), r * .6), (h * (a + (b - a) * .45), r * .95), (h * (b - .03), r * .5)]
    g.t(mat, x, f, z, profil + [(h * .93, r * .55), (h * .96, r), (h, r * .85)], n)


def clous(g, mat, pts, r=.006):
    for x, f, z in pts:
        g.t(mat, x, f, z, [(-.002, r), (.003, r * .8), (.005, r * .3)], 6, "f")
