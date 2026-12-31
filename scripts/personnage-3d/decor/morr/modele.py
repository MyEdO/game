"""Les décors du Champ de Morr (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes
from marbre import drapee, piedestal

TOUR = 2 * math.pi


def rose(g, pied, tete, k, feuilles=3, graine=0.):
    """Une rose noire : sa tige de `pied` à `tete`, ses épines, ses feuilles, sa corolle de rayon `k` en spirale."""
    d = [b - a for a, b in zip(pied, tete)]; au = lambda t, e=0.: (pied[0] + d[0] * t + e * math.sin(math.pi * t), pied[1] + d[1] * t + e * .5 * math.sin(math.pi * t), pied[2] + d[2] * t)
    h = .12 * k * math.cos(graine); g.tube("vegetal", [au(t / 6, h) for t in range(7)], .07 * k, 5)
    for j in range(feuilles):
        t = .3 + .5 * j / feuilles; p = au(t, h); a = graine + 2.4 * j; e = (math.cos(a), math.sin(a)); l = 1.5 * k
        g.nappe("vegetal", [[(p[0] + e[0] * l * s - e[1] * w * b, p[1] + e[1] * l * s + e[0] * w * b, p[2] + l * (.35 * s - .3 * s * s) + .1 * w * abs(b)) for b in (-1, 0, 1)] for s, w in ((0, .05 * k), (.35, .42 * k), (.7, .36 * k), (1, .03 * k))], (0, 0, -.03 * k))
    x, f, z = tete; g.t("vegetal", x, f, z - .1 * k, [(0, .1 * k), (.18 * k, .34 * k), (.3 * k, .3 * k)], 8)
    for r, h0, n, o in ((.95, .55, 5, 0.), (.72, .78, 5, .6), (.45, .92, 4, .2)):
        for i in range(n):
            a = graine + o + TOUR * i / n
            en = lambda u, v: (x + math.cos(a + u) * v[0] * k, f + math.sin(a + u) * v[0] * k, z + v[1] * k)
            g.nappe("noir", [[en(u * w, (rr * r, zz * h0)) for u in (-1, -.5, 0, .5, 1)] for rr, zz, w in ((.12, .02, .5), (.62, .3, .72), (.95, .78, .74), (1.08, 1.02, .5))], (-math.cos(a) * .04 * k, -math.sin(a) * .04 * k, .02 * k))
    g.t("noir", x, f, z + .1 * k, [(0, .2 * k), (.5 * k, .26 * k), (.86 * k, .12 * k)], 8)


def cierge(g, x, f, z, h, r=.024):
    g.t("laiton", x, f, z, [(0, r * 1.9), (.01, r * 2.1), (.022, r), (.05, r * .9), (.06, r * 1.7), (.07, r * 1.7)], 11); g.t("cire", x, f, z + .06, [(0, r * 1.05), (h, r), (h + .008, r * .45)], 9); g.flamme(x, f, z + .066 + h, .048)


def tertre(g, f0, f1, l, h, graine):
    """La terre bombée d'une tombe, de `f0` à `f1`, large de deux `l`, haute de `h`, ses mottes."""
    n = 14; g.fus("terreau", [(0, f0 + (f1 - f0) * k / n, 0) for k in range(n + 1)],
                  [(l * math.sin(math.pi * (.06 + .88 * k / n)) ** .4 * (1 + .03 * math.sin(graine * 3 + 1.3 * k)), h * math.sin(math.pi * (.06 + .88 * k / n)) ** .5 * (1 + .06 * math.sin(graine + .9 * k))) for k in range(n + 1)], 24)
    for k in range(9):
        a, r = graine + 2.4 * k, .06 + .02 * (k % 3); g.t("terreau", l * .82 * math.cos(a), (f0 + f1) / 2 + (f1 - f0) * .42 * math.sin(a), h * .15, [(-r * .5, r * .8), (0, r), (r * .5, r * .5)], 7)


def linceul(g, x, f, z, long, sens, tourne, r=1.):
    """Un corps cousu dans son linceul, couché de `long` autour de (`x`, `f`, `z`), la tête du côté `sens`, tourné de `tourne` radians, et ses trois liens."""
    c, s = math.cos(tourne) * sens, math.sin(tourne) * sens; au = lambda t, h: (x + c * long * t, f + s * long * t, z + h * r)
    profil = ((-.5, .05, .04, .05), (-.44, .09, .085, .09), (-.38, .1, .1, .1), (-.31, .075, .07, .09), (-.24, .17, .11, .12), (-.1, .19, .125, .13), (.06, .17, .11, .12), (.24, .12, .09, .1), (.38, .095, .075, .085), (.44, .1, .1, .11), (.49, .06, .06, .1))
    g.fus("ecru", [au(t, h) for t, _, _, h in profil], [(l * r, e * r) for _, l, e, _ in profil], 14)
    for t, l, e in ((-.31, .082, .077), (.0, .186, .124), (.31, .115, .09)):
        g.fus("jute", [au(t - .01, .12), au(t + .01, .12)], [(l * r * 1.04, e * r * 1.05)] * 2, 14)


def corbeau(g, x, f, z):
    """Un corbeau perché en (`x`, `f`, `z`), la tête vers +x, tourné de trois quarts : le corps, la queue, la tête, le bec."""
    q = lambda u, v, w: (x + u, f + v, z + w)
    g.fus("noir", [q(-.17, -.04, .1), q(-.1, -.02, .125), q(-.02, 0, .15), q(.05, .015, .19), q(.09, .025, .25), q(.105, .03, .3), q(.115, .035, .34)], [(.012, .01), (.05, .045), (.068, .068), (.06, .062), (.042, .044), (.036, .038), (.012, .012)], 12)
    g.fus("laque-noire", [q(.125, .035, .315), q(.165, .045, .31), (x + .205, f + .055, z + .292)], [(.017, .02), (.012, .014), (.002, .002)], 8)
    for s in (-1, 1):
        c = lambda u, v, w: q(u - s * .25 * v, v * 1.0 + .2 * u, w)
        g.fus("laque-noire", [c(.05, s * .056, .2), c(-.03, s * .068, .16), c(-.12, s * .05, .125), c(-.215, s * .02, .09)], [(.012, .03), (.014, .052), (.012, .038), (.003, .006)], 8)
        g.t("laque-noire", *q(.122, .03 + s * .032, .325), [(-.004, .005), (.006, .003)], 7, "f")
        g.fil("laque-noire", q(.0, s * .03, .1), q(.012, s * .032, .0), .006, 5)
        for d in (-.6, 0, .6): g.fil("laque-noire", q(.012, s * .032, .004), q(.012 + .036 * math.cos(d), s * .032 + .036 * math.sin(d), .003), .004, 4)
        g.fil("laque-noire", q(.012, s * .032, .004), q(-.018, s * .032, .003), .004, 4)
    for k in range(5): u = (k - 2) * .013; g.b("noir", x - .235, f - .05 + u, z + .078 - .003 * abs(k - 2), .13, .012, .008, .002)


# les décors
def autel_de_morr(g):
    """L'autel de Morr : le portail de pierre nue sur ses deux piliers, la table drapée de violet, le sablier, la rose noire, les cierges."""
    # le portail, deux piliers et leur linteau
    g.b("granit", 0, -.3, 0, 2.0, .62, .12, .015)
    for s in (-1, 1):
        g.b("granit", s * .74, -.34, .12, .4, .42, .12, .02)
        for i in range(5): g.b("granit", s * (.74 + .008 * math.sin(i * 2.3)), -.34, .24 + .33 * i, .3 + .012 * math.sin(i * 1.7), .32, .325, .02)
        g.b("granit", s * .74, -.34, 1.89, .38, .4, .09, .02)
    g.b("granit", 0, -.34, 1.98, 2.02, .4, .3, .03); g.b("granit", 0, -.34, 2.28, 1.72, .34, .07, .02); g.b("ardoise", 0, -.42, .12, 1.2, .1, 1.86, .004)
    # la table et le drap violet
    g.b("ardoise", 0, .16, .0, 1.3, .52, .1, .015); g.b("granit", 0, .16, .1, 1.12, .4, .72, .012); g.b("ardoise", 0, .16, .82, 1.4, .56, .08, .012)
    n = 20; g.nappe("pourpre", [[(-.52 + 1.04 * i / n, f + (0 if k < 2 else .012 * math.cos(i * 1.9)), z - (.05 * math.sin(math.pi * i / n) if k == 5 else 0)) for i in range(n + 1)] for k, (f, z) in enumerate(((-.08, .904), (.43, .904), (.452, .87), (.458, .7), (.464, .5), (.47, .36)))], (0, .005, .005))
    # le sablier
    x, f, z = .3, .18, .909
    for h in (0, .3): g.t("laiton", x, f, z + h, [(0, .078), (.008, .084), (.02, .084), (.026, .07)], 14)
    for k in range(3): a = TOUR * k / 3 + .5; g.t("laiton", x + .066 * math.cos(a), f + .066 * math.sin(a), z + .024, [(0, .007), (.138, .011), (.278, .007)], 6)
    g.t("verre", x, f, z + .026, [(0, .042), (.03, .054), (.08, .05), (.115, .02), (.137, .009), (.159, .02), (.194, .05), (.244, .054), (.274, .042)], 14)
    g.t("sel", x, f, z + .03, [(0, .04), (.028, .046), (.066, .01)], 12); g.t("sel", x, f, z + .21, [(0, .02), (.012, .042), (.03, .046)], 12)
    # la rose noire dans son vase d'argent
    x = -.32; g.t("argent", x, f, z, [(0, .045), (.01, .05), (.03, .03), (.08, .048), (.15, .054), (.21, .03), (.25, .024), (.28, .034)], 14); rose(g, (x, f, z + .2), (x + .035, f + .03, z + .5), .062, 3, .7)
    for x, f, h in ((-.6, .06, .16), (-.52, .2, .1), (.55, .06, .2), (.62, .22, .11), (0, .0, .13)): cierge(g, x, f, .905, h)


def corbeau_sur_sa_console(g):
    """Un corbeau perché sur une console de pierre moulurée, scellée au mur."""
    F, z = -.2, 1.66
    g.b("granit", 0, F + .02, z - .34, .22, .05, .36, .006)
    for i, (l, p, h) in enumerate(((.1, .06, .06), (.14, .1, .07), (.19, .16, .07), (.25, .23, .06), (.31, .3, .06))): g.b("granit", 0, F + p / 2, z - .3 + .064 * i, l, p, h + .006, .01)
    corbeau(g, 0, F + .17, z + .026)


def corps_sous_linceul(g):
    """Un mort veillé sur ses tréteaux : la planche, le corps sous son linceul, l'écharpe violette, un cierge à la tête."""
    for s in (-1, 1):
        for d in (-1, 1): g.fil("bois", (s * .62, d * .3, 0), (s * .62, d * .16, .66), .026, 6)
        g.b("bois", s * .62, 0, .64, .08, .62, .07, .01); g.fil("bois", (s * .62, -.24, .24), (s * .62, .24, .24), .016, 6)
    for k in range(3): g.b("brun", 0, (k - 1) * .205, .71, 2.04, .198, .035, .006)
    # le corps sous l'étoffe : le profil de la tête aux pieds, x de la tête (-) aux pieds (+)
    haut = [(-.93, .0), (-.88, .1), (-.8, .2), (-.72, .19), (-.66, .12), (-.56, .2), (-.38, .235), (-.18, .2), (.0, .185), (.2, .17), (.42, .16), (.6, .125), (.72, .13), (.8, .2), (.86, .21), (.9, .1), (.95, .0)]
    large = [.05, .1, .12, .12, .12, .24, .27, .26, .25, .22, .19, .16, .15, .15, .13, .1, .05]
    m = 14; grille = []
    for (x, h), l in zip(haut, large):
        rang = []
        for j in range(m + 1):
            u = 2 * j / m - 1; a = abs(u); d = .3 * u if a > .82 else l * u / .82
            y = h * math.sqrt(max(0, 1 - (a / .82) ** 2.6)) if a < .82 else 0
            rang.append((x, d + .006 * math.sin(9 * x + 5 * u), .752 + max(.004, y) + (.004 * math.sin(23 * x + 3 * j) if h > .05 else 0)))
        grille.append(rang)
    g.nappe("ecru", grille, (0, 0, -.004))
    for s in (-1, 1):
        n = 26; g.nappe("ecru", [[(-.93 + 1.88 * i / n, s * (.3 + e), z + (.05 * math.sin(i * .9) if k == 2 else 0) + .0) for i in range(n + 1)] for k, (e, z) in enumerate(((0, .754), (.012, .74), (.018 + 0, .56)))], (0, -s * .004, 0))
    # l'écharpe, sur la poitrine, nouée de deux pans
    g.nappe("pourpre", [[(-.36 + .11 * v, .31 * u, .772 + .235 * math.sqrt(max(0, 1 - abs(u / .88) ** 2.6)) if abs(u) < .88 else .772) for u in (i / 8 - 1 for i in range(17))] for v in (-1, 0, 1)], (0, 0, .006))
    for s in (-1, 1): g.nappe("pourpre", [[(-.36 + .11 * v * w, s * .325, z) for v in (-1, 0, 1)] for z, w in ((.775, 1), (.6, .95), (.44, .8))], (0, s * .006, 0))
    cierge(g, -.97, .0, .745, .13)


def rosier_noir(g):
    """Un rosier de Morr dans son bac de pierre : les branches épineuses, les roses noires."""
    for s in (-1, 1): g.b("granit", 0, s * .27, 0, .86, .1, .46, .015); g.b("granit", s * .38, 0, 0, .1, .46, .46, .015)
    g.b("granit", 0, 0, 0, .7, .46, .1); g.b("terreau", 0, 0, .1, .68, .46, .29, .01)
    for k in range(9):
        a = 2.4 * k + .4; r = .06 + .09 * (k % 3); p = (r * math.cos(a), .7 * r * math.sin(a), .37); h = .5 + .5 * ((k * 5) % 9) / 9; e = .12 + .16 * ((k * 7) % 9) / 9
        t = (p[0] + e * math.cos(a), p[1] + .8 * e * math.sin(a), .38 + h); m = ((p[0] + t[0]) / 2 + .05 * math.cos(a + 1.5), (p[1] + t[1]) / 2 + .05 * math.sin(a + 1.5), .38 + h * .55)
        g.tube("brun", [p, ((p[0] + m[0]) / 2, (p[1] + m[1]) / 2, .38 + h * .28), m, ((m[0] + t[0]) / 2, (m[1] + t[1]) / 2, .38 + h * .8)], .011, 6)
        for j in range(5): u = .15 + .15 * j; b = tuple(p[i] + (m[i] - p[i]) * u * 1.6 for i in range(3)); c = a + 2.1 * j; g.fus("brun", [b, (b[0] + .022 * math.cos(c), b[1] + .022 * math.sin(c), b[2] - .006)], [(.005, .005), (.001, .001)], 4)
        rose(g, ((m[0] + t[0]) / 2, (m[1] + t[1]) / 2, .38 + h * .79), t, .058 + .012 * (k % 2), 3, a)
        rose(g, m, (m[0] + .12 * math.cos(a - 1.2), m[1] + .1 * math.sin(a - 1.2), m[2] + .13), .04 + .01 * (k % 3), 2, a + 1)
    for k in range(7): a = 1.9 * k; g.nappe("noir", [[(.24 * math.cos(a) + .03 * u, .15 * math.sin(a) + .02 * v, .396 + .006 * u * v + .004 * (k % 3)) for u in (-1, 0, 1)] for v in (-1, 0, 1)], (0, 0, -.002))


def brouette_du_fossoyeur(g):
    """La brouette du fossoyeur, sa charge de terre, sa pelle et sa pioche en travers."""
    # les brancards, la roue, les pieds
    for s in (-1, 1): g.fil("bois", (s * .15, .84, .24), (s * .33, -.86, .58), .026, 7); g.fil("bois", (s * .27, -.32, .46), (s * .29, -.38, 0), .024, 6)
    g.tore("bois", "x", 0, .74, .23, .19, .028, (22, 7)); g.tore("fer", "x", 0, .74, .23, .214, .012, (22, 6)); g.t("bois", 0, .74, .23, [(-.06, .04), (.06, .04)], 10, "x"); g.fil("fer", (-.17, .74, .23), (.17, .74, .23), .012, 7)
    for k in range(6): a = TOUR * k / 6; g.fil("bois", (0, .74, .23), (0, .74 + .18 * math.cos(a), .23 + .18 * math.sin(a)), .013, 5)
    # la caisse, évasée
    coins = lambda h, e: [(-.27 - e, -.36 - e, h - .02), (.27 + e, -.36 - e, h - .02), (.24 + e, .42 + 2 * e, h), (-.24 - e, .42 + 2 * e, h)]
    b, t = coins(.42, 0), coins(.74, .1)
    g.plaque("bois", b, (0, 0, -1), .03, .004)
    for i in range(4):
        p, q, r, s = b[i], b[(i + 1) % 4], t[(i + 1) % 4], t[i]
        for u, v in ((0, .485), (.515, 1)):
            m = lambda a, c, w: tuple(a[j] + (c[j] - a[j]) * w for j in range(3)); n = ((0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0))[i]; g.plaque("bois", [m(p, s, u), m(q, r, u), m(q, r, v), m(p, s, v)], n, .026, .004)
    # la terre en tas
    n, m = 14, 12; g.nappe("terreau", [[(-.33 + .66 * i / n, -.42 + .98 * j / m, .5 if i in (0, n) or j in (0, m) else .7 + .2 * math.sin(math.pi * i / n) * math.sin(math.pi * j / m) + .02 * math.sin(i * 2.9 + j * 4.1) + .014 * math.sin(i * 5.3 - j * 2.2)) for i in range(n + 1)] for j in range(m + 1)], (0, 0, -.03))
    # la pelle plantée dans la charge, la pioche posée
    g.fil("clair", (.1, .1, .8), (.04, -.5, 1.46), .017, 7); g.t("clair", .04, -.5, 1.46, [(-.06, .016), (.06, .016)], 7, "x"); g.plaque("fer", [(.0, .1, .92), (.2, .1, .92), (.2, .22, .78), (.11, .3, .7), (.01, .22, .78)], (0, .5, .5), .006, .002)
    g.fil("clair", (-.24, .4, .82), (-.2, -.62, .9), .017, 7); g.fus("fer", [(-.5, .36, .72), (-.36, .39, .82), (-.24, .4, .84), (-.1, .39, .84), (.02, .36, .8)], [(.004, .004), (.014, .016), (.024, .024), (.016, .012), (.03, .004)], 8)


def stele_au_corbeau(g):
    """Une tombe de bourgeois : la dalle dressée et penchée sur son socle, le portail de Morr en relief à son front, un corbeau à son faîte, la terre."""
    F, h, p = -.72, 1.06, .055
    g.b("granit", 0, F, 0, .92, .36, .16, .025); au = lambda x, z, d: (x, F + d - p * z, .15 + z)
    arc = [(.33 * math.cos(math.pi * k / 12), h - .3 + .27 * math.sin(math.pi * k / 12)) for k in range(13)]
    dalle = [(.34, 0), (.35, .05), (.33, .1), *arc, (-.33, .1), (-.35, .05), (-.34, 0)]
    g.plaque("granit", [au(x, z, 0) for x, z in dalle], (0, 1, 0), .15, .014)
    # le portail : deux piliers, leur linteau, l'ombre creuse entre eux reste de la dalle
    for s in (-1, 1): g.plaque("granit", [au(s * x, z, .148) for x, z in ((.13, .3), (.2, .3), (.19, .66), (.14, .66))], (0, 1, 0), .035, .006)
    g.plaque("granit", [au(x, z, .148) for x, z in ((-.25, .66), (.25, .66), (.23, .75), (-.23, .75))], (0, 1, 0), .04, .006)
    g.plaque("granit", [au(x, z, .148) for x, z in ((-.24, .24), (.24, .24), (.24, .29), (-.24, .29))], (0, 1, 0), .03, .006)
    corbeau(g, .02, F - p * h + .075, .15 + h - .032)
    tertre(g, -.5, .95, .38, .17, .4)
    for k, (x, f) in enumerate(((-.1, .1), (.06, .22), (.0, -.05))): rose(g, (x - .16, f + .2, .16), (x + .1, f - .08, .2), .05, 2, .9 * k)


def pleureuse_de_morr(g):
    """Une pleureuse de pierre, voilée, mains jointes, sur son dé ; un corbeau et une rose noire à ses pieds."""
    piedestal(g, 0, 0, 0, .92, .8, "granit", "granit"); g.t("granit", 0, 0, .8, [(0, .4), (.03, .42), (.07, .4), (.09, .36)], 28)
    drapee(g, "granit", 0, 0, .88, 1.74, 11, colombe=False)
    corbeau(g, .3, .3, .8)
    for k, (x, f) in enumerate(((-.3, .36), (-.22, .4))): rose(g, (x - .06, f - .02, .815), (x + .2, f + .02 * k, .85), .045, 2, 1.3 * k)


def tombe_au_portique(g):
    """La tombe d'un pauvre : la terre, un petit portail de Morr en bois mal équarri, un lambeau violet noué au linteau, des pierres au bord."""
    for s in (-1, 1): g.fus("grise", [(s * .2, -.62, -.0), (s * .205, -.625, .4), (s * .19, -.63, .86)], [(.036, .034), (.033, .032), (.029, .03)], 7)
    g.fus("grise", [(-.36, -.62, .74), (-.1, -.615, .765), (.12, -.62, .775), (.35, -.61, .8)], [(.026, .034), (.031, .039), (.032, .038), (.025, .033)], 7)
    for s in (-1, 1): g.fus("jute", [(s * .2, -.625, .74 + .02 * s), (s * .2, -.625, .8 + .02 * s)], [(.05, .052)] * 2, 9)
    n = 6; g.nappe("pourpre", [[(-.09 + .19 * i / n + .02 * math.sin(3 * k), -.565 + .02 * math.cos(1.7 * i + k) - .012 * k, .79 - .11 * k - (.05 if k == 3 and i % 2 else 0)) for i in range(n + 1)] for k in range(4)], (0, -.005, 0))
    tertre(g, -.5, .95, .36, .16, 1.7)
    for k in range(12):
        a = TOUR * k / 12 + .2; r = .06 + .022 * ((k * 5) % 3)
        g.t("granit", .43 * math.cos(a), .22 + .76 * math.sin(a), 0, [(0, r * 1.05), (r * .6, r), (r * 1.1, r * .55)], 7)


def fosse_commune(g):
    """La fosse des pauvres, ouverte : la terre rejetée en bourrelet, les morts cousus dans leurs linceuls, la chaux jetée dessus, la pelle, les planches de descente."""
    n, L, l = 64, 1.62, 1.12; bourrelet = ((1., .0), (.965, .1), (.92, .23), (.87, .33), (.82, .37), (.77, .34), (.72, .22), (.68, .1), (.66, .02))
    au = lambda k, t, h: (L * t * math.cos(TOUR * k / n) * (1 + .02 * math.sin(k * .98) + .012 * math.sin(k * 2.06)), l * t * math.sin(TOUR * k / n) * (1 + .02 * math.cos(k * .79) + .012 * math.sin(k * 1.47)), h * (1 + .16 * math.sin(k * .59) + .08 * math.sin(k * 1.28)))
    g.nappe("terreau", [[au(k, t, h) for k in range(n + 1)] for t, h in bourrelet], (0, 0, -.004)); g.b("terreau", 0, 0, 0, 2.2, 1.5, .02)
    for k in range(26): a = 2.4 * k; r = .05 + .03 * ((k * 7) % 4) / 3; t = .8 + .13 * ((k * 5) % 7) / 6; g.t("terreau", L * t * math.cos(a), l * t * math.sin(a), .2 + .1 * math.sin(k), [(-r * .6, r * .8), (0, r), (r * .6, r * .5)], 7)
    for x, f, z, long, sens, tourne in ((-.05, -.42, .02, 1.6, 1, .04), (.04, -.06, .02, 1.7, -1, -.03), (-.04, .34, .02, 1.55, 1, .02), (.02, -.24, .2, 1.62, 1, -.07), (-.02, .14, .2, 1.3, -1, .1)): linceul(g, x, f, z, long, sens, tourne)
    # la chaux, en coulées sur les corps
    for k, (x, f, r) in enumerate(((-.4, -.25, .24), (.3, .16, .2), (.05, -.1, .16), (.55, -.3, .13), (-.6, .3, .15))): g.t("sel", x, f, .3 if abs(f) < .26 else .2, [(0, r), (.02, r * .86), (.045, r * .35)], 11)
    # la pelle plantée dans le bourrelet, les deux planches
    g.fus("bois", [(1.18, .62, .25), (1.24, .7, .8), (1.3, .77, 1.32)], [(.02, .02), (.018, .018), (.02, .02)], 7); g.fil("bois", (1.23, .8, 1.32), (1.37, .74, 1.32), .018, 7)
    g.plaque("fer", [(1.18 + u, .62 + .1 * (z - .2), z) for u, z in ((-.1, .4), (.1, .4), (.1, .2), (.0, .12), (-.1, .2))], (0, 1, 0), .012, .003)
    for d in (0, .27): g.plaque("bois", [(-1.5 + 1.0 * t, -.62 + d + e, .34 - .3 * t) for t, e in ((0, 0), (1, .02), (1, .24), (0, .22))], (0, 0, 1), .03, .004)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
