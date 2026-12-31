"""Les décors des bas-fonds de Wandiene (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, P, tenture

TOUR = 2 * math.pi


# le bois de récupération, la guenille et la paille
def poutre(g, mat, p, q, l, h):
    """Un madrier de `p` à `q`, large de `l`, haut de `h`, un peu tors."""
    m = tuple((i + j) / 2 + d for i, j, d in zip(p, q, (g.a.uniform(-.012, .012), g.a.uniform(-.008, .008), .012)))
    g.fus(mat, [p, m, q], [(l * .72, h * .72), (l * .69, h * .7), (l * .72, h * .7)], 4)


def planche(g, mat, x, f, z, lx, lf, e=.025):
    g.b(mat, x + g.a.uniform(-.01, .01), f, z + g.a.uniform(-.004, .004), lx * g.a.uniform(.97, 1.), lf, e, .004)


def rebut(g, mat, p, q, l, e=.024, n=(0, 0, 1)):
    """Une planche de rebut de `p` à `q`, large de `l`, épaisse de `e` vers `n`, ses rives mangées et ses bouts éclatés."""
    d = [j - i for i, j in zip(p, q)]; k = math.hypot(*d); u = [c / k for c in d]; h = math.hypot(*n); n = [c / h for c in n]
    v = (n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]); m = max(2, round(k / .22))
    au = lambda a, b: tuple(i + a * c + b * w for i, c, w in zip(p, u, v)); r = lambda: l / 2 - l * .14 * g.a.random() ** 2
    bout = lambda a, s: [au(a - s * (.09 * g.a.random() ** 3 + .006), l * (b - .5) * .84) for b in sorted(g.a.uniform(.12, .88) for _ in range(4))]
    g.plaque(mat, [au(k * i / m, -r()) for i in range(m + 1)] + bout(k, 1) + [au(k * i / m, r()) for i in range(m, -1, -1)] + bout(0, -1)[::-1], n, e, .003)


def houle(g):
    """Le froissé d'une étoffe : une hauteur de -1 à 1 en chaque point (`x`, `f`), en mètres."""
    o = [(g.a.uniform(5, 26), g.a.uniform(0, TOUR), g.a.uniform(0, TOUR)) for _ in range(6)]
    return lambda x, f: sum(math.sin(k * (x * math.cos(t) + f * math.sin(t)) + p) * 9 / (k + 9) for k, t, p in o) / 3


def loque(g, mat, x0, x1, f, haut, long, creux=.03, e=.006):
    """Une guenille pendue de `haut` par deux ou trois clous, ses plis ouverts vers le bas, son bord en lambeaux et en fils."""
    n = max(8, round((x1 - x0) / .035)); k = max(5, round(long / .07)); s = g.a.uniform(0, 6); plis = (x1 - x0) / .17
    fin = [long * (.7 + .2 * math.sin(j * 5.1 / n + s) + .1 * math.sin(j * 1.9 + s) - .2 * (g.a.random() < .2)) for j in range(n + 1)]
    q = lambda j, t: (x0 + (x1 - x0) * (j / n + .05 * (.5 - j / n) * t + .006 * math.sin(4 * t + j)), f + creux * (.25 + .95 * t ** .6) * (math.sin(TOUR * plis * j / n + s + t) + .3 * math.sin(2.3 * TOUR * plis * j / n)), haut - .035 * abs(math.sin(math.pi * 2 * j / n)) - fin[j] * t)
    g.nappe(mat, [[q(j, i / k) for j in range(n + 1)] for i in range(k + 1)], (0, e, 0))
    for j in range(1, n, 2): x, v, z = q(j, 1); g.fil(mat, (x, v, z + .01), (x + g.a.uniform(-.012, .012), v, z - g.a.uniform(.02, .09)), .0022, 3)


def paille(g, x, f, z, lx, lf, n, l=.16):
    """Une litière : son matelas de paille et ses brins épars."""
    k = 9; g.nappe("ble", [[(x - lx / 2 + lx * j / k, f - lf / 2 + lf * i / 5, z + (.05 + .035 * g.a.random()) * (0 < i < 5) * (0 < j < k) + .008) for j in range(k + 1)] for i in range(6)], (0, 0, -.008))
    for _ in range(n):
        a = g.a.uniform(0, TOUR); u, v = x + g.a.uniform(-.46, .46) * lx, f + g.a.uniform(-.42, .42) * lf; c, s = math.cos(a) * l / 2, math.sin(a) * l * .3; h = z + g.a.uniform(.05, .1)
        g.fus("ble", [(u - c, v - s, h - .02), (u, v, h + .02), (u + c, v + s, h - .03)], [(.0045, .0045)] * 3, 3)


def mou(g, mat, x, f, z, profil, n=20, creux=.09, tors=0.):
    """Une forme molle et bosselée autour d'un axe debout, de `profil` [(hauteur, rayon)], qui verse de `tors` en montant."""
    w = [(m, g.a.uniform(0, TOUR), g.a.uniform(-6, 6)) for m in (2, 3, 5, 8)]; H = profil[-1][0] or 1; pts = []
    for h, r in profil:
        for b in range(n):
            t = TOUR * b / n; k = r * (1 + creux * sum(math.sin(m * t + p + v * h / H) / (1 + .25 * m) for m, p, v in w)); pts.append(P(x + tors * h / H + k * math.cos(t), f - k * math.sin(t), z + h))
    c = len(profil); pts += [P(x, f, z + profil[0][0]), P(x + tors, f, z + H)]
    faces = [[a * n + b, a * n + (b + 1) % n, (a + 1) * n + (b + 1) % n, (a + 1) * n + b] for a in range(c - 1) for b in range(n)]
    faces += [[c * n, (b + 1) % n, b] for b in range(n)] + [[c * n + 1, (c - 1) * n + b, (c - 1) * n + (b + 1) % n] for b in range(n)]
    g.m[mat].ajouter([tuple(p) for p in pts], faces, mat)


def sac(g, mat, x, f, z, r, h, noue=True):
    """Un ballot mou et bosselé, affaissé sur lui-même, noué de corde."""
    p = [(0, r * .62), (h * .05, r * .9), (h * .16, r * 1.03), (h * .32, r * 1.02), (h * .48, r * .92), (h * .62, r * .72), (h * .74, r * .42)]
    mou(g, mat, x, f, z, p + ([(h * .82, r * .2), (h * .87, r * .19), (h * .93, r * .34), (h, r * .46)] if noue else [(h * .8, r * .12)]), tors=r * g.a.uniform(-.16, .16))
    if noue: g.tore("corde", "z", x, f, z + h * .845, r * .22, .012, (14, 5))


def tas(g, mat, x, f, z, lx, lf, h):
    """Un linge jeté en tas, ses plis et son bord froissé."""
    n = 22; w = houle(g); rive = [.86 + .14 * math.sin(3.1 * j) * math.cos(1.3 * j) for j in range(n)]; rive.append(rive[0])
    def q(j, r):
        u, v = lx / 2 * r * rive[j] * math.cos(TOUR * j / n), lf / 2 * r * rive[j] * math.sin(TOUR * j / n); return (x + u, f + v, z + h * (1 - r ** 2.2) * (1 + .55 * w(u, v)) + .006 + .012 * r * (1 + w(3 * u, 3 * v)))
    g.nappe(mat, [[q(j, r) for j in range(n + 1)] for r in (.003, .2, .38, .55, .72, .87, 1)], (0, 0, -.006))


def abri_de_fortune(g):
    """Un appentis de planches et de toile crevée contre le mur : une paillasse, une cruche et une lanterne."""
    for x, h in ((-1.12, 1.72), (1.1, 1.62)): poutre(g, "grise", (x, .84, 0), (x + .03, .82, h), .06, .06); poutre(g, "grise", (x, .05, 0), (x, .05, 2.12), .05, .05); poutre(g, "grise", (x, .05, 2.08), (x + .02, .92, h), .04, .05)
    poutre(g, "grise", (-1.2, .86, 1.72), (1.2, .84, 1.62), .05, .06); poutre(g, "grise", (-1.2, .06, 2.1), (1.2, .06, 2.1), .05, .05)
    for x, z in ((-1.09, 1.6), (1.13, 1.5)):
        for k in range(3): g.tore("corde", "z", x, .82, z + .03 * k, .062, .011, (10, 5))
    w = houle(g); g.nappe("jute", [[(-1.18 + 2.36 * j / 30 + .02 * w(i * .1, 1), .04 + (.92 + .07 * w(j * .08, 3)) * t, 2.15 - .44 * t - .1 * math.sin(math.pi * t) * (1 + .6 * math.sin(TOUR * j / 15 + 1)) + .035 * w(j * .08, t) - .04 * j / 30 * t) for j in range(31)] for i in range(13) for t in (i / 12,)], (0, .003, .007))
    for x, f, r in ((-.5, .5, .2), (.62, .3, -.3)): c, s = math.cos(r) * .17, math.sin(r) * .17; g.nappe("rouille", [[(x + c * a - s * b, f + s * a + c * b, 2.15 - .478 * f - .1 * math.sin(math.pi * f) * (1 + .6 * math.sin(TOUR * (x + 1.18) / 1.18 + 1)) + .055) for a in (-1, -.3, .4, 1)] for b in (-1, 0, 1)], (0, 0, .006))
    loque(g, "jute", -1.16, -.5, .93, 1.72, .95, .02); loque(g, "rouille", .62, 1.14, .92, 1.66, .7, .02); loque(g, "jute", -.42, .5, .94, 1.68, .28, .02)
    for k in range(5): planche(g, "grise", -1.13, .1 + .17 * k, 0, .03, .15, .5 + .5 * g.a.random())
    for x in (-.9, .3): g.b("grise", x, .4, 0, .1, .62, .2, .006)
    for k in range(4): planche(g, "grise", -.3, .16 + .16 * k, .2, 1.5, .145)
    paille(g, -.3, .4, .228, 1.4, .58, 46); tas(g, "rouille", -.62, .42, .27, .74, .5, .16); sac(g, "jute", .3, .4, .25, .16, .22, False)
    g.t("terre", .78, .3, 0, [(0, .07), (.06, .115), (.16, .12), (.24, .06), (.3, .055), (.33, .075)], 12); g.t("terre", .82, .6, 0, [(0, .05), (.05, .09), (.06, .085)], 11)
    lanterne(g, .82, .8, 1.16, 1.6)


def stand_aux_tentures(g):
    """Le stand d'une chirurgienne de ruelle : de lourdes tentures rapiécées sur quatre perches, un pan relevé, son enseigne de linges et ses bouteilles."""
    L, F, H = 1.42, 1.16, 2.26; coins = [(-L, -F), (L, -F), (L, F), (-L, F)]; haut = [(x + .03 * s, f - .02 * s, H + (.2 if f < 0 else 0) + .03 * s) for (x, f), s in zip(coins, (1, -1, .6, -.4))]
    for (x, f), (u, v, z) in zip(coins, haut): poutre(g, "grise", (x, f, 0), (u, v, z), .075, .07)
    for i in range(4):
        (x, f, z), (u, v, y) = haut[i], haut[(i + 1) % 4]; poutre(g, "grise", (x, f, z - .07), (u, v, y - .07), .05, .055)
        for k in range(4): g.tore("corde", "z", x, f, z - .13 + .03 * k, .062, .012, (11, 5))
    for f in (-.55, .55): poutre(g, "grise", (-L - .1, f, H + .02 - .08 * f), (L + .1, f, H + .04 - .08 * f), .045, .045)
    tenture(g, "canard", (L - .04, -F - .02), (-L + .04, -F - .02), H + .1, .05, .055, 11); tenture(g, "canard", (-L - .03, -F + .04), (-L - .03, F - .06), H - .01, .04, .05, 9); tenture(g, "canard", (L + .03, F - .06), (L + .03, -F + .04), H - .01, .06, .05, 9)
    tenture(g, "canard", (-L + .05, F + .03), (-.2, F + .03), H - .06, .05, .05, 5); tenture(g, "canard", (.78, F + .03), (L - .04, F + .03), H - .06, .1, .055, 4, serre=1.)
    g.tore("corde", "z", L - .14, F + .03, 1.02, .11, .016, (14, 5))
    w = houle(g); c0, c1 = -F - .16, F + .28
    def toit(x, f):
        t, bord = (f - c0) / (c1 - c0), max(0, (abs(x) - L - .02) / .16); devant, dos = max(0, t - .9) / .1, max(0, .05 - t) / .05
        return H + .37 - .3 * t - .04 * abs(math.sin(3 * math.pi * t)) - .03 * math.sin(math.pi * (x + L) / L) ** 2 + .012 * w(x * 1.1, f * 1.3) - .2 * max(devant * (1 + .3 * math.sin(15 * x)), dos, bord * (1 + .25 * math.sin(13 * f)))
    g.nappe("jute", [[(x, f, toit(x, f)) for x in [(-L - .18) + (2 * L + .36) * j / 44 for j in range(45)]] for f in [c0 + (c1 - c0) * i / 40 for i in range(41)]], (0, 0, .02))
    # les pièces cousues, d'un autre drap, et leurs points de corde
    for x, z, l, h, mat, a in ((-.9, .62, .4, .5, "rouille", .1), (-.42, 1.2, .3, .3, "jute", -.12), (-1.0, 1.55, .26, .24, "jute", .2)):
        c, s = math.cos(a), math.sin(a); q = lambda u, v: (x + c * u - s * v, F + .105, z + s * u + c * v); g.nappe(mat, [[(lambda p: (p[0], p[1] + .008 * math.sin(9 * u + 7 * v), p[2]))(q(u * l / 2, v * h / 2)) for u in (-1, -.5, 0, .5, 1)] for v in (1, 0, -1)], (0, .008, 0))
        for k in range(-3, 4):
            for v in (-1, 1): g.fil("corde", q(k * l / 7, v * h / 2 - .02), q(k * l / 7 + .012, v * h / 2 + .022), .004, 4)
    for x, f, l, a in ((-.7, .1, .5, .15), (.55, -.45, .42, -.3), (.1, .62, .34, .5)):
        c, s = math.cos(a) * l / 2, math.sin(a) * l / 2; g.nappe("rouille" if x < 0 else "canard", [[(u, v, toit(u, v) + .022) for u, v in ((x + c * p - s * q, f + s * p + c * q) for p in (-1, -.6, -.2, .2, .6, 1))] for q in (1, .6, .2, -.2, -.6, -1)], (0, 0, .008))
    # l'enseigne : une planche pendue, une scie à os peinte de sang, et trois linges tachés
    for s in (-1, 1): g.fil("corde", (-.7 + .3 * s, F + .16, H - .02), (-.7 + .3 * s, F + .19, H - .22), .006, 4)
    planche(g, "grise", -1.06, F + .17, H - .5, .72, .035, .27); g.plaque("sang", [(-.98, F + .212, H - .4), (-.5, F + .212, H - .4), (-.46, F + .212, H - .3), (-.98, F + .212, H - .33)], (0, 1, 0), .006)
    for k in range(9): x = -.96 + .052 * k; g.fus("sang", [(x, F + .215, H - .4), (x + .012, F + .215, H - .43)], [(.012, .004), (.002, .002)], 4)
    for x, l, mat in ((.2, .5, "ecru"), (.36, .36, "ecru"), (.5, .56, "ecru")):
        g.nappe(mat, [[(x + .055 * u + .008 * math.sin(6 * t + x * 9), F + .13 + .012 * math.sin(5 * t + 4 * u + x * 5), H - .1 - l * t) for u in (-1, -.3, .4, 1)] for t in [i / 7 for i in range(8)]], (0, .007, 0))
        g.nappe("sang", [[(x + (.03 + .012 * math.sin(3 * t * 7)) * u + .008 * math.sin(6 * t + x * 9), F + .139 + .012 * math.sin(5 * t + 4 * u + x * 5), H - .1 - l * t) for u in (-1, 0, 1)] for t in (.55, .7, .85, .97)], (0, .003, 0))
    # l'alcool, sur sa planche : un tonnelet, des bouteilles, des gobelets
    for x in (.0, 1.22): g.b("grise", x * .98 - .02, -F + .34, 0, .05, .3, .84, .005)
    planche(g, "grise", -.1, -F + .18, .84, 1.4, .34, .04); g.t("bois", .92, -F + .36, 1.02, [(-.2, .1), (-.1, .128), (.1, .128), (.2, .1)], 14, "x"); [g.tore("fer", "x", .92 + d, -F + .36, 1.02, .124, .007, (16, 4)) for d in (-.12, .12)]
    for s in (-1, 1): g.b("grise", .92 + .12 * s, -F + .36, .88, .035, .2, .05, .004)
    for k in range(5): x = .02 + .12 * k + .02 * math.sin(4 * k); g.t("vert", x, -F + .3 + .05 * (k % 2), .88, [(0, .036), (.01, .042), (.13, .042), (.17, .018), (.24, .015), (.25, .02)], 10); g.t("cire", x, -F + .3 + .05 * (k % 2), 1.125, [(0, .013), (.03, .012)], 7)
    for x in (.12, .3, .45): g.t("terre", x, -F + .46, .88, [(0, .026), (.07, .034), (.075, .03), (.012, .02)], 9)
    lanterne(g, -.7, .3, 1.72, H - .06)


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
    g.t("grise", 0, 0, .02, [(0, .165), (.02, .165)], 12); g.t("eau", 0, 0, .3, [(0, .19), (.025, .196)], 26)
    for z, r in ((.08, .198), (.27, .22)): g.t("fer", 0, 0, z, [(0, r - .012), (.0, r), (.028, r + .003), (.028, r - .01)], 18)
    flaque = [(.03 + r * math.cos(t), .04 + r * math.sin(t)) for t in (TOUR * i / 44 for i in range(44)) for r in [.27 + .045 * math.sin(2 * t + 1) + .035 * math.sin(5 * t) + .018 * math.sin(9 * t + 2)]]
    g.plaque("eau", [(x, f, .005) for x, f in flaque], (0, 0, 1), .008, .003); g.fus("fer", [(-.215, 0, .33), (-.2, .1, .3), (0, .24, .24), (.2, .1, .3), (.215, 0, .33)], [(.006, .006)] * 5, 5)
    for r in (.03, .065): g.tore("eau", "z", .04, .03, .3255, r, .0025, (20, 4))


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
    """Tout le bien d'une famille : trois ballots avachis, un panier crevé, les hardes qui en débordent."""
    sac(g, "jute", -.3, -.08, 0, .27, .62); sac(g, "laine", .13, -.15, 0, .22, .46); mou(g, "rouille", -.02, .2, 0, [(0, .15), (.03, .2), (.1, .21), (.17, .15), (.21, .05)])
    for k in range(7): r = .13 + .009 * k; g.fus("ble", [(.42 + r * math.cos(TOUR * j / 18 + k), .1 + r * math.sin(TOUR * j / 18 + k), .03 + .038 * k + .008 * math.sin(j * 2 + k)) for j in range(19 if k < 5 else 11)], [(.013, .017)] * (19 if k < 5 else 11), 5)
    for j in range(9): a = TOUR * j / 9; g.fus("ble", [(.42 + .12 * math.cos(a), .1 + .12 * math.sin(a), .01), (.42 + .2 * math.cos(a), .1 + .2 * math.sin(a), .29 + .05 * g.a.random())], [(.008, .008)] * 2, 5)
    g.t("ble", .42, .1, 0, [(0, .12), (.03, .13)], 14); tas(g, "jute", .42, .1, .2, .32, .32, .13); tas(g, "laine", -.28, .25, 0, .42, .26, .09); tas(g, "rouille", .1, -.12, .33, .4, .34, .08)
    g.fus("corde", [(-.55, -.02, .22), (-.3, .2, .27), (-.05, .0, .24)], [(.011, .011)] * 3, 5)


def grabat(g):
    """Le lit d'un misérable : une palette de rebut, un sac de paille crevé, des hardes pour couverture et un ballot sous la tête."""
    for f in (-.32, .3): poutre(g, "grise", (-.9, f, .035), (.92, f + .03, .035), .08, .07)
    for k in range(8): x = -.84 + .245 * k; rebut(g, "grise", (x, -.42 - .04 * g.a.random(), .072), (x + g.a.uniform(-.03, .03), .42 + .05 * g.a.random(), .072), .19)
    w, c = houle(g), houle(g); H = lambda x, f: .1 + .15 * max(0, 1 - abs(x / .93) ** 3.6) ** .6 * max(0, 1 - abs(f / .42) ** 2.6) ** .6 * (1 + .75 * w(x, f) - .3 * math.exp(-((x - .15) / .4) ** 2 - (f / .22) ** 2))
    nx, nf = 26, 13; g.nappe("jute", [[(.93 * (2 * j / nx - 1), .42 * (2 * i / nf - 1), H(.93 * (2 * j / nx - 1), .42 * (2 * i / nf - 1))) for j in range(nx + 1)] for i in range(nf + 1)], (0, 0, -.012))
    def pan(x, f):
        d = max(0, f - .4); return (x, min(f, .4) + .3 * d + .018 * c(4 * x, 0) * (d > 0), max(.012 + .01 * (1 + c(x, f)), H(x, min(f, .33)) + .045 + .07 * c(x, f) + .02 * c(3 * f, 3 * x) - 1.0 * d))
    nx, nf = 34, 24; g.nappe("laine", [[pan(-.16 + 1.04 * j / nx + .06 * c(i * .09, 1), -.36 + (.98 + .16 * c(j * .07, 2)) * i / nf) for j in range(nx + 1)] for i in range(nf + 1)], (0, 0, -.008))
    tas(g, "rouille", .56, .06, .25, .66, .5, .12); mou(g, "jute", -.68, -.02, .2, [(0, .14), (.03, .2), (.1, .19), (.15, .1), (.17, .03)], tors=.02)
    for _ in range(80):
        a = g.a.uniform(0, TOUR); x, f = (-.36 + g.a.uniform(-.13, .13), .34 + g.a.uniform(-.06, .14)) if g.a.random() < .6 else (g.a.uniform(-.95, .95), g.a.choice((-1, 1)) * g.a.uniform(.4, .5)); z = max(.012, H(x, min(f, .4)) - (.12 if f > .42 else 0)) + .015
        g.fus("ble", [(x, f, z), (x + .06 * math.cos(a), f + .05 * math.sin(a), z + .025), (x + .12 * math.cos(a), f + .1 * math.sin(a), max(.006, z - .03))], [(.0035, .0035)] * 3, 3)
    g.t("terre", -.8, .52, 0, [(0, .035), (.03, .055), (.05, .06), (.055, .05)], 12)


def tonneau_creve(g):
    """Un tonneau abandonné à la pluie : ses douves rompues, son cercle tombé, l'eau croupie et ce qu'on y a jeté."""
    n, H = 15, .84; R = lambda t: .285 + .055 * math.sin(math.pi * t); v = lambda p: (p[0] + .07 * p[2], p[1] - .03 * p[2], p[2])
    rompues = {2: .52, 3: .36, 4: .44, 9: .8, 10: .72}
    for j in range(n):
        a, b = TOUR * j / n + .02, TOUR * (j + 1) / n - .02; m = (a + b) / 2; h = rompues.get(j, 1 - .03 * g.a.random()); ecart = .03 * g.a.random() * (j in rompues); k = 7; u = 4
        haut = [h - (.12 * g.a.random() if j in rompues else .012 * g.a.random()) for _ in range(u + 1)]
        def q(i, c): t = min(i / k, 1) * haut[c]; r = R(t) + ecart * t; w = a + (b - a) * c / u; return v((r * math.cos(w), r * math.sin(w), H * t + .002))
        g.nappe("grise", [[q(i, c) for c in range(u + 1)] for i in range(k + 1)], (-.024 * math.cos(m), -.024 * math.sin(m), 0))
    def cercle(z, r, penche=0., au=(0, 0), tour_=1.): pts = [(au[0] + r * math.cos(TOUR * tour_ * j / 26), au[1] + r * math.sin(TOUR * tour_ * j / 26), z + penche * math.cos(TOUR * tour_ * j / 26)) for j in range(27)]; g.fus("fer", [v(p) for p in pts], [(.005, .019)] * 27, 6)
    cercle(.09, R(.1) + .004); cercle(.25, R(.3) + .005, .012); cercle(.52, R(.62) + .012, .05); cercle(.024, .33, .016, (.05, .12), .86)
    g.t("fange", .012, 0, .24, [(0, .3), (.02, .305)], 20); tas(g, "jute", .1, -.06, .25, .26, .22, .05); g.t("fange", 0, 0, .004, [(0, .27), (.04, .27)], 14)
    rebut(g, "grise", (-.1, .02, .22), (.2, -.12, .98), .085, .022, (.3, 1, .1)); rebut(g, "grise", (-.42, .3, .012), (.22, .43, .012), .085); rebut(g, "grise", (.36, -.1, .02), (.42, .34, .012), .08)
    for _ in range(24): a = g.a.uniform(0, TOUR); r = g.a.uniform(.34, .46); g.fus("ble", [(r * math.cos(a), r * math.sin(a), .008), (r * math.cos(a) + .05, r * math.sin(a) + .03, .02), (r * math.cos(a) + .1, r * math.sin(a) + .02, .006)], [(.0035, .0035)] * 3, 3)


def escabeau_de_rebut(g):
    """Un siège taillé à la hache : une tranche de billot et trois branches, dont une rafistolée de corde."""
    rive = [.172 + .012 * math.sin(.9 * j + 1) + .008 * g.a.random() for j in range(17)]
    g.plaque("grise", [(r * math.cos(TOUR * j / 17), r * math.sin(TOUR * j / 17), .37 + .006 * math.sin(j)) for j, r in enumerate(rive)], (.03, .02, 1), .065, .008)
    for k in range(3):
        a = TOUR * k / 3 + .5; c, s = math.cos(a), math.sin(a); g.fus("grise", [(.09 * c, .09 * s, .39), (.12 * c + .012, .12 * s, .24), (.15 * c - .01, .15 * s + .012, .1), (.185 * c, .185 * s, 0)], [(.021, .021), (.024, .022), (.019, .02), (.022, .02)], 7)
        g.t("grise", .09 * c, .09 * s, .43, [(0, .019), (.012, .016)], 7)
    a = .5; c, s = math.cos(a), math.sin(a); g.fus("grise", [(.14 * c + .03, .14 * s, .06), (.12 * c + .035, .12 * s, .3)], [(.013, .012)] * 2, 6)
    for z in (.1, .118, .136, .22, .238): g.tore("corde", "z", (.15 - .1 * (z - .1) * .3) * c + .012, .145 * s, z, .034, .007, (10, 4))


def table_de_rebut(g):
    """Une table de fortune : trois planches sur un tonneau et un chevalet, un drap de hardes qui pend, la cruche, l'écuelle et le bout de chandelle."""
    n = 13; R = lambda t: .2 + .035 * math.sin(math.pi * t)
    for j in range(n):
        a, b = TOUR * j / n + .025, TOUR * (j + 1) / n - .025; m = (a + b) / 2
        g.nappe("grise", [[(-.36 + R(i / 5) * math.cos(a + (b - a) * c / 2), R(i / 5) * math.sin(a + (b - a) * c / 2), .69 * i / 5) for c in range(3)] for i in range(6)], (-.02 * math.cos(m), -.02 * math.sin(m), 0))
    for z in (.08, .2, .5, .61): r = R(z / .69) + .004; g.fus("fer", [(-.36 + r * math.cos(TOUR * j / 22), r * math.sin(TOUR * j / 22), z) for j in range(23)], [(.004, .015)] * 23, 6)
    for s in (-1, 1): poutre(g, "grise", (.42, s * .3, 0), (.44, -s * .24, .69), .05, .045)
    poutre(g, "grise", (.42, -.27, .665), (.44, .27, .665), .05, .045)
    for f, x0, x1, l in ((-.24, -.66, .62, .21), (.0, -.6, .7, .23), (.24, -.7, .58, .2)): rebut(g, "grise", (x0, f, .69), (x1, f + g.a.uniform(-.02, .02), .69 + g.a.uniform(-.004, .01)), l, .034)
    w = houle(g); z = .728
    def drap(u, t): f = .02 + .5 * t; d = max(0, f - .345); return (.12 + .44 * u + .02 * w(f, u), min(f, .35) + .012 + .022 * w(5 * u, 0) * min(1, 8 * d), z + .008 * (1 + w(u, f)) - .9 * d * 1.25)
    fin = [1.02 + .3 * w(j * .11, 0) - .3 * (g.a.random() < .16) for j in range(31)]; g.nappe("jute", [[drap(j / 30, fin[j] * i / 14) for j in range(31)] for i in range(15)], (0, .003, -.005)); tas(g, "rouille", .3, .1, z, .34, .26, .07)
    mou(g, "terre", -.42, -.06, z, [(0, .05), (.03, .08), (.09, .09), (.15, .07), (.19, .038), (.22, .036), (.245, .05)], 16, .02); g.fus("terre", [(-.46, -.06, z + .22), (-.55, -.06, z + .17), (-.5, -.06, z + .08)], [(.011, .013)] * 3, 7)
    g.t("grise", -.18, .14, z, [(0, .05), (.02, .075), (.045, .082), (.047, .07)], 14); g.fus("bois", [(-.2, .13, z + .03), (-.06, .2, z + .07)], [(.02, .008), (.008, .007)], 6)
    g.t("cire", -.04, -.16, z, [(0, .035), (.012, .03), (.02, .017), (.05, .015), (.054, .006)], 10); g.t("terre", .08, -.2, z, [(0, .03), (.05, .036), (.055, .03)], 11); mou(g, "ble", .0, .02, z, [(0, .05), (.02, .062), (.045, .05), (.055, .02)], 12, .04)


def fumier_de_ruelle(g):
    """Le fumier d'une cour : une butte noire et détrempée, sa paille pourrie et ses jus, une planche pour la franchir."""
    w = houle(g); n = 28; rive = [.84 + .1 * math.sin(2.3 * j) + .06 * math.cos(5.1 * j) for j in range(n)]; rive.append(rive[0])
    h = lambda x, f: .5 * max(0, 1 - ((x + .1) / .78) ** 2 - (f / .56) ** 2) ** 1.25 * (1 + .3 * w(x, f)) + .16 * math.exp(-((x - .42) / .22) ** 2 - ((f - .12) / .2) ** 2) + .012
    g.nappe("fange", [[(x, f, h(x, f) * (1 - (i / 10) ** 6) + .03 * w(3 * x, 3 * f) * (i / 10 < .95) * h(x, f) - .002) for j in range(n + 1) for x, f in ((.86 * rive[j] * i / 10 * math.cos(TOUR * j / n), .6 * rive[j] * i / 10 * math.sin(TOUR * j / n)),)] for i in (.02, 1.5, 3, 4, 5, 6, 7, 8, 9, 9.6, 10)], (0, 0, -.006))
    for _ in range(330):
        r, t, a = g.a.random() ** .6, g.a.uniform(0, TOUR), g.a.uniform(0, TOUR); x, f = .8 * r * math.cos(t), .55 * r * math.sin(t); l = g.a.uniform(.04, .1); c, s = l * math.cos(a), l * math.sin(a); H = lambda u, v: h(u, v) + .012
        g.fus("ble", [(x - c, f - s, H(x - c, f - s)), (x, f, H(x, f) + .012), (x + c, f + s, H(x + c, f + s) - .004)], [(.0045, .003)] * 3, 3)
    for x, f, r in ((.72, .4, .16), (-.66, .44, .13), (.1, .56, .1)): mou(g, "fange", x, f, 0, [(0, r), (.005, r * .97), (.009, r * .5)], 18, .16)
    rebut(g, "grise", (-.74, .34, .03), (.56, .2, .34), .15, .026, (-.2, .3, 1))


def planches_sur_la_boue(g):
    """Le chemin de planches jeté sur la boue : trois planches inégales sur leurs rondins, l'une cassée, l'une qui baisse du nez dans la fange."""
    for x, r in ((-.86, .05), (.02, .055), (.84, .045)): g.fus("grise", [(x - .04, -.44, .03), (x + .03, 0, .04), (x - .01, .43, .025)], [(r, r * .9), (r, r), (r * .9, r * .8)], 8)
    rebut(g, "grise", (-1.22, -.24, .088), (1.14, -.2, .078), .25, .034)
    rebut(g, "grise", (-1.08, .06, .09), (.16, .05, .094), .23, .036); rebut(g, "grise", (.2, .07, .072), (1.24, .02, .008), .23, .036, (.05, 0, 1))
    rebut(g, "grise", (-1.2, .33, .03), (.98, .31, .098), .22, .032, (-.03, .06, 1))
    for x in (-.86, .02, .84):
        for f in (-.24, .05, .32): g.t("rouille", x + g.a.uniform(-.03, .03), f + g.a.uniform(-.05, .05), .118, [(0, .008), (.006, .006)], 6)
    for x, f, r in ((-1.02, .16, .17), (.62, -.4, .2), (1.02, .22, .2), (-.36, .43, .15), (.1, -.42, .13)): mou(g, "fange", x, f, 0, [(0, r), (.03, r * .93), (.06, r * .6), (.075, r * .2)], 20, .16)
    for x, f, r in ((-.52, -.2, .06), (.44, -.18, .075), (-.2, .34, .06)): mou(g, "fange", x, f, .112, [(0, r), (.009, r * .8), (.014, r * .3)], 14, .2)


def caisse_eventree(g):
    """Une caisse crevée, son couvercle arraché, qui vomit sa paille et ses chiffons."""
    L, W, H = .37, .3, .56; v = lambda p: (p[0] + .05 * p[2], p[1], p[2])
    for x in (-L, L):
        for f in (-W, W): poutre(g, "grise", v((x, f, 0)), v((x, f, H - (.2 if x > 0 and f > 0 else .02 * g.a.random()))), .045, .045)
    for k in range(4):
        z = .075 + .135 * k
        rebut(g, "grise", v((-L - .04, -W - .02, z)), v((L + .04, -W - .02, z)), .122, .02, (0, -1, 0)); rebut(g, "grise", v((-L - .02, -W - .03, z)), v((-L - .02, W + .03, z)), .122, .02, (-1, 0, 0))
        if k < 2: rebut(g, "grise", v((-L - .04, W + .02, z)), v((L * (1.1 if not k else .2), W + .02, z + .02 * k)), .122, .02, (0, 1, 0))
        if k != 2: rebut(g, "grise", v((L + .02, -W - .03, z)), v((L + .02, W * (1.1 if k < 1 else .1), z)), .122, .02, (1, 0, 0))
    for k in range(3): rebut(g, "grise", (-.3 + .02 * k, W + .13 + .125 * k, .012 + .004 * k), (.34 + .05 * g.a.random(), W + .1 + .125 * k, .03), .115, .02)
    rebut(g, "grise", v((-L, .1, H - .04)), v((L + .1, -.16, H + .02)), .13, .02)
    paille(g, 0, 0, .3, .66, .52, 60); tas(g, "jute", -.08, .02, .36, .5, .4, .13); tas(g, "rouille", .24, .24, .02, .36, .42, .2)
    for _ in range(46):
        a = g.a.uniform(0, TOUR); x, f = g.a.uniform(-.1, .5), g.a.uniform(.2, .52); g.fus("ble", [(x, f, .02), (x + .05 * math.cos(a), f + .05 * math.sin(a), .045), (x + .11 * math.cos(a), f + .1 * math.sin(a), .008)], [(.0035, .0035)] * 3, 3)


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


def soulier(g, mat, x, f, z, cap, tige=.1, k=1.):
    """Un soulier usé, sa pointe vers `cap` (radians, 0 = le regard), sa tige haute de `tige`."""
    c, s = math.sin(cap), math.cos(cap); q = lambda u, v, h: (x + (u * s + v * c) * k, f + (v * s - u * c) * k, z + h * k)
    g.fus(mat, [q(0, -.105, .04), q(0, -.06, .046), q(0, .03, .045), q(0, .1, .034), q(0, .145, .028)], [(.03 * k, .036 * k), (.037 * k, .044 * k), (.043 * k, .042 * k), (.044 * k, .03 * k), (.018 * k, .014 * k)], 9)
    g.fus(mat, [q(0, -.06, .05), q(0, -.064, .05 + tige * .5), q(.004, -.07, .06 + tige)], [(.034 * k, .046 * k), (.036 * k, .046 * k), (.044 * k, .054 * k)], 9)
    g.fus("noir", [q(0, -.11, .004), q(0, 0, .006), q(0, .148, .008)], [(.034 * k, .007 * k), (.043 * k, .007 * k), (.026 * k, .006 * k)], 7)
    g.b("noir", *q(0, -.085, 0)[:2], z, .055 * k, .055 * k, .02 * k, .004)


def etabli_de_savetier(g):
    """L'établi bas d'un savetier : le pied de fer et la botte qu'il ressemelle, ses casiers de clous, ses cuirs, ses formes et sa chandelle."""
    for x in (-.5, .5):
        for f in (-.2, .2): poutre(g, "grise", (x * 1.06, f * 1.1, 0), (x, f, .5), .032, .035)
        poutre(g, "grise", (x, -.22, .2), (x, .22, .2), .022, .03)
    for k in range(4): planche(g, "grise", 0, -.225 + .15 * k, .5, 1.2, .144, .035)
    for x0, x1, f0, f1 in ((-.6, .6, -.29, -.29), (-.6, -.6, -.29, .29), (.6, .6, -.29, .29)): g.b("grise", (x0 + x1) / 2, (f0 + f1) / 2, .53, max(.022, x1 - x0), max(.022, f1 - f0), .075, .003)
    z = .537
    # les casiers de clous, leurs cloisons et leurs pointes
    for x in (-.52, -.41, -.3): g.b("bois", x, -.16, z, .012, .22, .05, .002)
    for f in (-.27, -.16, -.05): g.b("bois", -.41, f, z, .23, .012, .05, .002)
    for i in range(4):
        for _ in range(9): u, v, a = -.465 + .11 * (i % 2) + g.a.uniform(-.035, .035), -.215 + .11 * (i // 2) + g.a.uniform(-.035, .035), g.a.uniform(0, TOUR); g.fil(("fer", "acier")[i % 2], (u, v, z + .012), (u + .022 * math.cos(a), v + .022 * math.sin(a), z + .024), .0025, 3)
    # le pied de fer et sa botte retournée
    g.t("bois", .06, -.02, z, [(0, .1), (.05, .095), (.06, .05)], 12); g.t("fer", .06, -.02, z + .05, [(0, .03), (.04, .016), (.2, .014), (.22, .03), (.235, .03)], 9)
    g.fus("cuir", [(.06, -.16, z + .27), (.06, -.05, z + .275), (.06, .06, z + .27), (.06, .12, z + .265)], [(.034, .03), (.044, .036), (.046, .028), (.016, .012)], 9); g.fus("cuir", [(.06, -.1, z + .28), (.06, -.13, z + .16), (.065, -.17, z + .04)], [(.04, .045), (.042, .05), (.05, .055)], 9); g.fus("noir", [(.06, -.17, z + .303), (.06, 0, z + .312), (.06, .125, z + .29)], [(.034, .006), (.045, .006), (.02, .006)], 7)
    # le marteau à battre, l'alêne, le tranchet, le fil poissé
    g.fus("bois", [(.2, .16, z + .012), (.4, .22, z + .014)], [(.012, .011), (.014, .013)], 7); g.fus("fer", [(.18, .2, z + .02), (.2, .155, z + .02), (.215, .11, z + .02)], [(.006, .012), (.016, .016), (.022, .022)], 9)
    for k in range(3): x = -.16 + .055 * k; g.fus("bois", [(x, .2, z + .012), (x + .01, .13, z + .014)], [(.013, .012), (.01, .01)], 7); g.fus("acier", [(x + .01, .13, z + .013), (x + .02, .05, z + .008)], [(.003, .003), (.001, .001)], 4)
    g.plaque("acier", [(-.36, .1, z + .004), (-.2, .24, z + .004), (-.23, .25, z + .004), (-.38, .14, z + .004)], (0, 0, 1), .004, .001)
    g.t("cire", .33, .05, z, [(0, .03), (.03, .028), (.036, .015)], 9); g.tore("corde", "z", .42, .06, z + .014, .045, .011, (14, 5)); g.tore("corde", "z", .42, .06, z + .03, .036, .01, (14, 5))
    # les peaux roulées, la chute de cuir qui pend, les formes de bois
    g.t("brun", .3, -.2, z + .045, [(0, .045), (.26, .05)], 12, "x"); g.t("cuir", .28, -.12, z + .032, [(0, .032), (.29, .034)], 12, "x")
    g.nappe("cuir", [[(-.36 + .3 * j / 5, .24 + .062 * min(i, 1) + .012 * math.sin(j * 1.7) * i, z + .012 - .15 * max(0, i - 1) * (.7 + .3 * math.sin(j * 2.3))) for j in range(6)] for i in range(4)], (0, -.004, .006))
    for k, x in enumerate((-.42, -.24)): g.fus("bois", [(x, -.12 + .02 * k, .05), (x, 0, .055), (x + .01, .1, .035), (x + .01, .15, .03)], [(.035, .045), (.04, .035), (.042, .026), (.015, .012)], 9)
    soulier(g, "brun", .2, .06, 0, .3, .1); soulier(g, "brun", .32, .04, 0, -.1, .1); soulier(g, "cuir", .02, .12, 0, 1.1, .2)
    g.t("terre", .52, -.14, z, [(0, .035), (.05, .05), (.09, .046)], 11); g.bougie(-.12, -.2, z, .1, .02)


def corde_de_souliers(g):
    """Les souliers raccommodés, pendus par paires à une corde entre deux perches, et ceux qui attendent sur leur planche."""
    for x in (-.72, .72): poutre(g, "grise", (x, 0, 0), (x * .97, -.02, 1.72), .032, .034); poutre(g, "grise", (x, -.2, .02), (x, .24, .02), .03, .025); poutre(g, "grise", (x, .22, .03), (x, .01, .5), .02, .024)
    y = lambda u: 1.6 - .11 * (1 - (u / .7) ** 2); g.fus("corde", [(-.72 + .18 * j, -.01, y(-.72 + .18 * j)) for j in range(9)], [(.008, .008)] * 9, 5)
    for k, (mat, tige) in enumerate((("cuir", .24), ("noir", .1), ("brun", .13), ("cuir", .1), ("brun", .26))):
        x = -.52 + .26 * k
        for s in (-1, 1):
            h = .3 + .07 * (s > 0) + .04 * (k % 2); z = y(x) - h - tige; g.fus("corde", [(x + .01 * s, .0, y(x)), (x + .05 * s, .02 * s, z + tige + .05)], [(.004, .004)] * 2, 4); soulier(g, mat, x + .055 * s, .04 * s, z, .5 * s + .3 * math.sin(k * 2.), tige)
    for f in (-.09, .09): planche(g, "grise", 0, f, .3, 1.42, .17, .024)
    for x in (-.5, .5): g.b("grise", x, 0, 0, .05, .3, .3, .004)
    for k, mat in enumerate(("noir", "cuir", "brun", "noir")): [soulier(g, mat, -.54 + .33 * k + .055 * s, .02, .326, g.a.uniform(-.3, .3), (.08, .2, .1, .12)[k]) for s in (-1, 1)]


def baquets_de_ruelle(g):
    """L'eau d'une ruelle : un cuvier cerclé, un baquet et son linge qui trempe, une cruche ébréchée, un balai de paille."""
    def douves(x, f, r, h, n, evase=1.12):
        for j in range(n):
            a, b = TOUR * j / n + .015, TOUR * (j + 1) / n - .015; m = (a + b) / 2; e = h + .02 * g.a.random(); q = lambda t, k, z: (x + k * math.cos(t), f + k * math.sin(t), z)
            g.plaque("grise", [q(a, r, 0), q(b, r, 0), q(b, r * evase, e), q(a, r * evase, e)], (math.cos(m), math.sin(m), 0), .022, .003)
        for t in (.16, .74): k = r * (1 + (evase - 1) * t) + .031; g.t("fer", x, f, h * t, [(0, k - .006), (.0, k), (.03, k + .003), (.03, k - .006)], 20)
    douves(-.32, 0, .27, .46, 15); g.t("eau", -.32, 0, .34, [(0, .27), (.02, .285)], 20)
    douves(.28, .1, .2, .24, 13, 1.2); g.t("eau", .28, .1, .15, [(0, .2), (.02, .215)], 18); tas(g, "jute", .3, .08, .165, .3, .28, .11); loque(g, "jute", .3, .5, .345, .27, .22, .01)
    g.t("terre", .56, -.2, 0, [(0, .06), (.05, .1), (.16, .11), (.24, .06), (.29, .05), (.32, .066)], 13); g.fus("terre", [(.5, -.2, .29), (.43, -.2, .24), (.46, -.2, .14)], [(.012, .014)] * 3, 7)
    g.fus("grise", [(.06, -.34, .3), (-.02, -.3, 1.3)], [(.014, .014), (.012, .012)], 7)
    for k in range(26): a = TOUR * k / 26; r = .02 + .05 * (k % 3) / 2; g.fus("ble", [(.062, -.34, .36), (.066 + .4 * r * math.cos(a), -.34 + .4 * r * math.sin(a), .2), (.07 + 1.3 * r * math.cos(a), -.34 + 1.3 * r * math.sin(a), .012)], [(.006, .006), (.006, .006), (.002, .002)], 3)
    g.tore("jute", "z", .062, -.34, .3, .02, .008, (10, 4))


def tas_d_ordures(g):
    """Ce qu'une ruelle jette au pied d'un mur : la paille pourrie, les planches, les tessons, les os et les loques."""
    n = 16; h = lambda x, f: .26 * max(0, 1 - (x / .8) ** 2 - ((f + .12) / .5) ** 2) ** .7 * (1 + .35 * math.sin(7 * x + 3) * math.cos(9 * f))
    rive = [.86 + .14 * math.sin(3 * j) * math.cos(1.7 * j) for j in range(n)]; rive.append(rive[0])
    g.nappe("fange", [[(x, f, h(x, f) * (1 - (i / 7) ** 4) - .004) for j in range(n + 1) for x, f in ((.8 * rive[j] * i / 7 * math.cos(TOUR * j / n), -.1 + .42 * rive[j] * i / 7 * math.sin(TOUR * j / n)),)] for i in range(1, 8)], (0, 0, -.006))
    for _ in range(150):
        x, f, a = g.a.uniform(-.68, .68), g.a.uniform(-.38, .3), g.a.uniform(0, TOUR); z = h(x, f) + .012; c, s = math.cos(a) * .08, math.sin(a) * .06; g.fus("ble", [(x - c, f - s, z), (x, f, z + .02), (x + c, f + s, z - .004)], [(.004, .004)] * 3, 3)
    for p, q, l in (((-.7, .06, .03), (.1, -.24, .34), .07), ((-.1, .26, .03), (.62, -.12, .26), .06), ((.3, -.34, .02), (.46, -.36, .78), .06), ((-.5, -.36, .02), (-.36, -.38, .62), .075), ((-.3, .1, .2), (.3, .2, .16), .05)): poutre(g, "grise", p, q, l, .014)
    for _ in range(11):
        x, f, a = g.a.uniform(-.6, .6), g.a.uniform(-.2, .32), g.a.uniform(0, TOUR); z = h(x, f) + .01; r = g.a.uniform(.03, .065); g.plaque("terre", [(x + r * math.cos(a + t), f + r * math.sin(a + t), z + .02 * math.sin(t * 2)) for t in (0, 1.4, 2.7, 4.4)], (.2, .3, 1), .009, .002)
    for k in range(6): x, f = -.5 + .2 * k, .12 + .1 * math.sin(k * 2.2); g.b("terre", x, f, h(x, f) - .02, .12, .07, .055, .006)
    for x, f, a in ((.2, .22, .6), (-.25, .28, 2.1), (.52, .1, 1.3)): c, s = .07 * math.cos(a), .07 * math.sin(a); z = h(x, f) + .02; g.fus("os", [(x - c, f - s, z), (x - .8 * c, f - .8 * s, z), (x + .8 * c, f + .8 * s, z), (x + c, f + s, z)], [(.014, .013), (.007, .007), (.007, .007), (.015, .013)], 7)
    tas(g, "jute", -.34, .02, .16, .4, .3, .1); tas(g, "rouille", .36, .04, .12, .3, .3, .1); sac(g, "jute", .02, -.26, .12, .16, .3)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
