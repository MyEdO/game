"""La taille naine des décors : blocs, losanges, runes, chopes et têtes d'ancêtres."""
import json
import math
from pathlib import Path

from gestes import P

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
    for s in (-1, 1):
        for q in FACETTES: g.m[mat].ajouter([tuple(P(*lieu(s * u * w / 2, v * h / 2, a * saillie))) for u, v, a in q], [list(range(len(q)))[::s]], mat)
