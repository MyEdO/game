"""La taille naine des décors : blocs, losanges, frises, runes, montants, chopes, bûches, bustes et têtes d'ancêtres."""
import json
import math
from pathlib import Path

from gestes import P, adossee

FACETTES = [q["points"] for q in json.loads((Path(__file__).resolve().parents[3] / "src/noyau/monde/bati/visageDAncetre.json").read_text(encoding="utf-8"))["facettes"]]

BRASSEUR = ((-.55, .8, -.55, -.8), (.55, .8, .55, -.8), (-.55, .1, 0, .65), (0, .65, .55, .1), (-.55, -.35, .55, -.35))
CIME = ((-.8, -.6, 0, .8), (0, .8, .8, -.6), (-.35, -.6, 0, .05), (0, .05, .35, -.6))
VIEILLE = ((0, .85, 0, -.85), (0, .5, .6, 0), (.6, 0, 0, -.5), (0, .5, -.6, 0), (-.6, 0, 0, -.5))
CRANE = ((-.6, .8, .6, -.8), (.6, .8, -.6, -.8), (-.6, .8, .6, .8), (0, 0, 0, -.8))


def losange(g, mat, x, f, z, a, b, l=.05, e=.03):
    """Un losange en relief, son cadre de quatre baguettes larges de `l`, face au regard."""
    c = [(0, b), (a, 0), (0, -b), (-a, 0)]; k = 1 - l / min(a, b)
    for (u, v), (U, V) in zip(c, c[1:] + c[:1]):
        g.plaque(mat, [(x + u, f, z + v), (x + U, f, z + V), (x + U * k, f, z + V * k), (x + u * k, f, z + v * k)], (0, 1, 0), e, .003)


def rune(g, mat, x, f, z, k, forme, e=.025):
    """Une rune de barres droites, `forme` une suite de traits (u, v, U, V) dans le carré de demi-côté `k`."""
    for u, v, U, V in forme:
        dx, dz = U - u, V - v; h = math.hypot(dx, dz); nx, nz = -dz / h * .1, dx / h * .1
        g.plaque(mat, [(x + k * (u + s * nx), f, z + k * (v + s * nz)) for u, v, s in ((u, v, -1), (U, V, -1), (U, V, 1), (u, v, 1))], (0, 1, 0), e, .002)


def bloc(g, mat, x, f, z, lx, lf, lz, ch=.02):
    """Une pierre de taille, ses arêtes abattues, à peine de travers."""
    g.b(mat, x, f, z, lx - g.a.uniform(.004, .01), lf - g.a.uniform(.002, .008), lz - .006, ch)


def chope(g, x, f, z, k=1., mat="argent"):
    g.t(mat, x, f, z, [(0, .046 * k), (.01, .048 * k), (.018, .042 * k), (.11 * k, .037 * k), (.12 * k, .041 * k), (.122 * k, .034 * k), (.06 * k, .033 * k)], 18)
    g.tube(mat, [(x + .036 * k, f, z + .1 * k), (x + .062 * k, f, z + .104 * k), (x + .08 * k, f, z + .092 * k), (x + .086 * k, f, z + .07 * k), (x + .08 * k, f, z + .046 * k), (x + .062 * k, f, z + .032 * k), (x + .04 * k, f, z + .032 * k)], .0065 * k, 7)


def buche(g, p, q, r):
    """Une bûche mangée par le feu : son écorce noire et bosselée, ses fentes où couve la braise."""
    n = 5; au = lambda t: [a + (b - a) * t for a, b in zip(p, q)]; long = math.dist(p, q)
    g.fus("brule", [tuple(c + g.a.uniform(-.012, .012) for c in au(i / (n - 1))) for i in range(n)], [(r * g.a.uniform(.85, 1.12),) * 2 for _ in range(n)], 8)
    dx, dy = (q[0] - p[0]) / long, (q[1] - p[1]) / long
    for _ in range(9):
        t, c, l = g.a.uniform(.12, .85), g.a.uniform(-2.6, 2.6), g.a.uniform(.05, .12); x, y, z = au(t)
        u = (x - dy * r * .97 * math.sin(c), y + dx * r * .97 * math.sin(c), z + r * .97 * math.cos(c)); g.fus("braise", [(u[0] - dx * l, u[1] - dy * l, u[2]), u, (u[0] + dx * l, u[1] + dy * l, u[2])], [(.003, .003), (.013, .009), (.003, .003)], 5)


def tete_taillee(g, mat, w, h, saillie, lieu):
    """La tête d'ancêtre à grands plans du bâti (`visageDAncetre.json`), large de `w` et haute de `h` : ses deux demi-faces de part et d'autre du nez, `lieu(u, v, a)` le point d'un
    écart `u` à son axe, d'une hauteur `v` sur son milieu et d'une avance `a` sur son mur."""
    point = lambda u, v, a: P(*lieu(u * w / 2, v * h / 2, a * saillie))
    faces = [[(s * u + 0.0, v, a) for u, v, a in q][::s] for s in (-1, 1) for q in FACETTES]
    adossee(g.m[mat], mat, faces, lambda q: point(*q), lambda q: point(q[0], q[1], 0))


def frise(g, mat, x0, x1, f, z, b, n, e=.014):
    """Une frise de losanges serrés entre deux filets."""
    l = (x1 - x0) / n
    for k in range(n): losange(g, mat, x0 + l * (k + .5), f, z, l * .46, b, .016, e)
    for s in (-1, 1): g.b(mat, (x0 + x1) / 2, f + e / 2, z + s * (b + .014) - .006, x1 - x0, e, .012, .002)


def montant(g, x, f, h, c, mat="brun"):
    """Un montant carré, son collier de fer et sa tête à quatre pans dorée."""
    g.b(mat, x, f, 0, c, c, h - .09, .01); g.b("fer", x, f, h - .16, c + .014, c + .014, .035, .004)
    g.b(mat, x, f, h - .1, c + .03, c + .03, .03, .006); g.t("or", x, f, h - .07, [(0, c * .42), (.02, c * .5), (.045, c * .34), (.07, .004)], 4)


def ancetre(g, x, f, z, k, mat="sable"):
    """Un ancêtre en buste, haut de `k` : son casque rond, son nez, ses moustaches et sa barbe à tresses cerclées."""
    p = lambda u, v, w: (x + k * u, f + k * v, z + k * w); r = lambda *c: [(k * a, k * b) for a, b in c]
    g.fus(mat, [p(0, 0, 0), p(0, 0, .3), p(0, 0, .5), p(0, 0, .6)], r((.24, .4), (.25, .42), (.2, .33), (.12, .16)), 16)
    for s in (-1, 1): g.fus(mat, [p(s * .24, 0, .5), p(s * .38, .02, .42), p(s * .42, .06, .22), p(s * .3, .2, .14)], r((.13, .13), (.14, .15), (.1, .1), (.07, .07)), 10)
    g.fus(mat, [p(0, .02, .55), p(0, .03, .66), p(0, .02, .78), p(0, 0, .86)], r((.16, .17), (.19, .2), (.185, .195), (.17, .18)), 16)
    g.t(mat, x, f, z + .8 * k, [(0, .215 * k), (.01 * k, .23 * k), (.07 * k, .23 * k), (.08 * k, .21 * k), (.17 * k, .15 * k), (.2 * k, .05 * k)], 20); g.tore("or", "z", x, f, z + .84 * k, .232 * k, .012 * k, (22, 5))
    g.b(mat, x, f + .22 * k, z + .68 * k, .055 * k, .04 * k, .2 * k, .006 * k); g.fus(mat, [p(0, .19, .76), p(0, .25, .69), p(0, .25, .65), p(0, .19, .62)], r((.02, .02), (.04, .035), (.045, .03), (.02, .015)), 9)
    for s in (-1, 1):
        g.fus(mat, [p(s * .03, .2, .755), p(s * .1, .2, .775), p(s * .17, .13, .75)], r((.018, .02), (.026, .024), (.012, .012)), 7)
        g.fus(mat, [p(s * .02, .235, .605), p(s * .1, .24, .58), p(s * .17, .2, .48), p(s * .2, .2, .38)], r((.03, .03), (.045, .04), (.034, .034), (.008, .008)), 8)
    g.fus(mat, [p(0, .12, .6), p(0, .17, .48), p(0, .19, .32), p(0, .2, .2)], r((.08, .17), (.08, .19), (.065, .15), (.04, .07)), 14)
    for c in range(-2, 3):
        bas = .02 + .06 * abs(c); n = 6; t = [p(.075 * c * (1 - .2 * i / n), .255 - .02 * abs(c), .46 - (.46 - bas) * i / n) for i in range(n + 1)]
        g.fus(mat, t, r(*[((.042 if i % 2 else .033) * (1 - .5 * i / n),) * 2 for i in range(n + 1)]), 8)
        for i in (2, 4): g.tore("or", "z", *t[i], .034 * k, .008 * k, (12, 5))
