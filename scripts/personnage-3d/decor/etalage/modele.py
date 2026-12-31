"""Les marchandises devant une porte (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, P, sac_plein

TOUR = 2 * math.pi


def vannerie(g, x, f, z, r, h, mat="osier", evase=1.2, montants=16, rangs=7):
    """Un panier tressé, ouvert : sa paroi creuse, ses montants, ses brins en rangs, son bord en torsade."""
    au = lambda t: r * (1 + (evase - 1) * t)
    g.t(mat, x, f, z, [(0, au(0)), (h, au(1)), (h, au(1) - .014), (.02, au(0) - .014)], montants)
    for k in range(rangs):
        t = (k + .5) / rangs; g.tore(mat, "z", x, f, z + h * t, au(t) + .003, h / rangs * .3, (montants, 4))
    for i in range(montants):
        a = TOUR * i / montants; c, s = math.cos(a), math.sin(a); g.fil(mat, (x + c * au(0), f + s * au(0), z), (x + c * (au(1) + .004), f + s * (au(1) + .004), z + h), .007, 4)
    g.tore(mat, "z", x, f, z + h, au(1) - .004, .016, (montants, 5))


def anse(g, x, f, z, r, c, mat="osier"):
    """Une anse debout sur le bord d'un panier de rayon `r`, du côté `c` (radians)."""
    g.tube(mat, [(x + r * math.cos(c + .42 * u), f + r * math.sin(c + .42 * u), z + .1 * (1 - u * u)) for u in (-1, -.7, -.3, .3, .7, 1)], .012, 6)


def panier_de_rouleaux(g):
    """Un grand panier d'où dépassent les pièces de drap roulées sur leur bâton ; l'une se déroule sur le bord."""
    vannerie(g, 0, 0, 0, .25, .42)
    for c in (0, math.pi): anse(g, 0, 0, .42, .298, c)
    teintes = ("rouge", "laine", "canard", "ocre", "nuit", "laine", "brique", "canard")
    for k, mat in enumerate(teintes):
        a = k * 2.4; d = .19 * math.sqrt(k / 8); i = .04 + .05 * (k % 3); r = .05 + .012 * ((k * 5) % 3); haut = .74 + .1 * math.sin(k * 2.7)
        p, q = (d * math.cos(a), d * math.sin(a), .06), ((d + i) * math.cos(a), (d + i) * math.sin(a), haut)
        en = lambda t: tuple(u + (v - u) * t for u, v in zip(p, q))
        g.fus(mat, [en(0), en(.5), en(.985), en(1)], [(r, r), (r * 1.04, r * .97), (r, r), (r * .8, r * .8)], 12)
        g.fil("bois", en(.95), en(1.05), .012, 6)
        for e in (.72, .46): g.tore(mat, "z", *en(1), r * e, .005, (12, 4))
        # la lisière du drap, qui se relève le long du rouleau
        b = a + 1.1; o = (math.cos(b) * r, math.sin(b) * r)
        g.nappe(mat, [[(en(t)[0] + o[0] * w - o[1] * s, en(t)[1] + o[1] * w + o[0] * s, en(t)[2]) for s, w in ((-.4, .95), (.25, 1.12), (.7, 1.3))] for t in (.3, .6, .97)], (o[0] * .06, o[1] * .06, 0))
    pli = [(-.02, .5), (-.1, .53), (-.2, .5), (-.285, .455), (-.325, .4), (-.322, .3), (-.328, .2)]
    g.nappe("ocre", [[(.12 * u + .012 * math.sin(3 * u + z * 9), f, z + .012 * math.cos(5 * u)) for u in (-1, -.6, -.2, .2, .6, 1)] for f, z in pli], (0, -.008, .004))


def peaux_en_rouleaux(g):
    """Six peaux roulées, le poil dedans, liées de corde et empilées sur deux billes de bois."""
    for x in (-.24, .24): g.b("bois", x, 0, 0, .08, .56, .07, .01)
    r = .088
    for rang, n in enumerate((3, 2, 1)):
        for k in range(n):
            f = (k - (n - 1) / 2) * 2.06 * r; z = .07 + r + rang * r * 1.76; j = rang * 3 + k; l = .36 + .03 * math.sin(j * 2.1); d = .025 * math.sin(j * 1.7)
            g.fus("cuir", [(-l + d, f, z), (-l * .5 + d, f, z), (l * .5 + d, f, z), (l + d, f, z)], [(r * .93, r * .97), (r, r * .98), (r * .98, r), (r * .92, r * .95)], 12)
            for s in (-1, 1):
                x = s * l + d
                g.fus("poil", [(x - s * .03, f, z), (x + s * .012, f, z)], [(r * .74, r * .74), (r * .66, r * .68)], 11)
                g.tore("cuir", "x", x + s * .012, f, z, r * .42, .012, (11, 4))
                g.tore("corde", "x", d + s * l * .5, f, z, r * 1.01, .009, (12, 4))
            # la patte de la peau, qui pend du rouleau
            c = 1 if j % 2 else -1
            g.nappe("cuir", [[(d + u, f + c * r * math.sin(b) * 1.02, z + r * math.cos(b) * 1.02) for u in (-.1, -.02, .07, .13 - .05 * i)] for i, b in enumerate((.5, .9, 1.3, 1.7))], (0, c * .008, .006))


def paniers_empiles(g):
    """Une pile de corbeilles emboîtées, un panier à anse et une claie ronde appuyée contre elles."""
    for k in range(4): vannerie(g, -.13 + .008 * math.sin(k * 2.3), -.04, .1 * k, .2 - .004 * k, .24, ("osier", "ble")[k % 2], 1.18, 14, 4)
    vannerie(g, .24, .1, 0, .125, .17, "ble", 1.12, 12, 4)
    g.tube("ble", [(.24 + .138 * math.cos(b), .1, .17 + .19 * math.sin(b)) for b in (0, .5, 1.05, math.pi / 2, 2.09, 2.64, math.pi)], .011, 6)
    c = (.2, -.24, .25)
    for e in (.225, .15, .08): g.tore("osier", "f", *c, e, .011, (18, 5))
    for i in range(8):
        a = TOUR * i / 8; g.fil("osier", c, (c[0] + .225 * math.cos(a), c[1], c[2] + .225 * math.sin(a)), .007, 4)


def chandelles_au_sechoir(g):
    """Les chandelles trempées qui sèchent, pendues par leur mèche aux trois baguettes d'un chevalet."""
    for x in (-.4, .4):
        for s in (-1, 1): g.fil("bois", (x, .22 * s, 0), (x, .015 * s, 1.2), .02, 6)
        g.fil("bois", (x, -.17, .28), (x, .17, .28), .014, 6)
        for z, f in ((.72, .1), (1.16, .02)): g.fil("bois", (x, -f - .03, z), (x, f + .03, z), .013, 6)
    g.fil("bois", (-.4, 0, .28), (.4, 0, .28), .016, 6)
    for j, (f, z) in enumerate(((-.1, .74), (.1, .74), (0, 1.18))):
        g.fil("bois", (-.45, f, z), (.45, f, z), .011, 6)
        for i in range(8):
            x = -.33 + .094 * i; h = .26 + .02 * math.sin(i * 2.3 + j); r = .017 + .003 * math.sin(i * 1.7 + 2 * j); mat = "ambree" if (i + j) % 4 == 1 else "cire"
            g.fil("corde", (x, f, z + .01), (x, f, z - .05), .0035, 4)
            g.t(mat, x, f, z - .05 - h, [(0, r * .55), (.012, r), (h * .8, r * .85), (h, r * .3)], 9)


def sac_ouvert(g, x, f, r, h, graine, dedans="ble"):
    """Un sac de grain debout, le bord roulé, plein jusqu'au col, sa pelle de bois plantée dedans."""
    k = 28; o = [g.a.uniform(0, TOUR) for _ in range(4)]
    def rang(z, q, e=0.): return [P(x + (q * (1 + .035 * math.sin(3 * b + o[0] + 4 * z) + .028 * math.sin(7 * b + o[1] - 9 * z) + e * math.sin(11 * b + o[2]))) * math.cos(b), f + q * (1 + .035 * math.sin(4 * b + o[3] + 5 * z) + e * math.sin(11 * b + o[2])) * math.sin(b), z) for b in (TOUR * j / k for j in range(k))]
    corps = [(0, .82), (.015, .95), (h * .16, 1.04), (h * .38, 1.06), (h * .6, 1.0), (h * .78, .95), (h * .88, .93), (h * .93, 1.03), (h * .885, 1.13), (h * .84, 1.16), (h * .83, 1.1), (h * .9, 1.02), (h, 1.02), (h * 1.005, .95), (h * .95, .9), (h * .8, .88)]
    geometrie.coque(g.m["jute"], [rang(z, r * q, .02 if z > h * .8 else .008) for z, q in corps], "jute")
    geometrie.coque(g.m[dedans], [rang(h * .86, r * .9), rang(h * .955, r * .88), rang(h * 1.0, r * .62), rang(h * 1.03, r * .3), rang(h * 1.035, r * .06)], dedans)
    for i in range(46):
        b, d = g.a.uniform(0, TOUR), r * .8 * math.sqrt(g.a.uniform(0, 1)); q = (x + d * math.cos(b), f + d * math.sin(b), h * (1.045 - .08 * (d / r) ** 2)); e = g.a.uniform(0, TOUR)
        g.fus(dedans, [(q[0] - .008 * math.cos(e), q[1] - .008 * math.sin(e), q[2]), q, (q[0] + .008 * math.cos(e), q[1] + .008 * math.sin(e), q[2] + .003)], [(.001, .001), (.004, .004), (.001, .001)], 5)
    m = lambda s: (x + .05 * s, f - .03 * s, h * 1.0 + .17 * s); g.fil("bois", m(.15), m(1), .012, 7); g.fus("bois", [m(-.35), m(-.1), m(.2)], [(.03, .006), (.042, .01), (.014, .012)], 8)


def grains(g, x, f, r, n, mat="ble"):
    """Du grain renversé au sol."""
    for _ in range(n):
        b, d, e = g.a.uniform(0, TOUR), r * g.a.uniform(0, 1), g.a.uniform(0, TOUR); q = (x + d * math.cos(b), f + d * math.sin(b), .004)
        g.fus(mat, [(q[0] - .008 * math.cos(e), q[1] - .008 * math.sin(e), .003), q, (q[0] + .008 * math.cos(e), q[1] + .008 * math.sin(e), .003)], [(.001, .001), (.004, .003), (.001, .001)], 4)


def sacs_de_grain(g):
    """Deux sacs de grain couchés l'un sur l'autre, un troisième debout, ouvert, sa pelle dedans."""
    sac_plein(g, (-.17, -.08, 0), .08, .62, .42, .23); sac_plein(g, (-.18, -.1, .185), -.16, .6, .4, .22)
    sac_ouvert(g, .29, .1, .155, .5, 3); grains(g, .1, .24, .1, 26)


def pile_de_sacs(g):
    """Six sacs empilés à joints croisés, le dernier de guingois, et un septième debout contre la pile."""
    sac_plein(g, (-.42, -.02, 0), .04 + math.pi / 2, .84, .52, .27); sac_plein(g, (.1, 0, 0), math.pi / 2 - .05, .86, .52, .27)
    sac_plein(g, (-.17, -.23, .235), .05, .96, .44, .26); sac_plein(g, (-.15, .2, .235), -.06, .94, .44, .26)
    sac_plein(g, (-.36, -.01, .46), math.pi / 2 + .1, .8, .5, .25); sac_plein(g, (.12, .0, .46), math.pi / 2 - .22, .78, .48, .25)
    sac_plein(g, (-.1, -.02, .67), .3, .86, .44, .25); sac_ouvert(g, .64, .16, .19, .56, 8); grains(g, .5, .38, .09, 22)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
