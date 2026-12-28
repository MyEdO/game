"""Le Temple de Shallya (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`. La fresque du dôme se peint à plat, vue d'en bas, l'autel au pied de l'image, puis se
courbe sous la calotte."""
import math

import geometrie
from gestes import Gestes, P
from marbre import colombe_de_marbre, colonne, drapee, piedestal
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

TOUR = 2 * math.pi
FACE = (0, 1, 0)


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


# la fresque du dôme
class Voute:
    """Le pinceau d'une fresque sous une calotte de rayon `A` et de flèche `H`, sa naissance à la hauteur `z0` : un point (`u`, `v`) du disque unité,
    `v` montant vers le sommet depuis l'autel, y prend la distance polaire de son rayon. Chaque touche se pose sur la précédente."""
    MAILLE, COUCHE = .085, .014

    def __init__(self, g, A, H, z0):
        self.g, self.A, self.H, self.z0, self.e = g, A, H, z0, 0.

    def point(self, u, v, e):
        r = math.hypot(u, v); t = min(r, 1.) * math.pi / 2; c, s = (u / r, v / r) if r > 1e-9 else (1, 0)
        k = 1 - (self.e + e) / self.A; q = self.A * math.sin(t) * k
        return P(q * c, q * s, self.z0 + self.H * math.cos(t) * k)

    def forme(self, mat, pts, n=0, bord=None, r=.006):
        """Une touche close de contour `pts`, lissée de `n`, cernée de `bord`."""
        c = lisse(pts, n) if n else list(pts); fin = []
        for (a, b), (d, f) in zip(c, c[1:] + c[:1]):
            m = max(1, math.ceil(math.hypot(d - a, f - b) / self.MAILLE)); fin += [(a + (d - a) * i / m, b + (f - b) * i / m) for i in range(m)]
        us, vs, p = [x for x, _ in fin], [y for _, y in fin], self.MAILLE
        semis = [(i * p + (j % 2) * p / 2, j * p) for j in range(math.floor(min(vs) / p), math.ceil(max(vs) / p) + 1) for i in range(math.floor(min(us) / p) - 1, math.ceil(max(us) / p) + 1)]
        semis = [q for q in semis if min((q[0] - a) ** 2 + (q[1] - b) ** 2 for a, b in fin) > (p * .4) ** 2]
        S, _, F, *_ = delaunay_2d_cdt([Vector(q) for q in fin + semis], [], [list(range(len(fin)))], 1, 1e-6)
        F = [f if (S[f[1]] - S[f[0]]).cross(S[f[2]] - S[f[0]]) > 0 else f[::-1] for f in map(list, F)]
        utiles = sorted({i for f in F for i in f}); rang = {i: k for k, i in enumerate(utiles)}; F = [[rang[i] for i in f] for f in F]; m = len(utiles)
        aretes = {(f[i], f[(i + 1) % 3]) for f in F for i in range(3)}
        sommets = [tuple(self.point(*S[i], e)) for e in (self.COUCHE * .8, 0) for i in utiles]
        self.g.m[mat].ajouter(sommets, F + [[i + m for i in f[::-1]] for f in F] + [[a, a + m, b + m, b] for a, b in sorted(aretes) if (b, a) not in aretes], mat)
        self.e += self.COUCHE
        if bord: k = len(c) // 2; self.couches([lambda: self.trait(c[:k + 1], r, bord), lambda: self.trait(c[k:] + c[:1], r, bord)])  # en deux traits : fermé, il s'emplirait

    def ruban(self, mat, pts, larges, n=4, bord=None, r=.005):
        """Un membre, un pli ou une plume le long de `pts`, sa demi-largeur à chaque point."""
        c = lisse([(*p, l) for p, l in zip(pts, larges)], n, False) if n else [(*p, l) for p, l in zip(pts, larges)]; g, d = [], []
        for i, (x, z, l) in enumerate(c):
            (a, b, _), (e, h, _) = c[max(0, i - 1)], c[min(len(c) - 1, i + 1)]; m = math.hypot(e - a, h - b) or 1; u, v = (e - a) / m, (h - b) / m
            g.append((x - v * l, z + u * l)); d.append((x + v * l, z - u * l))
        self.forme(mat, g + d[::-1], 0, bord, r)

    def trait(self, pts, r=.005, mat="brun"):
        self.ruban(mat, pts, [r] * len(pts), 0)

    def couches(self, touches):
        """Des touches qui ne se recouvrent pas partagent leur couche."""
        e = haut = self.e
        for t in touches: self.e = e; t(); haut = max(haut, self.e)
        self.e = haut

    def etoile(self, u, v, k):
        self.forme("por", [(u + k * (1 if j % 2 == 0 else .3) * math.cos(TOUR * j / 8 + .4), v + k * (1 if j % 2 == 0 else .3) * math.sin(TOUR * j / 8 + .4)) for j in range(8)])

    def larme(self, u, v, k, mat="azur"):
        """Une larme qui tombe du sommet vers la naissance du dôme."""
        a = math.atan2(v, u); c, s = math.cos(a), math.sin(a)
        self.forme(mat, [(u + c * x * k - s * y * k, v + s * x * k + c * y * k) for x, y in ((-1.5, 0), (-.4, .24), (.35, .42), (.85, .28), (1, 0), (.85, -.28), (.35, -.42), (-.4, -.24))])

    def colombe(self, u, v, k, cap, aile=1.):
        """Une colombe en vol vers `cap`, ses deux ailes levées de `aile`."""
        c, s = math.cos(cap), math.sin(cap); q = lambda x, y: (u + k * (x * c - y * s), v + k * (x * s + y * c)); Q = lambda l: [q(x, y) for x, y in l]
        for t, z in ((-1, 0), (1, 0)):
            bout = 1.05 * aile
            self.forme("blanc" if t > 0 else "farine", Q([(.28, .06 * t), (.36, .5 * t * aile), (.2, bout * t), (-.08, 1.16 * bout * t), (-.1, 1.0 * bout * t), (-.26, .98 * bout * t), (-.24, .82 * bout * t), (-.38, .74 * bout * t), (-.32, .58 * bout * t), (-.42, .46 * bout * t), (-.3, .1 * t)]), 0, "pgris", .0045)
            for d in (.42, .62, .8): self.trait(Q([(.2 - d * .25, d * .9 * t * aile), (-.14 - (1 - d) * .2, d * 1.05 * t * aile)]), .003, "pgris")
        self.forme("blanc", Q([(-.42, .05), (-1.0, .26), (-.96, .08), (-1.08, 0), (-.96, -.08), (-1.0, -.26), (-.42, -.05)]), 0, "pgris", .0045)
        self.forme("blanc", Q([(.72, .04), (.62, .13), (.46, .12), (.2, .17), (-.2, .14), (-.5, .05), (-.5, -.05), (-.2, -.14), (.2, -.17), (.46, -.12), (.62, -.13), (.72, -.04)]), 2, "pgris", .0045)
        self.forme("por", Q([(.7, .045), (.86, 0), (.7, -.045)]))


def fresque_de_shallya(g):
    """Shallya en pleurs au firmament, ses larmes en pluie sur les colombes."""
    p = Voute(g, 6.36, 4.22, 15.57); a = g.a.uniform; polaire = lambda r, t: (r * math.cos(t), r * math.sin(t))
    onde = lambda r, e, n, k=64, d=0.: [polaire(r + e * math.sin(n * TOUR * j / k + d), TOUR * j / k) for j in range(k)]
    p.forme("pbleu", onde(.985, 0, 1, 96)); p.forme("azur", onde(.47, .022, 11), 0); p.forme("pgris", onde(.34, .02, 9, d=1)); p.forme("farine", onde(.27, .016, 13))
    # la gloire autour de l'oculus : ses rayons longs et courts
    p.couches([lambda j=j: p.forme("por", [polaire(.13, TOUR * (j - .32) / 32), polaire((.46, .33, .39, .3)[j % 4], TOUR * j / 32), polaire(.13, TOUR * (j + .32) / 32)]) for j in range(32)])
    p.forme("por", onde(.165, .006, 16)); p.forme("blanc", onde(.14, 0, 1, 40))
    p.couches([lambda j=j: p.etoile(*polaire(.52 + .4 * ((j * .618) % 1), j * 2.39996), .012 + .009 * (j % 3)) for j in range(70)])
    # les nuées à la naissance du dôme, plus hautes de part et d'autre de la déesse
    for mat, dr, k in (("pgris", 0, 1.08), ("farine", .035, 1.), ("blanc", .075, .74)):
        for i in range(3):
            p.couches([lambda j=j: p.forme(mat, rond(*polaire(.93 + dr + .025 * math.sin(j * 1.7), TOUR * (j + .3 * dr * 10) / 39), (.075 + .028 * math.sin(j * 2.3)) * k, 12)) for j in range(i, 39, 3)])
    # la déesse, à mi-corps au-dessus de l'autel
    p.forme("por", rond(0, -.36, .2, 32)); p.forme("azur", rond(0, -.36, .182, 32))
    p.couches([lambda j=j: p.forme("por", [(.105 * math.cos(t - .06), -.36 + .105 * math.sin(t - .06)), ((.172 if j % 2 else .155) * math.cos(t), -.36 + (.172 if j % 2 else .155) * math.sin(t)), (.105 * math.cos(t + .06), -.36 + .105 * math.sin(t + .06))]) for j in range(24) for t in (TOUR * j / 24,)])
    dessus = [(0, -.245), (.075, -.262), (.118, -.335), (.125, -.43), (.19, -.5), (.36, -.545), (.56, -.52), (.64, -.5), (.665, -.55), (.6, -.63), (.52, -.68), (.42, -.7), (.44, -.8), (.4, -.93)]
    p.forme("pgris", dessus + [(-x, z) for x, z in dessus[:0:-1]], 3, "brun", .006)
    p.forme("farine", [(x * .965, z - .008) for x, z in dessus] + [(-x * .965, z - .008) for x, z in dessus[:0:-1]], 3)
    p.forme("blanc", [(0, -.5), (.12, -.52), (.17, -.62), (.2, -.78), (.24, -.93), (-.24, -.93), (-.2, -.78), (-.17, -.62), (-.12, -.52)], 3, "pgris", .006)
    for s in (-1, 1):  # les plis du voile, des manches et de la robe
        for l in (((.1, -.33), (.105, -.45), (.16, -.56), (.2, -.7), (.27, -.92)), ((.13, -.46), (.26, -.55), (.42, -.6), (.54, -.62)), ((.2, -.52), (.36, -.57), (.55, -.56)), ((.25, -.6), (.32, -.72), (.35, -.92)), ((.36, -.63), (.4, -.76), (.39, -.9)), ((.03, -.56), (.05, -.72), (.06, -.92)), ((.09, -.57), (.13, -.74), (.15, -.92))):
            p.ruban("pgris", [(s * x, z) for x, z in l], [.002] + [.007] * (len(l) - 2) + [.003])
        p.ruban("por", [(s * x, z) for x, z in ((.085, -.29), (.112, -.4), (.1, -.47), (.135, -.55), (.175, -.7), (.225, -.93))], [.007] * 6)
        # la main ouverte d'où la pluie tombe
        m = lambda x, z: (s * (.6 + x), -.565 + z)
        p.forme("ivoire", [m(-.02, .035), m(.045, .04), m(.075, .005), m(.07, -.045), m(.02, -.06), m(-.03, -.03)], 3, "brun", .004)
        for j, (x, l) in enumerate(((.062, .075), (.042, .095), (.02, .1), (-.004, .085))): p.ruban("ivoire", [m(x, -.03), m(x + .004, -.03 - l * .6), m(x - .004, -.03 - l)], [.0115, .011, .006], 3, "brun", .003)
        p.ruban("ivoire", [m(-.025, .0), m(-.055, -.035), m(-.058, -.07)], [.013, .012, .007], 3, "brun", .003)
    p.forme("ivoire", [(-.035, -.42), (.035, -.42), (.045, -.52), (0, -.545), (-.045, -.52)], 2)
    visage = [(0, -.262), (.052, -.278), (.078, -.325), (.074, -.385), (.05, -.435), (.018, -.462), (0, -.466)]
    p.forme("ivoire", visage + [(-x, z) for x, z in visage[-2:0:-1]], 3, "brun", .004)
    p.forme("brun", [(0, -.262), (.052, -.274), (.081, -.33), (.072, -.33), (.055, -.298), (0, -.285), (-.055, -.298), (-.072, -.33), (-.081, -.33), (-.052, -.274)], 3)
    for s in (-1, 1):
        p.ruban("brun", [(s * .014, -.342), (s * .034, -.333), (s * .06, -.346)], [.0022, .004, .0015])
        p.forme("farine", [(s * .016, -.366), (s * .036, -.356), (s * .058, -.369), (s * .036, -.378)], 3)
        p.ruban("brun", [(s * .014, -.367), (s * .036, -.379), (s * .06, -.369)], [.002, .0042, .0018])  # les paupières baissées
        p.ruban("rose", [(s * .036, -.405), (s * .054, -.4)], [.006, .004], 2)
        for j, z in enumerate((-.395, -.425, -.462)): p.larme(s * (.037 + .004 * j), z, .0085 + .0015 * j, "azur")
    p.ruban("brun", [(.004, -.35), (.011, -.385), (.013, -.402), (0, -.408), (-.011, -.403)], [.0015, .0022, .003, .0025, .0015]); p.forme("rose", [(-.022, -.428), (-.007, -.422), (0, -.425), (.007, -.422), (.022, -.428), (0, -.437)], 2, "brun", .0018)
    # le cœur percé d'une larme, à la poitrine
    p.forme("por", [(x * .042, -.66 + z * .042) for x, z in ((0, .55), (.45, .95), (.95, .6), (.8, 0), (0, -1), (-.8, 0), (-.95, .6), (-.45, .95))], 3, "brun", .003); p.forme("azur", [(x * .02, -.662 + z * .02) for x, z in ((0, 1.2), (.4, .2), (.5, -.35), (0, -.8), (-.5, -.35), (-.4, .2))], 2)
    # la pluie de larmes et la nuée de colombes
    def libre(u, v): return not (abs(u) < .72 and -1 < v < -.2)
    gouttes = [polaire(.4 + .46 * ((j * .754877) % 1), j * 2.39996 + .5) for j in range(150)]
    p.couches([lambda q=q, j=j: p.larme(*q, .013 + .007 * (j % 3)) for j, q in enumerate(gouttes) if libre(*q)])
    p.couches([lambda x=x, j=j, s=s: p.larme(s * x, -.7 - .055 * j, .015) for s in (-1, 1) for j in range(4) for x in (.57 + .035 * (j % 2), .65 - .02 * (j % 2))])
    vols = [(.62, 12, .095), (.8, 28, .075), (.55, 42, .07), (.72, 55, .1), (.6, 75, .085), (.82, 86, .08), (.66, 104, .1), (.8, 122, .075), (.56, 132, .07), (.7, 146, .095), (.84, 160, .07), (.62, 172, .09), (.76, 188, .085), (.77, -6, .08), (.86, 206, .08), (.86, -24, .08), (.48, 92, .055), (.5, 20, .05), (.5, 158, .055), (.73, 70, .06), (.73, 114, .055)]
    for i in range(2): p.couches([lambda r=r, t=t, k=k, j=j: p.colombe(*polaire(r, math.radians(t)), k, math.radians(t) + (1.9 if j % 2 else -1.9) + .5 * math.sin(j * 1.9), .8 + .25 * math.cos(j * 2.1)) for j, (r, t, k) in enumerate(vols) if j % 2 == i])


def statue_de_shallya(g):
    piedestal(g, 0, 0, 0, .92, .86); g.t("farine", 0, 0, .86, [(0, .4), (.03, .42), (.07, .4), (.09, .36)], 28); drapee(g, "farine", 0, 0, .94, 1.96)


def lys(g, x, f, z, h, penche):
    """Un lys coupé, haut de `h`, penché vers (`dx`, `df`)."""
    dx, df = penche; bout = (x + dx, f + df, z + h); g.fus("vegetal", [(x, f, z), (x + dx * .3, f + df * .3, z + h * .6), bout], [(.005,) * 2] * 3, 5)
    for k in range(3): a = k * 2.2 + dx * 9; g.fus("vegetal", [(x + dx * .12 * k, f + df * .12 * k, z + h * (.2 + .16 * k)), (x + dx * .3 + .06 * math.cos(a), f + df * .3 + .06 * math.sin(a), z + h * (.36 + .16 * k)), (x + dx * .4 + .1 * math.cos(a), f + df * .4 + .1 * math.sin(a), z + h * (.38 + .16 * k))], [(.004, .003), (.013, .003), (.003, .002)], 5)
    for k in range(6):
        a = TOUR * k / 6; c, s = math.cos(a), math.sin(a); g.fus("blanc", [bout, (bout[0] + .035 * c, bout[1] + .035 * s, bout[2] + .045), (bout[0] + .075 * c, bout[1] + .075 * s, bout[2] + .05)], [(.007, .005), (.02, .005), (.004, .002)], 5)
    g.t("or", *bout, [(.0, .006), (.045, .005), (.06, .009)], 5)


def autel_de_shallya(g):
    """L'autel de marbre sous l'édicule où veille la déesse."""
    g.b("pierre", 0, .0, 0, 3.3, 1.5, .16, .012); g.b("farine", 0, -.08, .16, 3.1, 1.3, .14, .012)
    # l'édicule : le fond bleu, ses colonnes, l'entablement, le fronton cintré
    fond = -.6; g.b("farine", 0, fond, .3, 2.4, .12, 3.5)
    arc = [(-.62, 1.3)] + [(.62 * math.cos(math.pi - math.pi * k / 16), 2.95 + .62 * math.sin(math.pi - math.pi * k / 16)) for k in range(17)] + [(.62, 1.3)]
    g.plaque("bleu", [(x, fond + .06, z) for x, z in arc], FACE, .012); g.fus("farine", [(x, fond + .09, z) for x, z in arc], [(.05, .05)] * len(arc), 8); g.b("or", 0, fond + .075, 3.6, .02, .02, .02)
    for j in range(17): t = math.pi * j / 16; g.fus("or", [(.3 * math.cos(t), fond + .078, 2.95 + .3 * math.sin(t)), ((.55 if j % 2 else .46) * math.cos(t), fond + .078, 2.95 + (.55 if j % 2 else .46) * math.sin(t))], [(.013, .004), (.003, .003)], 4)
    for s in (-1, 1):
        g.b("pierre", s * 1.02, -.36, .3, .46, .5, .86, .01); g.b("farine", s * 1.02, -.36, 1.16, .52, .56, .1, .008); colonne(g, s * 1.02, -.36, 1.26, 2.36, .155)
    g.b("farine", 0, -.36, 3.62, 2.56, .54, .16, .008); g.b("pierre", 0, -.38, 3.78, 2.44, .48, .2); g.b("farine", 0, -.34, 3.98, 2.76, .64, .11, .01)
    for k in range(15): g.b("farine", (k - 7) * .175, -.06, 3.9, .08, .07, .08)
    cintre = [(1.36 * math.cos(math.pi * k / 20), 4.09 + .62 * math.sin(math.pi * k / 20)) for k in range(21)]
    g.plaque("pierre", [(x, -.6, z) for x, z in cintre], FACE, .44); g.fus("farine", [(x * .985, -.12, z) for x, z in cintre], [(.05, .09)] * 21, 8); colombe_de_marbre(g, "farine", 0, -.15, 4.33, .24, .95)
    g.b("farine", 0, -.32, 1.16, .74, .5, .12, .01); g.t("farine", 0, -.32, 1.28, [(0, .24), (.05, .25), (.07, .22)], 24); drapee(g, "farine", 0, -.33, 1.35, 1.72)
    # la table d'autel, sa nappe et ses cierges
    g.b("farine", 0, .3, .3, 2.1, .5, .1, .01); g.b("pierre", 0, .29, .4, 1.94, .4, .62, .008); g.b("farine", 0, .3, 1.02, 2.2, .56, .09, .012)
    for s in (-1, 1): g.b("farine", s * .86, .5, .4, .16, .05, .62, .006); g.b("farine", s * .33, .5, .4, .04, .03, .62, .004)
    colombe_de_marbre(g, "or", 0, .45, .74, .2, 1.05); g.b("ecru", 0, .3, 1.11, 1.5, .575, .012, .003)
    g.nappe("ecru", [[(-.75 + 1.5 * j / 24, .592 + .012 * k * math.cos(j * 1.9), 1.118 - .1 * k) for j in range(25)] for k in range(4)], (0, .008, 0)); g.b("or", 0, .622, .83, 1.46, .014, .022)
    for x, h in ((-.92, .3), (-.78, .22), (-.64, .15), (.64, .15), (.78, .22), (.92, .3)):
        g.t("laiton", x, .27, 1.11, [(0, .055), (.012, .06), (.02, .02), (.05, .026), (.07, .014), (.1, .014), (.11, .042), (.125, .045)], 12); g.t("cire", x, .27, 1.23, [(0, .021), (h, .019), (h + .012, .006)], 9); g.flamme(x, .27, 1.23 + h + .012, .05)
    for s in (-1, 1):
        x = s * .42; g.t("farine", x, .2, 1.11, [(0, .06), (.02, .062), (.04, .03), (.1, .075), (.17, .085), (.23, .05), (.27, .045), (.3, .06)], 14)
        for k, (dx, df, h) in enumerate(((-.09, .03, .3), (.08, .05, .34), (0, .08, .24), (.02, -.05, .4), (-.05, -.04, .36))): lys(g, x + dx * .2, .2 + df * .2, 1.36, h, (dx, df))
    g.t("or", 0, .34, 1.122, [(0, .07), (.01, .072), (.02, .03), (.07, .014), (.1, .02), (.13, .075), (.19, .09)], 16)


def vasque_des_larmes(g):
    """La vasque où les fidèles trempent la main : quatre colombes au bord, l'eau claire."""
    g.t("pierre", 0, 0, 0, [(0, .62), (.1, .62), (.12, .56), (.2, .56)], 8); g.t("farine", 0, 0, .2, [(0, .26), (.05, .28), (.1, .2), (.22, .13), (.34, .15), (.4, .2), (.44, .18)], 24)
    A = [[P(r * (1 + e * math.cos(12 * TOUR * j / 48)) * math.cos(TOUR * j / 48), r * (1 + e * math.cos(12 * TOUR * j / 48)) * math.sin(TOUR * j / 48), z) for j in range(48)] for z, r, e in ((.64, .16, 0), (.68, .3, .03), (.76, .46, .05), (.86, .55, .04), (.92, .58, 0), (.95, .58, 0), (.95, .52, 0), (.9, .48, 0), (.86, .4, 0))]
    geometrie.coque(g.m["farine"], A, "farine"); g.t("eau", 0, 0, .9, [(0, .478), (.012, .485)], 32)
    for k in range(4): a = TOUR * (k + .5) / 4; colombe_de_marbre(g, "farine", .52 * math.cos(a), .52 * math.sin(a), .985, .07)
    g.t("farine", 0, 0, .86, [(0, .09), (.1, .06), (.2, .05), (.24, .09), (.27, .1), (.29, .05)], 16)
    A = [(.29, .035), (.36, .062), (.42, .055), (.5, .022), (.56, .004)]; g.t("or", 0, 0, .86, A, 14)


# l'étoffe et le bois
def tenture(g, mat, a, b, haut, bas, creux, plis, e=.014, serre=None):
    """Un rideau plissé de `a` à `b` (x, front), serré à mi-hauteur par une embrasse vers la part `serre` de sa largeur."""
    n = plis * 6; dx, df = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, df); u, w = dx / L, df / L; rangs = []
    for i in range(9):
        t = i / 8; z = haut + (bas - haut) * t; r = 1. if serre is None else 1 - .62 * math.exp(-((t - .56) / .2) ** 2) - .25 * max(0, t - .7); rang = []
        for j in range(n + 1):
            s = j / n; q = s if serre is None else serre + (s - serre) * r; o = creux * (.45 + .55 * t) * math.cos(TOUR * j / 6 + .3 * math.sin(3 * t + j * .4)); rang.append((a[0] + dx * q - w * o, a[1] + df * q + u * o, z + .008 * math.cos(j * 1.1) * (i == 8)))
        rangs.append(rang)
    g.nappe(mat, rangs, (-w * e, u * e, 0))


def alcove_a_rideaux(g):
    """Le bâti d'un lit de malade : quatre poteaux, ses tringles, ses rideaux bleus, tirés d'un côté."""
    L, F0, F1, H = 1.22, -1.12, 1.12, 2.3
    for x in (-L, L):
        for f in (F0, F1): g.b("bois", x, f, 0, .09, .09, H, .012); g.t("bois", x, f, H, [(0, .035), (.02, .055), (.06, .06), (.1, .035), (.14, .008)], 10)
        g.fus("bois", [(x, F0, H - .1), (x, F1, H - .1)], [(.035, .045)] * 2, 8); g.fus("laiton", [(x, F0, H - .2), (x, F1, H - .2)], [(.013,) * 2] * 2, 7)
        tenture(g, "bleu", (x, F0 + .06), (x, F1 - .06), H - .2, .06, .045, 9)
        for k in range(18): g.tore("laiton", "f", x, F0 + .1 + (F1 - F0 - .2) * k / 17, H - .2, .024, .004, (8, 3))
    for f in (F0, F1): g.fus("bois", [(-L, f, H - .1), (L, f, H - .1)], [(.035, .045)] * 2, 8)
    g.fus("laiton", [(-L, F1, H - .2), (L, F1, H - .2)], [(.013,) * 2] * 2, 7)
    tenture(g, "bleu", (-L + .06, F1), (-.42, F1), H - .2, .06, .05, 4, serre=0.); tenture(g, "bleu", (L - .06, F1), (.72, F1), H - .2, .06, .05, 3, serre=0.)
    for x in (-1.06, 1.08): g.tore("laiton", "z", x, F1, 1.02, .085, .012, (12, 5))
    tenture(g, "ecru", (-L + .1, F0 + .06), (L - .1, F0 + .06), H - .18, .7, .02, 12, .008)
    # la tablette du chevet, le bassin, le linge plié
    g.b("clair", .92, -.86, .78, .4, .34, .04, .006)
    for s in (-1, 1): g.b("clair", .92 + s * .16, -.86, 0, .04, .28, .78, .004)
    g.t("laiton", .88, -.86, .82, [(0, .07), (.03, .1), (.06, .125), (.065, .125)], 16)
    for k in range(3): g.b("ecru", .9, -.84, .3 + .05 * k, .24, .2, .045, .012)
    g.b("clair", .92, -.86, .26, .3, .28, .03, .004)


def banniere_au_lys(g):
    """La bannière de la façade : le lys d'or sur fond bleu, sa hampe et ses franges."""
    g.fus("bois", [(-.62, .12, 3.3), (.62, .12, 3.3)], [(.028,) * 2] * 2, 8)
    for s in (-1, 1): g.t("or", s * .62, .12, 3.3, [(-.05 if s < 0 else -.01, .012), (-.02 if s < 0 else .02, .045), (.01 if s < 0 else .05, .012)], 10, "x"); g.fus("bois", [(s * .5, .0, 3.36), (s * .5, .12, 3.3)], [(.018,) * 2] * 2, 6)
    n = 24; pointe = lambda j: .34 * (1 - abs(2 * j / n - 1)); onde = lambda j, z: .11 + .018 * math.sin(j * .8) * min(1, (3.3 - z) / 1.2) + .01 * math.sin(z * 3)
    g.nappe("bleu", [[(-.52 + 1.04 * j / n, onde(j, z), z) for j in range(n + 1) for z in (3.27 - (2.62 + pointe(j)) * i / 14,)] for i in range(15)], (0, .012, 0))
    bas = lambda j: 3.27 - 2.62 - pointe(j)
    for q in ([(-.52 + 1.04 * j / n, bas(j)) for j in range(n + 1)], [(-.5, 3.24), (-.5, bas(0) + .02)], [(.5, 3.24), (.5, bas(n) + .02)]):
        g.fus("or", [(x, onde(round((x + .52) / 1.04 * n), z) + .014, z) for (a, c), (b, d) in zip(q, q[1:]) for x, z in ([(a, c)] if len(q) > 2 else [(a + (b - a) * k / 10, c + (d - c) * k / 10) for k in range(10)])] + [(q[-1][0], onde(round((q[-1][0] + .52) / 1.04 * n), q[-1][1]) + .014, q[-1][1])], [(.022, .012)] * (len(q) if len(q) > 2 else 11), 6)
    for j in range(n): x = -.5 + 1.0 * j / (n - 1); g.fus("or", [(x, .12, bas(x / 1.04 * n + n / 2) + .0), (x, .12, bas(x / 1.04 * n + n / 2) - .1)], [(.013, .008), (.017, .008)], 5)
    f, k, c = .142, .3, 2.02  # le lys en broderie
    for a in (0, .62, -.62, 1.2, -1.2): s, t = math.sin(a), math.cos(a); l = k * (1.55 if not a else 1.32 if abs(a) < 1 else 1.0); g.fus("blanc", [(0, f, c), (s * l * .55 + .04 * s, f + .012, c + t * l * .55), (s * l, f, c + t * l - .05 * abs(s))], [(.035, .008), (.082, .012), (.006, .004)], 8)
    g.fus("or", [(0, f, c - .04), (0, f + .006, c - .5), (.02, f, c - .86)], [(.02, .012)] * 3, 6)
    for s in (-1, 1): g.fus("or", [(0, f, c - .72), (s * .12, f + .01, c - .55), (s * .2, f, c - .3)], [(.012, .008), (.045, .01), (.004, .004)], 6); g.fus("or", [(0, f + .012, c), (s * .03, f + .018, c + .2)], [(.006,) * 2, (.012,) * 2], 5)


def colonne_de_shallya(g):
    """La colonne de la grande salle : elle porte le bord du dôme, à 9,4 m du sol."""
    g.b("pierre", 0, 0, 0, .94, .94, .34, .012); g.b("farine", 0, 0, .34, 1.0, 1.0, .1, .012); colonne(g, 0, 0, .44, 8.16, .34); g.b("pierre", 0, 0, 8.6, .9, .9, .3, .006); g.b("farine", 0, 0, 8.9, 1.02, 1.02, .16, .012); g.b("farine", 0, 0, 9.06, .92, .92, .28)
    g.t("or", 0, 0, 7.92, [(0, .3), (.02, .325), (.06, .325), (.08, .3)], 24)


def portail_de_shallya(g):
    """Le frontispice classique de la façade : quatre colonnes, deux saintes en prière entre elles, la colombe au fronton."""
    for s in (-1, 1):  # le stylobate de chaque côté du passage, ses colonnes, sa statue
        g.b("pierre", s * 2.32, .46, 0, 2.3, .9, .82, .012); g.b("farine", s * 2.32, .47, .82, 2.4, .94, .12, .012); g.b("farine", s * 2.32, .47, 0, 2.38, .94, .14, .012)
        for x in (1.5, 3.14): colonne(g, s * x, .52, .94, 5.36, .24); g.b("farine", s * x, .1, .94, .56, .2, 5.36, .006)
        g.b("pierre", s * 2.32, .05, .94, 1.1, .1, 5.36); arc = [(-.4, 1.5)] + [(.4 * math.cos(math.pi - math.pi * k / 12), 3.3 + .4 * math.sin(math.pi - math.pi * k / 12)) for k in range(13)] + [(.4, 1.5)]
        g.plaque("bleu", [(s * 2.32 + x, .1, z) for x, z in arc], FACE, .01); g.fus("farine", [(s * 2.32 + x, .12, z) for x, z in arc], [(.045, .045)] * len(arc), 7)
        g.b("farine", s * 2.32, .36, .94, .58, .5, .5, .01); drapee(g, "farine", s * 2.32, .34, 1.44, 1.86)
        # la draperie au lys, au-dessus de la niche
        n = 12; g.fus("or", [(s * 2.32 - .4, .2, 6.06), (s * 2.32 + .4, .2, 6.06)], [(.022,) * 2] * 2, 7)
        g.nappe("bleu", [[(s * 2.32 - .34 + .68 * k / n, .19 + .02 * math.sin(k * 1.6), z) for k in range(n + 1) for z in (6.04 - (1.45 + .22 * (1 - abs(2 * k / n - 1))) * i / 8,)] for i in range(9)], (0, .012, 0))
        for a in (0, .62, -.62): l = .27 * (1.3 if not a else 1.); g.fus("blanc", [(s * 2.32, .222, 5.2), (s * 2.32 + l * .55 * math.sin(a), .236, 5.2 + l * .55 * math.cos(a)), (s * 2.32 + l * math.sin(a), .224, 5.2 + l * math.cos(a) * .92)], [(.02, .006), (.048, .01), (.004, .004)], 7)
        g.fus("or", [(s * 2.32, .222, 5.2), (s * 2.32, .23, 4.72)], [(.012, .008)] * 2, 5)
        # le piédroit et la moitié de l'archivolte
        g.b("farine", s * 1.08, .12, 0, .2, .24, 2.5, .008); g.b("farine", s * 1.08, .14, 2.5, .28, .28, .12, .008)
    arc = [(1.08 * math.cos(math.pi * k / 24), 2.62 + 1.08 * math.sin(math.pi * k / 24)) for k in range(25)]
    g.fus("farine", [(x, .13, z) for x, z in arc], [(.11, .11)] * 25, 8); g.fus("farine", [(x * 1.13, .1, 2.62 + (z - 2.62) * 1.13) for x, z in arc], [(.05, .06)] * 25, 7); g.b("farine", 0, .16, 3.58, .26, .3, .42, .02)
    for s in (-1, 1): g.fus("farine", [(s * .16, .2, 4.1), (s * .5, .22, 4.05), (s * .86, .2, 3.8)], [(.03, .02), (.08, .03), (.01, .01)], 7)
    for k in range(5): a = (k - 2) * .3; g.fus("or", [(.2 * math.sin(a), .14, 4.5 + .2 * math.cos(a)), (.62 * math.sin(a), .14, 4.5 + .62 * math.cos(a))], [(.03, .012), (.008, .006)], 5)
    g.t("or", 0, .1, 4.5, [(0, .17), (.05, .18), (.07, .12)], 20, "f")
    L, B = 3.5, 6.3  # l'entablement, ses denticules, le fronton
    g.b("farine", 0, .46, B, 2 * L, .92, .18, .01); g.b("pierre", 0, .44, B + .18, 2 * L - .1, .84, .3); g.b("farine", 0, .5, B + .48, 2 * L + .24, 1.0, .12, .012)
    for k in range(37): g.b("farine", (k - 18) * .188, .9, B + .4, .09, .1, .08)
    H = 1.62; g.plaque("pierre", [(-L + .06, .0, B + .6), (L - .06, .0, B + .6), (0, .0, B + .6 + H - .05)], FACE, .62)
    for s in (-1, 1): g.fus("farine", [(s * (L + .08), .5, B + .66), (0, .5, B + .66 + H)], [(.49, .1)] * 2, 4); g.fus("farine", [(s * (L - .25), .64, B + .64), (0, .64, B + .53 + H)], [(.12, .05)] * 2, 6)
    colombe_de_marbre(g, "farine", 0, .6, B + 1.2, .54, 1.35)
    for s in (-1, 1):
        g.fus("farine", [(s * .9, .66, B + .72), (s * 1.6, .68, B + .7), (s * 2.3, .66, B + .68)], [(.02, .02), (.04, .04), (.01, .01)], 6)
        for k in range(7): x = s * (1.0 + .18 * k); g.fus("farine", [(x, .66, B + .71), (x + s * .05, .7, B + (.83 if k < 4 else .78)), (x + s * .14, .66, B + (.88 if k < 4 else .8))], [(.012, .01), (.04, .014), (.004, .004)], 5)
    for x, z in ((-L + .05, B + .74), (L - .05, B + .74), (0, B + .78 + H)): g.b("farine", x, .5, z - .12, .3, .3, .16, .006); g.t("farine", x, .5, z + .04, [(0, .08), (.03, .115), (.11, .135), (.19, .08), (.22, .055), (.27, .09), (.34, .045), (.38, .008)], 14)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
