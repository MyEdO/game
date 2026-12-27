"""La Chapelle du Graal (#7264) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`. Une fresque est peinte sur les planches de sa travée : des teintes
passées, minces, cernées d'un trait brun ; ses cotes en mètres depuis le sol et l'axe de la travée."""
import math

import geometrie
from gestes import Gestes, P

TOUR = 2 * math.pi
FACE = (0, 1, 0)
# Une travée entre ses deux poteaux : sa demi-largeur, le dessous de son linteau.
DEMI, LINTEAU = .785, 3.16
COUCHE = .001


def aplat(g, mat, pts, f, e=.0007):
    """Une découpe peinte, son contour (x, haut) dans le plan du front."""
    if sum(a * d - c * b for (a, b), (c, d) in zip(pts, pts[1:] + pts[:1])) < 0:
        pts = pts[::-1]
    if e > .004:
        g.plaque(mat, [(x, f, z) for x, z in pts], FACE, e, .0015)
    else:  # une couche de peinture : son arête ne se voit pas
        geometrie.coque(g.m[mat], [[P(x, f + d, z) for x, z in pts] for d in (0, e)], mat)


def lisse(pts, n=4, ferme=True):
    """Le contour adouci qui passe par `pts` (Catmull-Rom)."""
    m = len(pts); r = []
    for i in range(m if ferme else m - 1):
        p0, p1, p2, p3 = (pts[(i + d) % m] if ferme else pts[min(m - 1, max(0, i + d))] for d in (-1, 0, 1, 2))
        for k in range(n):
            t = k / n; r.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return r if ferme else r + [pts[-1]]


def rond(x, z, r, n=14, k=1., a=0.):
    return [(x + r * k * math.cos(a + TOUR * j / n), z + r * math.sin(a + TOUR * j / n)) for j in range(n)]


class Fresque:
    """Le pinceau d'une fresque : chaque touche se pose sur la précédente."""

    def __init__(self, g):
        self.joints = planches_a_plat(g); linteau(g)
        self.g, self.f, self.encre, self.haut = g, .0262, "brun", LINTEAU - 3.58

    def trait(self, pts, r=.0035, mat=None):
        """Un trait de pinceau large de deux `r`, à peine plus haut que la couche qu'il cerne."""
        n, f = len(pts), self.f - .0003; anneaux = []
        for i, (x, z) in enumerate(pts):
            (a, b), (c, d) = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
            if (a, b) == (c, d): c, d = x, z
            m = math.hypot(c - a, d - b); u, v = r * (c - a) / m, r * (d - b) / m
            z += self.haut; anneaux.append([P(x - v, f, z + u), P(x + v, f, z - u), P(x, f + .0007, z)])
        geometrie.coque(self.g.m[mat or self.encre], anneaux, mat or self.encre)

    def courbe(self, pts, r=.0035, n=3):
        self.trait(lisse(pts, n, False), r)

    def forme(self, mat, pts, n=4, r=.0035):
        """Une forme peinte, cernée d'un trait ; droite si `n` est nul."""
        c = lisse(pts, n) if n else pts
        aplat(self.g, mat, [(x, z + self.haut) for x, z in c], self.f); self.f += COUCHE
        if r: self.trait(c + c[:1], r)

    def ruban(self, mat, pts, larges, n=4, r=.0035):
        """Une branche, un membre ou une lame le long de `pts`, sa demi-largeur à chaque point."""
        c = lisse([(*p, l) for p, l in zip(pts, larges)], n, False) if n else [(*p, l) for p, l in zip(pts, larges)]
        g, d = [], []
        for i, (x, z, l) in enumerate(c):
            (a, b, _), (e, h, _) = c[max(0, i - 1)], c[min(len(c) - 1, i + 1)]; m = math.hypot(e - a, h - b); u, v = (e - a) / m, (h - b) / m
            g.append((x - v * l, z + u * l)); d.append((x + v * l, z - u * l))
        self.forme(mat, g + d[::-1], 0, r)

    def epi(self, x, z, a, h, l=.078, n=6):
        """Un rameau feuillu en épi, du pied (`x`, `z`) vers l'angle `a`."""
        u, v, o = math.cos(a), math.sin(a), self.haut
        for k in range(n):
            t = h * (k + .5) / n; q = l * (1.15 - .75 * k / n)
            for s in (-1, 1):
                b = a + s * .62; c = (x + u * t + q * .6 * math.cos(b), z + v * t + q * .6 * math.sin(b))
                for m, e in (("brun", 1.14), ("pvert", 1)): aplat(self.g, m, [(c[0] + e * (q * .72 * math.cos(b) * i - q * .33 * math.sin(b) * j), c[1] + o + e * (q * .72 * math.sin(b) * i + q * .33 * math.cos(b) * j)) for i, j in ((-1, 0), (-.3, .9), (.4, .8), (1, 0), (.4, -.8), (-.3, -.9))], self.f + COUCHE * (k % 2) + (0 if m == "brun" else .0005))
        self.f += 2 * COUCHE; self.trait([(x, z), (x + u * h * 1.05, z + v * h * 1.05)], .003); self.f += COUCHE

    def lys(self, x, z, k):
        lys(self.g, "por", x, self.f + .0012, z + self.haut, k, .0007); self.f += 4 * COUCHE

    def vieillir(self):
        """Le bois qui revient sous la peinture : les joints des planches, et des écailles tombées dans leur fil."""
        a = self.g.a.uniform; self.haut = 0
        for _ in range(18):
            x, z, l, h = a(-.7, .6), a(.7, LINTEAU - .1), a(.03, .09), a(.0015, .003); aplat(self.g, "blanchi", [(x, z), (x + l * .4, z + h), (x + l, z + a(-.003, .003)), (x + l * .5, z - h)], self.f)
        self.f += COUCHE
        for z in self.joints: self.trait([(-DEMI + .005 + (2 * DEMI - .01) * k / 6, z + a(-.002, .002)) for k in range(7)], .0032)


def lys(g, mat, x, f, z, k, e=.012):
    """Une fleur de lys haute de deux `k`, en relief."""
    q = lambda pts, s=1: [(x + s * u * k, z + v * k) for u, v in pts]
    aplat(g, mat, q(lisse([(0, 1), (.2, .58), (.22, .3), (.08, -.12), (-.08, -.12), (-.22, .3), (-.2, .58)], 2)), f, e)
    for s in (-1, 1):
        aplat(g, mat, q(lisse([(.12, -.12), (.26, .22), (.5, .5), (.76, .42), (.8, .14), (.66, .02), (.62, .2), (.5, .22), (.4, .02), (.34, -.14)], 2), s), f - .001, e)
        aplat(g, mat, q([(.06, -.26), (.2, -.5), (.44, -.62), (.3, -.36), (.26, -.26)], s), f - .001, e)
    aplat(g, mat, q([(-.4, -.27), (.4, -.27), (.4, -.12), (-.4, -.12)]), f + .002, e); aplat(g, mat, q([(0, -.94), (.15, -.5), (.08, -.26), (-.08, -.26), (-.15, -.5)]), f, e)


def ecu(x, z, k, creux=0.):
    """Le contour d'un écu de demi-largeur `k`, sa tête creusée de `creux`."""
    return [(x + u * k, z + v * k) for u, v in lisse([(-1, 1.1), (-.5, 1.08 - creux), (0, 1.12), (.5, 1.08 - creux), (1, 1.1), (.99, .5), (.9, -.1), (.6, -.75), (0, -1.25), (-.6, -.75), (-.9, -.1), (-.99, .5)], 2)]


def bordure(g, mat, pts, f, r):
    g.tube(mat, [(x, f, z) for x, z in pts + pts[:1]], r, 5)


def planches_a_plat(g, z1=LINTEAU):
    """Les planches de la travée, d'un poteau à l'autre, inégales, un jour sombre entre elles ; rend leurs joints."""
    joints = []; g.b("brun", 0, .005, .01, 2 * DEMI, .01, z1 - .01); z = .01
    while z < z1 - .04:
        h = min(g.a.uniform(.19, .31), z1 - z)
        if z1 - z - h < .1: h = z1 - z
        g.b("blanchi", g.a.uniform(-.002, .002), .015, z, 2 * DEMI - .008, .018 + g.a.uniform(-.002, 0), h - g.a.uniform(.005, .011), .003); z += h; joints.append(z - .004)
    for _ in range(9):  # gerces du bois
        x, z, l = g.a.uniform(-.6, .4), g.a.uniform(.3, z1 - .2), g.a.uniform(.1, .32); g.tube("brun", [(x, .023, z), (x + l * .5, .024, z + g.a.uniform(-.008, .008)), (x + l, .023, z + g.a.uniform(-.01, .01))], .0025, 3)
    return joints[:-1]


def linteau(g, z=LINTEAU):
    """Le linteau équarri à la hache et la moulure qu'il porte."""
    n = 6; barre = [(P(-DEMI + 2 * DEMI * k / n, .065 + g.a.uniform(-.003, .003), z + .06), .062, .058 + g.a.uniform(-.004, .004), .01) for k in range(n + 1)]
    geometrie.barre(g.m["brun"], barre, geometrie.Y, geometrie.HAUT, "brun"); g.b("blanchi", 0, .07, z + .118, 2 * DEMI, .14, .028, .006)


def arc_peint(p, z0, h, l=.048, x1=DEMI - .03, coupe=None, tympan=False):
    """La bande brune qui cintre la travée : en plein `tympan`, ou coupée à ses deux coins."""
    if tympan:
        c = [(x1 * math.cos(math.pi * k / 20), z0 + h * math.sin(math.pi * k / 20)) for k in range(21)]
        p.ruban("rouille", c, [l / 2] * 21, 0)
        for k in range(1, 20):
            a, (x, z) = math.pi * k / 20, c[k]; s = (-1) ** k; p.trait([(x + .028 * (u * -math.sin(a) + v * math.cos(a)), z + .028 * (u * math.cos(a) + v * math.sin(a))) for u, v in ((-1.2, .1 * s), (-.6, .5 * s), (0, .1 * s), (.5, -.45 * s), (.8, -.1 * s), (.45, .1 * s))], .0026, "blanchi")
        return
    for s in (-1, 1):
        p.ruban("rouille", [(s * x1, z0), (s * (x1 - .05), z0 + h * .5), (s * (x1 - .2), z0 + h * .8), (s * (x1 - .42), z0 + h)], [l / 2] * 4, 3)


def visage(p, x, z, k, sens=0., fard=False):
    """Un visage au trait : sourcils, yeux, nez, bouche ; `fard` : ses joues et ses lèvres peintes."""
    if fard:
        for s in (-1, 1): p.forme("por", rond(x + s * .5 * k, z - .2 * k, .13 * k, 8), 0, 0)
        p.forme("rouille", [(x - .19 * k, z - .45 * k), (x - .06 * k, z - .38 * k), (x, z - .41 * k), (x + .06 * k, z - .38 * k), (x + .19 * k, z - .45 * k), (x, z - .56 * k)], 0, 0)
    for s in (-1, 1):
        a = x + s * .36 * k + sens * k; p.courbe([(a - .2 * k, z + .2 * k), (a, z + .27 * k), (a + .2 * k, z + .2 * k)], .0022, 2); p.trait([(a - .15 * k, z + .05 * k), (a, z + .1 * k), (a + .15 * k, z + .05 * k)], .0024); p.trait(rond(a, z + .05 * k, .045 * k, 6), .0026)
    p.trait([(x + sens * k, z + .1 * k), (x + (sens - .09) * k, z - .2 * k), (x + (sens + .05) * k, z - .22 * k)], .002); p.trait([(x + (sens - .14) * k, z - .46 * k), (x + (sens + .14) * k, z - .46 * k)], .0028)


def calice_peint(p, x, z, k):
    """Le Graal, sa coupe haute de `k` au-dessus de son nœud."""
    p.forme("por", [(x - .16 * k, z), (x + .16 * k, z), (x + .3 * k, z - .06 * k), (x - .3 * k, z - .06 * k)][::1], 0)
    q = lambda pts: [(x + u * k, z + v * k) for u, v in pts]
    p.forme("por", q([(-.32, 0), (.32, 0), (.3, .06), (.09, .14), (.06, .46), (.1, .54), (.06, .62), (.3, .76), (.43, 1.0), (.45, 1.24), (-.45, 1.24), (-.43, 1.0), (-.3, .76), (-.06, .62), (-.1, .54), (-.06, .46), (-.09, .14), (-.3, .06)]), 0)
    for v, u in ((1.14, .43), (.94, .38)): p.trait(q([(-u, v), (0, v - .05), (u, v)]), .0025)


def fresque_de_la_dame(g):
    """La Dame du Lac sous son long voile d'or, debout sur les eaux entre deux arbres, offre le Graal."""
    p = Fresque(g)
    m = lambda pts: [(-.06 - x, z) for x, z in pts]
    # l'eau, ses rides, l'oiseau qui s'y pose
    onde = [(-.77 + 1.54 * k / 24, 1.46 + .012 * math.sin(k * 1.35)) for k in range(25)]
    p.forme("pbleu", [(-.77, .5)] + onde + [(.77, .5)], 0, 0); p.trait(onde, .004)
    for k in range(5): p.trait([(-.7 + .11 * k + .05 * j, 1.35 - .1 * k + .008 * math.sin(j * 1.7 + k)) for j in range(9)], .0026)
    # les deux arbres
    for pts, w in (([(-.72, 1.3), (-.68, 1.95), (-.62, 2.5), (-.6, 2.95), (-.5, 3.3), (-.36, 3.5)], (.05, .045, .038, .028, .02, .012)), ([(-.66, 2.15), (-.55, 2.5), (-.44, 2.72)], (.03, .022, .012)), ([(-.62, 2.55), (-.71, 2.8), (-.7, 3.1), (-.66, 3.3)], (.026, .02, .014, .01)),
                   ([(.62, 1.3), (.6, 1.9), (.56, 2.5), (.46, 2.9), (.34, 3.16), (.28, 3.3)], (.046, .042, .036, .028, .02, .012)), ([(.57, 2.45), (.62, 2.9), (.56, 3.18)], (.026, .02, .012)), ([(.6, 2.05), (.68, 2.4), (.7, 2.62)], (.022, .016, .01)), ([(.42, 2.98), (.3, 3.0), (.22, 3.02)], (.018, .014, .008))):
        p.ruban("pbrun", pts, w, 3)
    for q in ((-.44, 2.7, 1.25, .38), (-.66, 3.22, 1.5, .3), (-.7, 2.74, 2.3, .12), (-.52, 2.44, .7, .2), (.27, 3.24, 1.75, .28), (.55, 3.12, 1.45, .36), (.25, 3.0, 2.9, .2), (.7, 2.56, 1.4, .34)): p.epi(*q)
    # le voile
    p.haut += .2; voile = [(-.03, 3.18), (.09, 3.12), (.17, 2.92), (.32, 2.58), (.5, 2.24), (.7, 1.95), (.3, 1.9), (-.03, 1.84), (-.36, 1.9), (-.74, 1.95), (-.56, 2.24), (-.38, 2.58), (-.23, 2.92), (-.15, 3.12)]; p.forme("por", voile)
    for x in (.36, .22, .44):
        for q in (lambda c: c, m): p.courbe(q([(.1, 2.98), (.1 + x * .5, 2.5), (.05 + x, 1.98)]), .0022)
    # la chevelure, la robe
    p.forme("rouille", [(-.03, 3.08), (.07, 3.03), (.125, 2.88), (.12, 2.74), (.17, 2.56), (-.03, 2.54), (-.23, 2.56), (-.18, 2.74), (-.185, 2.88), (-.13, 3.03)])
    for s in (-1, 1): [p.courbe([(-.03 + s * (.03 + .018 * k), 3.04), (-.03 + s * (.085 + .018 * k), 2.86), (-.03 + s * (.08 + .02 * k), 2.7), (-.03 + s * (.11 + .025 * k), 2.58)], .002) for k in range(3)]
    p.forme("pbleu", [(-.2, 2.64), (.14, 2.64), (.17, 2.4), (.11, 2.16), (.15, 1.86), (.28, 1.52), (.44, 1.27), (.2, 1.24), (.05, 1.27), (-.1, 1.23), (-.26, 1.27), (-.5, 1.26), (-.34, 1.52), (-.21, 1.86), (-.17, 2.16), (-.23, 2.4)])
    for pts in ([(-.03, 2.08), (-.06, 1.75), (.01, 1.5), (-.04, 1.27)], [(.03, 2.05), (.06, 1.7), (.02, 1.48), (.1, 1.28)], [(-.1, 2.05), (-.09, 1.75), (-.17, 1.5), (-.16, 1.26)], [(.12, 2.1), (.12, 1.8), (.2, 1.52), (.28, 1.28)], [(-.18, 2.1), (-.17, 1.8), (-.27, 1.52), (-.34, 1.28)], [(.07, 1.9), (.13, 1.6), (.12, 1.36)], [(-.14, 1.92), (-.2, 1.62), (-.24, 1.34)]): p.courbe(pts, .0028)
    # le cou, la gorge, le visage
    p.forme("blanchi", [(-.08, 2.8), (.02, 2.8), (.03, 2.7), (.12, 2.645), (.06, 2.56), (-.03, 2.52), (-.12, 2.56), (-.18, 2.645), (-.09, 2.7)], 3); p.forme("por", [(-.2, 2.645), (-.12, 2.55), (-.03, 2.51), (.06, 2.55), (.14, 2.645), (.15, 2.6), (.07, 2.51), (-.03, 2.465), (-.13, 2.51), (-.21, 2.6)], 0, .0025)
    p.forme("blanchi", [(-.03, 2.985), (.03, 2.965), (.045, 2.89), (.03, 2.81), (-.03, 2.765), (-.09, 2.81), (-.105, 2.89), (-.09, 2.965)], 4); visage(p, -.03, 2.87, .1, fard=True)
    # la couronne de feuilles sombres
    for k in range(13):
        a = math.pi * (k + .5) / 13; x, z = -.03 + .125 * math.cos(a), 2.965 + p.haut + .045 * math.sin(a); b = a + (.9 if k % 2 else -.7)
        aplat(g, "noir", [(x + .036 * (u * math.cos(b) - v * math.sin(b)), z + .036 * (u * math.sin(b) + v * math.cos(b))) for u, v in ((-1, 0), (0, .42), (1, 0), (0, -.42))], p.f + COUCHE * (k % 2))
    p.f += 2 * COUCHE
    # les manches qui tombent jusqu'à l'eau, les mains, le Graal
    manche = [(.13, 2.645), (.24, 2.56), (.31, 2.32), (.33, 2.06), (.47, 1.82), (.74, 1.68), (.68, 1.58), (.4, 1.6), (.22, 1.8), (.16, 2.02), (.1, 2.2), (.06, 2.3), (.1, 2.4), (.12, 2.52)]
    for q in (lambda c: c, m):
        p.forme("pbleu", q(manche))
        for pts in ([(.2, 2.55), (.24, 2.3), (.25, 2.0), (.36, 1.75)], [(.15, 2.45), (.19, 2.2), (.2, 1.98), (.27, 1.82)], [(.29, 2.3), (.3, 2.04), (.45, 1.76)]): p.courbe(q(pts), .0026)
        p.trait(q([(.13, 2.5), (.22, 2.48), (.28, 2.44)]), .0032)
    calice_peint(p, -.03, 2.06, .4)
    for q in (lambda c: c, m): p.forme("blanchi", q([(.13, 2.33), (.1, 2.4), (.04, 2.42), (.02, 2.39), (.03, 2.34), (.02, 2.3), (.08, 2.27)]), 3, .0028); [p.trait(q([(.1, 2.375 - .025 * k), (.035, 2.395 - .025 * k)]), .0018) for k in range(3)]
    p.haut -= .04; p.forme("pvert", [(-.66, 1.32), (-.58, 1.18), (-.5, 1.1), (-.38, 1.16), (-.3, 1.12), (-.36, 1.2), (-.46, 1.17), (-.5, 1.2), (-.56, 1.26)], 3)
    p.vieillir()
    # l'arc peint au-dessus du linteau
    p.f = .003; arc_peint(p, LINTEAU + .15, .5, .075, DEMI - .05, tympan=True); ecu_sombre(g, 0, 4.63)


def chateau(p, x, z, k):
    """Un château aux toits pointus sur sa colline."""
    q = lambda pts: [(x + u * k, z + v * k) for u, v in pts]
    p.forme("blanchi", q([(-.5, 0), (.52, 0), (.52, .5), (.2, .5), (.2, .3), (-.1, .3), (-.1, .45), (-.5, .45)]), 0)
    for u, v, l, h, t in ((-.36, .3, .3, .22, .5), (-.06, .3, .16, .12, .26), (.08, .5, .26, .34, .34), (.34, .45, .3, .2, .42), (.52, .3, .2, .2, .22)):
        p.forme("blanchi", q([(u - l / 2, v - .3), (u + l / 2, v - .3), (u + l / 2, v + h), (u - l / 2, v + h)]), 0); p.forme("pgris", q([(u - l * .68, v + h), (u + l * .68, v + h), (u, v + h + t)]), 0)
        p.trait(q([(u, v + h * .4), (u, v + h * .75)]), .006)
    p.trait(q([(-.36, 1.0), (-.36, 1.16), (-.24, 1.12), (-.36, 1.08)]), .0025)


def ecailles(p, pts, larges, r=.028):
    """Un corps de bête : son ruban et ses rangs d'écailles."""
    p.ruban("por", pts, larges, 5); c = lisse([(*q, l) for q, l in zip(pts, larges)], 5, False)
    for k in range(1, len(c) - 1, 2):
        x, z, l = c[k]; a, b = c[k + 1][0] - c[k - 1][0], c[k + 1][1] - c[k - 1][1]; m = math.hypot(a, b); u, v = a / m, b / m
        for j in range(-1, 2):
            o = j * l * .55; X, Z = x - v * o, z + u * o; p.trait([(X + r * (-v * math.cos(t) + u * math.sin(t)) * .8, Z + r * (u * math.cos(t) + v * math.sin(t)) * .8) for t in (0, .8, 1.57, 2.34, 3.14)], .0022)


def fresque_du_chevalier(g):
    """Le chevalier, l'épée haute, devant son château, contre le dragon qui l'étreint et le guerrier orque."""
    p = Fresque(g); arc_peint(p, 2.72, .82)
    p.courbe([(-.77, 2.8), (-.55, 2.92), (-.2, 2.95), (.1, 2.9)], .003, 5); chateau(p, -.34, 2.93, .46)
    # le dragon : son échine, sa patte griffue par-dessus l'épaule du chevalier, sa tête aux mâchoires ouvertes
    for k in range(9): z = 1.35 + .19 * k; x = .74 - .05 * math.sin((z - 1.3) * 2.6); p.forme("rouille", [(x - .09, z - .06), (x + .035, z + .05), (x - .09, z + .08)], 0)
    ecailles(p, [(.12, 1.0), (.42, 1.26), (.6, 1.68), (.56, 2.12), (.61, 2.5), (.66, 2.8), (.6, 3.0)], (.12, .14, .125, .1, .085, .078, .085))
    p.forme("por", [(.74, 3.06), (.7, 3.22), (.6, 3.28), (.5, 3.22), (.4, 3.2), (.31, 3.23), (.27, 3.16), (.3, 3.09), (.46, 3.08), (.5, 3.02), (.36, 2.99), (.31, 2.93), (.42, 2.88), (.58, 2.9), (.7, 2.95)], 3)
    p.forme("rouille", [(.3, 3.09), (.46, 3.08), (.5, 3.02), (.34, 2.985), (.38, 3.035)], 0, .002); p.ruban("rouille", [(.45, 3.03), (.34, 3.05), (.24, 3.02), (.18, 3.06)], (.014, .012, .009, .003), 3, .002)
    for k in range(4): p.forme("blanchi", [(.31 + .038 * k, 3.095), (.322 + .038 * k, 3.045), (.338 + .038 * k, 3.095)], 0, .0018); p.forme("blanchi", [(.34 + .034 * k, 2.99), (.352 + .034 * k, 3.03), (.366 + .034 * k, 2.992)], 0, .0018)
    for x, z, h in ((.6, 3.25, .2), (.68, 3.2, .17)): p.ruban("blanchi", [(x, z), (x + .05, z + h * .5), (x + .02, z + h)], (.026, .017, .004), 4)
    p.forme("blanchi", [(.47, 3.16), (.52, 3.19), (.57, 3.165), (.52, 3.145)], 2, .0025); p.trait(rond(.52, 3.165, .009, 7), .005); p.courbe([(.44, 3.2), (.52, 3.225), (.6, 3.18)], .005); p.trait(rond(.315, 3.18, .007, 6), .003)
    # la cape, les jambes, la cotte et le plastron du chevalier
    p.forme("rouille", [(-.12, 2.54), (.06, 2.54), (.24, 2.3), (.3, 1.9), (.34, 1.5), (.24, 1.62), (.16, 1.46), (.08, 1.58), (-.04, 1.44), (-.12, 1.6)], 2)
    for pts in ([(-.08, 1.95), (-.12, 1.6), (-.1, 1.25), (-.14, 1.0)], [(.04, 1.95), (.12, 1.62), (.1, 1.3), (.18, 1.02)]):
        p.ruban("pgris", pts, (.064, .05, .04, .034), 4); p.forme("pgris", rond(*pts[1], .048, 10), 0); x, z = pts[-1]; p.forme("pgris", [(x - .045, z + .02), (x + .045, z + .02), (x + .045, z - .045), (x - .15, z - .055), (x - .12, z - .02)], 0)
    p.forme("pbleu", [(-.2, 2.52), (.05, 2.5), (.07, 2.2), (.11, 1.85), (.17, 1.66), (.0, 1.7), (-.09, 1.64), (-.21, 1.7), (-.17, 1.9), (-.17, 2.2)], 3); p.lys(-.06, 1.98, .085)
    for pts in ([(-.12, 2.1), (-.14, 1.72)], [(.05, 2.1), (.09, 1.74)]): p.trait(pts, .0026)
    p.forme("pgris", [(-.22, 2.56), (-.08, 2.6), (.07, 2.54), (.075, 2.34), (.02, 2.2), (-.08, 2.17), (-.17, 2.2), (-.22, 2.34)], 4); p.courbe([(-.19, 2.42), (-.08, 2.36), (.05, 2.42)], .003); p.trait([(-.08, 2.58), (-.08, 2.2)], .0026)
    p.ruban("pbrun", [(-.19, 2.17), (-.08, 2.13), (.04, 2.17)], (.022,) * 3); p.forme("por", rond(-.08, 2.13, .032, 10), 0)
    # le heaume à visière en bec, son panache
    p.forme("rouille", [(-.06, 2.94), (.04, 3.02), (.15, 2.94), (.14, 2.8), (.08, 2.88), (.0, 2.88)], 3); p.forme("pgris", [(-.1, 2.96), (-.02, 2.91), (.0, 2.78), (-.03, 2.65), (-.09, 2.58), (-.16, 2.63), (-.19, 2.74), (-.16, 2.89)], 4)
    p.forme("pgris", [(-.07, 2.85), (-.17, 2.83), (-.29, 2.7), (-.17, 2.64), (-.06, 2.68)], 2, .0045); p.trait([(-.21, 2.785), (-.08, 2.78)], .008, "noir"); [p.trait(rond(-.17 + .03 * k, 2.71 - .005 * k, .006, 5), .002) for k in range(3)]
    # l'épée brandie, les deux bras
    u, v = -.87, -.49; q = lambda a, b: (.18 + a * u - b * v, 3.26 + a * v + b * u)
    p.forme("blanchi", [q(.02, .032), q(.95, .028), q(1.05, 0), q(.95, -.028), q(.02, -.032)], 0, .0045); p.trait([q(.04, 0), q(.93, 0)], .0024); p.ruban("pbrun", [q(0, .12), q(.015, 0), q(0, -.12)], (.013, .017, .013), 0); p.ruban("pbrun", [q(0, 0), q(-.16, 0)], (.013, .013), 0); p.forme("por", rond(*q(-.18, 0), .025, 10), 0)
    for a, b, c in (((-.2, 2.5), (-.27, 2.8), (.1, 3.2)), ((.07, 2.48), (.24, 2.74), (.27, 3.24))): p.ruban("pgris", [a, b, c], (.05, .042, .03), 5); p.forme("pgris", rond(*b, .04, 10), 0); p.forme("blanchi", rond(*c, .031, 8), 0)
    for x in (-.21, .07): p.forme("pgris", rond(x, 2.5, .065, 12, .95), 0); p.trait(rond(x, 2.5, .04, 10), .002)
    p.ruban("por", [(.55, 2.22), (.42, 2.5), (.24, 2.44)], (.062, .05, .042), 5)
    for k in range(3): p.ruban("brun", [(.25 - .01 * k, 2.47 - .045 * k), (.15, 2.5 - .055 * k), (.09, 2.43 - .055 * k)], (.017, .013, .003), 4, .002)
    # le guerrier orque au premier plan : sa hache, son dos, ses épaulières sanglées, sa tête de profil sous le casque à joue
    p.encre = "noir"
    p.ruban("pbrun", [(-.72, 1.3), (-.64, 1.95), (-.58, 2.5)], (.018, .02, .022), 0); p.forme("pgris", [(-.66, 2.4), (-.54, 2.36), (-.42, 2.46), (-.38, 2.62), (-.52, 2.66), (-.64, 2.62), (-.6, 2.52)], 3)
    p.forme("pvert", [(-.42, 1.98), (-.6, 1.86), (-.71, 1.62), (-.7, 1.38), (-.56, 1.2), (-.28, 1.14), (.02, 1.18), (.18, 1.34), (.2, 1.58), (.1, 1.82), (-.1, 1.96)], 4)
    for k in range(3): z = 1.3 + .13 * k; p.forme("pbrun", [(-.68 + .03 * k, z + .1), (-.4, z - .02), (-.1, z - .05), (.16 - .03 * k, z + .04), (.14 - .03 * k, z + .17), (-.12, z + .1), (-.4, z + .13), (-.64 + .03 * k, z + .24)], 3); [p.trait(rond(-.56 + .16 * i, z + .09 - .035 * math.sin(math.pi * i / 4), .011, 6), .0028, "por") for i in range(5)]
    p.ruban("rouille", [(-.6, 1.95), (-.34, 1.72), (-.04, 1.7), (.16, 1.8)], (.03, .034, .034, .028), 4); p.forme("por", rond(-.18, 1.7, .038, 10), 0)
    p.forme("pvert", [(-.36, 2.2), (-.1, 2.26), (.1, 2.18), (.16, 2.06), (.24, 1.99), (.19, 1.94), (.22, 1.87), (.17, 1.77), (.02, 1.72), (-.2, 1.76), (-.36, 1.92)], 3)
    p.trait([(.08, 1.885), (.215, 1.9)], .005); [p.forme("blanchi", [(x, 1.885), (x + .012, 1.945 + h), (x + .03, 1.888)], 0, .002) for x, h in ((.1, 0), (.155, .02))]; p.courbe([(.08, 2.1), (.13, 2.085), (.165, 2.06)], .005); p.trait(rond(.105, 2.055, .012, 7), .005); p.courbe([(-.02, 1.95), (.02, 1.85), (.0, 1.76)], .0026)
    p.forme("pbrun", [(-.46, 2.14), (-.44, 2.32), (-.33, 2.45), (-.17, 2.5), (.0, 2.42), (.09, 2.27), (.1, 2.15), (-.16, 2.09)], 4); p.ruban("pgris", [(-.49, 2.15), (-.18, 2.09), (.13, 2.16)], (.028,) * 3); p.forme("pbrun", [(-.2, 2.1), (-.03, 2.1), (-.04, 1.96), (-.1, 1.84), (-.19, 1.92)], 0)
    p.trait([(-.17, 2.5), (-.19, 2.12)], .003, "por"); [p.trait(rond(-.42 + .1 * k, 2.135 - .035 * math.sin(math.pi * k / 5), .01, 6), .0028) for k in range(6)]; p.trait(rond(-.11, 2.0, .014, 7), .003, "por")
    p.ruban("pvert", [(-.02, 1.5), (.14, 1.42), (.22, 1.52)], (.066, .06, .05), 5); p.forme("pvert", rond(.23, 1.55, .06, 12), 0); [p.trait([(.18, 1.59 - .028 * k), (.25, 1.59 - .028 * k)], .0025) for k in range(3)]
    # sa rondache tombée
    p.forme("pgris", rond(.5, 1.1, .19, 18), 0); p.forme("pbrun", rond(.5, 1.1, .12, 14), 0); p.forme("pgris", rond(.5, 1.1, .045, 10), 0); [p.trait(rond(.5 + .155 * math.cos(TOUR * k / 9), 1.1 + .155 * math.sin(TOUR * k / 9), .009, 6), .0025) for k in range(9)]
    p.vieillir()


def cheval(p, dx=0., robe="psuie"):
    """Un destrier qui se cabre vers la droite, bridé."""
    q = lambda pts: [(x + dx, z) for x, z in pts]
    for pts, w in (([(-.42, 1.75), (-.6, 1.45), (-.5, 1.15), (-.6, .86)], (.12, .062, .038, .036)), ([(-.3, 1.7), (-.4, 1.4), (-.26, 1.12), (-.34, .84)], (.12, .064, .04, .037))):
        p.ruban(robe, q(pts), w, 5); x, z = q(pts)[-1]; p.forme("brun", [(x - .05, z + .02), (x + .05, z + .02), (x + .08, z - .07), (x - .06, z - .07)], 0)
    p.ruban(robe, q([(-.55, 1.9), (-.7, 1.75), (-.72, 1.4), (-.66, 1.1)]), (.03, .06, .05, .012), 5)
    p.forme(robe, q([(-.56, 1.98), (-.4, 2.12), (-.16, 2.24), (.02, 2.5), (.14, 2.42), (.18, 2.2), (.14, 1.98), (.0, 1.8), (-.2, 1.68), (-.42, 1.6), (-.58, 1.72)]))
    for pts, w in (([(.06, 2.02), (.28, 2.2), (.4, 2.0), (.36, 1.84)], (.09, .05, .033, .03)), ([(.0, 1.95), (.14, 1.86), (.2, 1.6), (.08, 1.52)], (.09, .052, .033, .03))):
        p.ruban(robe, q(pts), w, 5); x, z = q(pts)[-1]; p.forme("brun", [(x - .045, z + .03), (x + .045, z + .02), (x + .03, z - .06), (x - .05, z - .05)], 0); a, b = q(pts)[2]; p.trait([(a - .05, b), (a + .05, b + .01)], .004)
    # l'encolure, la tête busquée, la crinière
    p.forme("brun", q([(-.12, 2.3), (-.14, 2.6), (.0, 2.9), (.12, 3.0), (.1, 2.86), (.08, 2.6), (.02, 2.4)]), 3)
    p.forme(robe, q([(-.06, 2.3), (-.04, 2.6), (.06, 2.86), (.17, 2.99), (.19, 3.07), (.23, 2.98), (.31, 2.88), (.38, 2.72), (.43, 2.58), (.4, 2.5), (.32, 2.49), (.26, 2.58), (.18, 2.6), (.16, 2.42), (.18, 2.2)]), 3)
    p.trait(rond(.26 + dx, 2.85, .014, 7), .006); p.trait(rond(.39 + dx, 2.555, .008, 6), .004); p.trait(q([(.41, 2.525), (.34, 2.53)]), .003)
    for pts in ([(.18, 2.97), (.22, 2.8), (.27, 2.6)], [(.31, 2.88), (.27, 2.74), (.2, 2.68)], [(.36, 2.62), (.3, 2.57)], [(.37, 2.52), (.24, 2.36), (.02, 2.42)]): p.ruban("por", q(pts), [.009] * len(pts), 2, .002)
    p.forme("por", rond(.35 + dx, 2.545, .02, 9), 0, .002)


def cavalier(p, dx=0.):
    """Son chevalier en selle : la jambe d'acier, la cotte au lys, le heaume, l'écu."""
    q = lambda pts: [(x + dx, z) for x, z in pts]
    p.forme("rouille", q([(-.5, 2.02), (-.44, 2.2), (-.2, 2.2), (-.1, 2.36), (-.02, 2.32), (-.1, 2.1), (-.28, 1.98)]), 3)
    p.ruban("pgris", q([(-.3, 2.28), (-.08, 2.18), (-.12, 1.9), (-.16, 1.7)]), (.08, .062, .048, .04), 5); p.forme("pgris", rond(-.08 + dx, 2.18, .056, 10), 0); p.forme("pgris", q([(-.21, 1.72), (-.12, 1.72), (.02, 1.66), (.0, 1.63), (-.2, 1.64)]), 0)
    p.forme("blanchi", q([(-.46, 2.78), (-.3, 2.84), (-.17, 2.76), (-.16, 2.5), (-.13, 2.24), (-.28, 2.18), (-.46, 2.24), (-.45, 2.5)]), 4); p.lys(-.31 + dx, 2.5, .13)
    p.forme("pgris", q([(-.38, 3.0), (-.38, 3.12), (-.3, 3.2), (-.2, 3.14), (-.18, 2.98), (-.2, 2.86), (-.36, 2.86)]), 3); p.trait(q([(-.27, 3.04), (-.18, 3.03)]), .006); p.trait(q([(-.24, 3.18), (-.23, 2.88)]), .0025); p.ruban("rouille", q([(-.3, 3.2), (-.42, 3.32), (-.6, 3.26), (-.68, 3.1)]), (.02, .045, .035, .008), 4)
    p.ruban("pbrun", q([(-.7, 2.42), (.62, 3.36)]), (.014, .01), 0); p.forme("blanchi", q([(.6, 3.36), (.74, 3.45), (.63, 3.33)]), 0)
    p.ruban("pgris", q([(-.42, 2.72), (-.4, 2.5), (-.2, 2.76)]), (.055, .046, .034), 5); p.forme("pgris", rond(-.42 + dx, 2.72, .07, 11), 0)


def fresque_au_destrier(g):
    """Un chevalier errant sur son destrier noir, la lance levée."""
    p = Fresque(g)
    arc_peint(p, 2.72, .82); p.forme("blanchi", [(-.77, .62), (-.4, .74), (.1, .7), (.5, .8), (.77, .74), (.77, .5), (-.77, .5)], 3); cheval(p); cavalier(p)
    for x, h in ((.52, .2), (.6, .28), (.68, .18), (-.7, .16)): p.trait([(x, .74), (x + .02, .74 + h)], .004); p.trait([(x, .74), (x - .04, .74 + h * .7)], .003)
    p.vieillir()


def fresque_du_serment(g):
    """Le serment : le chevalier à genoux au bord du lac, d'où une main lève le Graal."""
    p = Fresque(g)
    arc_peint(p, 2.72, .82); onde = [(-.1 + .87 * k / 14, 1.34 + .012 * math.sin(k * 1.4)) for k in range(15)]
    p.forme("pbleu", [(-.1, .5)] + onde + [(.77, .5)], 0, 0); p.trait(onde, .004); [p.trait([(.0 + .1 * k + .05 * j, 1.22 - .1 * k + .008 * math.sin(j * 1.7 + k)) for j in range(8)], .0026) for k in range(5)]
    p.forme("blanchi", [(-.77, 1.24), (-.4, 1.28), (-.1, 1.22), (.02, 1.1), (-.1, .9), (-.77, .8)], 3)
    # les rayons, la main, le Graal
    for k in range(9): a = math.pi * (k + .5) / 9; p.trait([(.42 + .22 * math.cos(a), 2.4 + .22 * math.sin(a)), (.42 + (.36 + .05 * (k % 2)) * math.cos(a), 2.4 + (.36 + .05 * (k % 2)) * math.sin(a))], .004, "por")
    p.ruban("pbleu", [(.46, 1.3), (.45, 1.6), (.43, 1.86)], (.1, .07, .05), 4); p.ruban("blanchi", [(.43, 1.84), (.42, 2.0), (.42, 2.1)], (.032, .028, .034), 4); calice_peint(p, .42, 2.08, .36); p.forme("blanchi", [(.36, 2.12), (.4, 2.2), (.47, 2.2), (.48, 2.12), (.42, 2.07)], 3)
    # le saule
    p.ruban("pbrun", [(-.7, 1.2), (-.66, 1.9), (-.7, 2.5), (-.56, 2.95), (-.3, 3.2)], (.06, .05, .042, .03, .014), 4)
    for x, z, a, h in ((-.3, 3.2, -1.1, .4), (-.44, 3.1, -1.4, .5), (-.58, 2.94, -1.5, .55), (-.1, 3.24, -.9, .32), (-.62, 3.0, 1.4, .36), (-.4, 3.14, .8, .3)): p.epi(x, z, a, h, .066, 7)
    # le chevalier à genoux, l'épée plantée
    p.forme("rouille", [(-.42, 2.2), (-.3, 2.24), (-.26, 1.9), (-.34, 1.5), (-.46, 1.24), (-.68, 1.22), (-.62, 1.5), (-.54, 1.9)], 4)
    p.ruban("pgris", [(-.34, 1.62), (-.08, 1.66), (-.06, 1.3)], (.08, .065, .045), 5); p.forme("pgris", rond(-.08, 1.66, .06, 10), 0); p.ruban("pgris", [(-.36, 1.6), (-.24, 1.32), (-.5, 1.28)], (.08, .062, .04), 5)
    p.forme("blanchi", [(-.42, 2.18), (-.28, 2.24), (-.16, 2.14), (-.17, 1.86), (-.14, 1.56), (-.3, 1.5), (-.44, 1.56), (-.42, 1.86)], 4); p.lys(-.28, 1.92, .1)
    p.forme("pbrun", [(-.32, 2.52), (-.22, 2.54), (-.16, 2.46), (-.24, 2.42), (-.27, 2.26), (-.36, 2.28), (-.38, 2.42)], 3); p.forme("blanchi", [(-.26, 2.48), (-.18, 2.47), (-.145, 2.38), (-.17, 2.28), (-.24, 2.26), (-.28, 2.36)], 3); p.courbe([(-.225, 2.415), (-.2, 2.425), (-.165, 2.41)], .0022); p.trait(rond(-.19, 2.395, .006, 6), .0026); p.trait([(-.15, 2.39), (-.138, 2.345), (-.155, 2.34)], .002); p.trait([(-.185, 2.3), (-.155, 2.305)], .0026, "rouille")
    p.ruban("blanchi", [(.0, 2.08), (.0, 1.26)], (.022, .014), 0); p.ruban("por", [(-.12, 2.1), (.0, 2.1), (.12, 2.1)], (.014, .018, .014), 0); p.ruban("pbrun", [(.0, 2.1), (.0, 2.24)], (.013, .013), 0); p.forme("por", rond(.0, 2.26, .026, 10), 0)
    p.ruban("pgris", [(-.28, 2.12), (-.2, 1.94), (.0, 2.14)], (.056, .046, .034), 5); p.forme("pgris", rond(-.29, 2.12, .068, 11), 0); p.forme("blanchi", rond(.0, 2.15, .034, 8), 0); p.vieillir()


def flots(p, z, creux=.02, n=5):
    """La mer jusqu'au bas de la travée : sa crête et ses rides."""
    onde = [(-.77 + 1.54 * k / 28, z + creux * math.sin(k * 1.35)) for k in range(29)]; p.forme("pbleu", [(-.77, .5)] + onde + [(.77, .5)], 0, 0); p.trait(onde, .004)
    for k in range(n): p.trait([(-.72 + .13 * k + .055 * j, z - .1 - .11 * k + .009 * math.sin(j * 1.7 + k)) for j in range(9)], .0026)


def fresque_au_navire(g):
    """La nef au lys qui mène les chevaliers, toutes voiles gonflées, vers le soleil levant."""
    p = Fresque(g); arc_peint(p, 2.72, .82)
    for k in range(11): a = .12 + .27 * k; p.trait([(.5 + .2 * math.cos(a), 2.98 + .2 * math.sin(a)), (.5 + (.3 + .05 * (k % 2)) * math.cos(a), 2.98 + (.3 + .05 * (k % 2)) * math.sin(a))], .004, "por")
    p.forme("por", rond(.5, 2.98, .16, 20), 0); visage(p, .5, 2.97, .12); flots(p, 1.42)
    for x, z1 in ((-.04, 3.22), (-.46, 2.7), (.36, 2.62)): p.ruban("pbrun", [(x, 1.6), (x, z1)], (.02, .012), 0); p.forme("rouille", [(x, z1), (x - .2, z1 - .035), (x - .13, z1 - .06), (x - .21, z1 - .1), (x, z1 - .1)], 2)
    for x, z, l, h in ((-.04, 2.98, .36, .78), (-.46, 2.52, .2, .5), (.36, 2.44, .2, .48)):
        p.forme("blanchi", [(x - l, z), (x + l, z), (x + l * 1.12, z - h * .5), (x + l * .9, z - h), (x, z - h * .93), (x - l * .9, z - h), (x - l * .72, z - h * .5)], 4); p.ruban("pbrun", [(x - l * 1.08, z), (x + l * 1.08, z)], (.013, .013), 0)
        for k in (-.5, .5): p.courbe([(x + k * l, z), (x + k * l * 1.2, z - h * .5), (x + k * l * .9, z - h * .95)], .0022)
    p.lys(0, 2.6, .24)
    p.forme("pbrun", [(-.68, 1.98), (-.5, 1.96), (-.48, 1.78), (.3, 1.76), (.34, 1.92), (.6, 2.02), (.7, 2.0), (.56, 1.72), (.42, 1.46), (.1, 1.36), (-.34, 1.38), (-.58, 1.52)], 2)
    for z in (1.68, 1.56, 1.46): p.courbe([(-.6 + (1.7 - z), z + .02), (-.1, z - .03), (.5 - (1.7 - z) * .6, z + .03)], .003)
    for k in range(5): x = -.36 + .15 * k; p.forme(("rouille", "blanchi")[k % 2], [(x + .058 * u, 1.72 + .062 * v) for u, v in ((-1, 1), (1, 1), (.9, 0), (0, -1.2), (-.9, 0))], 0, .003)
    onde = [(-.77 + 1.54 * k / 28, 1.36 + .02 * math.sin(k * 1.35 + 2)) for k in range(29)]; p.forme("pbleu", [(-.77, 1.24)] + onde + [(.77, 1.24)], 0, 0); p.trait(onde, .004)
    for x, z in ((-.62, 3.05), (-.45, 3.2), (.15, 3.32)): p.courbe([(x - .07, z + .02), (x - .03, z + .035), (x, z), (x + .03, z + .035), (x + .07, z + .02)], .003)
    p.vieillir()


def fresque_au_cerf(g):
    """Le cerf blanc couché dans la clairière, qui garde le Graal entre ses bois."""
    p = Fresque(g); arc_peint(p, 2.72, .82); p.forme("pvert", [(-.77, 1.5), (-.4, 1.62), (.1, 1.56), (.5, 1.64), (.77, 1.55), (.77, .5), (-.77, .5)], 3)
    for s in (-1, 1):
        q = lambda pts: [(s * x, z) for x, z in pts]
        for pts, w in (([(.66, 1.2), (.63, 2.0), (.68, 2.7), (.6, 3.3)], (.07, .055, .045, .03)), ([(.64, 2.3), (.52, 2.6), (.46, 2.9)], (.03, .022, .012)), ([(.66, 2.7), (.5, 3.0), (.36, 3.2)], (.028, .02, .01))): p.ruban("pbrun", q(pts), w, 4)
        for x, z, a, h in ((.46, 2.86, 1.7, .36), (.36, 3.16, 2.2, .26), (.6, 3.2, 1.9, .3)): p.epi(s * x, z, a if s > 0 else math.pi - a, h, .07, 6)
    for k in range(13): a = math.pi * (k + .5) / 13; p.trait([(.02 + .2 * math.cos(a), 3.0 + .2 * math.sin(a)), (.02 + (.32 + .05 * (k % 2)) * math.cos(a), 3.0 + (.32 + .05 * (k % 2)) * math.sin(a))], .004, "por")
    p.forme("blanchi", [(-.4, 1.98), (-.18, 2.06), (.1, 2.02), (.34, 1.92), (.44, 1.72), (.36, 1.52), (.05, 1.44), (-.3, 1.46), (-.46, 1.62), (-.48, 1.84)], 4); p.courbe([(.2, 1.94), (.12, 1.76), (.26, 1.56)], .003)
    for pts in ([(-.3, 1.62), (-.52, 1.48), (-.3, 1.36), (-.1, 1.38)], [(.26, 1.58), (.5, 1.46), (.3, 1.34), (.12, 1.36)]): p.ruban("blanchi", pts, (.062, .042, .03, .024), 4)
    p.forme("blanchi", [(-.3, 2.0), (-.2, 2.24), (-.12, 2.4), (.04, 2.42), (.1, 2.24), (.12, 2.0), (-.08, 1.88)], 4); [p.courbe([(-.16 + .06 * k, 2.26 - .02 * k), (-.18 + .06 * k, 2.12), (-.14 + .06 * k, 1.98)], .0024) for k in range(4)]
    for s in (-1, 1):
        q = lambda u, v: (.0 + s * u, 2.6 + v)
        p.forme("blanchi", [q(.07, -.02), q(.2, .06), q(.17, -.04), q(.09, -.08)], 2)
        for pts, w in (([q(.04, .04), q(.12, .18), q(.27, .3), q(.3, .52)], (.018, .016, .013, .004)), ([q(.12, .18), q(.09, .3), q(.13, .4)], (.013, .01, .003)), ([q(.22, .27), q(.18, .4), q(.21, .5)], (.011, .009, .003)), ([q(.05, .06), q(.17, .08), q(.24, .15)], (.012, .009, .003))): p.ruban("pbrun", pts, w, 4, .0028)
    p.forme("blanchi", [(-.08, 2.66), (.08, 2.66), (.09, 2.54), (.05, 2.38), (.035, 2.3), (-.035, 2.3), (-.05, 2.38), (-.09, 2.54)], 4); p.forme("noir", rond(0, 2.325, .024, 8), 0, .002)
    for s in (-1, 1): p.trait(rond(s * .052, 2.54, .01, 7), .006)
    calice_peint(p, 0, 2.86, .24); p.vieillir()


def fresque_au_siege(g):
    """Le siège : les chevaliers au pied du château, ses bannières au lys, l'échelle dressée."""
    p = Fresque(g); arc_peint(p, 2.72, .82); p.forme("pvert", [(-.77, 1.42), (-.3, 1.72), (.2, 1.8), (.77, 1.62), (.77, .5), (-.77, .5)], 4)
    p.forme("pgris", [(-.5, 1.6), (.56, 1.62), (.56, 2.42), (-.5, 2.42)], 0)
    for k in range(6): p.forme("pgris", [(-.5 + .19 * k, 2.42), (-.39 + .19 * k, 2.42), (-.39 + .19 * k, 2.52), (-.5 + .19 * k, 2.52)], 0)
    for x, l, z in ((-.52, .13, 2.78), (.56, .13, 2.78), (.06, .17, 3.0)):
        p.forme("pgris", [(x - l, 1.6), (x + l, 1.6), (x + l, z), (x - l, z)], 0); p.forme("rouille", [(x - l * 1.25, z), (x + l * 1.25, z), (x, z + l * 2.3)], 0); p.forme("noir", [(x - .022, z - .3), (x + .022, z - .3), (x + .022, z - .17), (x, z - .13), (x - .022, z - .17)], 0, 0)
        for k in range(5): h = 1.75 + .2 * k; p.trait([(x - l, h), (x + l, h)], .002); p.trait([(x + l * (.4 if k % 2 else -.3), h), (x + l * (.4 if k % 2 else -.3), h + .2)], .002)
    p.forme("pbrun", [(-.08, 1.68), (.2, 1.68), (.2, 1.98), (.14, 2.12), (.06, 2.17), (-.02, 2.12), (-.08, 1.98)], 0); [p.trait([(-.05 + .055 * k, 1.68), (-.05 + .055 * k, 2.1)], .003) for k in range(5)]
    p.forme("pbleu", [(-.08, 2.8), (.2, 2.8), (.2, 2.4), (.06, 2.3), (-.08, 2.4)], 0); p.lys(.06, 2.6, .12)
    for s in (-1, 1): p.ruban("pbrun", [(-.62 + .055 * s, 1.1), (-.3 + .055 * s, 2.5)], (.011, .011), 0)
    for k in range(9): x, z = -.6 + .032 * k, 1.2 + .14 * k; p.trait([(x - .06, z), (x + .06, z)], .006)
    for x, z, robe in ((-.2, 1.12, "rouille"), (.16, 1.0, "blanchi"), (.5, 1.14, "pbleu")):
        p.ruban("pbrun", [(x + .15, z - .1), (x + .15, z + .92)], (.009, .007), 0); p.forme("rouille", [(x + .15, z + .9), (x + .02, z + .86), (x + .06, z + .8), (x + .01, z + .74), (x + .15, z + .73)], 0)
        for s in (-1, 1): p.ruban("pgris", [(x + .035 * s, z + .1), (x + .05 * s, z - .3)], (.032, .024), 0)
        p.forme(robe, [(x - .1, z + .42), (x + .1, z + .42), (x + .09, z + .2), (x + .13, z - .04), (x - .13, z - .04), (x - .09, z + .2)], 2); p.ruban("pgris", [(x + .1, z + .38), (x + .17, z + .24), (x + .15, z + .36)], (.03, .026, .02), 3)
        p.forme("pgris", [(x - .06, z + .46), (x + .06, z + .46), (x + .062, z + .58), (x, z + .66), (x - .062, z + .58)], 3); p.trait([(x - .045, z + .56), (x + .045, z + .56)], .005); p.forme("pbrun", ecu(x - .1, z + .2, .1), 0); p.lys(x - .1, z + .2, .055)
    p.vieillir()


# les bois sculptés
def madrier(g, mat, x, f, z0, z1, lx, lf, jeu=.008, pas=.42):
    """Un poteau équarri à la hache : ses sections un rien inégales, ses gerces."""
    n = max(2, round((z1 - z0) / pas)); a = g.a.uniform
    geometrie.barre(g.m[mat], [(P(x + a(-jeu, jeu) * .5, f + a(-jeu, jeu) * .5, z0 + (z1 - z0) * k / n), lx / 2 + a(-jeu, 0), lf / 2 + a(-jeu, 0), .012 + a(0, .008)) for k in range(n + 1)], geometrie.X, geometrie.Y, mat)
    for _ in range(2):
        u, z, h = a(-.34, .34) * lx, a(z0 + .4, z1 - 1.2), a(.3, .8); g.fus("brun", [(x + u, f + lf / 2 - .008, z), (x + u + a(-.012, .012), f + lf / 2 - .005, z + h / 2), (x + u + a(-.012, .012), f + lf / 2 - .008, z + h)], [(.002, .004), (.007, .007), (.002, .004)], 5)


def rinceau(g, mat, x, f, z, k, s):
    """Une volute en S, haute de deux `k`, du côté `s`."""
    pts = lisse([(.12, .3), (.3, .25), (.32, .6), (.1, .95), (-.2, .8), (-.22, .4), (.05, 0), (.28, -.35), (.22, -.8), (-.08, -.95), (-.28, -.65), (-.2, -.35)], 2, False)
    g.tube(mat, [(x + s * u * k, f, z + v * k) for u, v in pts], k * .09, 4)


MUR = 6.05


def niche(g, x, f, z0, z1, l, champ="rouille", cadre="clair", e=.014):
    """Une niche en ogive au front : son champ peint et le jonc qui la borde ; rend son axe."""
    m = l / 2; h = l * .8; c = [(x - m, z0), (x + m, z0), (x + m, z1 - h), (x + m * .72, z1 - h * .5), (x, z1), (x - m * .72, z1 - h * .5), (x - m, z1 - h)]
    aplat(g, champ, c, f, .006); bordure(g, cadre, c, f + e * .5, e * .7)


def poteau(g, pendre):
    """Un poteau du mur : son collier gris, sa niche rouge aux rinceaux d'argent, son lys, sa tête bleuie."""
    l, p = .3, .2; f = p / 2
    madrier(g, "grise", 0, 0, 0, MUR, l, p)
    for z, h, o, m in ((2.91, .035, .03, "sable"), (2.945, .06, .05, "sable"), (3.005, .03, .025, "sable"), (3.8, .035, .03, "brun")): g.b(m, 0, 0, z, l + 2 * o, p + 2 * o, h, .012)
    g.b("grise", 0, .004, 3.035, l + .012, p + .012, .765, .012); niche(g, 0, f + .008, 3.08, 3.76, .19)
    F = f + .016; lys(g, "pgris", 0, F, 3.58, .062, .006)
    for z in (3.4, 3.18): [rinceau(g, "pgris", s * .042, F + .003, z, .058, s) for s in (-1, 1)]; g.fil("pgris", (0, F + .003, z - .05), (0, F + .003, z + .045), .004, 4)
    aplat(g, "pgris", [(-.03, 3.27), (0, 3.28), (.03, 3.27), (0, 3.325)], F, .005)
    g.b("rouille", 0, .004, 3.835, l + .024, p + .024, .37, .014); lys(g, "pgris", 0, f + .014, 4.03, .13, .01); g.b("brun", 0, 0, 4.205, l + .05, p + .05, .04, .012)
    g.b("grise", 0, .003, 4.245, l + .008, p + .008, 1.5, .012); [g.b("brun", s * .118, f + .006, 4.29, .012, .006, 1.42) for s in (-1, 1)]
    lys(g, "brun", 0, f + .006, 4.98, .11, .01); [rinceau(g, "brun", s * .052, f + .008, z, .15, s * t) for z, t in ((4.6, 1), (5.36, -1)) for s in (-1, 1)]
    for z, h, o in ((5.745, .05, .03), (5.795, .06, .055), (5.855, MUR - 5.856, .03)): g.b("brun" if h < .1 else "grise", 0, 0, z, l + 2 * o, p + 2 * o, h, .012)
    pendre(g, f)


def pendu(g, x, f, z, mat, k):
    """Un petit écu au lys d'argent pendu à son clou par deux cordons."""
    haut = z + 1.1 * k + .13; g.t("fer", x + .006, f - .002, haut, [(0, .008), (.03, .007), (.034, .012), (.04, .011)], 6, "f")
    for s in (-1, 1): g.fil("corde", (x, f + .026, haut), (x + s * k * .72, f + .024, z + k * .98), .0045, 4)
    c = ecu(x, z, k, .16); aplat(g, mat, c, f + .008, .03); bordure(g, "clair" if mat != "rouille" else "brun", c, f + .036, .006); lys(g, "pgris", x, f + .036, z, k * .52, .006)


def poteau_aux_ecussons(g):
    poteau(g, lambda g, f: (pendu(g, -.03, f, 2.4, "rouille", .105), pendu(g, .02, f, 1.68, "brule", .098)))


def poteau_a_l_encensoir(g):
    def pendre(g, f):
        """Un encensoir de laiton et une louche d'huile, au bout de leurs longs cordons."""
        g.t("fer", .03, f - .002, 2.74, [(0, .009), (.05, .008), (.055, .014), (.062, .012)], 6, "f"); x, z = .06, 2.00
        for s in (-1, 1): g.fil("corde", (.03, f + .045, 2.74), (x + s * .055, f + .06, z + .08), .004, 4)
        g.t("laiton", x, f + .062, z - .09, [(0, .025), (.02, .03), (.035, .02), (.06, .05), (.11, .06), (.15, .052), (.165, .058), (.2, .035), (.225, .014), (.24, .016), (.25, .004)], 12)
        g.fil("corde", (.03, f + .04, 2.74), (-.05, f + .03, 2.16), .004, 4); g.fus("brun", [(-.05, f + .024, 2.18), (-.06, f + .026, 2.04), (-.055, f + .03, 1.96)], [(.01, .008), (.014, .01), (.034, .024)], 7)
    poteau(g, pendre)


def pilier_du_graal(g):
    """Un pilier libre, plus vieux que la chapelle : fendu, éclissé, son collier de pierre aux lys, son socle."""
    l = .4; madrier(g, "grise", 0, 0, .5, 5.7, l, l, .014, .36); m = l / 2
    for z, h, o in ((0, .1, .11), (.1, .4, .07), (.5, .07, .1), (.57, .05, .05)): g.b("sable", 0, 0, z, l + 2 * o, l + 2 * o, h, .02)
    g.b("sable", 0, 0, 3.6, l + .07, l + .07, .5, .012); [g.b("sable", 0, 0, z, l + .11, l + .11, .035, .01) for z in (3.58, 4.08)]
    q = lambda k, u, v, z: ((u, v, z), (v, -u, z), (-u, -v, z), (-v, u, z))[k]
    for k in range(4):  # un lys d'argent à chaque face du collier
        n = q(k, 0, 1, 0)
        for forme in ([(0, 1), (.2, .55), (.1, -.12), (-.1, -.12), (-.2, .55)], [(.12, -.12), (.28, .25), (.55, .5), (.8, .3), (.64, .04), (.5, .22), (.36, -.12)], [(-.36, -.12), (-.5, .22), (-.64, .04), (-.8, .3), (-.55, .5), (-.28, .25), (-.12, -.12)], [(-.42, -.28), (.42, -.28), (.42, -.12), (-.42, -.12)], [(0, -.95), (.32, -.5), (.1, -.28), (-.1, -.28), (-.32, -.5)]):
            pts = [q(k, u * .15, m + .034, 3.85 + v * .15) for u, v in forme]; g.plaque("pgris", pts, n, .01, .002)
    a = g.a.uniform  # les éclisses clouées sur la fente, au flanc gauche
    for z, h, t, mat in ((3.0, .5, .35, "brun"), (2.44, .62, -.2, "clair"), (2.53, .5, .5, "brun"), (.95, 1.2, .06, "clair"), (.75, 1.0, -.1, "brun"), (1.7, .7, .3, "brun")):
        c, d = (-m - .012, a(-.08, .08), z + h / 2), (0, math.sin(t), math.cos(t)); w = .036; e = (0, d[2] * w, -d[1] * w)
        pts = [tuple(c[i] + s * d[i] * h / 2 * r + o * e[i] for i in range(3)) for s, o, r in ((-1, -1, .94), (-1, 1, 1), (1, 1, .9), (1, -1, 1))]; g.plaque(mat, pts, (-1, 0, 0), .022, .003); [g.t("fer", -m - .036, c[1] + s * d[1] * h * .4, c[2] + s * d[2] * h * .4, [(-.004, .008), (.004, .009), (.008, .004)], 6, "x") for s in (-1, 1)]
    for u, z, h, w in ((-.05, .62, 1.35, .02), (.1, 2.5, .8, .009)): g.fus("brun", [(u, m - .02, z), (u + .015, m - .012, z + h * .35), (u - .02, m - .014, z + h * .7), (u + .005, m - .02, z + h)], [(w, .02), (w * .8, .022), (w * .5, .02), (.002, .006)], 6)
    for z, t in ((4.42, 1), (5.16, -1)): [rinceau(g, "brun", s * .07, m + .004, z, .17, s * t) for s in (-1, 1)]
    lys(g, "brun", 0, m - .002, 4.79, .12, .012); [g.b("brun", s * .155, m, 4.16, .014, .014, 1.36) for s in (-1, 1)]
    for z, h, o, mat in ((5.6, .05, .03, "brun"), (5.65, .06, .06, "brun"), (5.71, .14, .035, "grise"), (5.85, .06, .075, "brun"), (5.91, MUR - 5.911, .11, "grise")): g.b(mat, 0, 0, z, l + 2 * o, l + 2 * o, h, .014)
    pendu(g, .02, m, 1.72, "rouille", .1)


def frise_aux_lys(g):
    """Une planche de la frise qui ceint la nef : un lys entre deux rinceaux, sous sa moulure."""
    l = .95; g.b("brun", 0, .03, 2.98, l - .006, .06, .385, .006); g.b("clair", 0, .045, 3.36, l, .09, .035, .006); g.b("clair", 0, .04, 2.95, l, .08, .035, .006)
    lys(g, "clair", 0, .06, 3.17, .12, .014); [lys(g, "clair", s * .43, .06, 3.17, .07, .012) for s in (-1, 1)]
    for s in (-1, 1): [rinceau(g, "clair", s * x, .062, 3.17, .13, s * t) for x, t in ((.18, 1), (.31, -1))]


def panneau_sculpte(g):
    """Un panneau de boiserie : son cadre, son calice en relief sous une ogive, ses rinceaux, son lys."""
    l, h = .72, 2.95; g.b("clair", 0, .012, 0, l, .024, h, .004); g.b("brun", 0, .03, 0, l, .06, .16, .008); g.b("brun", 0, .025, 1.0, l - .162, .046, .08, .006); g.b("brun", 0, .025, h - .1, l, .05, .1, .006); [g.b("brun", s * (l / 2 - .04), .025, .16, .08, .05, h - .26, .006) for s in (-1, 1)]
    for k in range(7): x = -.24 + .08 * k; g.b("clair", x, .032, .2, .056, .022, .76, .01)
    m = .24; c = [(-m, 1.14), (m, 1.14), (m, 2.2)] + [(m * math.cos(a), 2.2 + .5 * math.sin(a) ** .8) for a in (.4, .8, 1.2, math.pi / 2, 1.94, 2.34, 2.74)] + [(-m, 2.2)]; bordure(g, "brun", c, .03, .016)
    f = .022; aplat(g, "brun", [(x, z + 1.78) for x, z in [(-.05, 0), (.05, 0), (.02, .06), (.018, .13), (.06, .17), (.1, .24), (.115, .36), (-.115, .36), (-.1, .24), (-.06, .17), (-.018, .13), (-.02, .06)]], f, .016); lys(g, "brun", 0, f, 2.42, .13, .014)
    for z, t in ((1.36, 1), (1.62, -1)): [rinceau(g, "brun", s * .09, f + .008, z, .12, s * t) for s in (-1, 1)]
    for s in (-1, 1): rinceau(g, "brun", s * .165, f + .008, 2.02, .12, s)


def volets_du_graal(g):
    """Les deux volets de bois d'une fenêtre haute, repliés vers la nef."""
    for s in (-1, 1):
        c, d = math.cos(1.22), math.sin(1.22); q = lambda a, b, z: (s * (.5 + a * c - b * d), .02 + a * d + b * c, z)
        for k in range(3): a0, a1 = .145 * k, .145 * k + .14; g.plaque("grise", [q(a0, 0, 3.68), q(a1, 0, 3.68), q(a1, 0, 4.72), q(a0, 0, 4.72)][::s], (-s * d, c, 0), .024, .003)
        for z in (3.84, 4.5): g.plaque("brun", [q(.01, .024, z), q(.42, .024, z), q(.42, .024, z + .07), q(.01, .024, z + .07)][::s], (-s * d, c, 0), .016, .002); g.plaque("fer", [q(-.01, .04, z + .02), q(.3, .04, z + .02), q(.33, .04, z + .035), q(.3, .04, z + .05), q(-.01, .04, z + .05)][::s], (-s * d, c, 0), .006, .001)


def gobelet_terni(g):
    """Le gobelet d'un pèlerin, noirci, oublié au pied d'un pilier."""
    g.t("fer", 0, 0, 0, [(0, .042), (.012, .052), (.03, .05), (.1, .058), (.16, .056), (.17, .062), (.178, .06), (.176, .052), (.1, .046), (.06, .02)], 16); g.tore("bronze", "z", 0, 0, .075, .057, .005, (14, 4))


# l'autel, les cierges
def cierge_fondu(g, x, f, z, h, r, n=40, flamme=True):
    """Un gros cierge que des années de feu ont creusé : son bord rongé, ses coulures soudées au flanc, son pied étalé en nappe."""
    a = g.a.uniform; c1, c2, c3 = (a(0, TOUR) for _ in range(3)); TAU = [TOUR * j / n for j in range(n)]
    coulures = [(TOUR * (k + a(-.3, .3)) / 10, a(.1, .2), a(.05, .7), a(.05, .11)) for k in range(10)]  # angle, demi-largeur, pied, saillie
    ecart = lambda q, o: abs((q - o + math.pi) % TOUR - math.pi)
    def coule(q, t):
        """Ce que les coulures ajoutent au rayon : une côte qui descend du bord et s'arrête en goutte."""
        return max(e * math.exp(-(ecart(q, o) / l) ** 2) * min(1, max(0, (t - pied) / .05 + 1)) * (1 + .7 * math.exp(-((t - pied - .03) / .06) ** 2)) for o, l, pied, e in coulures)
    bord = [h * (.82 + .1 * math.cos(q - c1) + .045 * math.cos(2 * q - c2) + .035 * math.sin(5 * q + c3) + .022 * math.sin(9 * q + c1) + .5 * coule(q, 1)) for q in TAU]; cuvette = min(bord) - .05 * h
    bosse = lambda q, t: 1 + (.05 * math.sin(3 * q + c1 + 1.6 * t) + .03 * math.sin(5 * q + c2 - 2.2 * t)) * (.35 + .65 * t)
    flanc = lambda q, t: r * ((1.1 - .18 * t) * bosse(q, t) + coule(q, t) + (.16 + .1 * math.sin(4 * q + c3) + .06 * math.sin(7 * q + c2)) * (1 - t) ** 9)
    anneaux = [[(flanc(q, t), b * t) for q, b in zip(TAU, bord)] for t in (0, .04, .1, .18, .28, .38, .48, .58, .68, .78, .87, .95)]
    for k, m in ((.93, .99), (.84, 1.), (.74, .97)): anneaux.append([(flanc(q, 1) * k, b * m) for q, b in zip(TAU, bord)])
    for k, m in ((.56, .45), (.34, .1), (.1, 0)): anneaux.append([(r * k * bosse(q, 1), cuvette + (b * .92 - cuvette) * m) for q, b in zip(TAU, bord)])
    geometrie.coque(g.m["ambree"], [[P(x + k * math.cos(q), f + k * math.sin(q), z + w) for q, (k, w) in zip(TAU, anneau)] for anneau in anneaux], "ambree")
    g.tube("noir", [(x, f, z + cuvette - .01), (x + .004, f, z + cuvette + h * .07), (x + .014, f + .004, z + cuvette + h * .13 + .01)], max(.004, r * .045), 5)
    if flamme: g.flamme(x + .014, f + .004, z + cuvette + h * .13, .05 + r * .16)


def couronne(g, x, f, z, r, h=.05, n=10):
    """Un cercle de fer clouté sous un cierge."""
    g.t("fer", x, f, z, [(0, r), (h * .2, r * 1.03), (h * .8, r * 1.03), (h, r)], 18); [g.t("fer", x + r * 1.03 * math.cos(TOUR * k / n), f + r * 1.03 * math.sin(TOUR * k / n), z + h * .35, [(0, .006), (h * .15, .011), (h * .3, .006)], 6) for k in range(n)]


def pierre_rude(g, mat, x, f, z, lx, lf, lz, jeu=.012):
    """Un bloc mal équarri, ses arêtes mangées."""
    a = g.a.uniform; n = max(2, round(lx / .18)); geometrie.barre(g.m[mat], [(P(x - lx / 2 + lx * k / n, f + a(-jeu, jeu) * .4, z + lz / 2 + a(-jeu, jeu) * .3), lf / 2 - a(0, jeu) - (.012 if k in (0, n) else 0), lz / 2 - a(0, jeu) - (.01 if k in (0, n) else 0), .016 + a(0, .01)) for k in range(n + 1)], geometrie.Y, geometrie.HAUT, mat)


def autel_du_graal(g):
    """L'autel de pierre : ses blocs, ses niches claires à l'écu rouge, sa dalle, le Graal et ses cierges."""
    a = g.a.uniform; F = .3
    pierre_rude(g, "granit", 0, 0, 0, 1.78, .68, .1)
    g.b("noir", 0, 0, .1, 1.6, .54, .645, .01)
    for z, h, cuts in ((.1, .22, (-.82, -.3, .24, .82)), (.32, .22, (-.82, -.56, .02, .5, .82)), (.54, .2, (-.82, -.24, .36, .82))):
        for x0, x1 in zip(cuts, cuts[1:]): pierre_rude(g, "granit", (x0 + x1) / 2, 0, z, x1 - x0 - .008, 2 * F, h - .006)
    for x0, x1 in ((-.97, -.5), (-.5, .03), (.03, .55), (.55, .97)): pierre_rude(g, "granit", (x0 + x1) / 2, 0, .745 + a(-.003, .003), x1 - x0 - .006, .74, .15, .02)
    for x in (-.45, .6):  # les niches des montants
        g.b("pierre", x, F + .012, .1, .32, .05, .635, .01); c = [(x - .1, .13), (x + .1, .13), (x + .1, .5), (x, .7), (x - .1, .5)]; aplat(g, "pierre", c, F + .037, .02); bordure(g, "granit", c, F + .046, .013)
        aplat(g, "rouille", ecu(x, .4, .066), F + .057, .008); lys(g, "pierre", x, F + .064, .405, .042, .004); g.t("pierre", x, F + .056, .575, [(0, .026), (.012, .018)], 9, "f")
        for s in (-1, 0, 1): g.plaque("vegetal", [(x, F + .057, .2), (x + s * .04 - .014, F + .057, .235), (x + s * .062, F + .057, .262 - abs(s) * .02), (x + s * .04 + .014, F + .057, .23)], FACE, .005, .001)
    c = [(.08 - .19, .71), (.08 + .19, .71), (.08 + .19, .42), (.08 + .13, .32), (.08, .26), (.08 - .13, .32), (.08 - .19, .42)]; aplat(g, "rouille", c, F + .012, .022); bordure(g, "or", c, F + .032, .011); lys(g, "or", .08, F + .034, .5, .165, .014)
    # le Graal, les cierges sur leur couronne, une plaque de pierre
    z = .9; g.b("granit", -.5, .02, z - .006, .3, .22, .035, .008)
    g.t("or", -.3, .0, z - .004, [(0, .085), (.012, .088), (.022, .07), (.04, .03), (.09, .02), (.105, .036), (.12, .02), (.135, .05), (.17, .098), (.215, .118), (.25, .118), (.262, .13), (.274, .13), (.272, .118), (.22, .108), (.18, .085), (.165, .03)], 22)
    [g.t("rouille", -.3 + .12 * math.cos(TOUR * k / 6 + .3), .12 * math.sin(TOUR * k / 6 + .3), z + .225, [(-.012, .005), (0, .012), (.012, .005)], 6) for k in range(6)]
    couronne(g, .17, 0, z - .004, .2, .055, 12); g.t("fer", .17, 0, z + .04, [(0, .19), (.006, .19)], 18)
    for x, f, h, r in ((.09, -.04, .34, .075), (.23, -.05, .3, .085), (.16, .08, .2, .075), (.29, .06, .22, .055)): cierge_fondu(g, x, f, z + .046, h, r, 26)


def ecu_aux_fleches(g):
    """Un écu parti de rouge et de vert au lys d'or, trois flèches dedans, appuyé où on l'a posé."""
    t = .3; q = lambda x, z, d=0: (x, -.14 + d * math.cos(t) - z * math.sin(t) + .14, z * math.cos(t) + d * math.sin(t)); n = (0, math.cos(t), math.sin(t))
    c = [(u * .27, .4 + v * .33) for u, v in lisse([(-1, 1.1), (-.5, .98), (0, 1.12), (.5, .98), (1, 1.1), (.86, .75), (.92, .3), (.9, -.2), (.6, -.75), (0, -1.18), (-.6, -.75), (-.9, -.2), (-.92, .3), (-.86, .75)], 2)]
    if sum(a * e - d * b for (a, b), (d, e) in zip(c, c[1:] + c[:1])) < 0: c = c[::-1]
    g.plaque("bois", [q(*p) for p in c], n, .02, .003)
    for s, m in ((-1, "rouille"), (1, "pvert")):
        moitie = [p for p in c if p[0] * s > .002]; haut, bas = max(p[1] for p in c if abs(p[0]) < .03), min(p[1] for p in c); i = max(range(len(moitie)), key=lambda k: math.dist(moitie[k], moitie[k - 1])); moitie = moitie[i:] + moitie[:i]
        milieu = [(0, bas), (0, haut)] if moitie[-1][1] < moitie[0][1] else [(0, haut), (0, bas)]; pts = moitie + milieu
        if sum(a * e - d * b for (a, b), (d, e) in zip(pts, pts[1:] + pts[:1])) < 0: pts = pts[::-1]
        g.plaque(m, [q(x * .97, .4 + (z - .4) * .97, .02) for x, z in pts], n, .006, .001)
    g.tube("bronze", [q(x, z, .024) for x, z in c + c[:1]], .012, 5)
    for forme in ([(0, 1), (.2, .58), (.1, -.12), (-.1, -.12), (-.2, .58)], [(.12, -.12), (.26, .22), (.5, .5), (.76, .42), (.8, .14), (.62, .2), (.5, .22), (.34, -.14)], [(-.34, -.14), (-.5, .22), (-.62, .2), (-.8, .14), (-.76, .42), (-.5, .5), (-.26, .22), (-.12, -.12)], [(-.4, -.27), (.4, -.27), (.4, -.12), (-.4, -.12)], [(0, -.94), (.3, -.55), (.08, -.26), (-.08, -.26), (-.3, -.55)]):
        if sum(a * e - d * b for (a, b), (d, e) in zip(forme, forme[1:] + forme[:1])) < 0: forme = forme[::-1]
        g.plaque("bronze", [q(.02 + u * .17, .4 + v * .2, .026) for u, v in forme], n, .012, .002)
    for x, z, dx, dz, l in ((-.04, .54, .5, .5, .5), (.07, .36, .7, .12, .46), (.03, .2, .75, -.02, .42)):  # les flèches, leur empennage vers le dehors
        a = q(x, z, .02); d = (dx, .72, dz); m = math.hypot(*d); d = tuple(i / m for i in d); b = tuple(i + j * l for i, j in zip(a, d)); g.fil("blanchi", a, b, .0105, 7); g.t("fer", *a, [(0, .017), (.014, .008)], 7, "f")
        for k in range(3):
            w = TOUR * k / 3; e = (math.cos(w), 0, math.sin(w)); o = sum(i * j for i, j in zip(e, d)); e = tuple(i - o * j for i, j in zip(e, d)); r = math.hypot(*e); e = tuple(i / r for i in e); h = (d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0])
            r0 = lambda s, o: tuple(b[i] - d[i] * s + e[i] * o for i in range(3)); g.plaque("plume" if k else "ecru", [r0(.17, .006), r0(.14, .044), r0(.0, .05), r0(.02, .006)], h, .003, .0006)


def cierge_sur_socle(g, flamme=True):
    """Un cierge gros comme un tronc sur son billot ferré, au-dessus d'un bloc de pierre."""
    g.b("bois", 0, 0, 0, .8, .62, .7, .02); [g.b("fer", 0, 0, z, .815, .635, .05, .02) for z in (.08, .54)]; [g.t("fer", x, .318, z + .025, [(-.002, .012), (.006, .012), (.012, .005)], 7, "f") for z in (.08, .54) for x in (-.33, -.11, .11, .33)]
    pierre_rude(g, "granit", 0, 0, .7, .96, .76, .17, .024)
    couronne(g, 0, 0, .865, .31, .08, 14); g.t("bois", 0, 0, .945, [(0, .3), (.01, .28)], 20); couronne(g, 0, 0, .95, .27, .07, 12); cierge_fondu(g, 0, 0, 1.015, .8, .235, 52, flamme)


def cierge_eteint(g):
    cierge_sur_socle(g, False)


def table_aux_cierges(g):
    """Les cierges des Bretonniens de passage, fondus les uns dans les autres sur une table ferrée."""
    g.b("bois", 0, 0, .66, 1.9, .72, .09, .012); [g.b("fer", x, 0, .65, .06, .735, .11, .012) for x in (-.8, 0, .8)]
    for x in (-.78, .78):
        for f in (-.26, .26): g.b("bois", x, f, 0, .13, .13, .66, .014)
        g.b("bois", x, 0, .16, .09, .5, .1, .008)
    g.b("bois", 0, 0, .18, 1.5, .08, .07, .008)
    for x, r in ((-.45, .4), (.05, .38), (.52, .4)): g.t("ambree", x, 0, .748, [(0, r), (.02, r * .99), (.05, r * .88), (.075, r * .7), (.09, r * .4)], 26)
    for x, f, h, r in ((-.5, .02, .74, .29), (-.03, -.08, .5, .24), (.4, .06, .44, .26), (.72, -.06, .54, .2), (-.82, .06, .4, .14), (.12, .26, .22, .1), (.6, .28, .2, .09)): cierge_fondu(g, x, f, .76, h, r, 48 if r > .12 else 22)


# les armes, les morts
def ecu_a_l_epee(g):
    """L'écu sombre pendu haut dans sa travée."""
    ecu_sombre(g, 0, 3.88)


def ecu_sombre(g, x0, z0):
    """Un grand écu sombre : l'épée entre deux lys d'or."""
    c = ecu(x0, z0, .31); aplat(g, "acier", c, .02, .045); bordure(g, "bronze", [(x0 + (x - x0) * .95, z0 + (z - z0) * .95) for x, z in c], .066, .009); F = .064; q = lambda pts: [(x0 + x, z0 - 4.12 + z) for x, z in pts]
    aplat(g, "bronze", q([(-.014, 4.26), (.014, 4.26), (.011, 3.9), (0, 3.85), (-.011, 3.9)]), F, .009); aplat(g, "bronze", q([(-.075, 4.262), (.075, 4.262), (.075, 4.286), (-.075, 4.286)]), F + .002, .01); aplat(g, "bronze", q([(-.01, 4.28), (.01, 4.28), (.01, 4.37), (-.01, 4.37)]), F, .009); g.t("bronze", x0, F, z0 + .265, [(0, .02), (.012, .014)], 10, "f")
    for s in (-1, 1): lys(g, "bronze", x0 + s * .17, F, z0 + .12, .085, .009)


def crane(g, x, f, z, k, s, mat="os"):
    """Un crâne tourné de `s`, haut de deux `k`."""
    g.fus(mat, [(x - s * .14 * k, f - .45 * k, z + .1 * k), (x, f, z + .2 * k), (x + s * .12 * k, f + .52 * k, z + .13 * k), (x + s * .15 * k, f + .68 * k, z + .1 * k)], [(.55 * k, .5 * k), (.76 * k, .74 * k), (.62 * k, .62 * k), (.4 * k, .4 * k)], 8)
    x += s * .16 * k; g.b(mat, x, f + .4 * k, z - .82 * k, .6 * k, .5 * k, .5 * k, .08 * k)
    for t in (-1, 1): g.t("brule", x + t * .27 * k, f + .6 * k, z + .02 * k, [(0, .2 * k), (.1 * k, .15 * k)], 6, "f")
    g.b("brule", x, f + .66 * k, z - .3 * k, .15 * k, .03 * k, .2 * k); g.b("brule", x, f + .64 * k, z - .56 * k, .5 * k, .04 * k, .05 * k)


def ossuaire_des_prisonniers(g):
    """Un pan du mur des morts : les crânes des prisonniers tassés entre des bois sculptés par les leurs."""
    a = g.a.uniform; l, h = 2.0, 4.0; g.b("brun", 0, -.13, 0, l, .03, h)
    for s in (-1, 1): g.b("clair", s * (l / 2 - .06), 0, 0, .12, .28, h, .014); [rinceau(g, "brun", s * (l / 2 - .06), .144, .5 + .42 * k, .1, s * (-1) ** k) for k in range(9)]
    g.b("clair", 0, 0, 0, l - .24, .28, .24, .012); g.b("brun", 0, .01, h, l + .04, .32, .14, .014); g.b("brun", 0, .0, h + .14, l - .02, .28, .05, .012); [lys(g, "clair", -.8 + .32 * k, .168, h + .07, .052, .006) for k in range(6)]; [lys(g, "brun", -.72 + .36 * k, .138, .12, .07, .006) for k in range(5)]
    for z0 in (.24, 1.5, 2.76):
        if z0 > 1: g.b("clair", 0, 0, z0 - .05, l - .24, .28, .05, .006)
        for i in range(6):
            m = 10 - i % 2
            for j in range(m): crane(g, -.79 + 1.58 * (j + .5) / m + a(-.014, .014), a(-.05, .02), z0 + .1 + .19 * i + a(-.008, .008), .104 + a(-.012, .008), a(-1.4, 1.4), "ambree" if a(0, 1) < .3 else "os")


def casque_aux_offrandes(g):
    """Le heaume d'apparat d'un mort sur son billot ; dedans, les dons."""
    g.t("bois", 0, 0, 0, [(0, .2), (.05, .21), (.1, .16), (.7, .15), (.76, .2), (.8, .2)], 14); z = .8
    g.t("acier", 0, 0, z, [(0, .15), (.02, .165), (.05, .14), (.12, .135), (.24, .142), (.32, .12), (.38, .07), (.4, .02)], 18); g.t("or", 0, 0, z + .04, [(0, .15), (.012, .152), (.03, .145)], 18); g.b("noir", 0, .136, z + .19, .17, .02, .018); g.b("or", 0, .138, z + .05, .018, .02, .2)
    for s in (-1, 1): [g.t("noir", s * (.04 + .025 * k), .132, z + .12, [(0, .006), (.008, .005)], 6, "f") for k in range(3)]
    for k in range(7): b = -.6 + .3 * k; g.fus("plume", [(0, 0, z + .38), (.02 * math.cos(k), -.06 - .03 * k, z + .5 - .02 * k), (.03 * math.cos(2 * k), -.13 - .035 * k * .6, z + .42 - .05 * k)], [(.014, .014), (.03, .024), (.006, .006)], 6)
    for k in range(9): t = TOUR * k / 9 + .2; g.t("or", .175 * math.cos(t), .175 * math.sin(t), z, [(0, .016), (.004, .016)], 8)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
