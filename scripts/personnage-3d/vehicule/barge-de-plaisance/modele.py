"""La barge de plaisance (#7949) : un seul nœud `coque`, sans skin ni armature, la proue vers -y, z = 0 la flottaison, par les gestes de
`decor/gestes.py`."""
import math

import bpy

import habillage
import roulant  # noqa: F401
import geometrie
from gestes import Gestes
from maille import Maille, monter

TOUR = 2 * math.pi


def barge(g):
    """La coque peinte à rinceaux d'or, la proue en col de cygne, le dais de velours frangé, les bancs, le fanal et l'aviron de queue."""
    n = 18; f_ = lambda t: -3.0 + 6.0 * t
    demi = lambda t: .98 * math.sin(math.pi * min(1, max(0, .06 + .9 * t)) ** .85) ** .62
    bord = lambda t: .86 + .55 * abs(2 * t - 1) ** 3; quille = lambda t: .1 + .5 * abs(2 * t - 1) ** 4
    section = lambda t: [(demi(t) * u, f_(t), quille(t) + (bord(t) - quille(t)) * v) for u, v in ((-1, 1), (-.97, .62), (-.8, .26), (-.42, .04), (0, 0), (.42, .04), (.8, .26), (.97, .62), (1, 1))]
    g.nappe("coque", [section(i / n) for i in range(n + 1)], (0, 0, .03))
    g.nappe("bois", [[(demi(i / 12) * u, f_(i / 12), max(.34, quille(i / 12) + .12)) for u in (-.78, -.26, .26, .78)] for i in range(1, 12)], (0, 0, .025))
    for s in (-1, 1):
        for h, r in ((1, .035), (.66, .016), (.34, .012)): g.fus("or", [(s * demi(i / n) * (1 if h == 1 else .985 if h > .5 else .87) + s * .008, f_(i / n), quille(i / n) + (bord(i / n) - quille(i / n)) * h) for i in range(n + 1)], [(r, r)] * (n + 1), 6)
        for j in range(8):
            t = .16 + .68 * (j + .5) / 8; x, z = s * (demi(t) + .012), quille(t) + (bord(t) - quille(t)) * .82
            pts = [(x, f_(t) + .15 * (1 - .8 * i / 10) * math.cos(TOUR * 1.3 * i / 10) * (1 if j % 2 else -1), z + .075 * (1 - .8 * i / 10) * math.sin(TOUR * 1.3 * i / 10)) for i in range(11)]; g.tube("or", pts, .011, 5)
    # le col de cygne de la proue, la poupe et son fanal, l'aviron
    q = lambda f, z: (0, f, z)
    g.fus("or", [q(2.86, .8), q(3.02, 1.15), q(3.02, 1.5), q(2.86, 1.82), q(2.86, 2.08), q(3.02, 2.18), q(3.12, 2.1)], [(.13, .13), (.12, .13), (.09, .1), (.075, .08), (.075, .075), (.085, .08), (.05, .05)], 11); g.fus("coque", [q(3.1, 2.12), q(3.2, 2.05), q(3.24, 2.0)], [(.045, .035), (.03, .018), (.004, .004)], 8)
    for s in (-1, 1):
        for k in range(4): g.fus("or", [(s * .1, 2.86 - .1 * k, 1.0 + .09 * k), (s * (.2 + .05 * k), 2.6 - .16 * k, 1.16 + .1 * k), (s * (.24 + .06 * k), 2.36 - .2 * k, 1.12 + .1 * k)], [(.05, .03), (.06, .02), (.005, .005)], 6)
    g.fus("or", [q(-2.9, .95), q(-3.04, 1.35), q(-2.95, 1.7), q(-3.05, 1.9)], [(.1, .1), (.08, .09), (.05, .06), (.03, .03)], 9); g.t("fer", 0, -2.98, 1.92, [(0, .06), (.03, .07), (.2, .08), (.25, .09), (.32, .02)], 6)
    g.fus("bois", [(.5, -2.4, 1.15), (.9, -3.0, .5), (1.02, -3.15, .3)], [(.022, .022), (.022, .022), (.05, .016)], 7)
    # le dais : six colonnettes torses, le velours bombé, ses lambrequins à glands
    D, L, h = .74, 1.35, 2.12
    for s in (-1, 1):
        for f in (-L - .25, -.25, L - .25): g.fus("or", [(s * D + .012 * math.cos(2.2 * i), f + .012 * math.sin(2.2 * i), .8 + (h - .8) * i / 14) for i in range(15)], [(.028, .028)] * 15, 6); g.t("or", s * D, f, h, [(-.02, .05), (.03, .035)], 9)
    r = lambda u, t: h + .06 + .2 * math.cos(u * math.pi / 2) + .015 * math.sin(t * 9 * math.pi)
    g.nappe("velours", [[((D + .1) * u, -.25 + (L + .12) * (2 * t - 1), r(u, t)) for u in (-1, -.75, -.5, -.25, 0, .25, .5, .75, 1)] for t in (i / 18 for i in range(19))], (0, 0, .02))
    for s in (-1, 1):
        N = 24; bas = lambda i: h - .13 - .06 * abs(math.sin(i * math.pi / 3)); g.nappe("velours", [[(s * (D + .1), -.25 + (L + .12) * (2 * i / N - 1), z) for z in (h + .07, bas(i))] for i in range(N + 1)], (s * .014, 0, 0))
        for i in range(N + 1): g.t("or", s * (D + .11), -.25 + (L + .12) * (2 * i / N - 1), bas(i) - .045, [(0, .012), (.05, .007)], 5)
        M = 14; g.nappe("velours", [[((D + .1) * (2 * i / M - 1), -.25 + s * (L + .12), z) for z in (h + .06 + .2 * math.cos((2 * i / M - 1) * math.pi / 2), h - .13 - .06 * abs(math.sin(i * math.pi / 3.5)))] for i in range(M + 1)], (0, s * .014, 0))
        # les bancs et leurs coussins
        g.b("noyer", s * .56, -.25, .36, .32, 2.4, .3, .012); g.b("velours", s * .56, -.25, .66, .34, 2.4, .08, .03)
    g.tore("corde", "z", .0, 2.0, .6, .18, .025, (18, 6)); g.tore("corde", "z", .02, 2.0, .645, .16, .025, (18, 6))


def construire(D, materiaux):
    coque = Maille(list(habillage.materiaux(materiaux).values()))
    barge(Gestes(D, {nom: coque for nom in materiaux}, None))
    coque.v = [(x, y, z - D["TIRANT"]) for x, y, z in coque.v]
    monter({"coque": (coque, None)}, D["ANGLE_LISSE"])
    for o in list(bpy.data.objects): geometrie.coques_vers_le_dehors(o)
    return {}


def elements(D):
    yield {"glb": "barge-de-plaisance", "cles": [("vehicule", {"definition": "barge-de-plaisance"})], "materiaux": D["MATERIAUX"], "blasons": (),
           "construire": lambda: construire(D, D["MATERIAUX"])}
