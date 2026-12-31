"""Les décors de la taverne naine (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py` et la taille de `nain.py`."""
import math

import geometrie
from gestes import Gestes, P
from nain import bloc, buche, chope, tete_taillee
from taverne_naine import ancetre

TOUR = 2 * math.pi


def anneau_sculpte(g, mat, r, z, lz, dedans, saillie, n, m):
    """Un anneau de pierre de rayon `r`, creux jusqu'à `dedans`, haut de `lz` depuis `z` : `saillie(t, v)` son relief, `t` la part du tour et `v` la hauteur."""
    pts, rang = [], lambda i, j: i * n + j % n
    for i in range(m):
        for j in range(n):
            t = j / n; q = r(i / (m - 1)) + saillie(t, i / (m - 1)); pts.append(P(q * math.cos(-TOUR * t), q * math.sin(-TOUR * t), z + lz * i / (m - 1)))
    for v in (0, 1):
        for j in range(n): q = dedans; pts.append(P(q * math.cos(-TOUR * j / n), q * math.sin(-TOUR * j / n), z + lz * v))
    faces = [[rang(i, j), rang(i, j + 1), rang(i + 1, j + 1), rang(i + 1, j)] for i in range(m - 1) for j in range(n)]
    B, H = m * n, (m + 1) * n
    for j in range(n):
        k = (j + 1) % n
        faces += [[k, j, B + j, B + k], [rang(m - 1, j), rang(m - 1, k), H + k, H + j], [B + k, B + j, H + j, H + k]]
    g.m[mat].ajouter([tuple(p) for p in pts], faces, mat)


def entrelacs(u, v):
    """Le relief d'un losange noué dans un autre, `u` et `v` de -1 à 1."""
    d = abs(u) + abs(v); brin = lambda c, l: max(0, 1 - (abs(d - c) / l) ** 4)
    croix = max(0, 1 - (min(abs(abs(u) - abs(v)), 1) / .13) ** 4) if .42 < d < 1.3 else 0
    return max(brin(.92, .1), brin(.42, .1), .7 * croix, max(0, 1 - d / .2))


def noeuds(r, lz, combien, bord):
    """Autour d'un anneau de rayon `r` haut de `lz`, `combien` panneaux entre leurs listels : un creux, un entrelacs, un creux."""
    large = TOUR * r / combien; haut = lz - 2 * bord
    def saillie(t, v):
        u = (t * combien) % 1 * 2 - 1
        if min(v, 1 - v) * lz < bord: return .06
        if 1 - abs(u) < .07: return .05
        return .055 * entrelacs(u * large / haut * 1.05, (v * lz - bord) / haut * 2 - 1) if int(t * combien) % 2 else 0
    return saillie


def couronne_d_ancetres(g, r, z, lz, bord, combien, dedans):
    """Une couronne de pierre taillée : une tête d'ancêtre, un entrelacs, tout autour, entre ses deux bourrelets."""
    anneau_sculpte(g, "granit", lambda v: r, z, lz, dedans, noeuds(r, lz, combien, bord), 40 * combien, 26)
    large = TOUR * r / combien
    for k in range(0, combien, 2):
        a = -TOUR * (k + .5) / combien
        tete_taillee(g, "granit", large * .84, lz - bord * 1.2, .15, lambda u, v, e, a=a: ((r + e) * math.cos(a + u / r), (r + e) * math.sin(a + u / r), z + lz / 2 + v))


def foyer_des_ancetres(g):
    """Le foyer rond de la salle : sa cuve de pierre sculptée, sa margelle, ses bûches en feu, et la hotte aux ancêtres dont le manteau monte au plafond, tenue par quatre chaînes."""
    for k in range(16):
        a, b = TOUR * k / 16 + .012, TOUR * (k + 1) / 16 - .012; o = g.a.uniform(-.012, .012); q = lambda r, t, z: (r * math.cos(t), r * math.sin(t), z)
        g.plaque("granit", [q(1.62 + o, a, .0), q(1.62 + o, b, .0), q(1.3, b, .0), q(1.3, a, .0)], (0, 0, 1), .13, .012)
        g.plaque("granit", [q(1.6 + o, a, .74), q(1.6 + o, b, .74), q(1.08, b, .74), q(1.08, a, .74)], (0, 0, 1), .13, .014)
    for z in (0, .74): anneau_sculpte(g, "granit", lambda v: 1.585, z, .115, 1.12, lambda t, v: 0, 40, 2)
    couronne_d_ancetres(g, 1.4, .12, .63, .04, 12, 1.12)
    # la cuve : sa suie, son lit de cendre, ses braises
    g.t("brule", 0, 0, .1, [(0, 1.13), (.5, 1.13), (.54, 1.08), (.55, .4)], 32)
    g.t("cendre", 0, 0, .6, [(0, 1.02), (.03, .98), (.06, .8), (.09, .5), (.1, .2)], 26)
    for _ in range(170):
        a, d = g.a.uniform(0, TOUR), .92 * math.sqrt(g.a.random()); k = g.a.uniform(.6, 1.15)
        g.t(g.a.choice(("braise", "braise", "brule", "cendre")), d * math.cos(a), d * math.sin(a), .625 + .06 * (1 - d) + .02 * g.a.random(), [(0, .03 * k), (.03 * k, .052 * k), (.06 * k, .024 * k)], 6)
    for k, (h, t, l) in enumerate(((.76, .1, .74), (.75, 1.15, .7), (.77, 2.2, .72), (.89, .6, .6), (.91, 1.7, .56), (.99, 2.7, .5))):
        c, s = math.cos(t), math.sin(t); buche(g, (-l * c, -l * s, h - .05), (l * c, l * s, h + .03 * (-1) ** k), .078)
    for k in range(4):
        a = TOUR * (k + .5) / 4; c, s = math.cos(a), math.sin(a); g.t("fer", 1.2 * c, 1.2 * s, .85, [(0, .05), (.02, .055), (.05, .03), (.2, .026), (.22, .045), (.25, .045), (.28, .01)], 10)
    for _ in range(16): a, d = g.a.uniform(0, TOUR), .6 * math.sqrt(g.a.random()); g.flamme(d * math.cos(a), d * math.sin(a), .84, g.a.uniform(.5, .95) * (1.15 - .5 * d))
    # la hotte : sa couronne sculptée, puis son manteau à pans jusqu'au plafond, noir de suie par-dedans
    couronne_d_ancetres(g, 1.4, 1.74, .64, .04, 12, 1.22)
    for z, r in ((1.72, 1.475), (2.4, 1.46)): g.tore("fer", "z", 0, 0, z, r, .032, (56, 6))
    g.t("granit", 0, 0, 2.38, [(.6, .56), (.02, 1.2), (0, 1.24), (0, 1.43), (.05, 1.42), (.09, 1.33), (.38, .9), (.56, .74), (.72, .7)], 16)
    g.t("brule", 0, 0, 1.75, [(1.32, .5), (1.2, .54), (.64, 1.15), (.0, 1.19), (0, 1.215), (.64, 1.205), (1.24, .6), (1.33, .55)], 32)
    for k in range(8):
        a = TOUR * (k + .5) / 8; c, s = math.cos(a), math.sin(a)
        g.fus("fer", [(1.4 * c, 1.4 * s, 2.44), (.95 * c, .95 * s, 2.755), (.77 * c, .77 * s, 2.945), (.725 * c, .725 * s, 3.09)], [(.028, .012)] * 4, 6)
    g.tore("fer", "z", 0, 0, 2.95, .775, .024, (40, 5))
    for k in range(4):
        a = TOUR * (k + .5) / 4; c, s = math.cos(a), math.sin(a)
        g.plaque("fer", [(1.47 * c - .06 * s, 1.47 * s + .06 * c, 2.12), (1.47 * c + .06 * s, 1.47 * s - .06 * c, 2.12), (1.44 * c + .05 * s, 1.44 * s - .05 * c, 2.42), (1.44 * c - .05 * s, 1.44 * s + .05 * c, 2.42)], (c, s, 0), .035, .004)
        g.tore("fer", "z", 1.5 * c, 1.5 * s, 2.42, .05, .016, (14, 6)); g.chaine((1.5 * c, 1.5 * s, 2.44), (1.5 * c, 1.5 * s, 2.99), pas=.1, r=.045, e=.014)
        g.t("fer", 1.5 * c, 1.5 * s, 2.97, [(0, .02), (.03, .035), (.06, .035), (.065, .1), (.1, .1)], 10)


def pilier_de_l_ancetre(g):
    """Le grand pilier de la salle : du sol au plafond, un ancêtre taillé dans le fût (`ancetre.py`), sa barbe nouée jusqu'au socle."""
    g.t("granit", 0, 0, 0, [(0, .62), (.16, .62), (.2, .56), (.34, .56), (.38, .5), (2.62, .47), (2.66, .55), (2.8, .56), (2.84, .62), (3.04, .62)], 8)
    n, m, A = 96, 200, ancetre; lieu = lambda i, j: (-A.BORD + 2 * A.BORD * j / n, A.PIED + (A.CIME - A.PIED) * i / m)
    pts = [P((.435 + e) * math.sin(x / .47), (.435 + e) * math.cos(x / .47), z) for i in range(m + 1) for j in range(n + 1) for x, z in (lieu(i, j),) for e in (A.relief(x, z),)]
    g.m["granit"].ajouter([tuple(p) for p in pts], [[(i + a) * (n + 1) + j + b for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))] for i in range(m) for j in range(n)], "granit")
    # la couronne de runes au-dessus du front
    for k in range(-2, 3):
        a = .34 * k; c, s = math.sin(a), math.cos(a); q = lambda u, h, w: (c * (.5 + w) + s * u, s * (.5 + w) - c * u, 2.73 + h)
        g.plaque("granit", [q(0, .055, 0), q(.075, 0, 0), q(0, -.055, 0), q(-.075, 0, 0)], (c, s, 0), .06, .006)


def panneau_des_ancetres(g):
    """Un pan de mur sculpté : deux têtes d'ancêtres entre trois entrelacs, sous une corniche en dents de losange."""
    L, H, f = 2.8, 2.2, -.2
    g.b("granit", 0, f + .045, .006, L - .012, .08, H - .012, .006); g.b("granit", 0, f + .09, 0, L, .18, .2, .02); g.b("granit", 0, f + .09, H - .24, L, .18, .24, .02)
    for k in range(9): x = -L / 2 + (k + .5) * L / 9; g.plaque("granit", [(x, f + .175, H - .04), (x + .13, f + .175, H - .12), (x, f + .175, H - .2), (x - .13, f + .175, H - .12)], (0, 1, 0), .035, .006)
    for x in (-1.36, -.86, -.04, .04, .86, 1.36): g.b("granit", x, f + .1, .2, .08, .08, H - .44, .01)
    for x, l in ((-1.11, .42), (1.11, .42)): g.relief("granit", x, f + .078, .22, l, H - .48, lambda u, v: .07 * entrelacs(u / .21, ((v / (H - .48) * 4) % 1) * 2 - 1), 36, 150)
    for s in (-1, 1): tete_taillee(g, "granit", .72, 1.62, .26, lambda u, v, e, s=s: (s * .45 + u, f + .07 + e, 1.09 + v))


def plateau_de_pierre(g):
    """Le pied à losanges et le plateau rond à bord gravé."""
    g.t("granit", 0, 0, 0, [(0, .4), (.07, .4), (.09, .34), (.13, .29), (.52, .27), (.56, .34), (.6, .42)], 10)
    for k in range(5):
        a = TOUR * k / 5; c, s = math.cos(a), math.sin(a); q = lambda u, h, w: (c * (.268 + w) - s * u, s * (.268 + w) + c * u, .33 + h)
        g.plaque("granit", [q(0, .13, 0), q(.085, 0, 0), q(0, -.13, 0), q(-.085, 0, 0)], (c, s, 0), .03, .008)
    g.t("granit", 0, 0, .6, [(0, .6), (.02, .64), (.025, .66), (.085, .66), (.1, .645), (.105, .6)], 40)
    for k in range(20):
        a = TOUR * k / 20; c, s = math.cos(a), math.sin(a); q = lambda u, h: (c * .652 - s * u, s * .652 + c * u, .655 + h)
        g.plaque("granit", [q(0, .024), q(.08, 0), q(0, -.024), q(-.08, 0)], (c, s, 0), .018, .004)


def table_ronde_naine(g):
    """Une table ronde de pierre à bord gravé, son pied à losanges ; dessus, les chopes de la tablée, la chandelle et la monnaie."""
    plateau_de_pierre(g)
    for a, d, k in ((.3, .42, 1.2), (1.7, .46, 1.35), (2.9, .4, 1.2), (4.3, .47, 1.3), (5.3, .4, 1.15)): chope(g, d * math.cos(a), d * math.sin(a), .704, k, "argent")
    g.bougie(.03, -.02, .704, .14, .022)
    for _ in range(9): a, d = g.a.uniform(3.2, 4), g.a.uniform(.14, .3); g.t("laiton", d * math.cos(a), d * math.sin(a), .704, [(0, .013), (.003, .013)], 9)


def table_ronde_naine_servie(g):
    """La même table en plein repas : les écuelles d'étain et leurs restes, la miche entamée et son couteau, le jambon sur sa planche, la cruche, les chopes pleines, l'une versée dans sa flaque."""
    plateau_de_pierre(g); z = .704
    for a, d in ((.5, .44), (2.0, .45), (3.7, .43)):
        x, f = d * math.cos(a), d * math.sin(a); g.t("argent", x, f, z, [(0, .07), (.006, .075), (.022, .108), (.025, .11), (.02, .098), (.01, .07)], 22)
        for _ in range(5): u, v = g.a.uniform(-.04, .04), g.a.uniform(-.04, .04); g.fus("os", [(x + u, f + v, z + .016), (x + u + g.a.uniform(-.05, .05), f + v + g.a.uniform(-.05, .05), z + .024)], [(.007, .007), (.005, .005)], 6)
        g.fus("chair", [(x - .03, f + .01, z + .02), (x, f + .02, z + .035), (x + .035, f, z + .024)], [(.012, .01), (.026, .02), (.012, .01)], 9)
    # la miche, sa tranche et le couteau
    g.fus("ble", [(-.1, .06, z + .03), (-.06, .07, z + .05), (.0, .09, z + .056), (.055, .11, z + .05)], [(.04, .025), (.078, .048), (.085, .054), (.08, .05)], 14)
    g.plaque("ble", [(.09, .1, z), (.14, .2, z), (.2, .19, z), (.2, .1, z), (.14, .06, z)], (0, 0, 1), .018, .004)
    g.plaque("argent", [(.12, -.02, z + .003), (.3, .03, z + .003), (.3, .012, z + .003), (.13, -.04, z + .003)], (0, 0, 1), .003, .0005); g.fus("brun", [(.03, -.055, z + .008), (.13, -.03, z + .008)], [(.011, .007), (.01, .006)], 8)
    # le jambon sur sa planche
    g.b("clair", -.06, -.2, z, .36, .2, .02, .02); g.fus("chair", [(-.2, -.22, z + .06), (-.14, -.215, z + .085), (-.05, -.205, z + .09), (.03, -.195, z + .07), (.08, -.19, z + .05)], [(.045, .035), (.075, .062), (.075, .066), (.045, .04), (.022, .022)], 16)
    g.fus("os", [(.07, -.19, z + .05), (.15, -.18, z + .046)], [(.011, .011), (.014, .014)], 8)
    # la cruche de grès
    g.t("terre", .3, -.32, z, [(0, .055), (.008, .06), (.03, .074), (.055, .084), (.085, .09), (.115, .088), (.14, .079), (.162, .064), (.18, .051), (.2, .046), (.222, .05), (.232, .053), (.236, .048), (.2, .036), (.12, .06)], 36); g.tube("terre", [(.345, -.32, z + .212), (.375, -.32, z + .216), (.402, -.32, z + .2), (.414, -.32, z + .168), (.408, -.32, z + .13), (.38, -.32, z + .085)], .011, 10)
    for a, d, k in ((1.2, .5, 1.3), (2.9, .48, 1.25), (4.6, .5, 1.35)):
        x, f = d * math.cos(a), d * math.sin(a); chope(g, x, f, z, k); g.t("biere", x, f, z + .06 * k, [(0, .031 * k), (.052 * k, .0335 * k)], 14)
        for _ in range(26): t, r = g.a.uniform(0, TOUR), .03 * k * math.sqrt(g.a.random()); q = g.a.uniform(.006, .011); g.t("cire", x + r * math.cos(t), f + r * math.sin(t), z + .115 * k, [(-.006, q), (.004, q * .9), (.009, q * .45)], 6)
    # la chope versée, sa flaque
    g.t("argent", -.36, .02, z + .047, [(0, .05), (.01, .052), (.018, .046), (.13, .041), (.14, .045), (.142, .037), (.06, .036)], 18, "x")
    g.plaque("biere", [(-.24 + .1 * (1 + .25 * math.sin(3 * t) + .15 * math.sin(5 * t + 1)) * math.cos(t), .02 + .075 * (1 + .25 * math.sin(3 * t) + .15 * math.sin(5 * t + 1)) * math.sin(t), z) for t in (TOUR * k / 22 for k in range(22))], (0, 0, 1), .002, .0004)
    for _ in range(7): a, d = g.a.uniform(5.2, 6), g.a.uniform(.3, .46); g.t("laiton", d * math.cos(a), d * math.sin(a), z, [(0, .013), (.003, .013)], 9)


def siege_de_pierre_nain(g):
    """Un siège taillé dans la pierre : son dossier à pans et son entrelacs, ses joues épaisses, le cuir de son assise."""
    bloc(g, "granit", 0, 0, 0, .66, .6, .1, .02); bloc(g, "granit", 0, .02, .1, .56, .5, .28, .02)
    for s in (-1, 1): g.plaque("granit", [(s * .3, .24, .1), (s * .3, .24, .5), (s * .3, .14, .58), (s * .3, -.2, .64), (s * .3, -.27, .1)], (-s, 0, 0), .09, .012)
    g.plaque("granit", [(-.33, -.17, .1), (.33, -.17, .1), (.35, -.17, .72), (.22, -.17, .98), (-.22, -.17, .98), (-.35, -.17, .72)], (0, -1, 0), .12, .016)
    g.b("cuir", 0, .03, .38, .4, .4, .035, .015)
    for f, n in ((-.168, 1), (-.292, -1)):
        k = .17; pts = lambda c: [(0, f, .74 + c * k), (c * k * .9, f, .74), (0, f, .74 - c * k), (-c * k * .9, f, .74)]
        for c, C in ((1.08, .86), (.56, .36)):
            for (a, b), (A, B) in zip(zip(pts(c), pts(c)[1:] + pts(c)[:1]), zip(pts(C), pts(C)[1:] + pts(C)[:1])): g.plaque("granit", [a, b, B, A], (0, n, 0), .022, .004)
        g.plaque("granit", pts(.16), (0, n, 0), .022, .004)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
