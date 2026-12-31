"""Les décors de la Guilde des Constructeurs de Bateaux (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque
pièce une coque close (`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, clous, plateau

TOUR = 2 * math.pi


# la coque et l'accastillage
class Coque:
    """Les lignes d'une coque de rivière, longue de `L` selon x, large de `B`, creuse de `H`, posée à la hauteur `z` : `u` de -1 (poupe) à 1
    (étrave), `s` de 0 (quille) à 1 (plat-bord)."""

    def __init__(self, L, B, H, z):
        self.L, self.B, self.H, self.z = L, B, H, z

    def quille(self, u):
        return self.z + self.H * .52 * max(0, abs(u) - .62) ** 2 / .1444 * (1 if u > 0 else .7)

    def lisse(self, u):
        return self.z + self.H * (1 + (.34 if u > 0 else .26) * abs(u) ** 2.4)

    def point(self, u, s, c, dedans=0.):
        b = self.B / 2 * (max(0., 1 - abs(u) ** (3.2 if u < 0 else 2.7)) ** .72) * (math.sin(math.pi / 2 * s) ** .62 if s > 0 else 0)
        zq, zl = self.quille(u), self.lisse(u)
        return u * self.L / 2 * (1 + .03 * s), c * max(0, b - dedans), zq + (zl - zq) * (1 - math.cos(math.pi / 2 * s ** 1.15)) + dedans * (1 - s)

    def membrure(self, g, mat, u, r, dessus=.0, n=7):
        """Une membrure d'un bord à l'autre, son œuvre morte dépassant le plat-bord de `dessus`."""
        for c in (-1, 1):
            pts = [self.point(u, k / n, c, r) for k in range(n + 1)]
            x, f, z = pts[-1]
            g.fus(mat, pts + ([(x, f + c * dessus * .12, z + dessus)] if dessus else []), [(r, r * 1.25)] * (n + 1 + bool(dessus)), 4)

    def quillage(self, g, mat, r, n=14):
        """La quille, l'étambot et l'étrave d'un seul tenant."""
        pts = [self.point(-1 + 2 * k / n, 0, 1) for k in range(n + 1)]
        bout = lambda c: (c * self.L / 2 * 1.045, 0, self.lisse(c) + r * 2.4)
        g.fus(mat, [bout(-1)] + [(x, 0, z - r * .4) for x, _, z in pts] + [bout(1)], [(r, r * 1.3)] * (n + 3), 4)

    def virure(self, g, mat, s0, s1, e, c, u0=-.985, u1=.985, n=14):
        """Un bordage du bord `c`, entre les parts `s0` et `s1` du creux."""
        grille = [[self.point(u0 + (u1 - u0) * k / n, s, c) for s in (s0, (s0 + s1) / 2, s1)] for k in range(n + 1)]
        plat = s1 < .45
        g.nappe(mat, grille, (0, 0, e) if plat else (0, -c * e, 0))


def glene(g, x, f, z, r, tours=5, c=.016, axe="z", brins=3):
    """Une glène de cordage lové, à plat ou pendue face au regard."""
    q = (lambda a, R, h: (x + R * math.cos(a), f + R * math.sin(a), z + h)) if axe == "z" else (lambda a, R, h: (x + R * math.cos(a), f + h, z + R * math.sin(a)))
    for b in range(brins):
        n = 15; g.tube("corde", [q(TOUR * k * tours / brins / (n * tours // brins) + b * 2.1, r * (1 - .1 * (b % 2)) + g.a.uniform(-.06, .06) * r, c + b * 1.7 * c + .7 * c * math.sin(k * .7 + b)) for k in range(n * tours // brins + 1)], c, 5)


def poulie(g, x, f, z, k, axe="f", croc=True, rouets=1):
    """Une poulie pendue par son estrope à la hauteur `z`, sa caisse haute de `k`, son croc dessous ; rend le bas de sa caisse."""
    d = (0, 1) if axe == "f" else (1, 0); e = .17 * k; bas = z - 1.35 * k
    pt = lambda u, v, w: (x + u * d[1] + v * d[0], f + v * d[1] + u * d[0], z + w)
    # les joues bombées, le rouet entre elles, l'essieu
    larg = lambda t: .36 * k * math.sin(math.pi * (.06 + .88 * t)) ** .55
    for j in range(rouets + 1):
        v = (j - rouets / 2) * 2 * e
        g.plaque("bois", [pt(larg(t / 8), v - e * .28, -.32 * k - k * t / 8) for t in range(9)] + [pt(-larg(t / 8), v - e * .28, -.32 * k - k * t / 8) for t in range(8, -1, -1)], (d[0], d[1], 0), e * .56, .006 * k / .3)
    for j in range(rouets):
        v = (j - rouets / 2 + .5) * 2 * e; c = pt(0, v, -.84 * k); s = e * .5
        g.t("brun", *c, [(-s, .27 * k), (-s * .5, .27 * k), (0, .22 * k), (s * .5, .27 * k), (s, .27 * k)], 16, axe)
    w = e * (rouets + .75); c = pt(0, 0, -.84 * k); g.t("fer", *c, [(-w - .01, .05 * k), (w + .01, .05 * k)], 9, axe)
    # l'estrope de fer
    for s in (-1, 1): g.tube("fer", [pt(0, 0, -.06 * k), pt(0, s * w * .8, -.2 * k), pt(0, s * w, -.4 * k), pt(0, s * w, -1.2 * k), pt(0, s * w * .6, -1.42 * k), pt(0, 0, -1.46 * k)], .028 * k, 5)
    g.tore("fer", "x" if axe == "f" else "f", *pt(0, 0, .02 * k), .075 * k, .026 * k, (12, 5))
    if croc:
        b = lambda u, w: pt(u * k, 0, -1.46 * k + w * k)
        g.fus("fer", [b(0, 0), b(0, -.14), b(.09, -.24), b(.14, -.38), b(.07, -.5), b(-.06, -.5), b(-.13, -.41)], [(.035 * k,) * 2, (.04 * k,) * 2, (.045 * k,) * 2, (.05 * k,) * 2, (.048 * k,) * 2, (.036 * k,) * 2, (.01 * k,) * 2], 7)
    return bas


def rouleau_de_plan(g, p, q, r):
    """Un plan roulé de `p` à `q`, son bord qui rebique."""
    g.fil("papier", p, q, r, 10); u = [(b - a) * .5 for a, b in zip(p, q)]; m = [(a + b) / 2 for a, b in zip(p, q)]; l = math.hypot(*u) * 2
    g.fil("corde", tuple(m[i] - u[i] * .06 for i in range(3)), tuple(m[i] + u[i] * .06 for i in range(3)), r * 1.12, 10); return l


# les décors
def maquette_de_coque(g):
    """La table du maître : ses plans déroulés, le compas ouvert, et la maquette d'une péniche en membrures sur ses tins."""
    lx, lf, h = 2.1, .98, .84
    plateau(g, "bois", 0, 0, h - .06, lx, lf, 5, .06, .004, .03); g.b("brun", 0, 0, h - .17, lx - .22, lf - .2, .11, .006)
    for x in (-.86, .86):
        for f in (-.36, .36): g.b("bois", x, f, 0, .11, .11, h - .06, .014)
        g.b("brun", x, 0, .14, .06, .66, .09, .008)
    g.b("brun", 0, 0, .16, 1.7, .07, .08, .008)
    # les plans : grandes feuilles qui débordent, un coin qui rebique, la coupe et les lignes d'une coque
    def feuille(x, f, z, l, p, a, tombe=0.):
        c, s = math.cos(a), math.sin(a); n = 10
        def au(i, j):
            u, v = l * (i / n - .5), p * (j / 6 - .5); X, F = x + u * c - v * s, f + u * s + v * c; Z = z + .012 * (abs(2 * i / n - 1) ** 6) * (1 + math.sin(j))
            bord = lf / 2
            return (X, min(F, bord + .012), Z - (max(0, F - bord) * tombe if F > bord else 0))
        g.nappe("papier", [[au(i, j) for j in range(7)] for i in range(n + 1)], (0, 0, .0022)); return lambda u, v, dz=.0045: (x + u * c - v * s, f + u * s + v * c, z + dz)
    feuille(-.42, .1, h + .001, .92, .62, .1); q = feuille(.4, .16, h + .004, .96, .6, -.07)
    for v0, k in ((.07, 1), (-.13, .7)):
        for w in (0, .3, .65, 1): g.tube("noir", [q(-.38 + .76 * t / 10, v0 + .1 * k * w * (1 - abs(t / 5 - 1) ** 2.4) - .02) for t in range(11)], .0016, 3)
    for t in range(1, 10): u = -.38 + .076 * t; g.fil("noir", q(u, .05), q(u, .05 + .1 * (1 - abs(t / 5 - 1) ** 2.4)), .0013, 3)
    # le compas à pointes sèches, la règle, l'encrier, la chope d'étain
    A = (.83, .3, h + .05)
    for p in ((.72, .4, h + .008), (.66, .29, h + .008)): g.fus("fer", [A, p], [(.0085, .0085), (.002, .002)], 6)
    g.t("laiton", *A, [(-.012, .012), (.006, .017), (.02, .012), (.034, .006)], 10)
    g.b("clair", -.5, .4, h + .008, .56, .045, .009, .002); [g.b("noir", -.76 + .052 * k, .392 + .0, h + .0165, .002, .026 if k % 5 else .04, .0012) for k in range(11)]
    g.t("argent", -.93, .24, h, [(0, .046), (.01, .05), (.02, .044), (.12, .04), (.128, .044), (.129, .037), (.05, .036)], 16); g.tube("argent", [(-.93, .284, h + .11), (-.93, .33, h + .1), (-.93, .335, h + .055), (-.93, .288, h + .03)], .006, 6)
    rouleau_de_plan(g, (-1., -.36, h + .034), (-.52, -.42, h + .034), .032); rouleau_de_plan(g, (-.96, -.3, h + .026), (-.6, -.33, h + .026), .025)
    for k, (d, l) in enumerate(((0, .27), (.02, .25))): g.b(("cuir", "brun")[k], .84 + d, -.32, h + .045 * k, l, .2, .042, .006); g.b("papier", .84 + d + .006, -.318, h + .045 * k + .006, l - .004, .2, .029)
    # la maquette sur ses tins
    Z = h + .125; c = Coque(1.5, .42, .24, Z)
    g.b("brun", .06, -.12, h + .008, 1.24, .05, .035, .004)
    for x in (-.5, -.2, .1, .4, .62): g.b("brun", x, -.12, h + .008, .055, .3, .045, .006); g.b("bois", x, -.12, h + .05, .04, .06, Z - h - .05, .004)
    class Decale(Gestes):
        """Les mêmes gestes, l'axe de la coque reculé au fond de la table."""
        def fus(self, mat, pts, r, n=7): Gestes.fus(self, mat, [(x + .06, f - .12, z) for x, f, z in pts], r, n)
        def nappe(self, mat, grille, e): Gestes.nappe(self, mat, [[(x + .06, f - .12, z) for x, f, z in rang] for rang in grille], e)
    d = Decale(g.D, g.m, g.a); c.quillage(d, "brun", .013)
    for k in range(15): c.membrure(d, "clair", -.9 + 1.8 * k / 14, .0085, .02)
    for s in (-1, 1):
        for s0, s1 in ((.05, .17), (.18, .31), (.32, .45), (.46, .57)): c.virure(d, "clair", s0, s1, .005, s)
        c.virure(d, "brun", .93, .99, .008, s)
    for u in (-.55, -.2, .15, .5): a, b = c.point(u, .82, -1, .01), c.point(u, .82, 1, .01); d.fus("brun", [a, b], [(.012, .007)] * 2, 4)


def poulies_pendues(g):
    """Une solive ferrée où pendent les poulies de la Guilde, leurs crocs et leurs cordages lovés."""
    H = 1.72
    g.b("bois", 0, 0, H - .1, 1.7, .1, .1, .012)
    for x in (-.74, .74): g.b("fer", x, 0, H - .108, .05, .116, .118, .002)
    def croc_de_solive(x): g.tube("fer", [(x, -.052, H - .02), (x, -.066, H - .08), (x, -.03, H - .135), (x, .012, H - .15), (x, .03, H - .125)], .008, 6)
    def bout(x, f, z0, z1, r=.013): g.tube("corde", [(x, f, z0), (x + .006, f, (z0 + z1) / 2), (x, f, z1)], r, 6)
    for x, l, k, rouets, axe in ((-.62, .28, .26, 1, "f"), (-.2, .1, .36, 2, "f"), (.28, .42, .3, 1, "x"), (.66, .18, .22, 1, "f")):
        croc_de_solive(x); g.tore("corde", "f", x, 0, H - .175, .03, .012, (12, 5)); bout(x, 0, H - .2, H - .17 - l); poulie(g, x, 0, H - .2 - l, k, axe, x < .6, rouets)
        # le garant passe au rouet et pend en deux brins
        r = .27 * k; c = H - .2 - l - .84 * k; e = 0 if rouets == 1 else .17 * k
        w = lambda a, R: (x + R * math.cos(a), e, c + R * math.sin(a)) if axe == "f" else (x + e, R * math.cos(a), c + R * math.sin(a))
        fin = .06 + .1 * (x + .7)
        a, b = w(0, r), w(math.pi, r); g.tube("corde", [(a[0] + .004, a[1], fin), (a[0], a[1], c - .2 * k)] + [w(math.pi * t / 6, r) for t in range(7)] + [(b[0], b[1], c - .2 * k), (b[0] - .006, b[1], fin + .16)], .012, 5)
        for p, z in ((a, fin), (b, fin + .16)): g.t("corde", p[0], p[1], z - .035, [(0, .008), (.012, .021), (.03, .021), (.042, .012)], 7)
    # une glène pendue, d'un seul bout
    x = .02; croc_de_solive(x)
    for b in range(4):
        n = 18; R, L = .1 + .012 * b, .29 + .03 * b
        g.tube("corde", [(x + (R + g.a.uniform(-.004, .004)) * math.sin(TOUR * k / n) * (1.05 if k > 4 else 1), .03 + .02 * b - .03 * math.cos(TOUR * k / n) ** 2, H - .15 - L + L * math.cos(TOUR * k / n)) for k in range(n)] + [(x, .03 + .02 * b - .03, H - .15)], .012, 5)
    g.tube("corde", [(x - .05, .0, H - .3), (x + .0, .115, H - .31), (x + .07, .06, H - .3), (x + .03, -.02, H - .29), (x - .05, .0, H - .3)], .012, 5)


def etagere_d_accastillage(g):
    """L'étagère des accastilleurs : cordages lovés, poulies, caps-de-mouton, pots de brai, plans roulés et étoupe."""
    lx, lf, H = 1.96, .52, 2.16; zs = (.1, .62, 1.12, 1.6)
    for x in (-.95, 0, .95):
        for f in (-.22, .22): g.b("bois", x, f, 0, .075, .07, H - .03 * (x == 0), .008)
        for z in zs: g.b("brun", x, 0, z - .05, .05, .42, .05, .004)
    for z in zs: plateau(g, "bois", 0, 0, z, lx, lf, 3, .032, .006, .02)
    for x0, x1, z in ((-.93, -.05, .7), (.05, .93, 1.2)): g.fus("brun", [(x0, -.24, z - .55), (x1, -.24, z + .6)], [(.028, .012)] * 2, 4)
    Z = [z + .034 for z in zs]
    # en bas : les gros cordages
    for x, r, n in ((-.62, .2, 6), (-.2, .17, 5), (.36, .21, 7)):
        for k in range(n): glene(g, x + g.a.uniform(-.008, .008), .0, Z[0] + .032 * k, r + g.a.uniform(-.012, .008), 3, .017, brins=2)
    g.t("fer", .77, 0, Z[0], [(0, .1), (.02, .12), (.2, .13), (.21, .135), (.215, .12), (.15, .11)], 14); g.tube("fer", [(.77 - .13, 0, Z[0] + .19), (.7, 0, Z[0] + .32), (.77, 0, Z[0] + .355), (.84, 0, Z[0] + .32), (.77 + .13, 0, Z[0] + .19)], .008, 5)
    # au milieu : poulies couchées, caps-de-mouton enfilés, crocs
    for x, k in ((-.78, .2), (-.56, .24), (-.3, .2)): poulie(g, x, .06, Z[1] + 1.36 * k, k, "f", False)
    for i in range(8):
        x, z = .13 + .1 * (i % 5) + .05 * (i > 4), Z[1] + .055 + .088 * (i > 4); g.t("clair", x, .1, z, [(-.026, .035), (-.02, .05), (0, .053), (.02, .05), (.026, .035)], 14, "f")
        for a in (.5, 2.6, 4.71): g.t("fer", x + .022 * math.cos(a), .131, z + .022 * math.sin(a), [(-.004, .0085), (.001, .0085)], 7, "f")
    for i in range(3): x = .7 + .075 * i; g.fus("fer", [(x, .1, Z[1] + .008), (x, -.02, Z[1] + .012), (x + .01, -.1, Z[1] + .012), (x + .045, -.13, Z[1] + .012), (x + .055, -.09, Z[1] + .012)], [(.009, .008)] * 4 + [(.003, .003)], 6); g.tore("fer", "z", x, .115, Z[1] + .01, .018, .006, (10, 4))
    # au-dessus : pots de brai, étoupe, boîtes de clous
    for x, r, h in ((-.8, .075, .19), (-.62, .065, .15), (-.44, .08, .21)):
        g.t("terre", x, .03, Z[2], [(0, r * .75), (h * .3, r), (h * .7, r * .95), (h * .85, r * .7), (h, r * .82), (h * .98, r * .66), (h * .8, r * .6)], 14)
        g.t("brun", x + .02, .03, Z[2] + h * .75, [(0, .008), (.16, .007)], 6)
    for i in range(3): g.b("clair", .2 + .19 * i, .06, Z[2], .165, .3, .012); [g.b("clair", .2 + .19 * i + s * .076, .06, Z[2] + .01, .013, .3, .085) for s in (-1, 1)]; [g.b("clair", .2 + .19 * i, .06 + s * .144, Z[2] + .01, .14, .012, .085) for s in (-1, 1)]
    for i in range(48): x, f = .2 + .19 * (i % 3) + g.a.uniform(-.05, .05), .06 + g.a.uniform(-.1, .1); a = g.a.uniform(0, TOUR); l = .035 + .02 * (i % 3); g.fil("fer", (x, f, Z[2] + g.a.uniform(.02, .07)), (x + l * math.cos(a) * .8, f + l * math.sin(a), Z[2] + g.a.uniform(.04, .09)), .003 + .0015 * (i % 3), 4)
    g.sac("jute", .82, .0, Z[2], .12, .3); [g.fus("jute", [(-.22 + .05 * k, .1, Z[2] + .03 + .02 * (k % 2)), (-.2 + .05 * k, -.08, Z[2] + .04 + .03 * (k % 2))], [(.035, .03)] * 2, 7) for k in range(4)]
    # en haut : plans roulés en pyramide, une glène
    for r0 in range(3):
        for i in range(4 - r0): rouleau_de_plan(g, (-.86 + .1 * i + .05 * r0 , .22 - g.a.uniform(0, .05), Z[3] + .048 + .083 * r0), (-.86 + .1 * i + .05 * r0, -.2, Z[3] + .048 + .083 * r0), .046)
    for k in range(4): glene(g, .5, .02, Z[3] + .028 * k, .2 - .01 * k, 3, .015, brins=2)
    for k in range(3): g.t("bois", -.24 + .13 * k, .05, Z[3], [(0, .045), (.02, .05), (.1, .05), (.13, .02), (.22, .017), (.24, .024), (.25, .01)], 10)
    g.b("bois", 0, 0, H - .045, lx, .1, .045, .006)


def banc_d_epreuve(g):
    """Le banc où le maître rompt ses échantillons : un levier chargé de poids plie une barre sur deux couteaux ; barres rompues et pierres
    fendues, étiquetées."""
    lx, lf, h = 2.2, .84, .78
    plateau(g, "bois", 0, 0, h - .09, lx, lf, 4, .09, .003, .02)
    for x in (-.88, .88):
        for f in (-.3, .3): g.b("bois", x, f, 0, .14, .14, h - .09, .014)
        g.b("brun", x, 0, .1, .1, .5, .12, .008)
    g.b("brun", 0, 0, .12, 1.7, .1, .1, .008)
    # le bâti et son levier
    for f in (-.2, .06): g.b("bois", -.86, f, h, .13, .1, .72, .01)
    g.b("bois", -.86, -.07, h + .72, .17, .4, .09, .01); g.t("fer", -.86, -.07, h + .5, [(-.2, .02), (.2, .02)], 10, "f")
    bras = lambda x: h + .5 - .05 * (x + .86)
    g.fus("bois", [(-1., -.07, bras(-1.)), (-.4, -.07, bras(-.4)), (.98, -.07, bras(.98))], [(.045, .065), (.05, .07), (.03, .04)], 4)
    for x in (-.5, .5): g.b("fer", x, -.07, bras(x) - .074, .05, .108, .146, .002)
    # la barre à l'épreuve, pliée entre ses couteaux
    for x in (-.66, -.06): g.plaque("acier", [(x - .06, -.17, h), (x + .06, -.17, h), (x + .014, -.17, h + .17), (x - .014, -.17, h + .17)], (0, 1, 0), .2, .004)
    g.fus("fer", [(-.76, -.07, h + .195), (-.6, -.07, h + .18), (-.36, -.07, h + .135), (-.12, -.07, h + .18), (.04, -.07, h + .195)], [(.02, .013)] * 5, 4)
    g.b("acier", -.36, -.07, h + .148, .045, .09, bras(-.36) - .06 - h - .148, .006)
    # les poids de fonte au bout du levier
    x = .86; g.fil("fer", (x, -.07, bras(x) + .03), (x, -.07, h + .12), .009, 6)
    for k in range(4): g.t("fer", x, -.07, h + .012 + .066 * k, [(0, .125 - .014 * k), (.008, .13 - .014 * k), (.054, .13 - .014 * k), (.062, .125 - .014 * k)], 18)
    # les barres rompues, à leur étiquette
    for i, (x, f, a) in enumerate(((.12, .24, .12), (.12, .32, -.05), (.14, .16, .03))):
        c, s = math.cos(a), math.sin(a)
        for d, sens in ((-.02, -1), (.05, 1)): g.fus("fer", [(x + d * c, f + d * s, h + .014 + .012 * (i % 2)), (x + (d + sens * .24) * c, f + (d + sens * .24) * s, h + .014)], [(.011, .009), (.014, .014)], 4 + 4 * (i % 2))
    for x, f in ((-.24, .3), (.42, .22)): g.tube("corde", [(x, f, h + .02), (x + .03, f + .03, h + .006), (x + .05, f + .035, h + .004)], .003, 4); g.b("papier", x + .08, f + .04, h + .001, .075, .045, .002)
    # les cubes de pierre, dont un fendu, et la masse
    for x, f, k, m in ((-.86, .3, .13, "granit"), (-.7, .33, .11, "pierre"), (-.8, .31, .1, "granit")): g.b(m, x, f, h + (.13 if k == .1 else 0), k, k, k, .01)
    g.plaque("pierre", [(-.56, .24, h), (-.485, .24, h), (-.475, .24, h + .07), (-.5, .24, h + .125), (-.56, .24, h + .125)], (0, 1, 0), .12, .004); g.plaque("pierre", [(-.455, .25, h), (-.4, .25, h), (-.4, .25, h + .115), (-.44, .25, h + .11), (-.445, .25, h + .06)], (0, 1, 0), .12, .004)
    for _ in range(14): x, f = -.45 + g.a.uniform(-.13, .14), .36 + g.a.uniform(-.03, .03); k = g.a.uniform(.008, .02); g.b("pierre", x, f, h, k, k, k * .7, k * .2)
    g.fus("bois", [(.62, .3, h + .055), (.98, .34, h + .055)], [(.015, .018)] * 2, 8); g.b("fer", .6, .3, h, .09, .17, .11, .014)
    # sous le banc : les échantillons à venir
    for k in range(7): g.fil("fer", (-.72 + .02 * (k % 3), .0 + .055 * (k % 4) - .06, .24 + .035 * (k // 4)), (.72, .0 + .055 * (k % 4) - .07, .24 + .035 * (k // 4)), .014, 6)
    for x, k in ((.3, .2), (.52, .17)): g.b("granit" if k == .2 else "pierre", x, .3, 0, k, k, k, .014)


def gabarits_de_membrures(g):
    """Les gabarits des membrures pendus à leurs chevilles, du maître-couple à l'étrave, la règle flexible au-dessus."""
    lx, H = 2.3, 1.9; F = -.09
    for z in (.42, 1.72): g.b("bois", 0, F, z, lx, .04, .1, .006)
    for x in (-1.04, 0, 1.04): g.b("bois", x, F - .012, .1, .08, .03, 1.78, .004)
    c = Coque(6, 2.05, 1.18, 0)
    for k, (u, x, d) in enumerate(((0, -1.08, 0), (.5, -.93, .03), (.7, -.8, .06), (.82, -.7, .09), (.9, -.62, .12))):
        n = 12; pts = [c.point(u, i / n, 1) for i in range(n + 1)]; z0 = pts[0][2]; larg = .07 - .006 * k; f = F + .03 + d * .75
        q = [(x + b, 1.7 - .035 * k - (pts[-1][2] - z)) for _, b, z in pts]; q = [(a, max(b, .06)) for a, b in q]
        dedans = [(a - larg * (.35 + .65 * i / n), b + larg * (1 - i / n)) for i, (a, b) in enumerate(q)]
        for i in range(n): g.plaque("clair" if k % 2 else "bois", [(q[i][0], f, q[i][1]), (q[i + 1][0], f, q[i + 1][1]), (dedans[i + 1][0], f, dedans[i + 1][1]), (dedans[i][0], f, dedans[i][1])], (0, 1, 0), .016, .001)
        a, b = q[-1]; g.t("brun", a - larg * .5, F, b - .08, [(0, .011), (.17, .009), (.18, .013)], 7, "f")
    # les courbes d'étrave et la latte souple
    for k in range(3):
        x = .46 + .2 * k; f = F + .035 + .02 * k; R = .62 - .08 * k; n = 10
        arc = lambda r, i: (x + .5 - r * math.cos(math.pi * .5 * i / n) * .85, f, 1.66 - r * 1.25 * math.sin(math.pi * .5 * i / n))
        for i in range(n): g.plaque(("bois", "clair", "bois")[k], [arc(R, i), arc(R, i + 1), arc(R - .075, i + 1), arc(R - .075, i)], (0, 1, 0), .016, .001)
        g.t("brun", arc(R - .037, 0)[0], F, 1.64, [(0, .011), (.15, .009), (.16, .013)], 7, "f")
    g.tube("clair", [(-1.1 + 2.2 * k / 10, F + .035, 1.84 + .035 * math.sin(math.pi * k / 10)) for k in range(11)], .011, 4)
    for x in (.35, .62, .9): g.fus("brun", [(x, F + .035, .5), (x + .02, F + .035, .2)], [(.028, .01), (.02, .008)], 4); g.t("fer", x, F + .02, .5, [(0, .008), (.05, .007)], 6, "f")


def coque_en_chantier(g):
    """Une péniche en membrures sur ses tins : bordée jusqu'au bouchain, accorée, une échelle et deux échafauds à ses flancs."""
    Z = .62; c = Coque(8.4, 2.7, 1.55, Z)
    for k in range(8):
        x = -3.1 + 6.2 * k / 7; g.b("bois", x, 0, 0, .3, .96, .22, .02); g.b("brun", x, 0, .22, .26, .7, .2, .02); g.b("bois", x, 0, .42, .22, .42, Z - .5 + max(0, c.quille(2 * x / 8.4) - Z), .015)
    c.quillage(g, "bois", .085)
    for k in range(17): u = -.92 + 1.84 * k / 16; c.membrure(g, "clair" if k % 3 else "bois", u, .048, .16 + g.a.uniform(-.05, .06))
    for s in (-1, 1):
        for i in range(6):
            s0, s1 = .04 + .085 * i, .04 + .085 * i + .08
            bout = (.985, .985, .9, .985, .72, .45)[i] if s > 0 else (.985, .985, .985, .8, .55, .2)[i]
            c.virure(g, ("clair", "grise", "clair", "clair", "grise", "clair")[i], s0, s1, .035, s, -.985, bout, 14)
        c.virure(g, "bois", .9, .985, .05, s)
        c.virure(g, "bois", .66, .71, .045, s)
        # les accores
        for u in (-.6, -.15, .3, .7):
            x, f, z = c.point(u, .72, s); f1 = s * min(2.05, abs(f) + .72); g.fus("bois", [(x, f + s * .04, z), (x, f1, .03)], [(.05, .05)] * 2, 6); g.b("brun", x, f1, 0, .26, .2, .05, .01); g.plaque("brun", [(x - .1, f + s * .02, z - .1), (x + .1, f + s * .02, z - .1), (x + .1, f + s * .02, z + .12), (x - .1, f + s * .02, z + .12)], (0, s, 0), .05, .006)
    for u in (-.72, -.44, -.12, .2, .5, .76): a, b = c.point(u, .8, -1, .05), c.point(u, .8, 1, .05); g.fus("bois", [a, b], [(.075, .05)] * 2, 4)
    # la carlingue et des planches jetées dedans
    g.fus("bois", [(-2.9, 0, Z + .16), (2.9, 0, Z + .16)], [(.09, .07)] * 2, 4)
    for k in range(3): g.b("clair", -.6 + .12 * k, -.22 + .22 * k, c.point(0, .8, 1)[2] + .055 + .035 * (k == 1), 3.4, .19, .032, .004)
    # l'échafaud : deux tréteaux, trois planches, l'outil laissé
    for s, x0 in ((1, -1.35), (-1, 1.2)):
        F = s * 1.78
        for x in (x0 - .95, x0 + .95):
            for d in (-.17, .17):
                for e in (-1, 1): g.fus("brun", [(x + e * .16, F + d * 1.25, 0), (x, F + d, .92)], [(.034, .034)] * 2, 4)
            g.b("bois", x, F, .9, .12, .5, .09, .008)
        for k in range(2): g.b("clair", x0 + g.a.uniform(-.08, .08), F - .12 + .24 * k, .99, 2.5, .215, .04, .005)
        g.fus("bois", [(x0 + .3, F, 1.05), (x0 + .66, F + .05, 1.05)], [(.016, .02)] * 2, 6); g.plaque("fer", [(x0 + .26, F - .1, 1.035), (x0 + .35, F - .11, 1.035), (x0 + .34, F + .06, 1.035), (x0 + .28, F + .06, 1.035)], (0, 0, 1), .035, .004)
    # l'échelle contre le plat-bord
    x, f, z = c.point(.12, 1, 1); a, b = (x, f + .78, 0), (x, f + .06, z + .4)
    for e in (-.2, .2): g.fus("bois", [(a[0] + e, a[1], a[2]), (b[0] + e * .85, b[1], b[2])], [(.03, .036)] * 2, 6)
    for k in range(1, 9): t = k / 9; g.fil("bois", (x - .21, a[1] + (b[1] - a[1]) * t, b[2] * t), (x + .21, a[1] + (b[1] - a[1]) * t, b[2] * t), .018, 6)


def tins_de_cale(g):
    """Les tins d'une cale vide : deux files de billots chevillés, leurs longrines et leurs traverses, prêts à recevoir une quille."""
    for s in (-1, 1):
        for k in range(6):
            x = -3 + 1.2 * k + g.a.uniform(-.04, .04); m = ("bois", "grise")[(k + (s > 0)) % 2]
            g.b(m, x, s * .82, 0, .34, .46, .26, .025); g.b("bois", x + .01, s * .82, .26, .28, .34, .24, .02)
            g.fus("bois", [(x, s * 1.2, .03), (x, s * .95, .56)], [(.05, .05)] * 2, 4)
        g.b("bois", 0, s * .82, .5, 6.7, .24, .2, .02)
        clous(g, "fer", [(-3 + 1.2 * k, s * .82 + .122, .6) for k in range(6)] if s > 0 else [], .022)
    for k in range(5): x = -2.4 + 1.2 * k; g.b("grise" if k % 2 else "bois", x + g.a.uniform(-.05, .05), 0, .7, .22, 1.96, .17, .02)
    for x in (-2.95, 2.95): g.b("bois", x, 0, .7, .26, 1.9, .2, .02)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
