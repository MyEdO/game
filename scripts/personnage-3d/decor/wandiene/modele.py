"""Les décors des bas-fonds de Wandiene (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes

TOUR = 2 * math.pi


# le bois de récupération, la guenille et la paille
def poutre(g, mat, p, q, l, h):
    """Un madrier de `p` à `q`, large de `l`, haut de `h`, un peu tors."""
    m = tuple((i + j) / 2 + d for i, j, d in zip(p, q, (g.a.uniform(-.012, .012), g.a.uniform(-.008, .008), .012)))
    g.fus(mat, [p, m, q], [(l * .72, h * .72), (l * .69, h * .7), (l * .72, h * .7)], 4)


def planche(g, mat, x, f, z, lx, lf, e=.025):
    g.b(mat, x + g.a.uniform(-.01, .01), f, z + g.a.uniform(-.004, .004), lx * g.a.uniform(.97, 1.), lf, e, .004)


def loque(g, mat, x0, x1, f, haut, long, creux=.03, e=.01):
    """Une guenille pendue de `haut`, son bord en lambeaux, trouée par l'usage."""
    n = 12; s = g.a.uniform(0, 6); fin = [long * (.62 + .38 * abs(math.sin(j * 1.9 + s)) - .22 * (g.a.random() < .22)) for j in range(n + 1)]
    g.nappe(mat, [[(x0 + (x1 - x0) * (j / n + .02 * math.sin(3 * t + j)), f + creux * math.sin(j * 1.15 + s) * (.3 + .7 * t), haut - .03 * math.sin(math.pi * j / n) - fin[j] * t) for j in range(n + 1)] for t in (0, .34, .68, 1)], (0, e, 0))


def paille(g, x, f, z, lx, lf, n, l=.16):
    """Une litière : son matelas de paille et ses brins épars."""
    k = 9; g.nappe("ble", [[(x - lx / 2 + lx * j / k, f - lf / 2 + lf * i / 5, z + (.05 + .035 * g.a.random()) * (0 < i < 5) * (0 < j < k) + .008) for j in range(k + 1)] for i in range(6)], (0, 0, -.008))
    for _ in range(n):
        a = g.a.uniform(0, TOUR); u, v = x + g.a.uniform(-.46, .46) * lx, f + g.a.uniform(-.42, .42) * lf; c, s = math.cos(a) * l / 2, math.sin(a) * l * .3; h = z + g.a.uniform(.05, .1)
        g.fus("ble", [(u - c, v - s, h - .02), (u, v, h + .02), (u + c, v + s, h - .03)], [(.0045, .0045)] * 3, 3)


def sac(g, mat, x, f, z, r, h, noue=True):
    """Un ballot mou, noué de corde."""
    p = [(0, r * .7), (h * .1, r * .98), (h * .4, r), (h * .68, r * .74), (h * .8, r * .26)]; q = [(h * .86, r * .22), (h, r * .42)]
    g.t(mat, x, f, z, p + (q if noue else []), 11)
    if noue: g.tore("corde", "z", x, f, z + h * .83, r * .24, .012, (12, 5))


def tas(g, mat, x, f, z, lx, lf, h):
    """Un linge jeté en tas."""
    n = 10; g.nappe(mat, [[(x + lx / 2 * r * math.cos(TOUR * j / n), f + lf / 2 * r * math.sin(TOUR * j / n), z + h * (1 - r * r) * (.8 + .3 * math.sin(j * 2.4 + 4 * r)) + .006) for j in range(n + 1)] for r in (.05, .4, .72, 1)], (0, 0, -.006))


def abri_de_fortune(g):
    """Un appentis de planches et de toile crevée contre le mur : une paillasse, une cruche et une lanterne."""
    for x, h in ((-1.12, 1.72), (1.1, 1.62)): poutre(g, "grise", (x, .84, 0), (x + .03, .82, h), .06, .06); poutre(g, "grise", (x, .05, 0), (x, .05, 2.12), .05, .05); poutre(g, "grise", (x, .05, 2.08), (x + .02, .92, h), .04, .05)
    poutre(g, "grise", (-1.2, .86, 1.72), (1.2, .84, 1.62), .05, .06); poutre(g, "grise", (-1.2, .06, 2.1), (1.2, .06, 2.1), .05, .05)
    for x, z in ((-1.09, 1.6), (1.13, 1.5)):
        for k in range(3): g.tore("corde", "z", x, .82, z + .03 * k, .062, .011, (10, 5))
    n = 12
    g.nappe("jute", [[(-1.18 + 2.36 * j / n, .04 + .9 * t, 2.15 - .44 * t - .07 * math.sin(math.pi * t) * (1 + .5 * math.sin(j * 1.3)) - .04 * j / n * t) for j in range(n + 1)] for t in (0, .25, .5, .75, 1)], (0, .004, .01))
    loque(g, "jute", -1.16, -.5, .93, 1.72, .95, .02); loque(g, "rouille", .62, 1.14, .92, 1.66, .7, .02); loque(g, "jute", -.42, .5, .94, 1.68, .28, .02)
    for k in range(5): planche(g, "grise", -1.13, .1 + .17 * k, 0, .03, .15, .5 + .5 * g.a.random())
    for x in (-.9, .3): g.b("grise", x, .4, 0, .1, .62, .2, .006)
    for k in range(4): planche(g, "grise", -.3, .16 + .16 * k, .2, 1.5, .145)
    paille(g, -.3, .4, .228, 1.4, .58, 46); tas(g, "rouille", -.62, .42, .27, .74, .5, .16); sac(g, "jute", .3, .4, .25, .16, .22, False)
    g.t("terre", .78, .3, 0, [(0, .07), (.06, .115), (.16, .12), (.24, .06), (.3, .055), (.33, .075)], 12); g.t("terre", .82, .6, 0, [(0, .05), (.05, .09), (.06, .085)], 11)
    lanterne(g, .82, .8, 1.16, 1.6)


def lanterne(g, x, f, z, haut):
    g.fil("fer", (x, f, z + .3), (x, f, haut), .005, 4); g.t("fer", x, f, z, [(0, .07), (.015, .07), (.02, .055)], 8); g.t("fer", x, f, z + .2, [(0, .07), (.04, .045), (.08, .015), (.1, .012)], 8)
    g.t("verre", x, f, z + .02, [(0, .052), (.18, .052)], 8)
    for j in range(4): a = TOUR * (j + .5) / 4; g.fil("fer", (x + .057 * math.cos(a), f + .057 * math.sin(a), z + .01), (x + .057 * math.cos(a), f + .057 * math.sin(a), z + .21), .005, 4)
    g.flamme(x, f, z + .045, .09)


def couchettes_de_paille(g):
    """Deux rangs de planches clouées sous les combles, leur paille, leurs hardes et un rideau en loques."""
    for x in (-.96, .96):
        for f in (-.38, .38): poutre(g, "grise", (x, f, 0), (x + g.a.uniform(-.02, .02), f, 1.9 - .12 * (f > 0)), .045, .05)
    for z in (.34, 1.14):
        for f in (-.36, .38): poutre(g, "grise", (-1.0, f, z), (1.0, f, z + g.a.uniform(-.02, .02)), .03, .055)
        for k in range(11): planche(g, "grise", -.88 + .176 * k, 0, z + .045, .16, .78, .022)
        paille(g, 0, -.01, z + .07, 1.84, .74, 70, .2)
    tas(g, "rouille", .3, 0, .46, 1.0, .62, .2); tas(g, "laine", -.2, -.02, 1.26, 1.1, .6, .17); sac(g, "jute", -.72, -.02, .42, .19, .2, False); sac(g, "jute", .72, 0, 1.23, .18, .19, False)
    poutre(g, "grise", (-1.0, .38, 1.76), (1.0, .38, 1.78), .025, .03); loque(g, "rouille", -.95, -.42, .43, 1.78, 1.2, .025); loque(g, "jute", .62, .96, .43, 1.78, .72, .02)
    for k in range(4): poutre(g, "grise", (.36, .43, .18 + .26 * k), (.7, .43, .18 + .26 * k), .018, .022)
    for x in (.36, .7): poutre(g, "grise", (x, .42, 0), (x, .42, 1.2), .022, .026)


def etai_traversant(g):
    """Le madrier de la maison d'à côté, qui crève le mur et traverse la pièce, cerclé de fer, son trou bourré de guenilles."""
    a, b = (-1.12, .12, .16), (1.16, .02, 2.02); q = lambda t: tuple(i + (j - i) * t for i, j in zip(a, b))
    g.fus("grise", [q(0), q(.3), q(.65), q(1)], [(.15, .15), (.145, .15), (.14, .145), (.135, .14)], 8)
    d = math.hypot(b[0] - a[0], b[2] - a[2]); n = (-(b[2] - a[2]) / d, (b[0] - a[0]) / d); r = .165
    for t in (.34, .4, .72):
        c = q(t); u = ((b[0] - a[0]) / d * .032, (b[2] - a[2]) / d * .032); g.fus("fer", [(c[0] - u[0], c[1], c[2] - u[1]), (c[0] + u[0], c[1], c[2] + u[1])], [(r * .95, r * .95)] * 2, 14)
    g.b("grise", a[0] + .06, .12, 0, .5, .36, .1, .012); g.b("grise", a[0] - .1, .12, .09, .1, .3, .2, .01)
    for k in range(9):  # le bord du trou : la brique et le clayonnage à nu
        t = TOUR * k / 9; g.b("brique", 1.2, .02 + .24 * math.cos(t), 1.96 + .22 * math.sin(t), .1, .13, .075, .006)
    for k in range(4): g.fus("ble", [(1.17, -.26 + .02 * k, 1.8 + .13 * k), (1.18, 0, 1.79 + .13 * k), (1.17, .3, 1.8 + .13 * k)], [(.012, .012)] * 3, 5)
    g.nappe("jute", [[(1.12 - .03 * i, -.2 + .1 * j, 1.86 - .16 * i + .05 * math.sin(j * 1.9 + i)) for j in range(5)] for i in range(4)], (.012, 0, 0))


def rechaud_d_argile(g):
    """Un réchaud d'argile fêlé, ses braises à la grille, la marmite et sa louche."""
    g.t("terre", 0, 0, 0, [(0, .2), (.04, .22), (.1, .2), (.3, .235), (.36, .25), (.385, .24)], 16)
    for j in range(5):
        a = TOUR * (j / 5) + math.pi / 2; c, s = math.cos(a), math.sin(a); q = lambda u, v, w=.0: (c * (.21 + .04 * (v - .12) + w) - s * u, s * (.21 + .04 * (v - .12) + w) + c * u, v)
        if j == 0: g.plaque("braise", [q(-.085, .1, .004), q(.085, .1, .004), q(.07, .24, .012), q(0, .275, .014), q(-.07, .24, .012)], (c, s, 0), .012, .003)
        else: g.plaque("braise", [q(-.022, .2, .01), q(.022, .2, .01), q(0, .27, .016)], (c, s, 0), .008, .002)
    for u in (-.05, 0, .05): g.fil("fer", (u, .232, .1), (u, .246, .25), .006, 4)
    for j in range(9): a = TOUR * j / 9; g.t("braise", .13 * math.cos(a), .13 * math.sin(a), .36, [(0, .035), (.04, .045), (.07, .02)], 6)
    for j in range(3): a = TOUR * j / 3 + .4; g.flamme(.2 * math.cos(a), .2 * math.sin(a), .385, .09)
    g.t("fer", 0, 0, .41, [(0, .1), (.03, .165), (.12, .2), (.2, .175), (.215, .19), (.23, .19)], 16); g.t("fer", 0, 0, .635, [(0, .185), (.025, .13), (.04, .02), (.05, .03), (.075, .025)], 14)
    for s in (-1, 1): g.tore("fer", "f", s * .2, 0, .58, .035, .008, (12, 5))
    g.fus("fer", [(-.2, 0, .59), (-.17, 0, .76), (0, 0, .84), (.17, 0, .76), (.2, 0, .59)], [(.008, .008)] * 5, 5); g.fus("bois", [(.14, .12, .62), (.24, .2, .78)], [(.012, .012), (.016, .016)], 6)


def seau_sous_la_fuite(g):
    """Le seau plein sous la gouttière du toit, l'eau qui déborde en flaque."""
    n = 12
    for j in range(n):
        a, b = TOUR * j / n + .02, TOUR * (j + 1) / n - .02; m = (a + b) / 2; q = lambda t, r, z: (r * math.cos(t), r * math.sin(t), z)
        g.plaque("grise", [q(a, .165, .02), q(b, .165, .02), q(b, .205, .36 + .012 * (j % 3)), q(a, .205, .36 + .012 * (j % 3))], (math.cos(m), math.sin(m), 0), .02, .003)
    g.t("grise", 0, 0, .02, [(0, .165), (.02, .165)], 12); g.t("eau", 0, 0, .3, [(0, .19), (.025, .196)], 18)
    for z, r in ((.08, .198), (.27, .22)): g.t("fer", 0, 0, z, [(0, r - .012), (.0, r), (.028, r + .003), (.028, r - .01)], 18)
    g.t("eau", .03, .06, 0, [(0, .34), (.006, .33), (.01, .2)], 15); g.fus("fer", [(-.215, 0, .33), (-.2, .1, .3), (0, .24, .24), (.2, .1, .3), (.215, 0, .33)], [(.006, .006)] * 5, 5)
    for x, f in ((.1, .02), (-.06, .05), (.02, -.08)): g.tore("eau", "z", x, f, .327, .035, .004, (12, 4))


def mur_creve(g):
    """Un pan de mur crevé : l'enduit tombé, la brique et le clayonnage à nu, deux planches clouées en travers."""
    a = [(-.6, 1.0), (-.46, .72), (-.5, .5), (-.2, .42), (.1, .3), (.42, .46), (.56, .8), (.5, 1.2), (.62, 1.5), (.3, 1.62), (0, 1.56), (-.34, 1.66), (-.56, 1.4)]
    dedans = lambda x, z: sum((p[1] > z) != (q[1] > z) and x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0] for p, q in zip(a, a[1:] + a[:1])) % 2
    for r in range(17):
        z = .34 + .078 * r
        for j in range(8):
            x = -.62 + .17 * j + (.085 if r % 2 else 0)
            if x < -.02 and dedans(x, z + .03): g.b("brique", x, .012, z, .155, .024 + .014 * g.a.random(), .064, .003)
    for j in range(6):
        x = .06 + .1 * j; zs = [.34 + .05 * k for k in range(28) if dedans(x, .34 + .05 * k)]
        if len(zs) > 2: g.fus("clair", [(x, .02, zs[0]), (x, .02, zs[-1])], [(.013, .013)] * 2, 6)
    for k in range(22):
        z = .4 + .055 * k; xs = [.02 + .05 * j for j in range(13) if dedans(.02 + .05 * j, z)]
        if len(xs) > 3: g.fus("clair", [(x, .02 + .016 * (1 if (round((x - .06) / .1) + k) % 2 else -1), z) for x in xs[::2]], [(.009, .018)] * len(xs[::2]), 5)
    for (x0, z0), (x1, z1) in (((-.7, .8), (.66, 1.02)), ((-.62, 1.5), (.7, 1.28))): poutre(g, "grise", (x0, .06, z0), (x1, .06, z1), .02, .08)
    loque(g, "jute", .2, .62, .085, 1.36, .62, .015)


def ballots_de_hardes(g):
    """Tout le bien d'une famille : trois ballots, un panier de paille et un paquet de linge."""
    sac(g, "jute", -.3, -.08, 0, .27, .62); sac(g, "rouille", .16, -.14, 0, .23, .5); sac(g, "laine", -.02, .2, 0, .2, .34)
    for k in range(7): g.tore("ble", "z", .42, .1, .03 + .042 * k, .13 + .009 * k, .024, (16, 6))
    g.t("ble", .42, .1, 0, [(0, .12), (.03, .13)], 14); tas(g, "rouille", .42, .1, .28, .3, .3, .12); g.fus("ble", [(.24, .1, .28), (.28, .1, .46), (.42, .1, .53), (.56, .1, .46), (.6, .1, .28)], [(.013, .013)] * 5, 6)
    g.fus("corde", [(-.55, -.02, .22), (-.3, .2, .27), (-.05, .0, .24)], [(.011, .011)] * 3, 5)


def natte_rapiecee(g):
    """Une natte de paille élimée, ses pièces cousues et son bord qui s'effiloche."""
    n = 14
    for k in range(n): g.b("ble", 0, -.42 + .84 * (k + .5) / n, 0, 1.42 - .06 * g.a.random(), .84 / n - .006, .012 + .003 * (k % 2), .002)
    for mat, x, f, lx, lf, r in (("jute", -.36, .1, .42, .34, .1), ("rouille", .3, -.14, .36, .4, -.16), ("jute", .46, .22, .24, .2, .3)):
        c, s = math.cos(r), math.sin(r); q = lambda u, v: (x + u * lx / 2 * c - v * lf / 2 * s, f + u * lx / 2 * s + v * lf / 2 * c, .013)
        g.plaque(mat, [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], (0, 0, 1), .007, .002)
        for u, v, a, b in ((-1, -1, 1, 0), (1, -1, 0, 1), (1, 1, -1, 0), (-1, 1, 0, -1)):
            for j in range(5): t = .2 + .4 * j; p = q(u + a * t, v + b * t); o = q((u + a * t) * .86, (v + b * t) * .86); g.fus("corde", [(p[0], p[1], .021), (o[0], o[1], .023)], [(.004, .003)] * 2, 4)
    for s in (-1, 1):
        for k in range(16): f = -.4 + .053 * k; g.fus("ble", [(s * .68, f, .008), (s * (.74 + .03 * g.a.random()), f + g.a.uniform(-.015, .015), .006)], [(.004, .003), (.002, .002)], 3)


def table_des_resistants(g):
    """Une porte sur des tréteaux : le plan de Roche Noire et de ses égouts, le fanion au cerf, une dague, la poudre et sa mèche."""
    L, W, H = 1.8, .92, .78
    for x in (-.62, .62):
        for f in (-.3, .3): poutre(g, "grise", (x - .02, f * 1.35, 0), (x, f * .3, H - .06), .035, .04)
        g.b("grise", x, 0, H - .1, .08, W - .16, .06, .006); poutre(g, "grise", (x, -.3, .24), (x, .3, .24), .025, .03)
    for k in range(5): planche(g, "grise", 0, -W / 2 + W * (k + .5) / 5, H - .045, L, W / 5 - .006, .04)
    for x in (-.66, .66): g.b("fer", x, 0, H - .004, .06, W - .06, .008, .002)
    z = H + .006; g.nappe("papier", [[(-.42 + .78 * j / 6, -.26 + .54 * i / 3, z + .004 + .012 * (j in (0, 6)) + .003 * math.sin(j * 2 + i)) for j in range(7)] for i in range(4)], (0, 0, .003))
    T = lambda pts, r=.0035: g.fus("noir", [(x, f, z + .0125) for x, f in pts], [(r, .002)] * len(pts), 4)
    T([(-.3, -.14), (-.2, -.2), (.06, -.2), (.16, -.12), (.16, .06), (.04, .14), (-.22, .14), (-.3, .04), (-.3, -.14)], .005)
    for x, f in ((-.3, -.14), (.06, -.2), (.16, .06), (-.22, .14)): g.t("noir", x, f, z + .01, [(0, .02), (.004, .019)], 8)
    T([(.32, .2), (.2, .16), (.02, .04), (-.1, .02), (-.12, -.08)]); T([(.02, .04), (.06, -.1)]); T([(-.36, .22), (-.1, .19), (.1, .22)])
    g.t("cire", -.11, -.08, z + .012, [(0, .02), (.007, .012)], 9)
    g.bougie(.52, -.26, z, .13, .024); g.bougie(-.7, -.28, z, .07, .024)
    # la dague plantée, le fanion plié, les cartouches et la mèche
    g.fus("acier", [(-.12, -.07, z + .012), (-.13, -.08, z + .14)], [(.002, .003), (.006, .014)], 4); g.fus("laiton", [(-.18, -.08, z + .143), (-.08, -.08, z + .147)], [(.009, .009)] * 2, 6); g.fus("cuir", [(-.13, -.08, z + .145), (-.137, -.086, z + .24)], [(.013, .013), (.015, .015)], 7); g.t("laiton", -.138, -.086, z + .235, [(0, .014), (.012, .02), (.026, .01)], 8)
    g.b("bleu", -.66, .16, z, .32, .36, .03, .006); g.b("bleu", -.655, .155, z + .03, .29, .33, .02, .006)
    g.fus("or", [(-.76, .1, z + .052), (-.7, .15, z + .052), (-.62, .16, z + .052), (-.57, .22, z + .052)], [(.01, .003), (.022, .004), (.024, .004), (.01, .003)], 6)
    for s in (0, 1): g.tube("or", [(-.57, .22, z + .053), (-.55 + .03 * s, .27, z + .053), (-.58 + .05 * s, .31, z + .053)], .004, 4)
    for x, f, r in ((.6, .1, .068), (.76, .08, .068), (.68, .24, .068)): g.t("grise", x, f, z, [(0, r * .86), (.06, r), (.12, r), (.18, r * .86)], 11); [g.t("fer", x, f, z + h, [(0, r + .001), (.014, r + .002)], 11) for h in (.035, .13)]
    g.fus("corde", [(.68, .24, z + .18), (.7, .26, z + .24), (.62, .36, z + .16), (.5, .38, z + .01), (.42, .34, z + .008), (.44, .28, z + .008), (.5, .32, z + .008)], [(.006, .006)] * 7, 5)
    g.t("fer", .3, .33, z, [(0, .035), (.09, .042), (.095, .036)], 11); g.tore("fer", "f", .35, .33, z + .05, .025, .006, (10, 5))


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
