"""Les lieux de garnison d'Ubersreik (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py` et les livres de `livres.py`."""
import math

import geometrie
from gestes import Gestes
from livres import livre, rouleau

TOUR = 2 * math.pi
FACE = (0, 1, 0)


# les emblèmes, en relief face au regard
def cerf(g, mat, x, f, z, k, e=.03, bond=True):
    """Le cerf bondissant du régiment, de demi-longueur `k`, tourné vers la droite."""
    q = lambda u, v: (x + u * k, f, z + v * k); T = lambda pts, rs, n=8: g.fus(mat, [q(*p) for p in pts], [(min(e, r * k), r * k) for r in rs], n)
    T([(-.62, .02), (-.4, .08), (0, .04), (.32, .12), (.42, .22)], [.09, .19, .16, .19, .12], 12)  # le corps
    T([(.3, .14), (.5, .42), (.62, .68)], [.17, .11, .075], 10); T([(.58, .7), (.74, .72), (.94, .6)], [.08, .075, .03])  # le col et la tête
    T([(.56, .76), (.46, .86), (.38, .88)], [.03, .035, .008], 6); T([(-.66, .06), (-.76, .16), (-.8, .1)], [.04, .04, .01], 6)
    av = ((.34, .02), (.62, -.12), (.52, -.34), (.6, -.4)), ((.28, 0), (.72, -.02), (.84, -.2), (.94, -.2)); ar = ((-.5, 0), (-.72, -.2), (-.66, -.42), (-.9, -.66)), ((-.44, -.04), (-.56, -.26), (-.46, -.46), (-.66, -.72))
    for pts in av + ar: T(pts, [.085, .05, .03, .022], 7)
    for d, m in ((0, 1.), (.07, .86)):  # la ramure
        T([(.6 - d, .76), (.5 - d, .98 * m + .04), (.56 - d, 1.22 * m), (.74 - d, 1.36 * m)], [.026, .024, .02, .006], 6)
        for a, b in (((.52 - d, .94 * m), (.74 - d, 1.02 * m)), ((.51 - d, 1.04 * m), (.34 - d, 1.2 * m)), ((.55 - d, 1.18 * m), (.44 - d, 1.4 * m))): T([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .03), b], [.02, .018, .005], 6)


def ecu_du_guet(g, x, f, z, k, e=.012):
    """Les armes du Guet : le soleil au-dessus du pont à trois arches, et les flots de la Teufel."""
    g.t("or", x, f - .004, z + .52 * k, [(0, .13 * k), (e, .125 * k), (e * 1.6, .07 * k)], 20, "f")
    for j in range(12): a = TOUR * j / 12; r = .3 if j % 2 else .24; g.fus("or", [(x + .15 * k * math.cos(a), f + .003, z + (.52 + .15 * math.sin(a)) * k), (x + r * k * math.cos(a), f + .003, z + (.52 + r * math.sin(a)) * k)], [(.026 * k, .006), (.003 * k, .003)], 4)
    pas, haut = .36, .1  # le pont : son tablier bombé et ses piles
    dessus = [(-.62, -.04), (-.3, .1), (0, .15), (.3, .1), (.62, -.04)]
    g.fus("blanc", [(x + u * k, f + .004, z + v * k) for u, v in dessus], [(e, .045 * k)] * 5, 6); g.fus("blanc", [(x + u * k, f + .006, z + (v + .06) * k) for u, v in dessus], [(e * 1.2, .018 * k)] * 5, 6)
    for i in range(3):
        c = (i - 1) * pas; arc = [(c + .15 * math.cos(math.pi * j / 10), -.25 + .26 * math.sin(math.pi * j / 10)) for j in range(11)]; g.fus("blanc", [(x + u * k, f + .004, z + v * k) for u, v in arc], [(e, .034 * k)] * 11, 6)
    for u in (-.54, -.18, .18, .54): g.b("blanc", x + u * k, f + .002, z - .32 * k, .1 * k, e * 1.4, (.3 + .1 * (abs(u) < .3)) * k, .002)
    for r in range(3): g.fus("blanc", [(x + (-.5 + .1 * r + (1.0 - .2 * r) * j / 14) * k, f + .003, z + (-.46 - .13 * r + .028 * math.cos(j * math.pi / 1.75)) * k) for j in range(15)], [(e * .8, .02 * k)] * 15, 5)


def etendard(g, l, haut, bas, f, mat="bleu", onde=.02, dechire=False, pointe=.12):
    """Une étoffe pendue de `haut` à `bas`, large de `l` ; `dechire`, son bord flotte en lambeaux."""
    n, m = 28, 14; fin = lambda j: bas - pointe * (1 - abs(2 * j / n - 1)) if not dechire else bas + .1 * math.sin(j * 1.7) + .22 * max(0, math.sin(j * .9 + 1)) ** 3 - .18 * (j % 7 == 3)
    y = lambda j, t: f + onde * math.sin(j * .75) * t + onde * .6 * math.sin(t * 5 + j * .2) * t
    g.nappe(mat, [[(-l / 2 + l * j / n, y(j, i / m), haut + (fin(j) - haut) * i / m) for j in range(n + 1)] for i in range(m + 1)], (0, .01, 0))
    for s in (0, n): g.fus("or", [(-l / 2 + l * s / n, y(s, i / m) + .006, haut + (fin(s) - haut) * i / m) for i in range(m + 1)], [(.02, .011)] * (m + 1), 5)
    if not dechire: g.fus("or", [(-l / 2 + l * j / n, y(j, 1) + .006, fin(j)) for j in range(n + 1)], [(.02, .011)] * (n + 1), 5)
    return lambda x, z: y((x + l / 2) / l * n, (haut - z) / (haut - bas))


# le Temple nord de Sigmar
def porche_au_marteau(g):
    """Le porche de chêne sur la porte, son pignon à croix de charpente, le marteau de fer pour seule enseigne."""
    L, H, F = 1.5, 2.55, .78
    for s in (-1, 1):
        g.b("granit", s * L, F, 0, .36, .32, .46, .03); g.b("bois", s * L, F, .46, .19, .19, H - .46, .012); g.b("bois", s * L, .06, .0, .18, .1, H, .01)
        g.fus("bois", [(s * L, F, H - .75), (s * (L - .18), F, H - .32), (s * (L - .62), F, H - .02)], [(.065, .075)] * 3, 4); g.fus("bois", [(s * L, F, H - .55), (s * L, .1, H - .04)], [(.05, .06)] * 2, 4)
        g.b("bois", s * L, .46, H, .19, .92, .18, .01)
        # le versant : ses chevrons et ses ardoises
        dx, dz = -s * (L + .32), 1.12; bout = (s * (L + .32), H + .02); M = math.hypot(dx, dz); u = (dx / M, dz / M)
        for f in (.08, .36, .64, .88): g.fus("bois", [(bout[0], f, bout[1] + .08), (0, f, bout[1] + dz + .08)], [(.045, .055)] * 2, 4)
        for r in range(9):
            t0 = .235 * r; a = (bout[0] + u[0] * t0, bout[1] + .17 + u[1] * t0 + .012); b = (a[0] + u[0] * .3, a[1] + u[1] * .3 - .026)
            for j in range(6):
                w = .92 / 6; f0 = .02 + w * j + (.0 if r % 2 else .012); f1 = f0 + w - .014 - (.012 if not r % 2 else 0); z = .008 * g.a.uniform(-1, 1)
                if abs(b[0]) < .02 or b[0] * s < 0: b = (0 + s * .004, bout[1] + .17 + u[1] * (M) - .012)
                g.plaque("ardoise", [(a[0], f0, a[1] + z), (a[0], f1, a[1] + z), (b[0], f1, b[1] + z), (b[0], f0, b[1] + z)], (s * abs(u[1]), 0, abs(u[0])), .022, .003)
    for z, l in ((H + .18, 2 * L + .4), (H + .66, 1.62)): g.b("bois", 0, F, z - .16, l, .16, .17, .01)
    g.b("bois", 0, F, H + .1, .16, .15, .98, .01); g.fus("bois", [(-1.0, F + .01, H + .14), (-.38, F + .01, H + .56)], [(.05, .055)] * 2, 4); g.fus("bois", [(1.0, F + .01, H + .14), (.38, F + .01, H + .56)], [(.05, .055)] * 2, 4)
    g.b("ardoise", 0, .48, H + 1.32, .2, .94, .05, .02)
    # le marteau de fer
    c = H + .3; g.b("fer", 0, F + .1, c - .06, .56, .07, .2, .02); g.b("fer", 0, F + .1, c - .52, .06, .05, .5, .012); g.t("fer", 0, F + .1, c - .56, [(0, .03), (.03, .045), (.06, .03)], 10)
    for s in (-1, 1): g.b("fer", s * .29, F + .1, c - .08, .05, .08, .24, .015)


def cierge(g, x, f, z, h, r=.022, pied=.08):
    g.t("laiton", x, f, z, [(0, .055), (.012, .06), (.02, .02), (pied - .02, .015), (pied - .012, .046), (pied, .05)], 12); g.t("cire", x, f, z + pied - .004, [(0, r), (h, r * .92), (h + .012, r * .3)], 9); g.flamme(x, f, z + pied + h + .008, .05)


def autel_au_marteau(g):
    """Un bloc de granit nu, une marche, et le marteau de guerre dressé entre deux cierges."""
    g.b("granit", 0, .06, 0, 2.7, 1.24, .15, .03); g.b("granit", 0, -.08, .15, 2.1, .78, .8, .02); g.b("granit", 0, -.08, .95, 2.3, .9, .14, .025)
    for x, z, l in ((-.7, .3, .5), (.1, .52, .62), (.72, .28, .4), (-.35, .74, .5)): g.fus("granit", [(x - l / 2, .312, z), (x + l / 2, .312, z + .012)], [(.008, .006)] * 2, 4)
    for k, (a, l) in enumerate(((.5, .34), (.62, .44), (.74, .36))): g.fus("granit", [(.12, .315, .5), (.12 - 1.5 * l * math.cos(a), .315, .5 + l * math.sin(a))], [(.03, .03), (.012, .006)], 5)  # la comète, gravée à la main
    g.t("granit", .15, .3, .48, [(0, .1), (.04, .095), (.06, .05)], 8, "f")
    # le marteau, le manche dans son socle
    g.b("granit", 0, -.1, 1.09, .42, .34, .08, .02); g.b("fer", 0, -.1, 1.17, .13, .13, .05, .012); g.t("cuir", 0, -.1, 1.22, [(0, .026)] + [(.02 + .025 * k, .03 if k % 2 else .026) for k in range(10)] + [(.28, .024)], 10); g.t("fer", 0, -.1, 1.5, [(0, .024), (.18, .024), (.2, .034), (.22, .034)], 10)
    g.b("fer", 0, -.1, 1.7, .2, .16, .18, .016)
    for s in (-1, 1): g.fus("fer", [(s * .09, -.1, 1.79), (s * .19, -.1, 1.79), (s * .21, -.1, 1.79), (s * .27, -.1, 1.79)], [(.066, .07), (.07, .075), (.092, .098), (.09, .095)], 8)
    g.t("fer", 0, -.1, 1.88, [(0, .03), (.02, .036), (.05, .01)], 8)
    cierge(g, -.62, -.08, 1.09, .2); cierge(g, .62, -.08, 1.09, .15)


# la caserne des Cerfs de combat
def banniere_des_cerfs(g):
    """La bannière du régiment, passée et déchirée : le cerf d'or bondissant sur champ bleu."""
    g.fus("bois", [(-1.02, .1, 2.42), (1.02, .1, 2.42)], [(.03,) * 2] * 2, 8)
    for s in (-1, 1): g.t("or", s * 1.02, .1, 2.42, [(-.05, .012), (-.02, .045), (.02, .045), (.05, .012)], 10, "x"); g.fus("fer", [(s * .8, 0, 2.52), (s * .8, .1, 2.45)], [(.014,) * 2] * 2, 6); g.tore("fer", "x", s * .8, .1, 2.42, .042, .01, (10, 5))
    y = etendard(g, 1.8, 2.4, .42, .09, onde=.016, dechire=True); cerf(g, "or", -.04, .13, 1.42, .62, .016)
    for j in range(13): x = -.84 + .14 * j; g.tore("or", "x", x, .1, 2.42, .038, .007, (8, 4))
    for z in (2.26, .86): g.fus("or", [(-.84 + 1.68 * j / 12, y(-.84 + 1.68 * j / 12, z) + .012, z) for j in range(13)], [(.012, .006)] * 13, 5)


def couchette_au_cerf(g):
    """Deux couchettes l'une sur l'autre, le cerf du régiment sculpté à leur chevet, l'échelle au pied."""
    L, W, H = 2.04, .96, 1.9
    for x in (-L / 2 + .05, L / 2 - .05):
        for f in (-W / 2 + .05, W / 2 - .05): g.b("bois", x, f, 0, .1, .1, H, .012); g.plaque("bois", [(x - .05, f - .05, H), (x + .05, f - .05, H), (x + .05, f + .05, H), (x - .05, f + .05, H)], (0, 0, 1), .03, .012)
    for z in (.34, 1.24):
        for f in (-W / 2 + .05, W / 2 - .05): g.b("bois", 0, f, z, L - .2, .04, .15, .006)
        for x in (-L / 2 + .05, L / 2 - .05): g.b("bois", x, 0, z, .04, W - .2, .15, .006)
        for k in range(7): g.b("clair", -.8 + .265 * k, 0, z + .03, .1, W - .12, .02)
        g.b("ble", 0, 0, z + .05, L - .22, W - .14, .1, .04); g.b("ecru", -L / 2 + .3, 0, z + .13, .32, .66, .06, .03); g.b("ecru", -L / 2 + .3, 0, z + .185, .24, .56, .035, .05)
        g.nappe("cendre", [[(-.45 + 1.36 * i / 10, v, z + .165 + .012 * math.sin(i * 1.9 + v * 9) - (.12 if abs(v) > .4 else 0)) for v in (-.43, -.4, -.2, 0, .2, .4, .43)] for i in range(11)], (0, 0, .014)); g.t("cendre", -.46, .4, z + .185, [(0, .02), (.02, .032), (.78, .032), (.8, .02)], 8, "f")
        g.b("clair", -L / 2 + .04, 0, z + .15, .03, W - .2, .34, .004)
    for z in (.62, 1.52):  # le cerf, sur le flanc du chevet
        g.b("bois", -L / 2 + .3, W / 2 - .045, z - .12, .44, .03, .36, .006); cerf(g, "clair", -L / 2 + .29, W / 2 - .028, z + .0, .155, .014)
    for s in (-1, 1): g.fus("bois", [(.72 + s * .16, W / 2 + .015, 0), (.72 + s * .16, W / 2 + .005, 1.62)], [(.024, .02)] * 2, 6)
    for k in range(5): g.fus("clair", [(.55, W / 2 + .01, .28 + .27 * k), (.89, W / 2 + .01, .28 + .27 * k)], [(.018,) * 2] * 2, 6)


def de(g, x, f, z, k, a, valeur=5):
    """Un dé d'os de côté `k`, tourné de `a`, ses points noirs."""
    c, s = math.cos(a), math.sin(a); r = lambda u, v, h=0.: (x + u * c - v * s, f + u * s + v * c, z + h); h = k / 2
    g.plaque("ivoire", [r(-h, -h), r(h, -h), r(h, h), r(-h, h)], (0, 0, 1), k, k * .08)
    for u, v in ((-.25, -.25), (.25, .25), (0, 0), (-.25, .25), (.25, -.25))[:valeur]: g.t("noir", *r(u * k, v * k, k), [(-.002, k * .085), (.002, k * .07)], 7)
    for u, w in ((-.22, .28), (.22, .72)): p = r(u * k, h, w * k); g.fus("noir", [p, (p[0] - s * .003, p[1] + c * .003, p[2])], [(k * .085,) * 2, (k * .07,) * 2], 7)


def sanctuaire_aux_des(g):
    """L'autel de fortune de Ranald : une pile de dés près d'un chat taillé au couteau, sur un tonneau debout."""
    g.t("bois", 0, 0, 0, [(0, .3), (.12, .335), (.42, .375), (.72, .335), (.84, .3)], 20)
    for z, r in ((.06, .325), (.24, .366), (.58, .366), (.76, .326)): g.t("laiton", 0, 0, z, [(0, r), (.035, r)], 20)
    g.b("clair", 0, 0, .84, .86, .62, .035, .02); z = .875
    for i, (x, f, h, a, v) in enumerate(((.12, .1, 0, .2, 5), (.2, .02, 0, 1.1, 3), (.06, -.0, 0, .7, 4), (.16, .16, 0, 2.3, 2), (.26, .12, 0, .1, 5), (.13, .07, 1, .5, 5), (.2, .1, 1, 1.4, 1), (.1, .02, 1, .9, 2), (.16, .07, 2, .3, 5), (.32, .2, 0, .8, 4), (.02, .22, 0, 1.9, 5))): de(g, x, f, z + .062 * h, .062, a, v)
    x, f, m = -.2, .02, "clair"  # le chat assis, à facettes
    g.b(m, x, f, z, .24, .2, .03, .03); g.fus(m, [(x, f - .01, z + .03), (x, f - .015, z + .12), (x + .005, f + .01, z + .24), (x + .005, f + .025, z + .3)], [(.095, .085), (.1, .09), (.065, .06), (.045, .045)], 6)
    g.fus(m, [(x + .005, f + .02, z + .3), (x + .005, f + .03, z + .35), (x + .005, f + .03, z + .4)], [(.05, .05), (.068, .062), (.045, .04)], 6); g.fus(m, [(x + .005, f + .075, z + .335), (x + .005, f + .108, z + .33)], [(.032, .026), (.018, .014)], 6)
    for s in (-1, 1): g.fus(m, [(x + .005 + s * .036, f + .02, z + .385), (x + .005 + s * .05, f + .02, z + .455)], [(.024, .016), (.004, .004)], 4); g.fus(m, [(x + s * .045, f + .05, z + .17), (x + s * .042, f + .08, z + .04)], [(.028, .028), (.024, .026)], 5); g.t("noir", x + .005 + s * .026, f + .088, z + .362, [(0, .009), (.004, .007)], 6, "f")
    g.fus(m, [(x + .07, f - .06, z + .05), (x + .14, f, z + .045), (x + .11, f + .08, z + .045)], [(.026, .024), (.022, .02), (.012, .012)], 6)
    cierge(g, -.34, .2, z, .06, pied=.05); cierge(g, .36, -.16, z, .1, pied=.05)


def sanctuaire_aux_armes(g):
    """L'autel de fortune d'Ulric : un faisceau d'armes, un loup de pierre assis sur sa caisse."""
    g.b("granit", 0, 0, 0, 1.24, .74, .1, .03); g.b("bois", .24, .06, .1, .5, .42, .42, .012)
    for k in range(3): g.b("bois", .24, .275, .12 + .135 * k, .52, .014, .12, .004)
    # le loup hurlant
    x, f, z, m = .24, .06, .52, "granit"; g.fus(m, [(x - .1, f, z + .06), (x - .04, f, z + .13), (x + .05, f, z + .26), (x + .07, f, z + .34)], [(.09, .09), (.1, .1), (.075, .085), (.05, .055)], 9); g.fus(m, [(x + .06, f, z + .32), (x + .1, f, z + .4), (x + .15, f, z + .48), (x + .18, f, z + .54)], [(.055, .055), (.052, .05), (.028, .026), (.012, .012)], 8)
    for s in (-1, 1): g.fus(m, [(x + .07, f + s * .032, z + .4), (x + .02, f + s * .045, z + .47)], [(.018, .014), (.003, .003)], 4); g.fus(m, [(x + .06, f + s * .045, z + .22), (x + .085, f + s * .05, z + .1), (x + .1, f + s * .05, z + .015)], [(.034, .034), (.026, .026), (.03, .02)], 7); g.fus(m, [(x - .1, f + s * .07, z + .09), (x - .02, f + s * .085, z + .02), (x + .05, f + s * .08, z + .016)], [(.05, .05), (.03, .025), (.018, .016)], 7)
    g.fus(m, [(x - .16, f, z + .04), (x - .2, f + .08, z + .02), (x - .14, f + .16, z + .018)], [(.03, .03), (.035, .03), (.008, .008)], 7)
    # le faisceau : deux hallebardes, trois épées, une hache, un écu
    b = (-.3, -.08)
    for k, (a, h) in enumerate(((.0, 1.9), (2.2, 1.8), (4.3, 1.86))):
        p, q = (b[0] + .22 * math.cos(a), b[1] + .16 * math.sin(a), .1), (b[0] - .09 * math.cos(a), b[1] - .07 * math.sin(a), h); g.fus("bois", [p, q], [(.017,) * 2] * 2, 7); d = [(v - u) / (h - .1) for u, v in zip(p, q)]; r = lambda t: tuple(v + e * t for v, e in zip(q, d))
        g.fus("acier", [r(-.02), r(.06), r(.32)], [(.022, .022), (.024, .01), (.002, .002)], 6); c = r(-.06); g.plaque("acier", [(c[0] + .02, c[1], c[2] - .1), (c[0] + .16, c[1], c[2] - .13), (c[0] + .2, c[1], c[2]), (c[0] + .15, c[1], c[2] + .12), (c[0] + .02, c[1], c[2] + .05)], FACE, .01); g.fus("acier", [(c[0], c[1], c[2]), (c[0] - .13, c[1], c[2] - .03)], [(.02, .01), (.003, .003)], 5)
    for x0, f0, x1, z1 in ((-.58, .2, -.42, .98), (-.1, .22, -.24, 1.02)):
        d = ((x1 - x0) / (z1 - .12), (-.02 - f0) / (z1 - .12)); r = lambda t: (x0 + d[0] * t, f0 + d[1] * t, .12 + t); L = z1 - .12
        g.fus("acier", [r(0), r(.1), r(L - .24)], [(.003, .003), (.022, .006), (.028, .007)], 4); g.fus("fer", [(r(L - .23)[0] - .1, r(L - .23)[1], r(L - .23)[2]), (r(L - .23)[0] + .1, r(L - .23)[1], r(L - .23)[2])], [(.013,) * 2] * 2, 6); g.fus("cuir", [r(L - .22), r(L - .07)], [(.017,) * 2] * 2, 7); g.t("fer", *r(L - .07), [(0, .015), (.02, .028), (.045, .015)], 8)
    ecu = [(-.17, .2), (-.18, -.02), (-.11, -.17), (0, -.25), (.11, -.17), (.18, -.02), (.17, .2), (0, .22)]; g.plaque("bois", [(-.36 + u, .26 - .1 * v, .4 + v) for u, v in ecu], (0, 1, .1), .025, .004); g.fus("fer", [(-.36 + u, .285 - .1 * v, .4 + v) for u, v in ecu + ecu[:1]], [(.016, .014)] * 9, 5); g.t("fer", -.36, .284, .4, [(0, .055), (.02, .045), (.035, .015)], 12, "f")
    cierge(g, .02, .24, .1, .12, pied=.05); cierge(g, .42, .22, .52, .08, pied=.05)


# la caserne du Guet
def enseigne_du_guet(g):
    """L'enseigne du Guet, l'écu bleu au pont et au soleil, pendu à sa potence de fer."""
    # la potence sort du mur vers le front ; l'écu pend dans son plan, peint des deux côtés
    g.b("fer", 0, .012, .72, .1, .024, .62, .006); g.fus("fer", [(0, .02, 1.24), (0, .92, 1.24)], [(.02,) * 2] * 2, 7); g.t("fer", 0, .92, 1.24, [(0, .022), (.03, .038), (.07, .008)], 8, "f")
    g.fus("fer", [(0, .02, .8), (0, .16, 1.0), (0, .38, 1.14), (0, .66, 1.22)], [(.014,) * 2] * 4, 6)
    for c, r, d in (((.3, 1.36), .1, 1), ((.58, 1.36), .085, -1)): g.fus("fer", [(0, c[0] + d * r * (1 - .045 * j) * math.cos(j * .55 - 1.57), c[1] + r * (1 - .045 * j) * math.sin(j * .55 - 1.57)) for j in range(17)], [(.011, .011)] * 17, 5)
    for f in (.32, .74): g.tore("fer", "x", 0, f, 1.2, .028, .006, (10, 5)); g.tore("fer", "f", 0, f, 1.155, .028, .006, (10, 5))
    ecu = [(-.34, .42), (-.35, 0), (-.29, -.24), (-.14, -.42), (0, -.5), (.14, -.42), (.29, -.24), (.35, 0), (.34, .42)]; c, z = .53, .68
    g.plaque("bois", [(-.018, c + u, z + v) for u, v in ecu], (1, 0, 0), .036, .004)
    for s in (-1, 1): g.plaque("bleu", [(s * .019, c + u * .92, z + v * .92) for u, v in ecu], (s, 0, 0), .004, .001); g.fus("or", [(s * .022, c + u * .97, z + v * .97) for u, v in ecu + ecu[:1]], [(.014, .014)] * 10, 5); profil(g, s * .025, s, c, z + .02, .34)


def profil(g, x, s, f, z, k):
    """Les armes du Guet peintes sur une face tournée vers `s` en x."""
    g.t("or", x, f, z + .52 * k, [(0, .13 * k), (s * .008, .12 * k), (s * .012, .06 * k)], 18, "x")
    for j in range(12): a = TOUR * j / 12; r = .3 if j % 2 else .24; g.fus("or", [(x, f + .15 * k * math.cos(a), z + (.52 + .15 * math.sin(a)) * k), (x, f + r * k * math.cos(a), z + (.52 + r * math.sin(a)) * k)], [(.02 * k,) * 2, (.003 * k,) * 2], 4)
    dessus = [(-.62, -.04), (-.3, .1), (0, .15), (.3, .1), (.62, -.04)]; g.fus("blanc", [(x, f + u * k, z + v * k) for u, v in dessus], [(.03 * k,) * 2] * 5, 6)
    for i in range(3): c = (i - 1) * .36; g.fus("blanc", [(x, f + (c + .15 * math.cos(math.pi * j / 10)) * k, z + (-.25 + .26 * math.sin(math.pi * j / 10)) * k) for j in range(11)], [(.024 * k,) * 2] * 11, 5)
    for u in (-.54, -.18, .18, .54): g.b("blanc", x, f + u * k, z - .32 * k, .012, .08 * k, (.3 + .1 * (abs(u) < .3)) * k)
    for r in range(3): g.fus("blanc", [(x, f + (-.5 + .1 * r + (1.0 - .2 * r) * j / 14) * k, z + (-.46 - .13 * r + .028 * math.cos(j * math.pi / 1.75)) * k) for j in range(15)], [(.016 * k,) * 2] * 15, 5)


def banniere_du_guet(g):
    """La bannière du Guet, frangée d'or, au mur du bureau."""
    g.fus("bois", [(-.52, .08, 1.62), (.52, .08, 1.62)], [(.024,) * 2] * 2, 8)
    for s in (-1, 1): g.t("or", s * .52, .08, 1.62, [(-.04, .01), (-.015, .036), (.015, .036), (.04, .01)], 10, "x"); g.fus("bois", [(s * .4, 0, 1.68), (s * .4, .08, 1.62)], [(.015,) * 2] * 2, 6)
    etendard(g, .86, 1.6, .3, .075, onde=.008); ecu_du_guet(g, 0, .1, 1.02, .5)
    for j in range(24): x = -.41 + .82 * j / 23; b = .3 - .12 * (1 - abs(2 * (x + .43) / .86 - 1)); g.fus("or", [(x, .08, b), (x, .08, b - .08)], [(.012, .008), (.015, .008)], 5)


def front_de_cellule(g):
    """Le devant d'une cellule : la grille scellée à droite, la porte à barreaux ouverte, rabattue sur elle."""
    H, L = 2.5, 1.2
    for z, h in ((0, .06), (H - .09, .09)): g.b("fer", 0, 0, z, 2 * L, .08, h, .006)
    for x in (-L + .04, -.18, L - .04): g.b("fer", x, 0, .04, .08, .08, H - .08, .008)
    for z in (.62, 1.3, 1.98): g.b("fer", .51, 0, z, 1.3, .05, .05, .004)
    for k in range(9): g.fus("fer", [(-.05 + .134 * k, 0, .05), (-.05 + .134 * k, 0, H - .08)], [(.014,) * 2] * 2, 7)
    # la porte, rabattue
    F = .13
    for z in (.1, .7, 1.18, 1.72, 2.28): g.b("fer", .3, F, z, .92, .036, .07, .004)
    for x in (-.13, .73): g.b("fer", x, F, .1, .07, .04, 2.25, .006)
    for k in range(6): g.fus("fer", [(.0 + .122 * k, F, .16), (.0 + .122 * k, F, 2.3)], [(.013,) * 2] * 2, 7)
    for z in (.34, 1.24, 2.12): g.t("fer", -.165, .07, z - .06, [(0, .024), (.12, .024)], 9); g.b("fer", -.12, .1, z - .025, .12, .03, .05, .004)
    g.b("fer", .66, F + .03, 1.06, .2, .05, .26, .01); g.t("noir", .66, F + .056, 1.2, [(0, .016), (.002, .016)], 9, "f"); g.b("noir", .66, F + .057, 1.13, .011, .003, .06); g.b("fer", .69, F + .03, 1.36, .34, .03, .035, .004); g.tore("fer", "f", .52, F + .06, .98, .045, .009, (14, 5))
    g.b("bois", .3, F + .02, 1.72, .3, .03, .12, .004)  # l'ardoise de bois au numéro de la cellule
    for x in (.25, .3, .35): g.b("noir", x, F + .037, 1.745, .012, .002, .07)


def bureau_du_capitaine(g):
    """Le bureau du capitaine : le plan de la ville sous le compas, la lanterne, les rapports, la chope d'étain."""
    g.b("bois", 0, 0, .74, 1.9, .9, .05, .012); g.b("bois", 0, -.36, .1, 1.7, .03, .64)
    for s in (-1, 1):
        g.b("bois", s * .7, 0, .06, .42, .74, .68, .008)
        for k in range(3): g.b("bois", s * .7, .378, .1 + .21 * k, .36, .02, .18, .006); g.t("laiton", s * .7, .386, .19 + .21 * k, [(0, .012), (.02, .02), (.03, .01)], 7, "f")
    z = .79; N = 16; g.nappe("papier", [[(-.52 + .96 * j / N, -.34 + .66 * i / 6, z + .002 + .045 * abs(2 * j / N - 1) ** 7 + .0015 * math.sin(j + i)) for j in range(N + 1)] for i in range(7)], (0, 0, .003))
    p = lambda u, v: (-.04 + .44 * u, -.01 + .29 * v, z + .0075)  # le tracé : l'enceinte, la Teufel, les rues
    g.tube("noir", [p(.72 * math.cos(a) * (1 + .1 * math.sin(3 * a)), .8 * math.sin(a) * (1 + .08 * math.cos(4 * a))) for a in [TOUR * j / 22 for j in range(23)]], .0035, 3)
    for r in (.0, .06): g.tube("noir", [p(-.95 + 1.9 * j / 12, r + .12 * math.sin(j * .6)) for j in range(13)], .0022, 3)
    for a in range(9): b = TOUR * a / 9 + .2; g.tube("noir", [p(.12 * math.cos(b), .16 * math.sin(b)), p(.4 * math.cos(b + .12), .45 * math.sin(b + .12)), p(.68 * math.cos(b), .74 * math.sin(b))], .0016, 3)
    c = (-.02, .06); g.fus("laiton", [(c[0], c[1], z + .14), (c[0] - .06, c[1] + .02, z + .012)], [(.006, .005), (.002, .002)], 5); g.fus("laiton", [(c[0], c[1], z + .14), (c[0] + .05, c[1] - .03, z + .012)], [(.006, .005), (.002, .002)], 5); g.t("laiton", c[0], c[1], z + .13, [(0, .008), (.02, .011), (.035, .006)], 8)
    # la lanterne
    x, f = .74, -.12; g.b("laiton", x, f, z, .2, .2, .03, .02); g.b("laiton", x, f, z + .27, .2, .2, .02, .02); g.t("laiton", x, f, z + .29, [(0, .095), (.05, .05), (.07, .03), (.1, .035), (.11, .012)], 8); g.tore("laiton", "f", x, f, z + .43, .04, .006, (12, 5))
    for a in range(4): b = TOUR * (a + .5) / 4; g.fus("laiton", [(x + .118 * math.cos(b), f + .118 * math.sin(b), z + .02), (x + .118 * math.cos(b), f + .118 * math.sin(b), z + .28)], [(.007,) * 2] * 2, 5)
    for a in range(4): u, v = ((0, 1), (1, 0), (0, -1), (-1, 0))[a]; g.b("verre", x + .084 * u, f + .084 * v, z + .032, .15 if v else .005, .15 if u else .005, .236)
    g.t("cire", x, f, z + .03, [(0, .03), (.09, .028), (.1, .01)], 9); g.flamme(x, f, z + .13, .055)
    h = z
    for k in range(3): livre(g, ("cuir", "rouge", "cuir")[k], -.74 + .012 * (k % 2), -.2, h, .28 - .02 * k, .34 - .03 * k, .045, .08 * (k - 1)); h += .045
    rouleau(g, -.72, .16, z, .34, .024, .15, "rouge"); rouleau(g, -.7, .24, z, .3, .02, -.05)
    g.t("argent", .5, .24, z, [(0, .045), (.01, .05), (.02, .044), (.11, .04), (.13, .043)], 14); g.fus("argent", [(.54, .24, z + .11), (.59, .24, z + .09), (.585, .24, z + .04), (.542, .24, z + .02)], [(.006,) * 2] * 4, 6)
    g.t("noir", .52, -.24, z, [(0, .035), (.05, .038), (.06, .02), (.075, .024)], 10); g.fus("plume", [(.52, -.24, z + .05), (.55, -.25, z + .2), (.61, -.26, z + .32)], [(.004, .004), (.024, .005), (.003, .003)], 5)
    g.b("fer", -.33, .4, z, .3, .02, .006, .002); g.b("bois", -.52, .4, z, .1, .024, .02, .004)  # la dague coupe-papier


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
