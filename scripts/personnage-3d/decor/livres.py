"""Les livres et les rouleaux des décors, par les gestes de `gestes.py`."""
import math


def livre(g, mat, x, f, z, l, p, e, a=0):
    """Un livre fermé, posé à plat."""
    c, s = math.cos(a), math.sin(a)
    q = lambda u, v, h: (x + u * c - v * s, f + u * s + v * c, h)
    for z0, h in ((z, .005), (z + e - .005, .005)):
        g.plaque(mat, [q(-l / 2, -p / 2, z0), q(l / 2, -p / 2, z0), q(l / 2, p / 2, z0), q(-l / 2, p / 2, z0)], (0, 0, 1), h, .001)
    g.plaque("papier", [q(-l / 2 + .006, -p / 2 + .006, z + .005), q(l / 2 - .006, -p / 2 + .006, z + .005), q(l / 2 - .006, p / 2 - .006, z + .005), q(-l / 2 + .006, p / 2 - .006, z + .005)], (0, 0, 1), e - .01, .001)
    g.plaque(mat, [q(-l / 2, -p / 2, z), q(-l / 2 + .007, -p / 2, z), q(-l / 2 + .007, p / 2, z), q(-l / 2, p / 2, z)], (0, 0, 1), e, .001)


def livre_ouvert(g, x, f, z, l, p, lignes=8, mat="cuir"):
    """Un registre ouvert, ses deux pages bombées et leurs lignes."""
    g.b(mat, x, f, z, 2 * l + .02, p + .02, .012, .002)
    for s in (-1, 1):
        page = lambda u: z + .014 + .03 * math.sin(math.pi * min(1, u * 1.1)) ** .6
        g.nappe("papier", [[(x + s * (.004 + l * u), v, page(u)) for u in (0, .15, .4, .7, 1)] for v in (f - p / 2, f + p / 2)], (0, 0, .008))
        for k in range(lignes):
            v = f - p * .4 + p * .8 * k / (lignes - 1)
            g.tube("noir", [(x + s * (.004 + l * u), v, page(u) + .009) for u in (.18, .4, .7, .88)], .0016, 3)


def rouleau(g, x, f, z, l, r, a=0., sceau=None):
    """Un parchemin roulé, posé à plat, son lien et son `sceau`."""
    c, s = math.cos(a) * l / 2, math.sin(a) * l / 2; g.fus("papier", [(x - c, f - s, z + r), (x + c, f + s, z + r)], [(r, r)] * 2, 9)
    g.fus("papier", [(x - c * 1.03, f - s * 1.03, z + r), (x + c * 1.03, f + s * 1.03, z + r)], [(r * .55, r * .55)] * 2, 7)
    g.fus("rouge", [(x - c * .06, f - s * .06, z + r), (x + c * .06, f + s * .06, z + r)], [(r * 1.07, r * 1.07)] * 2, 9)
    if sceau: g.t(sceau, x, f, z + r * 2.0, [(0, r * .55), (r * .25, r * .6), (r * .35, r * .3)], 9)


def rangee(g, x0, x1, dos, z, h, mats="cuir rouge bleu brun ecru"):
    """Une rangée de livres debout de `x0` à `x1`, leurs dos à `dos`, sous une tablette à `h` du pied."""
    noms, x, k = mats.split(), x0, 0
    while x < x1 - .02:
        e = g.a.uniform(.026, .06); e = min(e, x1 - x); hl, p = h * g.a.uniform(.68, .94), g.a.uniform(.15, .2); mat = noms[int(g.a.uniform(0, len(noms) - 1e-6))]
        if g.a.uniform(0, 1) < .07: x += e * 1.6; continue
        g.b(mat, x + e / 2, dos - p / 2, z, e - .003, p, hl, .004)
        for q in (.18, .8): g.b("or", x + e / 2, dos, z + hl * q, e - .008, .004, .008)
        x += e; k += 1
