"""Les décors de la Fosse aux Cochons (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes

TOUR = 2 * math.pi


def douves(g, mat, x, f, z, h, bas, haut, n=16, cercles=(.2, .75), fer="fer"):
    """Un baquet de douves inégales, large de `bas` à `haut`, cerclé."""
    # le corps creux, puis ses joints : autant de lattes minces, un peu inégales, plaquées sur sa face.
    g.t(mat, x, f, z, [(0, bas - .012), (h * .97, haut - .012), (h * .97, haut - .034), (h * .62, haut - .05)], 2 * n)
    for i in range(n):
        a, H = TOUR * (i + .5) / n, h * (1 - .03 * g.a.random()); larg = math.pi / n * .93
        P = lambda r, b, v: (x + r * math.cos(b), f + r * math.sin(b), z + v)
        g.nappe(mat, [[P(r, a + k * larg, v) for k in (-1, 0, 1)] for r, v in ((bas, 0), (haut, H))], (-.014 * math.cos(a), -.014 * math.sin(a), 0))
    for t in cercles: r = bas + (haut - bas) * t + .013; g.t(fer, x, f, z + h * t, [(-.018, r), (.018, r + .004)], 20)


def epluchures(g, x, f, z, rx, rf, h, n):
    """Des restes jetés en tas, dans les teintes de légume du décor : feuilles de chou, racines, pelures en spirale."""
    mats = [mat for mat in ("vegetal", "vegetal", "pvert", "ocre", "brun", "rouille") if mat in g.m]
    for i in range(n):
        a, d = TOUR * g.a.random(), g.a.random() ** .6; u, v = x + rx * d * math.cos(a), f + rf * d * math.sin(a); H = z + h * (1 - d * d) * (.75 + .35 * g.a.random())
        mat, sorte, b = mats[int(g.a.random() * len(mats))], g.a.random(), TOUR * g.a.random(); c, s = math.cos(b), math.sin(b)
        if sorte < .4:
            k = .05 + .06 * g.a.random(); g.fus(mat, [(u - k * c, v - k * s, H), (u, v, H + .5 * k), (u + k * c, v + k * s, H + .1 * k)], [(.2 * k, .008), (.62 * k, .012), (.12 * k, .006)], 6)
        elif sorte < .7:
            k = .06 + .07 * g.a.random(); g.fus(mat, [(u - k * c, v - k * s, H), (u, v, H + .02), (u + k * c, v + k * s, H - .01)], [(.024, .022), (.028, .026), (.004, .004)], 6)
        else:
            g.tube(mat, [(u + .045 * math.cos(b + 1.3 * j), v + .045 * math.sin(b + 1.3 * j), H + .025 * j - .02) for j in range(5)], .011, 4)


def potence_a_seau(g):
    """La potence des passerelles : son mât, son bras à jambe de force, sa poulie, et le seau d'épluchures qui pend au-dessus du vide."""
    M = "brun"
    g.b(M, -.55, 0, 0, .19, .19, 2.95, .02)
    for s in (-1, 1): g.fus(M, [(-.55 + s * .5, 0, .05), (-.55 + s * .09, 0, .85)], [(.055, .05), (.05, .045)], 6); g.fus(M, [(-.55, s * .42, .05), (-.55, s * .09, .7)], [(.05, .055), (.045, .05)], 6)
    g.b(M, -.55, 0, 0, 1.15, .16, .09, .01); g.b(M, -.55, 0, 0, .16, .98, .08, .01)
    g.fus(M, [(-.8, 0, 2.86), (.72, 0, 2.93)], [(.085, .1), (.07, .08)], 6); g.fus("bois", [(-.52, 0, 1.95), (.2, 0, 2.82)], [(.055, .07), (.05, .06)], 6)
    for z in (2.7, 2.98): g.t("fer", -.55, 0, z, [(0, .15), (.03, .15)], 8)
    # la poulie, sa corde jusqu'au taquet du mât
    for s in (-1, 1): g.b("fer", .6, s * .05, 2.55, .05, .012, .3)
    g.t("bois", .6, -.035, 2.6, [(0, .13), (.02, .1), (.05, .1), (.07, .13)], 16, "f"); g.t("fer", .6, -.07, 2.6, [(0, .018), (.14, .018)], 7, "f")
    g.tube("corde", [(.7, 0, 1.5), (.7, 0, 2.6), (.67, 0, 2.68), (.6, 0, 2.715), (.52, 0, 2.68), (-.2, .06, 1.7), (-.43, .11, 1.12)], .014, 5)
    g.b("fer", -.55, .115, 1.05, .05, .05, .05); g.b("fer", -.55, .15, 1.0, .03, .03, .18)
    for i in range(4): g.tore("corde", "f", -.55, .155, 1.08 - .012 * i, .075 + .01 * i, .013, (10, 4))
    # le seau
    douves(g, "bois", .7, 0, .98, .34, .13, .175, 12)
    for s in (-1, 1): g.tube("fer", [(.7 + s * .175, 0, 1.27), (.7 + s * .16, 0, 1.4), (.7, 0, 1.5)], .009, 5)
    epluchures(g, .7, 0, 1.24, .13, .13, .1, 22)


def cuve_d_eaux_grasses(g):
    """La cuve des eaux grasses, son jus où nagent les restes, la louche à long manche et un baquet au pied."""
    douves(g, "bois", -.2, -.05, 0, .82, .44, .52, 22, (.12, .5, .88))
    g.t("eau", -.2, -.05, .7, [(0, .5), (.004, .5)], 22); epluchures(g, -.2, -.05, .69, .42, .42, .05, 60)
    g.fus("brun", [(.05, -.3, .78), (-.28, .14, 1.0), (-.72, .3, 1.24)], [(.02, .02), (.018, .018), (.022, .022)], 7); g.t("fer", .06, -.31, .69, [(0, .05), (.05, .1), (.1, .11)], 10)
    douves(g, "bois", .55, .22, 0, .32, .15, .2, 13); epluchures(g, .55, .22, .26, .15, .15, .1, 26)
    for s in (-1, 1): g.b("bois", .55 + s * .195, .22, .28, .03, .07, .13, .006)


def tas_d_epluchures(g):
    """Le tas que se disputent les bêtes : choux, racines, pelures, os rongés, sur sa boue."""
    for i in range(9): a = TOUR * i / 9; g.fus("brun", [(.52 * math.cos(a), .34 * math.sin(a), -.02), (.24 * math.cos(a), .16 * math.sin(a), .13), (0, 0, .2)], [(.16, .05), (.17, .1), (.1, .08)], 8)
    epluchures(g, 0, 0, .06, .66, .42, .24, 190)
    for i in range(7):
        a, d = TOUR * g.a.random(), .15 + .4 * g.a.random(); u, v, z = d * math.cos(a), .62 * d * math.sin(a), .12 + .2 * (1 - d); r = .075 + .035 * g.a.random()
        g.t("vegetal", u, v, z, [(-r, .3 * r), (-.6 * r, .82 * r), (0, r), (.6 * r, .8 * r), (r, .25 * r)], 10)
        for j in range(5): b = TOUR * j / 5 + i; g.fus("pvert" if i % 2 else "vegetal", [(u + .5 * r * math.cos(b), v + .5 * r * math.sin(b), z - .8 * r), (u + 1.15 * r * math.cos(b), v + 1.15 * r * math.sin(b), z), (u + 1.35 * r * math.cos(b), v + 1.35 * r * math.sin(b), z + .55 * r)], [(.5 * r, .01), (.6 * r, .012), (.2 * r, .008)], 6)
    for i in range(4):
        a = TOUR * i / 4 + .7; u, v = .5 * math.cos(a), .32 * math.sin(a); g.fus("os", [(u, v, .1), (u + .06, v + .03, .13), (u + .13, v + .02, .12)], [(.022, .02), (.012, .012), (.024, .022)], 7)


def bosse(g, z, forme, n, rel):
    """L'anneau de `n` points de rayon `forme(angle)` à la hauteur `z`, chacun poussé d'une part `rel` au hasard, refermé."""
    pts = [(forme(TOUR * i / n)[0] * k, forme(TOUR * i / n)[1] * k, z) for i in range(n) for k in (1 + rel * (2 * g.a.random() - 1),)]
    return pts + pts[:1]


def brins(g, lieu, n, long, r=.006):
    """`n` brins de paille couchés sur la pente que donne `lieu(angle, part)`, le bout relevé."""
    for _ in range(n):
        a, d, sens, l = TOUR * g.a.random(), g.a.random(), g.a.random() - .5, long * (.6 + .8 * g.a.random())
        p, q, s = lieu(a, d), lieu(a + sens * l, min(1, d + l * .7)), lieu(a + 1.7 * sens * l, min(1, d + 1.2 * l))
        g.fus("ble", [p, tuple((u + v) / 2 + .012 for u, v in zip(p, q)), (s[0] * 1.02, s[1] * 1.02, s[2] + .02 * g.a.random())], [(r, r), (r, r), (r * .5, r * .5)], 3)


def auge(g):
    """L'auge de pierre : un bloc creusé au pic, bosselé, la lèvre usée par les groins, son eau sale où trempent des restes."""
    n = 40
    def oblong(lx, lf):
        def forme(a):
            c, s = math.cos(a), math.sin(a); k = (abs(c) ** 5 + abs(s) ** 5) ** -.2; return lx * c * k, lf * s * k
        return forme
    coupe = [(0, .70, .30, .012), (.03, .725, .325, .014), (.2, .735, .335, .012), (.38, .742, .342, .01), (.47, .738, .338, .012), (.492, .715, .318, .012),
             (.488, .66, .262, .014), (.46, .635, .238, .014), (.3, .615, .222, .014), (.17, .56, .18, .02)]
    g.nappe("granit", [bosse(g, z, oblong(lx, lf), n, rel) for z, lx, lf, rel in coupe], (0, 0, -.02))
    g.nappe("granit", [bosse(g, z, oblong(.6 * k, .21 * k), n, 0) for z, k in ((.17, 1), (.165, .5), (.165, .02))], (0, 0, -.03))
    g.nappe("eau", [bosse(g, .36, oblong(.632 * k, .236 * k), n, 0) for k in (1, .5, .02)], (0, 0, -.02))
    epluchures(g, 0, 0, .35, .52, .17, .03, 34)
    for i in range(26):
        b, x, f = TOUR * g.a.random(), 1.1 * (g.a.random() - .5), .34 * (g.a.random() - .5); u, v = .09 * math.cos(b), .05 * math.sin(b)
        g.fus("ble", [(x - u, f - v, .366), (x, f, .372), (x + u, f + v, .368)], [(.004, .004), (.005, .005), (.003, .003)], 3)


def meule_de_foin(g):
    """La meule : le foin tassé autour de sa perche, peigné vers le bas, creusé par les bêtes d'un côté, coiffé de liens lestés."""
    profil = [(0, .8), (.12, .88), (.45, .93), (.9, .92), (1.02, .88), (1.3, .72), (1.6, .6), (1.8, .43), (1.95, .26), (2.02, .02)]
    def rayon(z, a):
        i = next((j for j in range(len(profil) - 1) if z <= profil[j + 1][0]), len(profil) - 2); (z0, r0), (z1, r1) = profil[i], profil[i + 1]
        r = r0 + (r1 - r0) * min(1, (z - z0) / (z1 - z0)); creux = max(0, math.cos(a + 1.3)) * math.cos(math.pi / 2 * min(1, abs(z - .45) / .75)) ** 2
        return r * (1 - .22 * creux) * (.97 + .03 * math.sin(5 * a + 3 * z))
    def lieu(a, d): z = 2.02 * (1 - d) ** .9; r = rayon(z, a); return r * math.cos(a), r * math.sin(a), z
    hauts = [2.02 * k / 15 for k in range(16)]
    g.nappe("ble", [bosse(g, z, lambda a, z=z: (rayon(z, a) * math.cos(a), rayon(z, a) * math.sin(a)), 30, .025) for z in hauts], (0, 0, -.05))
    brins(g, lieu, 620, .16, .008)
    g.fus("bois", [(0, 0, 1.7), (.01, .005, 2.1), (0, 0, 2.6)], [(.035, .035), (.032, .032), (.02, .02)], 7)
    for i in range(3):
        a = TOUR * i / 3 + .4
        for s in (0, math.pi):
            g.tube("corde", [(1.015 * u, 1.015 * v, w + .012) for u, v, w in (lieu(a + s, .02 + .47 * k / 7) for k in range(8))], .012, 4)
            u, v, w = lieu(a + s, .5); g.fus("granit", [(u, v, w - .1), (1.02 * u, 1.02 * v, w - .02), (u, v, w + .05)], [(.03, .03), (.065, .05), (.03, .03)], 7)


def tas_foin(g):
    """Le tas de foin : jeté à la fourche, affaissé, plus haut d'un côté, ses mèches en désordre."""
    def rayon(z, a): return .66 * max(.0004, 1 - (z / 1.16) ** 1.35) ** .72 * (.9 + .06 * math.sin(2 * a + 1) + .04 * math.sin(5 * a + 7 * z))
    def lieu(a, d): z = 1.16 * (1 - d) ** .85; r = rayon(z, a); return r * math.cos(a), r * math.sin(a), z
    hauts = [1.16 * k / 13 for k in range(14)]
    g.nappe("ble", [bosse(g, z, lambda a, z=z: (rayon(z, a) * math.cos(a), rayon(z, a) * math.sin(a)), 26, .07) for z in hauts], (0, 0, -.05))
    brins(g, lieu, 760, .24, .007)


def tas_de_fumier(g):
    """Le fumier : la litière tassée en couches, sa paille qui dépasse de partout, le crottin frais dessus."""
    def rayon(z, a): return .84 * max(.0004, 1 - (z / .56) ** 1.7) ** .62 * (.9 + .06 * math.sin(3 * a + 1) + .04 * math.sin(5 * a + 9 * z))
    def lieu(a, d): z = .56 * (1 - d) ** .8; r = rayon(z, a); return r * math.cos(a), r * math.sin(a), z
    hauts = [.56 * k / 9 for k in range(10)]
    g.nappe("terreau", [bosse(g, z, lambda a, z=z: (rayon(z, a) * math.cos(a), rayon(z, a) * math.sin(a)), 28, .05) for z in hauts], (0, 0, -.04))
    brins(g, lieu, 420, .2, .006)
    for i in range(30):
        u, v, w = lieu(TOUR * g.a.random(), g.a.random() ** .7); k = .03 + .03 * g.a.random(); g.fus("brun", [(u - k, v, w), (u, v, w + .6 * k), (u + k, v, w)], [(.4 * k, .4 * k), (k, .8 * k), (.4 * k, .4 * k)], 6)


def porcs_a_la_perche(g):
    """La perche du boucher : deux porcs ouverts, pendus par les jarrets, et une peau qui sèche."""
    M = "brun"
    for s in (-1, 1):
        g.fus(M, [(s * .98, -.3, 0), (s * .94, 0, 1.12), (s * .92, .02, 2.12)], [(.06, .055), (.055, .05), (.05, .05)], 7); g.fus(M, [(s * .98, .34, 0), (s * .94, .02, 1.75)], [(.05, .05), (.045, .045)], 7)
        for k in range(4): g.tore("corde", "z", s * .92, .02, 1.98 + .03 * k, .075, .014, (10, 4))
    g.fus(M, [(-1.08, .02, 2.06), (0, .02, 2.03), (1.08, .02, 2.07)], [(.05, .05), (.048, .048), (.045, .045)], 8)
    for x, k in ((-.5, 1), (.08, .92)):
        z = lambda v: 1.86 - v * k
        g.fus(M, [(x - .2 * k, .05, z(0)), (x, .05, z(-.03)), (x + .2 * k, .05, z(0))], [(.014, .014), (.02, .02), (.014, .014)], 6)
        g.t("fer", x, .05, z(-.17), [(0, .008), (.17 * k, .008)], 5)
        for s in (-1, 1):
            # les jambons, les flancs ouverts, les pattes de devant
            g.fus("chair", [(x + s * .19 * k, .05, z(-.02)), (x + s * .175 * k, .05, z(.14)), (x + s * .13 * k, .05, z(.32)), (x + s * .1 * k, .04, z(.48))], [(.02, .022), (.04, .045), (.1 * k, .11 * k), (.1 * k, .11 * k)], 12)
            g.fus("chair", [(x + s * .1 * k, .03, z(.4)), (x + s * .135 * k, .03, z(.62)), (x + s * .14 * k, .02, z(.86)), (x + s * .1 * k, .02, z(1.06))], [(.09 * k, .1 * k), (.075 * k, .13 * k), (.085 * k, .14 * k), (.09 * k, .1 * k)], 12)
            g.fus("chair", [(x + s * .15 * k, .06, z(.98)), (x + s * .2 * k, .1, z(1.16)), (x + s * .2 * k, .11, z(1.33))], [(.05, .05), (.03, .032), (.018, .02)], 9)
        g.fus("sang", [(x, .115, z(.42)), (x, .15, z(.62)), (x, .15, z(.84)), (x, .11, z(1.0))], [(.012, .006), (.05 * k, .012), (.055 * k, .012), (.012, .006)], 8)
        for j in range(6): v = .56 + .06 * j; [g.fus("ivoire", [(x + s * .015, .163, z(v)), (x + s * .055 * k, .16, z(v + .02))], [(.005, .004), (.004, .004)], 5) for s in (-1, 1)]
        g.fus("chair", [(x, .03, z(.98)), (x, .05, z(1.14)), (x, .07, z(1.3)), (x, .08, z(1.41))], [(.1 * k, .1 * k), (.095 * k, .1 * k), (.06 * k, .065 * k), (.045 * k, .045 * k)], 12)
        for s in (-1, 1): g.fus("chair", [(x + s * .07 * k, .02, z(1.1)), (x + s * .15 * k, .05, z(1.16)), (x + s * .16 * k, .07, z(1.25))], [(.03, .012), (.05, .01), (.012, .006)], 7)
    # la peau, tendue à la corde, son bord roulé
    n, m = 8, 10; large = lambda t: .17 + .06 * math.sin(math.pi * t) + (.05 if .12 < t < .3 or .72 < t < .9 else 0)
    g.nappe("chair", [[(.62 + large(k / m) * (2 * i / n - 1), .06 + .02 * math.sin(3 * i / n + 5 * k / m), 1.93 - 1.15 * k / m) for i in range(n + 1)] for k in range(m + 1)], (0, -.012, 0))
    for s in (-1, 1): g.tube("corde", [(.62 + s * .16, .06, 1.92), (.62 + s * .17, .03, 2.05)], .008, 4)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
