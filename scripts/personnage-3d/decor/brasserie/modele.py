"""Les décors de la brasserie naine (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, P
from nain import bloc, BRASSEUR, buche, chope, CIME, CRANE, losange, rune, tete_taillee, VIEILLE

TOUR = 2 * math.pi


# la tonnellerie et la pierre taillée
def pose(axe, x, f, z):
    """Le point (`u`, `v`) d'un rond et `w` de son axe, posé en (`x`, `f`, `z`) : l'axe debout, vers le front ou en travers."""
    return {"z": lambda u, v, w: (x + u, f + v, z + w), "f": lambda u, v, w: (x + u, f + w, z + v), "x": lambda u, v, w: (x + w, f + u, z + v)}[axe]


def droit(axe):
    return {"z": (0, 0, 1), "f": (0, 1, 0), "x": (1, 0, 0)}[axe]


def fond(g, mat, q, axe, w, r, n, e):
    """Le fond d'un fût : `n` planches côte à côte dans un disque de rayon `r`, à la cote `w` de l'axe, épaisses de `e`."""
    for k in range(n):
        a, b = -1 + 2 * k / n, -1 + 2 * (k + 1) / n; m = 5
        haut = [(t, math.sqrt(max(0, 1 - t * t))) for t in (a + (b - a) * j / m for j in range(m + 1))]
        rive = [(u, s * v) for s, bord in ((1, haut), (-1, haut[::-1])) for u, v in bord]
        g.plaque(mat, [q(u * r + (.002 if u == a else -.002 if u == b else 0), v * r, w) for u, v in rive if s_net(u, v, a, b)], droit(axe), e, .002)


def s_net(u, v, a, b):
    """Écarte le sommet double d'une planche de rive, là où elle finit en pointe."""
    return not (abs(v) < 1e-9 and math.copysign(1, v) < 0 and u in (a, b))


def fut(g, axe, x, f, z, r, l, n=20, renfle=.13, e=.03, cercles=(.07, .2, .34, .66, .8, .93), bois="bois", fonds=(0, 1), creux=.045, planches=7, large=.034, finesse=(8, 2, 32)):
    """Un fût de douves de rayon `r` en son milieu, long de `l` : ses cercles de fer et ses fonds en retrait de `creux`."""
    q = pose(axe, x, f, z); R = lambda t: r * (1 - renfle * (2 * t - 1) ** 2); (k, u, i) = finesse
    for j in range(n):
        a, b = TOUR * (j + .03) / n, TOUR * (j + .97) / n; m = (a + b) / 2; d = g.a.uniform(-.002, .003)
        s = [[q((R(h / k) + d) * math.cos(a + (b - a) * c / u), (R(h / k) + d) * math.sin(a + (b - a) * c / u), l * h / k) for c in range(u + 1)] for h in range(k + 1)]
        o, p = q(0, 0, 0), q(-e * math.cos(m), -e * math.sin(m), 0)
        g.nappe(bois, s, tuple(i - j for i, j in zip(p, o)))
    for t in cercles:
        bande(g, q, R, l, t, large / l, n=i)
    for s in fonds:
        fond(g, bois, q, axe, l * s + (creux if s == 0 else -creux - .02), R(s) - e + .004, planches, .02)
    return q, R


def bande(g, q, R, l, t, d, e=.007, n=32, mat="fer"):
    """Un cercle de fer plat, large de `2 d` (part de la longueur), à la part `t` d'un fût."""
    s = [[q((R(w) + e) * math.cos(TOUR * h / n), (R(w) + e) * math.sin(TOUR * h / n), l * w) for h in range(n + 1)] for w in (t - d / 2, t + d / 2)]
    o = [[q((R(w) - .003) * math.cos(TOUR * h / n), (R(w) - .003) * math.sin(TOUR * h / n), l * w) for h in range(n + 1)] for w in (t - d / 2, t + d / 2)]
    pts = [p for r in (s[0], s[1], o[1], o[0]) for p in r[:-1]]
    faces = [[a * n + h, a * n + (h + 1) % n, ((a + 1) % 4) * n + (h + 1) % n, ((a + 1) % 4) * n + h] for a in range(4) for h in range(n)]
    g.m[mat].ajouter([tuple(P(*p)) for p in pts], faces, mat)


def margelle(g, mat, x, f, z, r, R, h, n, ouvre=None):
    """Une assise ronde de `n` blocs, de rayons `r` et `R`, haute de `h`, ouverte sur l'angle `ouvre` (demi-largeur) vers le front."""
    for j in range(n):
        a, b = TOUR * (j + .02) / n + .13 * (round(z * 10) % 2), TOUR * (j + .98) / n + .13 * (round(z * 10) % 2); m = (a + b) / 2
        if ouvre and math.sin(m) > math.cos(ouvre): continue
        d = g.a.uniform(-.008, .008)
        g.plaque(mat, [(x + p * math.cos(t), f + p * math.sin(t), z) for p, t in ((r, a), (R + d, a), (R + d, m), (R + d, b), (r, b), (r, m))], (0, 0, 1), h - .005, .012)


def robinet(g, x, f, z, k=1.):
    """Un robinet de laiton : sa bride, son corps, sa clé en T et son bec."""
    g.t("laiton", x, f, z, [(0, .06 * k), (.014 * k, .062 * k), (.02 * k, .034 * k), (.05 * k, .03 * k), (.056 * k, .044 * k), (.075 * k, .044 * k), (.08 * k, .03 * k), (.17 * k, .03 * k)], 18, "f")
    g.fus("laiton", [(x, f + .16 * k, z), (x, f + .235 * k, z - .005 * k), (x, f + .27 * k, z - .05 * k), (x, f + .275 * k, z - .13 * k)], [(.03 * k,) * 2, (.029 * k,) * 2, (.027 * k,) * 2, (.03 * k,) * 2], 16)
    g.t("laiton", x, f + .13 * k, z + .02 * k, [(0, .034 * k), (.02 * k, .036 * k), (.03 * k, .02 * k), (.1 * k, .018 * k), (.106 * k, .026 * k), (.122 * k, .024 * k)], 10)
    g.t("laiton", x - .075 * k, f + .13 * k, z + .13 * k, [(0, .016 * k), (.012 * k, .02 * k), (.03 * k, .012 * k), (.12 * k, .012 * k), (.138 * k, .02 * k), (.15 * k, .016 * k)], 8, "x")


def grains(g, x, f, z, lx, lf, h, mat="ble", bosse=.35):
    """Une couche de grain, sa surface remuée à la pelle ; ses bords droits."""
    n, m = max(6, round(lx / .09)), max(5, round(lf / .09)); s = [(g.a.uniform(6, 22), g.a.uniform(0, TOUR), g.a.uniform(0, TOUR)) for _ in range(5)]
    w = lambda u, v: sum(math.sin(k * (u * math.cos(t) + v * math.sin(t)) + p) for k, t, p in s) / 5
    dessus = lambda i, j: (x - lx / 2 + lx * j / n, f - lf / 2 + lf * i / m)
    haut = [[(*dessus(i, j), z + h * (1 - bosse / 2 + bosse / 2 * w(*dessus(i, j)))) for j in range(n + 1)] for i in range(m + 1)]
    pts = [p for r in haut for p in r] + [(p[0], p[1], z) for r in haut for p in r]; c = n + 1; N = c * (m + 1)
    faces = [[i * c + j, i * c + j + 1, (i + 1) * c + j + 1, (i + 1) * c + j] for i in range(m) for j in range(n)]
    faces += [[N + q for q in reversed(t)] for t in faces]
    bord = [(0, j) for j in range(n)] + [(i, n) for i in range(m)] + [(m, j) for j in range(n, 0, -1)] + [(i, 0) for i in range(m, 0, -1)]; b = [i * c + j for i, j in bord]
    faces += [[q, p, N + p, N + q] for p, q in zip(b, b[1:] + b[:1])]
    g.m[mat].ajouter([tuple(P(*p)) for p in pts], faces, mat)


def rond_de(g, mat, x, f, z, r, h, houle_=.012, n=26, anneaux=6):
    """La surface vive d'une cuve pleine : un disque de rayon `r` qui bombe de `h`, remué."""
    s = [(g.a.uniform(8, 26), g.a.uniform(0, TOUR), g.a.uniform(0, TOUR)) for _ in range(5)]
    w = lambda u, v: sum(math.sin(k * (u * math.cos(t) + v * math.sin(t)) + p) for k, t, p in s) / 3
    pts = []
    for i in range(1, anneaux + 1):
        for j in range(n):
            u, v = r * i / anneaux * math.cos(TOUR * j / n), r * i / anneaux * math.sin(TOUR * j / n); pts.append((x + u, f + v, z + h * (1 - (i / anneaux) ** 2) + houle_ * w(u, v) * (i < anneaux)))
    pts += [(x, f, z + h)] + [(x + r * math.cos(TOUR * j / n), f + r * math.sin(TOUR * j / n), z - .03) for j in range(n)] + [(x, f, z - .03)]
    c = anneaux * n; faces = [[(i - 1) * n + j, i * n + j, i * n + (j + 1) % n, (i - 1) * n + (j + 1) % n] for i in range(1, anneaux) for j in range(n)]
    faces += [[c, j, (j + 1) % n] for j in range(n)] + [[c - n + j, c + 1 + j, c + 1 + (j + 1) % n, c - n + (j + 1) % n] for j in range(n)] + [[c + 1 + n, c + 1 + (j + 1) % n, c + 1 + j] for j in range(n)]
    g.m[mat].ajouter([tuple(P(*p)) for p in pts], faces, mat)


def ecume(g, z, dans, plaques):
    """L'écume d'une bière de rayon `dans` à la hauteur `z` : un ourlet le long des douves et des `plaques` (x, f, rayon), faits de petites bulles serrées."""
    lieux = [(d * math.cos(a), d * math.sin(a), k) for a, d, k in ((g.a.uniform(0, TOUR), dans - abs(g.a.gauss(0, .05)) - .012, g.a.uniform(.008, .021)) for _ in range(300))]
    for x, f, r in plaques:
        for _ in range(round(1500 * r * r)): a, d = g.a.uniform(0, TOUR), r * abs(g.a.gauss(0, .5)); lieux.append((x + d * 1.5 * math.cos(a), f + d * math.sin(a), g.a.uniform(.007, .019)))
    for x, f, k in lieux:
        if math.hypot(x, f) < dans: g.t("cire", x, f, z, [(-.004, k), (.3 * k, .9 * k), (.55 * k, .5 * k)], 6)


def feu(g, x, f, z, r, k=.16):
    """Un lit de bûches et de braises, ses flammes au nœud qui luit."""
    for j in range(11): a = g.a.uniform(0, TOUR); d = r * math.sqrt(g.a.random()) * .8; g.t("braise", x + d * math.cos(a), f + d * math.sin(a), z, [(0, .035), (.03, .05), (.055, .03)], 6)
    for a, l in ((.3, .9), (1.5, .8), (2.5, .95)): c, s = math.cos(a) * r * l, math.sin(a) * r * l; buche(g, (x - c, f - s, z + .055), (x + c, f + s, z + .08), .036)
    for u, v, h in ((0, 0, 1.), (.4, .15, .72), (-.4, .1, .8), (.1, -.35, .62), (-.15, .42, .55)): g.flamme(x + u * r, f + v * r, z + .06, k * h)


def pelle(g, p, q, l=.24):
    """Une pelle de bois, son manche de `p` à `q`, son plat au bout `q`."""
    g.fus("clair", [p, tuple((a + b) / 2 for a, b in zip(p, q)), q], [(.015, .015), (.017, .017), (.016, .016)], 7)
    d = [b - a for a, b in zip(p, q)]; k = math.hypot(*d); d = [c / k for c in d]; t = (d[1], -d[0], 0); h = math.hypot(*t) or 1; t = [c / h for c in t]
    au = lambda a, b: tuple(i + a * c + b * w for i, c, w in zip(q, d, t))
    n = (d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0])
    g.plaque("clair", [au(-.03, -.05), au(.02, -.1), au(l, -.095), au(l, .095), au(.02, .1), au(-.03, .05)], n, .014, .003)


def chantier(g, x, f, l, z, lx, haut=.16):
    """Deux longrines sur leurs dés, où des fûts couchés se calent."""
    for v in (-l, l):
        g.b("bois", x, f + v, z + haut - .12, lx, .13, .12, .012)
        for u in (-.42, 0, .42): g.b("bois", x + u * lx, f + v, z, .16, .2, haut - .12, .01)


# les décors
def foudre_runique(g):
    """Un foudre couché plus haut qu'un nain, sa porte et sa rune sur le fond, sur deux berceaux de pierre."""
    z, r, l = 1.34, 1.03, 1.9; q, R = fut(g, "f", 0, -.95, z, r, l, 30, .1, .05, (.045, .13, .24, .36, .64, .76, .87, .955), "bois", (0, 1), .1, 9, .07)
    av = .95 - .1; r0 = R(1) - .06
    for v in (.42, -.42): g.b("brun", 0, av + .035, z + v - .055, 2 * math.sqrt(r0 * r0 - (abs(v) + .06) ** 2) - .02, .07, .11, .012)
    for s in (-1, 1): g.b("fer", s * .5, av + .078, z - .5, .05, .016, 1., .003)
    losange(g, "brun", 0, av + .02, z + .02, .37, .34, .055, .04); rune(g, "brun", 0, av + .02, z + .02, .19, BRASSEUR, .034)
    g.b("brun", 0, av + .03, z - .8, .4, .05, .3, .01); g.b("fer", 0, av + .065, z - .56, .46, .022, .045, .004); robinet(g, 0, av + .055, z - .68, 1.05)
    for v in (-.62, .62):
        for s in (-1, 1):
            bloc(g, "granit", s * .74, v, 0, .6, .34, .34, .025)
            pts = [(s * (.44 + .6 * t), v - .16, z - math.sqrt(max(0, (R(.5 + v / l) + .012) ** 2 - (.44 + .6 * t) ** 2))) for t in (0, .2, .4, .6, .8)]
            g.plaque("granit", [(s * 1.04, v - .16, .335), (s * .44, v - .16, .335)] + [p for p in pts if p[2] > .345] + [(s * 1.04, v - .16, max(.5, pts[-1][2]))], (0, 1, 0), .32, .012)
        bloc(g, "granit", 0, v, 0, .9, .3, .25, .025)
    for t in (.36, .64): g.b("clair", 0, -.95 + l * t, z + R(t) + .002, .07, .07, .03, .01)
    g.t("bois", .02, 1.0, 0, [(0, .13), (.02, .135), (.2, .16), (.21, .16), (.2, .145), (.05, .12)], 14); g.tore("fer", "z", .02, 1.0, .06, .142, .007, (18, 4)); g.tore("fer", "z", .02, 1.0, .165, .157, .007, (18, 4))


def chaudiere_a_mout(g):
    """La chaudière à moût : son fourneau rond de pierre et sa gueule de feu, son ventre de cuivre riveté, son dôme, sa cheminée jusqu'au plafond et son tuyau coudé."""
    for i in range(4): margelle(g, "granit", 0, 0, .22 * i, .55 if i else .1, .98 - .02 * i, .22, 13, .42 if 0 < i < 3 else None)
    # le mortier derrière les joints
    g.t("granit", 0, 0, .01, [(0, .955), (.2, .955)], 40); g.t("granit", 0, 0, .71, [(0, .895), (.15, .895)], 40)
    fond = [(r * math.cos(t), r * math.sin(t), .2) for r, ts in ((.915, range(25)), (.6, range(24, -1, -1))) for t in (math.pi / 2 + .5 + (TOUR - 1.) * k / 24 for k in ts)]; g.plaque("granit", fond, (0, 0, 1), .48, .001)
    for s in (-1, 1): bloc(g, "granit", s * .5, .9, .21, .26, .32, .48, .025)
    g.plaque("granit", [(-.66, .76, .69)] + [(-.36 * math.cos(math.pi * j / 6), .76, .56 + .14 * math.sin(math.pi * j / 6)) for j in range(7)] + [(.66, .76, .69), (.6, .76, .9), (-.6, .76, .9)], (0, 1, 0), .29, .014)
    losange(g, "granit", 0, 1.045, .79, .13, .075, .022, .02); feu(g, 0, .5, .23, .33, .26); g.b("fer", 0, .93, .235, .7, .03, .04)
    g.t("cuivre", 0, 0, .78, [(0, .5), (.06, .7), (.13, .82), (.14, .9), (.17, .92), (.2, .88), (.55, .93), (.88, .9), (.9, .95), (.95, .95), (.97, .9)], 32)
    g.t("cuivre", 0, 0, 1.75, [(0, .9), (.1, .87), (.24, .76), (.38, .57), (.48, .38), (.54, .26), (.56, .235), (.6, .235), (.61, .2), (.8, .165)], 32)
    for z, r in ((1.71, .953), (2.31, .24)): g.tore("cuivre", "z", 0, 0, z, r, .018, (32, 6))
    for z, r in ((1.02, .905), (1.62, .912)):
        for j in range(26): a = TOUR * j / 26; g.t("cuivre", r * math.cos(a), r * math.sin(a), z, [(-.008, .016), (.004, .016), (.012, .008)], 6)
    # la cheminée des vapeurs jusqu'au plafond, et le tuyau qui en part, coudé, jusqu'au sol derrière le fourneau
    g.fus("cuivre", [(0, 0, 2.5), (0, 0, 2.62), (0, 0, 2.8), (0, 0, 3.27)], [(.17, .17), (.155, .155), (.135, .135), (.135, .135)], 20)
    g.t("cuivre", 0, 0, 3.2, [(0, .15), (.03, .21), (.08, .22)], 24)
    coude = [(0, 0, 2.86), (0, -.4, 2.86), (0, -.62, 2.84), (0, -.76, 2.76), (0, -.84, 2.62), (0, -.86, 2.42), (0, -.86, .1), (0, -.86, 0)]
    g.fus("cuivre", coude, [(.085, .085)] * len(coude), 16)
    for p, r, axe in (((0, 0, 2.7), .15, "z"), ((0, 0, 3.05), .14, "z"), ((0, -.3, 2.86), .092, "f"), ((0, -.86, 2.36), .092, "z"), ((0, -.86, 1.4), .092, "z"), ((0, -.86, .5), .092, "z")): g.tore("cuivre", axe, *p, r, .018, (20, 5))
    g.t("fer", 0, -.86, 0, [(0, .14), (.03, .14), (.04, .1)], 16)
    # la trappe du dôme et la vanne du fond
    g.t("cuivre", 0, .74, 2.02, [(-.06, .19), (.06, .2), (.075, .2), (.08, .17), (.1, .16)], 18, "f"); g.t("laiton", 0, .84, 2.02, [(0, .03), (.03, .02), (.05, .035), (.06, .02)], 10, "f")
    robinet(g, .5, .72, 1.08, 1.1)


def cuve_matiere(g):
    """La cuve où l'on brasse le malt : ses douves, son marc de grain, les fourquets en travers et la marche de pierre."""
    margelle(g, "granit", 0, 0, 0, .3, .88, .2, 11); q, R = fut(g, "z", 0, 0, .2, .95, 1.1, 28, .06, .05, (.1, .32, .62, .9), fonds=(0,), large=.055); rond_de(g, "ble", 0, 0, 1.14, .9, .03, .02); g.fil("vapeur", (0, 0, 1.18), (0, 0, 1.2), .7, 12)
    pelle(g, (-.62, .72, 1.5), (.35, -.3, 1.19), .3); pelle(g, (.7, .55, 1.52), (-.1, -.5, 1.19), .3)
    for s in (0, 1): g.fus("clair", [(-.98, .2 - .5 * s, 1.36), (0, .2 - .5 * s, 1.37), (.98, .2 - .5 * s, 1.36)], [(.03, .03)] * 3, 8) if s else None
    g.fus("cuivre", [(-.2, -.99, 1.5), (-.2, -.93, 1.52), (-.2, -.7, 1.5), (-.2, -.62, 1.4)], [(.045, .045)] * 4, 12); g.fil("cuivre", (-.2, -.99, 1.5), (-.2, -.99, .2), .045, 12)
    bloc(g, "granit", 0, 1.02, 0, .9, .3, .26, .02); bloc(g, "granit", 0, .97, .25, .62, .16, .2, .02)
    for _ in range(18): a = g.a.uniform(0, TOUR); g.t("ble", .97 * math.cos(a) * 1., .97 * math.sin(a), .005, [(0, .016), (.008, .01)], 5)


def cuve_en_fermentation(g):
    """Une cuve basse où la bière travaille : la bière brune sous le bord des douves, ses plaques d'écume, la perche qui la remue."""
    for a in range(4): t = TOUR * a / 4 + .78; bloc(g, "granit", .5 * math.cos(t), .5 * math.sin(t), 0, .26, .26, .16, .02)
    fut(g, "z", 0, 0, .16, .74, .86, 24, .07, .045, (.12, .42, .86), fonds=(0,), large=.05)
    rond_de(g, "biere", 0, 0, .925, .68, .002, .003)
    ecume(g, .926, .672, ((-.42, .3, .16), (.42, -.2, .13), (.05, -.3, .1), (.3, .42, .11), (-.3, -.35, .09)))
    pelle(g, (.8, .56, 1.105), (-.3, -.21, .8), .28)


def meules_a_malt(g):
    """La paire de meules et son bâti : la courante tourne sous la trémie, la farine de malt tombe au sac."""
    for x in (-.72, .72):
        for f in (-.72, .72): g.b("bois", x, f, 0, .17, .17, .72, .015)
    for s in (-.72, .72): g.b("bois", 0, s, .56, 1.7, .15, .17, .015); g.b("bois", s, 0, .55, .15, 1.6, .16, .015); g.b("bois", 0, s, .12, 1.5, .1, .1, .01)
    for k in range(8): g.b("bois", 0, -.72 + .205 * k, .72, 1.62, .195, .05, .004)
    g.t("granit", 0, 0, .77, [(0, .72), (.01, .74), (.2, .74), (.21, .72)], 30)
    n = 24
    g.nappe("granit", [[(r * math.cos(TOUR * j / n), r * math.sin(TOUR * j / n), 1.0 + (.215 if r > .15 else .19) - (.012 if j % 3 == 0 and .3 < r < .66 else 0)) for j in range(n + 1)] for r in (.16, .3, .5, .66, .69)], (0, 0, -.2))
    g.tore("fer", "z", 0, 0, 1.11, .692, .012, (30, 4)); g.tore("fer", "z", 0, 0, .87, .744, .012, (30, 4))
    # la trémie sur son chevalet
    for x in (-.5, .5):
        for f in (-.42, .42): g.fus("bois", [(x * 1.32, f * 1.5, .77), (x, f, 1.75)], [(.035, .035)] * 2, 4)
        g.b("bois", x, 0, 1.68, .07, .98, .08, .006)
    for s in (-1, 1): g.b("bois", 0, s * .42, 1.72, 1.1, .06, .07, .006)
    e = .022
    for u, v in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        t = (-v, u); g.nappe("clair", [[(u * a + t[0] * a * s, v * a + t[1] * a * s, z) for s in (-1, -.33, .33, 1)] for a, z in ((.09, 1.32), (.28, 1.62), (.5, 2.0))], (-u * e, -v * e, .004))
    grains(g, 0, 0, 1.84, .74, .74, .1); g.b("clair", .02, .02, 1.26, .2, .5, .03, .004); g.fil("fer", (0, 0, 1.2), (0, 0, 1.33), .022, 8)
    # le grand axe et sa roue dentée, menés du treuil d'en haut
    g.b("bois", 0, -.86, .2, .13, .13, 2.1, .02); g.t("bois", 0, -.86, .4, [(0, .2), (.07, .2)], 18)
    for j in range(14): a = TOUR * j / 14; g.fil("clair", (.18 * math.cos(a), -.86 + .18 * math.sin(a), .43), (.235 * math.cos(a), -.86 + .235 * math.sin(a), .43), .016, 5)
    g.nappe("clair", [[(x, f, z) for x in (-.12, 0, .12)] for f, z in ((.7, .8), (.86, .66), (.94, .5))], (0, 0, .02))
    g.sac("jute", 0, .9, 0, .2, .56)


def meule_usee(g):
    """Une meule usée, debout contre son mur sur une cale."""
    n = 26; R, r, e = .66, .09, .2; p = .2
    q = lambda u, v, w: (u, -.2 + w * math.cos(p) + v * math.sin(p) * -1 + .13, .02 + (R + v) * math.cos(p) + w * math.sin(p))
    c = lambda a, k: (k * math.cos(a), k * math.sin(a))
    dents = [R - (.05 if j in (4, 5) else .02 if j == 17 else 0) for j in range(n)]
    pts = [q(*c(TOUR * j / n, k(j)), w) for k, w in ((lambda j: r, 0), (lambda j: dents[j], .0), (lambda j: dents[j], e), (lambda j: r, e)) for j in range(n)]
    g.m["meuliere"].ajouter([tuple(P(*t)) for t in pts], [[i * n + j, i * n + (j + 1) % n, ((i + 1) % 4) * n + (j + 1) % n, ((i + 1) % 4) * n + j] for i in range(4) for j in range(n)], "meuliere")
    for j in range(8):
        a = TOUR * j / 8
        for k in range(4): u, v = c(a + .17 * k, .15 + .11 * k); U, V = c(a + .11 * k + .05, .61); g.fil("meuliere", q(u, v, e + .004), q(U, V, e + .004), .016, 4)
    for k in (r + .03, R - .035): [g.fil("meuliere", q(*c(TOUR * j / 26, k), e + .004), q(*c(TOUR * (j + 1) / 26, k), e + .004), .014, 4) for j in range(26)]
    for s in (-1, 1): bloc(g, "granit", s * .42, .02, 0, .18, .3, .13, .02)


def touraille(g):
    """La touraille : le malt sèche en couche sur un plancher de fer percé, au-dessus d'un feu doux."""
    lx, lf, h = 2.4, 1.7, .86
    for i, z in enumerate((0, .29, .58)):
        for s in (-1, 1):
            m = 4 if i % 2 else 5; l = lx / m
            for k in range(m):
                x = -lx / 2 + l * (k + .5)
                if s > 0 and i < 2 and abs(x) < .5: continue
                bloc(g, "granit", x, s * (lf / 2 - .12), z, l, .24, .29)
            for f in ((-.36, .36) if i % 2 else (-.5, 0, .5)): bloc(g, "granit", s * (lx / 2 - .12), f, z, .24, .72 if i % 2 else .49, .29)
    for s in (-1, 1): bloc(g, "granit", s * .6, lf / 2 - .08, 0, .27, .34, .58)
    g.b("granit", 0, -.05, 0, 1.9, 1.2, .06); feu(g, 0, .3, .06, .34, .24)
    for s in (-1, 1): g.b("bois", 0, s * (lf / 2 - .12), h + .01, lx, .2, .1, .012); g.b("bois", s * (lx / 2 - .1), 0, h + .01, .2, lf - .44, .1, .012)
    for k in range(17): g.fil("fer", (-1.0 + .125 * k, -.64, h), (-1.0 + .125 * k, .64, h), .011, 5)
    g.b("fer", 0, 0, h + .012, 2.02, 1.28, .008); grains(g, 0, 0, h + .02, 2.0, 1.26, .1, bosse=.6)
    pelle(g, (.86, .82, 1.5), (.35, .1, h + .12), .28)
    m = [(-.95, .78, 1.44), (-.5, .05, h + .15)]; g.fus("clair", m, [(.015, .015)] * 2, 7); g.b("clair", -.5, .05, h + .12, .42, .035, .05, .006)
    for k in range(7): g.fil("clair", (-.69 + .063 * k, .05, h + .13), (-.69 + .063 * k, .05, h + .05), .008, 5)


def claies_de_malt(g):
    """Un râtelier de claies : le grain germé y repose en couche mince, étage sur étage."""
    lx, lf, H = 1.9, .74, 1.95
    for x in (-lx / 2 + .04, 0, lx / 2 - .04):
        for f in (-lf / 2 + .04, lf / 2 - .04): g.b("bois", x, f, 0, .075, .07, H + .02, .008)
    for s in (-1, 1): g.b("bois", 0, s * (lf / 2 - .04), H - .08, lx, .06, .08, .006)
    for i in range(5):
        z = .2 + .36 * i
        for x in (-lx / 2 + .04, 0, lx / 2 - .04): g.b("bois", x, 0, z - .05, .05, lf - .08, .05, .005)
        for s in (-1, 1):
            x = s * lx / 4; w = lx / 2 - .1; tire = .035 * g.a.random()
            for k in range(8): g.b("clair", x, -lf / 2 + .075 + .084 * k + tire * .4, z, w, .035, .012, .002)
            for v in (-1, 1): g.b("clair", x, v * (lf / 2 - .055), z + .008, w, .022, .07, .003); g.b("clair", x + v * (w / 2 - .012), 0, z + .008, .022, lf - .12, .07, .003)
            if (i, s) != (4, 1): grains(g, x, 0, z + .012, w - .05, lf - .14, .055, bosse=.7)
    g.tube("corde", [(-lx / 2 + .04, lf / 2, 1.2), (-lx / 2 + .1, lf / 2 - .002, 1.0), (-lx / 2 + .04, lf / 2, .9)], .009, 6)


def barils_en_chantier(g):
    """Cinq barils couchés qui mûrissent, deux sur trois, marqués au fer ; l'un est en perce."""
    chantier(g, 0, 0, .24, 0, 2.3)
    r, l = .355, .86; z = .16 + r
    rangs = [(-.75, z), (0, z), (.75, z), (-.375, z + .615), (.375, z + .615)]
    for k, (x, h) in enumerate(rangs):
        fut(g, "f", x, -l / 2, h, r, l, 15, .14, .022, (.08, .24, .76, .92), planches=5, large=.036, finesse=(6, 1, 20)); losange(g, "clair", x, l / 2 - .048, h + .03, .1, .13, .02, .01)
        g.t("clair", x, l / 2 - .05, h - .2, [(0, .018), (.03, .014)], 8, "f") if k != 1 else robinet(g, x, l / 2 - .05, h - .2, .62)
    for x in (-1.12, 1.12):
        for v in (-.24, .24): s = math.copysign(1, x); g.plaque("bois", [(x, v - .04, .16), (x - s * .2, v - .04, .16), (x, v - .04, .36)], (0, 1, 0), .08, .004)


HAQUET = 1.36, 2.7, .74


def haquet(g, D, timon):
    """Le haquet du brasseur : un long plateau bas, ridelles ferrées, chargé de barils liés, centré en `D`, son `timon` devant."""
    lx, lf, z = HAQUET
    for s in (-1, 1):
        g.b("bois", s * .4, D, z - .13, .12, lf, .13, .012); g.b("bois", s * (lx / 2 - .035), D, z + .06, .05, lf, .24, .008)
        for k in range(5): g.b("bois", s * (lx / 2 - .005), D - lf / 2 + .2 + (lf - .4) * k / 4, z - .06, .05, .07, .44, .006); g.b("fer", s * (lx / 2 + .022), D - lf / 2 + .2 + (lf - .4) * k / 4, z + .02, .012, .05, .3, .002)
        g.b("fer", s * (lx / 2 - .008), D, z + .305, .06, lf, .012, .002)
    for k in range(12): g.b("clair", 0, D - lf / 2 + lf / 12 * (k + .5), z, lx - .06, lf / 12 - .008, .035, .003)
    for f, R in ((D - .85, .46), (D + .95, .4)):
        g.b("bois", 0, f, R - .07, 1.3, .13, .14, .012); g.b("bois", 0, f, R + .06, .96, .12, z - .13 - R - .06, .008)
        for s in (-1, 1): roue(g, s * .74, f, R, s)
    for f in (D + lf / 2 - .02, D - lf / 2 + .02): g.b("bois", 0, f, z + .03, lx - .04, .045, .26, .008)
    # la charge : trois barils couchés en travers, deux dessus
    r, l = .33, .96
    for f, h in ((D - .86, z + .035 + r), (D - .16, z + .035 + r), (D + .54, z + .035 + r), (D - .51, z + .035 + r + .585), (D + .19, z + .035 + r + .585)): fut(g, "x", -l / 2, f, h, r, l, 15, .14, .022, (.08, .24, .76, .92), planches=5, large=.034, finesse=(6, 1, 20))
    for x in (-.24, .24):
        h = z + .035; arc = [(x, D - 1.3, h + .3), (x, D - 1.14, h + .52), (x, D - .8, h + .9), (x, D - .51, h + 2 * r + .592), (x, D - .16, h + 2 * r + .47), (x, D + .19, h + 2 * r + .592), (x, D + .48, h + .9), (x, D + .82, h + .52), (x, D + .98, h + .3)]
        g.fus("corde", geometrie_lisse(arc), [(.012, .012)] * len(geometrie_lisse(arc)), 6)
    # le siège du charretier et le timon
    g.b("bois", 0, D + lf / 2 - .16, z + .42, 1.1, .32, .04, .008); [g.b("bois", s * .5, D + lf / 2 - .16, z + .04, .05, .28, .38, .006) for s in (-1, 1)]
    g.fus("bois", [(0, D + .95, .52), *timon], [(.05, .055), (.05, .05), (.045, .045), (.035, .035)], 8)


def haquet_de_barils(g):
    """Dételé : son timon repose au sol."""
    haquet(g, -.42, [(0, 1.28, .52), (0, 1.9, .3), (0, 2.18, .06)])
    g.b("bois", 0, 1.55, .46, .9, .06, .07, .01); g.tore("fer", "z", 0, 2.1, .13, .05, .008, (12, 5))


def haquet_attele(g):
    """Attelé : son timon monte entre les colliers de la `paire-de-trait` posée devant, sa volée porte leurs deux palonniers."""
    haquet(g, -.92, [(0, .78, .56), (0, 1.9, .8), (0, 2.92, 1.08)])
    g.b("bois", 0, .82, .56, 1.5, .07, .09, .01); g.tore("fer", "y", 0, 2.86, 1.0, .07, .01, (12, 5))
    for s in (-1, 1): g.tore("fer", "x", s * .52, .87, .62, .045, .009, (12, 5))


def geometrie_lisse(pts):
    """`pts` adoucis : un milieu par segment."""
    return [q for a, b in zip(pts, pts[1:]) for q in (a, tuple((i + j) / 2 for i, j in zip(a, b)))] + [pts[-1]]


def roue(g, x, f, R, s, n=10):
    """Une roue à rais, son bandage de fer et son moyeu cerclé, dans le plan d'un flanc."""
    q = lambda a, r, w: (x + w, f + r * math.cos(a), R + r * math.sin(a)); m = 30
    for r0, r1, w, mat in ((R - .075, R - .012, .035, "bois"), (R - .012, R - .0005, .038, "fer")):
        pts = [q(TOUR * j / m, r, v) for r, v in ((r0, -w), (r1, -w), (r1, w), (r0, w)) for j in range(m)]
        g.m[mat].ajouter([tuple(P(*p)) for p in pts], [[i * m + j, i * m + (j + 1) % m, ((i + 1) % 4) * m + (j + 1) % m, ((i + 1) % 4) * m + j] for i in range(4) for j in range(m)], mat)
    for j in range(n): a = TOUR * (j + .5) / n; g.fus("bois", [q(a, .06, 0), q(a, R / 2, 0), q(a, R - .07, 0)], [(.022, .028), (.018, .022), (.018, .024)], 6)
    g.t("brun", x, f, R, [(-.1, .05), (-.07, .085), (.07, .085), (.1, .05)], 14, "x"); [g.tore("fer", "x", x + w, f, R, .086, .007, (16, 4)) for w in (-.055, .055)]


def tonneau_en_chauffe(g):
    """Un tonneau qu'on cintre : ses douves serrées en haut, ouvertes au pied, un panier de braises dedans."""
    n, H = 18, .92; k = 7
    R = lambda t: .47 - .02 * t - .16 * t ** 2.2
    for j in range(n):
        a = TOUR * (j + .5) / n; l = math.pi / n * .92; h = H - g.a.uniform(0, .05); o = g.a.uniform(-.008, .012)
        s = [[((R(i / k) + o * (1 - i / k)) * math.cos(a + d * l * (R(1) / R(i / k)) ** .5), (R(i / k) + o * (1 - i / k)) * math.sin(a + d * l * (R(1) / R(i / k)) ** .5), .02 + h * i / k) for d in (-1, 0, 1)] for i in range(k + 1)]
        g.nappe("clair" if j % 5 == 2 else "bois", s, (-.026 * math.cos(a), -.026 * math.sin(a), 0))
    for t in (.93, .72, .5): bande(g, pose("z", 0, 0, .02), R, H, t, .05, .013, 30)
    g.t("fer", 0, 0, .02, [(0, .16), (.02, .16), (.03, .05), (.22, .04), (.24, .15), (.26, .17), (.36, .2), (.37, .19), (.28, .12)], 12)
    for _ in range(14): a = g.a.uniform(0, TOUR); r = .13 * g.a.random(); g.t("braise", r * math.cos(a), r * math.sin(a), .33, [(0, .03), (.03, .04), (.055, .02)], 6)
    for u, v, h in ((0, 0, .3), (.08, .03, .2), (-.07, .05, .22), (.02, -.08, .19)): g.flamme(u, v, .38, h)
    g.tore("fer", "z", .3, .52, .012, .14, .01, (24, 4)); g.fus("clair", [(-.46, .5, .02), (-.2, .56, .02)], [(.018, .018)] * 2, 8); g.t("clair", -.22, .555, .06, [(-.08, .05), (.08, .05)], 10, "x")


def banc_de_tonnelier(g):
    """La selle à planer : son banc, son serre-joint à pied, une douve en travail, la plane, les copeaux et les cercles."""
    g.b("bois", 0, 0, .46, 1.6, .28, .07, .012)
    for x, s in ((-.66, -1), (.66, 1)):
        for v in (-1, 1): g.fus("bois", [(x, .08 * v, .47), (x + .08 * s, .24 * v, 0)], [(.03, .03), (.024, .024)], 7)
    g.nappe("bois", [[(-.05, v, .6), (.3, v, .72), (.62, v, .8)] for v in (-.09, 0, .09)], (0, 0, -.04)); g.b("bois", .5, 0, .52, .1, .16, .24, .008)
    g.fus("bois", [(.26, 0, .1), (.3, 0, .5), (.36, 0, .9)], [(.028, .03)] * 3, 4); g.b("bois", .37, 0, .815, .13, .3, .12, .02); g.b("bois", .25, 0, .06, .1, .42, .06, .01)
    g.nappe("clair", [[(-.42 + .93 * t, v, .615 + .19 * t + .03 * math.sin(math.pi * t) + .022) for t in (0, .25, .5, .75, 1)] for v in (-.055, 0, .055)], (0, 0, -.02))
    lame = [(-.3, v, .72 + .02 * abs(v)) for v in (-.2, -.1, 0, .1, .2)]; g.nappe("acier", [[(x - d, v, z) for x, v, z in lame] for d in (0, .035)], (0, 0, -.004))
    for v in (-1, 1): g.fus("clair", [(-.31, .2 * v, .722), (-.36, .21 * v, .72), (-.46, .22 * v, .7)], [(.012, .012), (.018, .018), (.014, .014)], 7)
    for _ in range(34):
        x, f, a, r = g.a.uniform(-.78, .5), g.a.uniform(-.36, .36), g.a.uniform(0, TOUR), g.a.uniform(.012, .03); c, s = math.cos(a), math.sin(a)
        if abs(f) > .3 or abs(x) < .55: g.nappe("clair", [[(x + (r * math.cos(b)) * c - v * s, f + (r * math.cos(b)) * s + v * c, .003 + r + r * math.sin(b)) for b in (-1.5, -.4, .8, 2., 3.2)] for v in (-.012, .012)], (0, 0, .002))
    for k in range(5): g.b("clair", -.3 + .02 * k, -.3 + .015 * k, .002 + .024 * k, .9, .1, .022, .003)
    for k, r in enumerate((.17, .15, .13)): g.tore("fer", "z", .6, .26, .012 + .02 * k, r, .009, (26, 4))
    g.fus("clair", [(-.66, .06, .55), (-.4, -.06, .555)], [(.013, .013)] * 2, 7); g.t("bois", -.68, .07, .575, [(-.07, .045), (.07, .045)], 9, "f")


def tonnelets_des_trois_bieres(g):
    """Les trois bières de la maison : trois tonnelets en perce sur leur banc de pierre, une rune et une couleur chacun, leurs chopes dessous."""
    for x in (-.8, .8): bloc(g, "granit", x, 0, 0, .24, .46, .74)
    g.b("granit", 0, 0, .735, 1.96, .52, .12, .016); g.b("granit", 0, -.02, .32, 1.4, .4, .07, .01)
    for k in range(7): losange(g, "granit", -.81 + .27 * k, .26, .795, .1, .042, .018, .012)
    for x, r, c in ((-.62, CIME, "bleu"), (0, VIEILLE, "or"), (.62, CRANE, "rouge")):
        for v in (-.14, .14): g.plaque("bois", [(x - .24, v - .03, .855), (x + .24, v - .03, .855), (x + .24, v - .03, .96), (x + .1, v - .03, .9), (x - .1, v - .03, .9), (x - .24, v - .03, .96)], (0, 1, 0), .06, .004)
        fut(g, "f", x, -.24, 1.13, .235, .5, 16, .13, .018, (.09, .27, .73, .91), planches=5, large=.03); robinet(g, x, .215, 1.0, .6)
        g.plaque("granit", [(x - .1, .222, 1.09), (x + .1, .222, 1.09), (x + .1, .222, 1.27), (x, .222, 1.33), (x - .1, .222, 1.27)], (0, 1, 0), .016, .003)
        rune(g, c, x, .237, 1.185, .068, r, .008)
    for x in (-.5, -.37, -.05, .1, .42, .56): chope(g, x, .04 + .06 * g.a.random(), .39)
    chope(g, -.32, .16, .855, 1.05); chope(g, .3, .17, .855, 1.05)


def niche_de_l_aieul(g):
    """La niche de l'aïeul brasseur : son buste barbu, sa chope levée, deux bougies et les pièces qu'on lui laisse."""
    for s in (-1, 1):
        for i in range(4): bloc(g, "granit", s * .44, -.02, .5 + .3 * i, .2, .4, .3)
    g.b("granit", 0, -.2, .5, .72, .06, 1.24); g.b("granit", 0, 0, .4, 1.1, .5, .11, .016)
    for i, l in enumerate((.96, .84)): bloc(g, "granit", 0, 0, .2 * i, l, .44 - .03 * i, .2)
    arc = lambda r: [(r * math.cos(math.pi * j / 8), -.22, 1.6 + .5 * r * math.sin(math.pi * j / 8)) for j in range(9)]
    g.plaque("granit", [(.54, -.22, 1.66)] + [(.54, -.22, 1.86), (.3, -.22, 1.98), (-.3, -.22, 1.98), (-.54, -.22, 1.86), (-.54, -.22, 1.66)] + [p for p in arc(.35)[::-1] if p[2] > 1.65], (0, 1, 0), .4, .012)
    losange(g, "granit", 0, .18, 1.87, .15, .06, .02, .02)
    # le buste : le tronc sous son manteau, les épaulières, la tête casquée
    g.fus("sable", [(0, -.02, .505), (0, -.02, .66), (0, -.02, .82), (0, -.02, .93), (0, -.01, 1.0)], [(.13, .28), (.15, .29), (.14, .27), (.12, .17), (.09, .1)], 18)
    for s in (-1, 1):
        for k in range(3): g.fus("sable", [(s * (.17 + .03 * k), -.02, .93 - .055 * k), (s * (.25 + .03 * k), 0, .9 - .06 * k), (s * (.3 + .024 * k), .02, .83 - .06 * k)], [(.1, .06), (.115, .06), (.08, .045)], 10)
        g.fus("sable", [(s * .275, .01, .8), (s * .28, .08, .68), (s * (.24 if s > 0 else .2), .15, .69 if s > 0 else .74)], [(.062, .062), (.058, .058), (.045, .045)], 10)
    g.fus("sable", [(0, .01, .96), (0, .015, 1.05), (0, .01, 1.16), (0, 0, 1.24)], [(.11, .12), (.13, .14), (.128, .138), (.12, .125)], 16)
    g.t("sable", 0, 0, 1.19, [(0, .15), (.006, .162), (.05, .162), (.056, .15), (.13, .138), (.19, .1), (.235, .045), (.25, .03), (.28, .012)], 22); g.tore("or", "z", 0, 0, 1.216, .163, .009, (24, 5))
    g.b("sable", 0, .152, 1.1, .034, .03, .13, .008); g.fus("sable", [(0, 0, 1.23), (0, .1, 1.36), (0, -.02, 1.47), (0, -.13, 1.36)], [(.012, .03)] * 4, 6)
    g.fus("sable", [(0, .135, 1.15), (0, .165, 1.1), (0, .172, 1.07), (0, .15, 1.05)], [(.016, .016), (.028, .024), (.034, .024), (.02, .012)], 10)
    for s in (-1, 1):
        g.fus("sable", [(s * .018, .147, 1.15), (s * .06, .147, 1.168), (s * .115, .1, 1.15)], [(.014, .014), (.02, .018), (.01, .01)], 8); g.t("sable", s * .055, .118, 1.12, [(0, .018), (.012, .013), (.018, .004)], 9, "f")
        g.fus("sable", [(s * .012, .165, 1.04), (s * .06, .175, 1.025), (s * .115, .15, .97), (s * .15, .13, .9), (s * .165, .135, .85)], [(.022, .022), (.034, .03), (.03, .028), (.02, .02), (.007, .007)], 9)
        g.plaque("sable", [(s * .148, .075, 1.2), (s * .12, .125, 1.2), (s * .115, .13, 1.06), (s * .145, .08, 1.02)], (s * .8, .6, 0), .014, .004)
    # la barbe, en cinq tresses cerclées d'or
    g.fus("sable", [(0, .07, 1.06), (0, .1, .98), (0, .1, .88), (0, .09, .8)], [(.06, .12), (.055, .14), (.045, .115), (.03, .05)], 14)
    for k in range(-2, 3):
        a = abs(k); h = .56 + .055 * a; n = 7; p = [(.05 * k * (1 - .25 * i / n), .158 - .012 * a + .02 * math.sin(math.pi * i / n), .98 - (.98 - h) * i / n) for i in range(n + 1)]
        g.fus("sable", geometrie_lisse(p), [((.03 if i % 2 else .022) * (1 - .4 * i / (2 * n)), (.028 if i % 2 else .021) * (1 - .4 * i / (2 * n))) for i in range(2 * n)] + [(.006, .006)], 8)
        for i in (3, 6): g.tore("or", "z", *p[i], .024, .007, (12, 5))
    # la chope tendue, et le maillet de tonnelier sous l'autre main
    g.fus("sable", [(.225, .13, .68), (.215, .175, .73), (.2, .19, .79)], [(.042, .042), (.05, .045), (.034, .034)], 9); chope(g, .2, .185, .76, 1.25, "or")
    g.fil("sable", (-.2, .165, .52), (-.2, .165, .84), .015, 9); g.t("sable", -.2, .165, .57, [(-.085, .04), (-.075, .048), (.075, .048), (.085, .04)], 12, "x")
    for k in range(4): g.fus("sable", [(-.235 + .02 * k, .15, .775 - .004 * k), (-.23 + .02 * k, .19, .77 - .004 * k), (-.215 + .014 * k, .175, .735)], [(.012, .012)] * 3, 6)
    for s in (-1, 1): g.bougie(s * .4, .17, .511, .13 + .03 * s)
    for _ in range(9): x, f = g.a.uniform(-.24, .2), g.a.uniform(.17, .225); g.t("laiton", x, f, .511, [(0, .013), (.003, .013)], 9)


def grande_tete_d_ancetre(g):
    """Une tête d'ancêtre taillée à grands plans dans une dalle en mitre, scellée au mur à hauteur de regard."""
    mitre = [(-.5, .95), (.5, .95), (.5, 2.19), (0, 2.57), (-.5, 2.19)]; dedans = [(x * .86, 1.76 + (z - 1.76) * .89) for x, z in mitre]
    g.plaque("granit", [(x, -.2, z) for x, z in mitre], (0, 1, 0), .1, .01)
    for i in range(5): j = (i + 1) % 5; g.plaque("granit", [(x, -.1, z) for x, z in (mitre[i], mitre[j], dedans[j], dedans[i])], (0, 1, 0), .08, .012)
    tete_taillee(g, "granit", .8, 1.34, .26, lambda u, v, a: (u, a - .12, 1.69 + v))


def suspension_naine(g):
    """Une vasque de bronze à losanges, ses braises et ses flammes, à trois chaînes sous une croix de fer."""
    z = 1.96
    g.t("bronze", 0, 0, z, [(0, .03), (.012, .08), (.05, .19), (.11, .265), (.17, .295), (.215, .3), (.225, .325), (.25, .33), (.26, .315), (.255, .285), (.19, .27), (.12, .2)], 28)
    g.t("bronze", 0, 0, z - .1, [(0, .004), (.02, .028), (.05, .018), (.08, .034), (.105, .05)], 14)
    for k in range(12):
        a = TOUR * k / 12; c, s = math.cos(a), math.sin(a); v = z + .165; q = lambda u, h, w: (c * (.296 + w) - s * u, s * (.296 + w) + c * u, v + h)
        g.plaque("laiton", [q(0, .042, 0), q(.032, 0, 0), q(0, -.042, -.012), q(-.032, 0, 0)], (c, s, 0), .014, .004)
    for k in range(3):
        a = TOUR * k / 3 + .3; c, s = math.cos(a), math.sin(a); g.tore("fer", "z", .335 * c, .335 * s, z + .25, .024, .007, (10, 4)); g.chaine((.33 * c, .33 * s, z + .26), (.05 * c, .05 * s, 2.72))
    g.t("fer", 0, 0, 2.7, [(0, .02), (.02, .075), (.04, .075), (.05, .03), (.08, .03)], 12)
    g.tore("fer", "x", 0, 0, 2.805, .032, .009, (12, 5)); g.t("fer", 0, 0, 2.825, [(0, .012), (.02, .02), (.035, .05), (.045, .1), (.064, .105)], 16)
    for _ in range(26): a, d = g.a.uniform(0, TOUR), .24 * math.sqrt(g.a.random()); g.t(g.a.choice(("braise", "braise", "brule")), d * math.cos(a), d * math.sin(a), z + .17 + .02 * g.a.random(), [(0, .02), (.03, .038), (.055, .02)], 6)
    for u, v, h in ((0, 0, .3), (.09, .04, .22), (-.08, .06, .24), (.02, -.1, .2), (-.05, -.06, .17), (.12, -.05, .14)): g.flamme(u, v, z + .2, h)


def cone_de_houblon(g, x, f, z, k):
    """Un cône de houblon pendu, ses écailles en trois rangs."""
    g.t("houblon", x, f, z - k, [(0, .004), (.12 * k, .2 * k), (.4 * k, .36 * k), (.42 * k, .28 * k), (.7 * k, .4 * k), (.72 * k, .3 * k), (k, .06 * k)], 6)


def houblon_pendu(g):
    """Des lianes de houblon à sécher, pendues par la tête à leur perche."""
    g.fus("brun", [(-.9, -.02, 2.2), (-.3, -.02, 2.214), (.35, -.02, 2.205), (.92, -.02, 2.19)], [(.026, .026), (.03, .03), (.027, .027), (.022, .022)], 8)
    for s in (-.62, .6): g.b("bois", s, -.1, 2.1, .06, .08, .2, .006); g.b("bois", s, -.04, 2.13, .05, .16, .045, .006)
    for i in range(9):
        x = -.78 + .195 * i + g.a.uniform(-.03, .03); l = g.a.uniform(.55, .98); m = 7; d = g.a.uniform(-.05, .05)
        p = [(x + d * (j / m) ** 2 + .018 * math.sin(2.1 * j + i), .015 + .03 * math.sin(1.4 * j + 2 * i), 2.2 - l * j / m) for j in range(m + 1)]
        g.tube("vegetal", p, .008, 4); g.tore("corde", "x", x, -.02, 2.205, .036, .008, (10, 4))
        for j in range(1, m + 1):
            for t in range(3 if j > 1 else 2):
                a = g.a.uniform(0, TOUR); r = g.a.uniform(.02, .085); u, v = p[j][0] + r * math.cos(a), p[j][1] + .7 * r * math.sin(a); cone_de_houblon(g, u, max(-.07, v), p[j][2] + g.a.uniform(0, .06), g.a.uniform(.05, .078))
            a = g.a.uniform(-.9, .9); k = g.a.uniform(.055, .085); c, s = math.cos(a), math.sin(a); X, Y_, Z = p[j]; Y_ += .045
            feuille = [(0, .1), (.35, .4), (.95, .25), (.6, -.15), (.75, -.75), (.25, -.55), (0, -1.1), (-.25, -.55), (-.75, -.75), (-.6, -.15), (-.95, .25), (-.35, .4)]
            g.plaque("vegetal", [(X + k * (u * c), Y_ + k * u * s * .5, Z + k * w) for u, w in feuille], (-s * .5, 1, .25), .004, .001)


def ratelier_du_brasseur(g):
    """Les outils du brasseur à leurs chevilles : le fourquet, la pelle, la louche, l'écumoire, l'entonnoir, et deux brocs sur la planche."""
    for z in (1.86, 1.2): g.b("bois", 0, -.14, z, 1.7, .04, .13, .006)
    for s in (-.7, .7): g.b("brun", s, -.165, 1.1, .1, .03, 1.0, .006)
    for i in range(7): g.fil("clair", (-.72 + .24 * i, -.13, 1.92), (-.72 + .24 * i, -.02, 1.945), .012, 6)
    # le fourquet, sa palme à jours
    g.fus("clair", [(-.72, -.06, 1.97), (-.72, -.06, 1.3), (-.72, -.06, .72)], [(.014, .014), (.017, .017), (.02, .018)], 8)
    for u in (-.11, -.055, 0, .055, .11): g.b("clair", -.72 + u, -.065, .3, .024, .03, .46, .005)
    for z in (.3, .45, .6, .74): g.b("clair", -.72, -.066, z, .27, .034, .035, .006)
    g.fus("clair", [(-.46, -.05, 1.98), (-.46, -.05, 1.4), (-.46, -.05, .8)], [(.014, .014), (.017, .017), (.02, .016)], 8); g.plaque("clair", [(-.49, -.06, .84), (-.55, -.06, .76), (-.54, -.06, .46), (-.46, -.06, .4), (-.38, -.06, .46), (-.37, -.06, .76), (-.43, -.06, .84)], (0, 1, 0), .018, .005)
    # la louche et l'écumoire de cuivre
    for x, l, r, plat in ((-.24, .72, .085, 0), (0, .66, .1, 1)):
        g.tube("fer", [(x, -.05, 1.99), (x, -.035, 2.0), (x, -.03, 1.97), (x, -.05, 1.9), (x, -.05, 1.95 - l)], .0085, 6); z = 1.95 - l
        if plat:
            g.t("cuivre", x, 0, z - r, [(-.07, r * .2), (-.066, r * .8), (-.05, r), (-.042, r), (-.05, r * .8)], 24, "f")
            for k in range(14): a, d = 2.4 * k, .024 * math.sqrt(k); g.t("ombre", x + d * math.cos(a), 0, z - r + d * math.sin(a), [(-.0475, .006), (-.041, .006)], 6, "f")
        else: g.t("cuivre", x, -.035, z - r - .02, [(0, .02), (.012, r * .6), (.05, r * .95), (.09, r), (.094, r + .006), (.098, r), (.09, r - .008), (.05, r * .85), (.02, r * .4)], 20)
    # l'entonnoir et le tamis
    g.t("cuivre", .24, -.03, 1.56, [(0, .012), (.1, .017), (.13, .03), (.27, .125), (.29, .13), (.292, .122), (.14, .024), (.11, .01)], 22); g.tube("cuivre", [(.24, -.03, 1.85), (.24, -.05, 1.94), (.24, -.07, 1.95), (.24, -.09, 1.85)], .006, 5)
    g.t("clair", .56, 0, 1.68, [(-.115, .2), (-.02, .2), (-.02, .188), (-.115, .188)], 30, "f"); g.t("corde", .56, 0, 1.68, [(-.1, .189), (-.094, .189)], 24, "f")
    for k in range(-5, 6): h = math.sqrt(.187 ** 2 - (.034 * k) ** 2); g.fil("fer", (.56 + .034 * k, -.09, 1.68 - h), (.56 + .034 * k, -.09, 1.68 + h), .002, 3); g.fil("fer", (.56 - h, -.088, 1.68 + .034 * k), (.56 + h, -.088, 1.68 + .034 * k), .002, 3)
    # la planche et ses brocs
    g.b("bois", .2, -.05, 1.3, 1.25, .22, .035, .006)
    for x, k in ((.12, 1.), (.4, .82), (.66, .92)):
        g.t("cuivre" if x != .4 else "argent", x, -.03, 1.336, [(0, .07 * k), (.02, .085 * k), (.1 * k, .09 * k), (.19 * k, .055 * k), (.22 * k, .065 * k), (.222 * k, .057 * k), (.19 * k, .046 * k)], 18)
        g.tube("cuivre" if x != .4 else "argent", [(x + .055 * k, -.03, 1.336 + .2 * k), (x + .125 * k, -.03, 1.336 + .18 * k), (x + .13 * k, -.03, 1.336 + .1 * k), (x + .085 * k, -.03, 1.336 + .05 * k)], .009 * k, 6)


def tuyaux_de_cuivre(g):
    """Deux conduites de cuivre au mur, leurs brides, leurs coudes et leur vanne, le seau sous la goutte."""
    def conduite(pts, r):
        P_ = [tuple(p) for p in pts]; fil = [P_[0]]
        for a, b, c in zip(P_, P_[1:], P_[2:]):
            t = lambda u, v: tuple(i + (j - i) * min(.45, 2.2 * r / math.dist(u, v)) for i, j in zip(u, v)); A, C = t(b, a), t(b, c)
            fil += [tuple((1 - w) ** 2 * i + 2 * w * (1 - w) * j + w * w * k for i, j, k in zip(A, b, C)) for w in (0, .25, .5, .75, 1)]
        bout = lambda u, v: tuple(i + (j - i) * .002 / math.dist(u, v) for i, j in zip(u, v)); fil = [P_[0], bout(P_[0], P_[1])] + fil[1:] + [bout(P_[-1], P_[-2]), P_[-1]]
        g.tube("cuivre", fil, r, 14)
        for a, b in zip(P_, P_[1:]):
            axe = max(range(3), key=lambda i: abs(b[i] - a[i])); l = math.dist(a, b); n = max(1, round(l / .6))
            for k in range(n):
                q = tuple(i + (j - i) * (k + .5) / n for i, j in zip(a, b)); g.tore("laiton", "xfz"[axe], *q, r + .004, .013, (18, 6))
    conduite([(-1.04, -.18, 1.98), (-1.04, -.06, 1.98), (.52, -.06, 1.98), (.52, -.06, .62), (1.04, -.06, .62), (1.04, -.18, .62)], .062)
    conduite([(-1.04, -.18, 1.62), (-1.04, -.07, 1.62), (-.42, -.07, 1.62), (-.42, -.07, .98), (.18, -.07, .98), (.18, -.07, .5)], .044)
    for x, z in ((-.8, 1.98), (0, 1.98), (.52, 1.3), (-.8, 1.62), (-.42, 1.25)): g.b("fer", x, -.15, z - .02, .09, .03, .1, .004); g.tore("fer", "x" if z in (1.98, 1.62) else "z", x, -.065, z, .068 if (x, z) != (-.8, 1.62) and x != -.42 else .05, .009, (16, 4)); g.b("fer", x, -.13, z + .012, .024, .06, .024)
    for x, z, r in ((-1.04, 1.98, .1), (-1.04, 1.62, .08), (1.04, .62, .1)): g.t("laiton", x, -.06, z, [(-.125, r), (-.11, r)], 18, "f")
    # la vanne et son volant, le robinet qui goutte
    g.t("laiton", .52, -.06, .94, [(0, .05), (.02, .085), (.05, .095), (.12, .095), (.15, .085), (.17, .05)], 16); g.fil("laiton", (.52, 0, 1.03), (.52, .1, 1.03), .016, 8); g.tore("rougevif", "f", .52, .1, 1.03, .085, .011, (20, 6))
    for k in range(3): a = math.pi * k / 3; g.fil("rougevif", (.52 - .085 * math.cos(a), .1, 1.03 - .085 * math.sin(a)), (.52 + .085 * math.cos(a), .1, 1.03 + .085 * math.sin(a)), .007, 5)
    robinet(g, .18, -.03, .56, .9)
    # la goutte et son seau
    seau(g, .18, .06, 0, .13, .24, .17)


def seau(g, x, f, z, r, h, eau):
    """Un seau de douves cerclé, son anse et son eau."""
    n = 14
    for j in range(n):
        a, b = TOUR * (j + .03) / n, TOUR * (j + .97) / n; R = lambda t: r * (.84 + .16 * t)
        s = [[(x + R(t) * math.cos(a + (b - a) * c), f + R(t) * math.sin(a + (b - a) * c), z + h * t) for c in (0, .5, 1)] for t in (0, 1)]; m = (a + b) / 2
        g.nappe("bois", s, (-.016 * math.cos(m), -.016 * math.sin(m), 0))
    g.t("bois", x, f, z + .012, [(0, r * .83), (.014, r * .83)], 20)
    for t in (.18, .82): g.tore("fer", "z", x, f, z + h * t, r * (.84 + .16 * t) + .002, .006, (24, 4))
    g.t("eau", x, f, z + eau, [(0, r * .9), (.004, r * .92)], 22)
    g.tube("fer", [(x + r * math.cos(TOUR * k / 16), f + .75 * r * math.sin(TOUR * k / 16), z + h * .93 - .2 * r * math.sin(TOUR * k / 16)) for k in range(9)], .005, 5)


def marchepied_du_brasseur(g):
    """Trois marches de bois usées par les bottes, et leur rampe : un nain regarde ainsi dans ses cuves."""
    for s in (-1, 1): g.plaque("bois", [(s * .4, -.42, 0), (s * .4, .45, 0), (s * .4, .45, .2), (s * .4, .15, .22), (s * .4, .15, .44), (s * .4, -.14, .46), (s * .4, -.14, .7), (s * .4, -.42, .7)], (-s, 0, 0), .035, .004)
    for i, (f, z) in enumerate(((.3, .2), (0, .44), (-.28, .7))):
        for k in (-1, 1): g.b("clair" if (i + k) % 2 else "bois", g.a.uniform(-.008, .008), f + .075 * k, z, .86, .143, .034, .007)
    for f, z in ((.36, .2), (-.36, .7)): g.b("brun", .385, f, z + .03, .05, .05, .72, .006)
    g.fus("brun", [(.385, .42, .93), (.385, .3, .99), (.385, -.3, 1.44), (.385, -.42, 1.46)], [(.026, .026), (.028, .028), (.028, .028), (.024, .024)], 9)
    for x in (-.32, .32):
        for f, z in ((.375, .235), (.225, .235), (.075, .475), (-.075, .475), (-.205, .735), (-.355, .735)): g.t("fer", x, f, z, [(0, .009), (.004, .006)], 6)


def seaux_et_balai(g):
    """Le coin du nettoyage : deux seaux, le balai de bouleau contre le mur, la serpillière et la brosse."""
    seau(g, -.24, .06, 0, .15, .28, .2); seau(g, .1, .1, 0, .135, .25, .1)
    g.fus("clair", [(.36, .12, .32), (.37, -.04, .9), (.385, -.215, 1.58)], [(.015, .015), (.014, .014), (.012, .012)], 7)
    for k in range(46):
        a, r = g.a.uniform(0, TOUR), .1 * math.sqrt(g.a.random()); g.fil("brun", (.36 + .25 * r * math.cos(a), .11 + .25 * r * math.sin(a), .36), (.355 + r * math.cos(a), .2 + r * math.sin(a), .008), .0035, 3)
    for z in (.27, .32): g.tore("corde", "z", .36, .118, z, .034, .008, (12, 4))
    l = [[(-.4 + .1 * j + .012 * math.sin(3 * i), .15 + .035 * i + .02 * math.sin(1.7 * j), .27 - .05 * max(0, i - 1) * (1 + .3 * math.sin(2 * j))) for j in range(4)] for i in range(5)]; g.nappe("ecru", l, (0, .006, .008))
    g.b("clair", .12, .27, .03, .2, .07, .035, .008)
    for i in range(9):
        for j in range(3): g.fil("ble", (.03 + .0225 * i, .25 + .02 * j, .032), (.028 + .023 * i, .249 + .021 * j, .001), .004, 3)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
