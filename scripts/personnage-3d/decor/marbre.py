"""La statuaire et l'architecture de marbre des décors, par les gestes de `gestes.py` : une femme voilée et drapée, une colombe, un piédestal,
une colonne cannelée."""
import math

import geometrie
from gestes import P

TOUR = 2 * math.pi


def drapee(g, mat, x, f, z, h, plis=9, bras=True, k=1., colombe=True):
    """Une femme voilée et drapée, haute de `h`, les mains jointes, vides ou au creux d'une `colombe` ; son visage vers le front, penché."""
    n = 54; anneaux = []
    corps = [(0, .165, .15, .16, 0), (.02, .17, .155, .17, 0), (.12, .148, .132, .15, .002), (.3, .125, .112, .12, .004), (.45, .118, .104, .1, .006), (.56, .112, .094, .07, .006), (.63, .098, .08, .05, .004), (.7, .112, .082, .045, .004), (.77, .124, .08, .04, .002), (.82, .108, .07, .03, 0), (.845, .06, .054, .02, 0), (.86, .038, .038, 0, .004)]
    for v, rx, rf, creux, df in corps:
        A = []
        for j in range(n):
            t = TOUR * j / n; c = 1 + creux * (.55 * math.cos(plis * t + 2.2 * math.sin(3 * v)) + .3 * math.cos((plis + 5) * t + 4 * v) + .15 * math.cos((plis * 2 + 3) * t))
            A.append(P(x + h * k * rx * c * math.cos(t), f + h * (rf * c * math.sin(t) + df), z + h * v))
        anneaux.append(A)
    geometrie.coque(g.m[mat], anneaux, mat)
    # le voile : ouvert sur le visage, il tombe dans le dos et sur les épaules
    voile = []
    for v, rx, rf, df in ((1.0, .012, .012, -.012), (.985, .042, .045, -.01), (.955, .06, .064, -.008), (.915, .066, .068, -.01), (.875, .066, .064, -.016), (.835, .092, .07, -.02), (.79, .132, .082, -.018), (.7, .14, .092, -.022), (.58, .138, .1, -.024), (.46, .146, .11, -.026), (.4, .15, .114, -.026)):
        rang = []
        for j in range(25):
            t = math.pi * (-.06 + 1.12 * j / 24) + math.pi; o = 1 + (.05 if v < .8 else .015) * math.cos(j * 1.57)
            if .86 < v < .97: t = math.pi * (-.19 + 1.38 * j / 24) + math.pi
            rang.append((x + h * rx * o * math.cos(t), f + h * (rf * o * math.sin(t) + df), z + h * v))
        voile.append(rang)
    g.nappe(mat, voile, (0, h * .012, -h * .002))
    # la tête penchée
    tete = lambda u, w, v: (x + h * u, f + h * (.016 + w - .12 * (.93 - v)), z + h * v)
    A = []
    for v, rx, rf in ((.862, .02, .022), (.872, .034, .036), (.888, .043, .044), (.91, .049, .05), (.935, .049, .05), (.955, .042, .044), (.972, .028, .03), (.98, .01, .012)):
        A.append([P(*tete(rx * math.cos(TOUR * j / 18), rf * math.sin(TOUR * j / 18) * (1.02 if math.sin(TOUR * j / 18) > 0 else .9), v)) for j in range(18)])
    geometrie.coque(g.m[mat], A, mat)
    g.fus(mat, [tete(0, .046, .934), tete(0, .056, .92), tete(0, .061, .908), tete(0, .048, .904)], [(h * .005, h * .006), (h * .006, h * .006), (h * .0085, h * .006), (h * .005, h * .003)], 7)
    for s in (-1, 1):
        g.fus(mat, [tete(s * .008, .048, .934), tete(s * .022, .049, .938), tete(s * .036, .036, .932)], [(h * .004, h * .0035), (h * .004, h * .004), (h * .002, h * .002)], 5)
        g.fus(mat, [tete(s * .011, .045, .922), tete(s * .022, .046, .9205), tete(s * .032, .038, .922)], [(h * .002,) * 2, (h * .005, h * .0045), (h * .002,) * 2], 6)
    g.fus(mat, [tete(-.013, .046, .893), tete(0, .053, .892), tete(.013, .046, .893)], [(h * .002, h * .003), (h * .0045, h * .0055), (h * .002, h * .003)], 6)
    if not bras: return
    for s in (-1, 1):  # les bras repliés, leurs larges manches
        q = lambda u, w, v: (x + s * h * u, f + h * w, z + h * v)
        g.fus(mat, [q(.112, -.005, .795), q(.142, .02, .7), q(.146, .05, .615), q(.115, .1, .6), q(.07, .135, .625)], [(h * .038, h * .036), (h * .041, h * .038), (h * .046, h * .046), (h * .05, h * .058), (h * .034, h * .05)], 12)
        g.fus(mat, [q(.125, .085, .585), q(.12, .09, .52), q(.112, .08, .46)], [(h * .034, h * .04), (h * .028, h * .034), (h * .006, h * .012)], 9)
        g.fus(mat, [q(.075, .13, .632), q(.045, .15, .64), q(.012, .162, .638)], [(h * .017, h * .015), (h * .021, h * .012), (h * .012, h * .007)], 8)
    if colombe: colombe_de_marbre(g, mat, x, f + h * .16, z + h * .668, h * .055)


def colombe_de_marbre(g, mat, x, f, z, k, ouvertes=0.):
    """Une colombe posée, ou les ailes `ouvertes` face au regard, de demi-longueur `k`."""
    if ouvertes:
        g.fus(mat, [(x, f + .1 * k, z - .75 * k), (x, f + .22 * k, z - .3 * k), (x, f + .3 * k, z + .1 * k), (x, f + .3 * k, z + .42 * k)], [(.12 * k, .08 * k), (.27 * k, .24 * k), (.24 * k, .24 * k), (.12 * k, .14 * k)], 10)
        g.fus(mat, [(x, f + .3 * k, z + .38 * k), (x + .02 * k, f + .36 * k, z + .56 * k), (x + .08 * k, f + .36 * k, z + .68 * k)], [(.12 * k, .13 * k), (.135 * k, .14 * k), (.05 * k, .06 * k)], 9); g.fus(mat, [(x + .08 * k, f + .37 * k, z + .64 * k), (x + .26 * k, f + .39 * k, z + .58 * k)], [(.045 * k,) * 2, (.008 * k,) * 2], 5)
        for j in range(5): g.fus(mat, [(x + (j - 2) * .06 * k, f + .1 * k, z - .62 * k), (x + (j - 2) * .15 * k, f + .08 * k, z - 1.05 * k)], [(.06 * k, .03 * k), (.08 * k, .02 * k)], 6)
        for s in (-1, 1):
            g.fus(mat, [(x + s * .16 * k, f + .2 * k, z + .12 * k), (x + s * .6 * k, f + .24 * k, z + .42 * k), (x + s * 1.2 * k * ouvertes, f + .2 * k, z + .52 * k)], [(.14 * k, .12 * k), (.13 * k, .11 * k), (.06 * k, .06 * k)], 7)
            for j in range(11):
                t = j / 10; r = (.22 + 1.0 * t) * k * ouvertes; l = (.42 + .34 * math.sin(math.pi * min(1, t * 1.15) * .62)) * k; a = .12 + .75 * t ** 1.6
                p0 = (x + s * r, f + .16 * k, z + (.2 + .32 * min(1, t * 1.7)) * k); g.fus(mat, [p0, (p0[0] + s * l * .5 * math.sin(a), f + .13 * k + .006 * j * k, p0[2] - l * .5 * math.cos(a)), (p0[0] + s * l * math.sin(a), f + .08 * k + .006 * j * k, p0[2] - l * math.cos(a))], [(.06 * k, .035 * k), (.085 * k, .035 * k), (.03 * k, .015 * k)], 6)
        return
    g.fus(mat, [(x - 1.1 * k, f, z - .1 * k), (x - .5 * k, f, z), (x, f, z + .08 * k), (x + .45 * k, f, z + .3 * k), (x + .6 * k, f, z + .55 * k)], [(.12 * k, .05 * k), (.26 * k, .22 * k), (.36 * k, .36 * k), (.24 * k, .26 * k), (.15 * k, .16 * k)], 9)
    g.t(mat, x + .64 * k, f, z + .62 * k, [(-.16 * k, .06 * k), (-.06 * k, .17 * k), (.08 * k, .17 * k), (.17 * k, .06 * k)], 9); g.fus(mat, [(x + .76 * k, f, z + .64 * k), (x + 1.0 * k, f, z + .58 * k)], [(.05 * k,) * 2, (.01 * k,) * 2], 5)
    for s in (-1, 1): g.fus(mat, [(x + .3 * k, f + s * .3 * k, z + .22 * k), (x - .3 * k, f + s * .36 * k, z + .12 * k), (x - 1.0 * k, f + s * .16 * k, z + .02 * k)], [(.08 * k, .16 * k), (.07 * k, .2 * k), (.03 * k, .05 * k)], 7)


def piedestal(g, x, f, z, l, h, mat="pierre", dessus="farine"):
    """Un dé mouluré de largeur `l`, haut de `h`."""
    for z0, dz, k in ((0, .16, 1.), (.16, .06, .94), (.22, .5, .82), (.72, .08, .9), (.8, .2, 1.)):
        g.b(dessus if k == 1. else mat, x, f, z + z0 * h, l * k, l * k, dz * h, .008)


def colonne(g, x, f, z, h, r, mat="farine"):
    """Une colonne cannelée, sa base et son chapiteau à volutes."""
    g.b(mat, x, f, z, 2.7 * r, 2.7 * r, .35 * r, .004); g.t(mat, x, f, z + .35 * r, [(0, 1.32 * r), (.14 * r, 1.38 * r), (.28 * r, 1.3 * r), (.36 * r, 1.1 * r), (.5 * r, 1.2 * r), (.62 * r, 1.12 * r), (.7 * r, 1.0 * r)], 24)
    n = 48; b, t = z + 1.0 * r, z + h - 1.75 * r; A = []
    for u in (0, .33, .7, 1):
        q = r * (1 - .14 * u ** 1.6); A.append([P(x + q * (1 - .075 * (j % 4 in (1, 2, 3)) * (1.35 if j % 4 == 2 else .8)) * math.cos(TOUR * j / n), f + q * (1 - .075 * (j % 4 in (1, 2, 3)) * (1.35 if j % 4 == 2 else .8)) * math.sin(TOUR * j / n), b + (t - b) * u) for j in range(n)])
    geometrie.coque(g.m[mat], A, mat)
    g.t(mat, x, f, t - .02 * r, [(0, .9 * r), (.1 * r, 1.02 * r), (.2 * r, .9 * r), (.7 * r, .95 * r), (1.15 * r, 1.25 * r)], 24)
    for s in (-1, 1):
        for d in (-1, 1): g.t(mat, x + s * 1.12 * r, f + d * .72 * r, t + 1.0 * r, [(-.3 * r, .28 * r), (-.24 * r, .4 * r), (.24 * r, .4 * r), (.3 * r, .28 * r)], 14, "f")
        for d in range(3): g.fus(mat, [(x + (d - 1) * .55 * r, f + s * .88 * r, t + .15 * r), (x + (d - 1) * .6 * r, f + s * 1.05 * r, t + .6 * r), (x + (d - 1) * .62 * r, f + s * 1.24 * r, t + .72 * r)], [(.22 * r, .08 * r), (.24 * r, .08 * r), (.08 * r, .06 * r)], 6)
    g.b(mat, x, f, t + 1.32 * r, 2.75 * r, 2.5 * r, .43 * r, .006)
