"""La Guilde des Charpentiers (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, planches, plateau

TOUR = 2 * math.pi
FACE = (0, 1, 0)


# le ciseau du sculpteur
def feuille_de_chene(g, mat, x, f, z, a, l, bombe=0.0, e=.014, nervure=None):
    """Une feuille de chêne sculptée à plat, de longueur `l`, son pétiole en (`x`, `f`, `z`), tournée de `a` depuis le haut ; son bout se relève de `bombe`."""
    c, s = math.cos(a), math.sin(a); q = lambda u, v, w=0.0: (x + v * s + u * c, f + bombe * (v / l) ** 2 + w, z + v * c - u * s)
    bord = []
    for k in range(17):
        t = k / 16; w = l * .27 * math.sin(math.pi * min(1, .1 + t * .93)) ** .7 * (.7 + .3 * math.cos(TOUR * 3.5 * t + math.pi)); bord.append((max(w, l * .012), l * (.1 + .9 * t)))
    for cote in (-1, 1):  # deux moitiés pliées sur la nervure
        rangs = [[q(0, v, e) for _, v in bord], [q(cote * w * .55, v, e * .8 + l * .03) for w, v in bord], [q(cote * w, v, e * .3) for w, v in bord]]
        g.nappe(mat, rangs, (0, -e, 0))
    g.fus(nervure or mat, [q(0, 0), q(0, l * .5, e), q(0, l * .97, e * .8)], [(l * .026, e * 1.1), (l * .02, e * 1.1), (l * .005, e * .5)], 5)


def rameau(g, mat, pts, r, feuilles, l, matf=None, bombe=.05):
    """Une branche souple le long de `pts`, ses feuilles alternées et ses glands."""
    n = len(pts); g.fus(mat, pts, [(r * (1 - .72 * k / (n - 1)),) * 2 for k in range(n)], 7)
    for k in range(feuilles):
        t = (k + .8) / feuilles * (n - 1); i = min(n - 2, int(t)); u = t - i; p, q = pts[i], pts[i + 1]; c = [a + (b - a) * u for a, b in zip(p, q)]; d = math.atan2(q[0] - p[0], q[2] - p[2])
        feuille_de_chene(g, matf or mat, c[0], c[1] + r * .4, c[2], d + (.95 if k % 2 else -.95) * (.75 if k == feuilles - 1 else 1), l * (.8 + .25 * math.sin(k * 2.3)), bombe, nervure=mat)
        if k % 3 == 1:
            gland(g, matf or mat, c[0] + .3 * l * math.sin(d - .2), c[1] + r + .012, c[2] + .3 * l * math.cos(d - .2), l * .11)


def gland(g, mat, x, f, z, r):
    g.t(mat, x, f, z, [(-r * 2.2, r * .15), (-r * 1.9, r * .55), (-r * .6, r * .85), (0, r * .8)], 8); g.t(mat, x, f, z, [(-r * .2, r * .95), (r * .3, r * 1.05), (r * .7, r * .6), (r * .85, r * .2)], 8)


def volute(g, mat, x, f, z, r, sens, r0, tours=1.4, depart=0.0):
    """Une tige qui s'enroule sur elle-même."""
    n = 16; pts = []
    for k in range(n + 1):
        t = k / n; a = depart + sens * tours * TOUR * t; q = r * (1 - .86 * t); pts.append((x + q * math.cos(a), f, z + q * math.sin(a)))
    g.fus(mat, pts, [(r0 * (1 - .5 * k / n),) * 2 for k in range(n + 1)], 6); g.t(mat, *pts[-1][:1], f - r0, pts[-1][2], [(0, r0 * .9), (r0 * 1.4, r0 * 1.3), (r0 * 2.1, r0 * .6)], 8, "f")
    return pts[0]


def fleuron(g, mat, x, f, z, h):
    """Le fleuron d'un gâble ou d'un montant."""
    g.t(mat, x, f, z, [(0, h * .16), (h * .1, h * .2), (h * .2, h * .1), (h * .42, h * .13), (h * .6, h * .22), (h * .74, h * .14), (h, h * .015)], 8)
    for k in range(4):
        a = TOUR * k / 4; g.fus(mat, [(x + h * .1 * math.cos(a), f + h * .1 * math.sin(a), z + h * .5), (x + h * .28 * math.cos(a), f + h * .28 * math.sin(a), z + h * .6), (x + h * .24 * math.cos(a), f + h * .24 * math.sin(a), z + h * .74)], [(h * .05,) * 2, (h * .06,) * 2, (h * .02,) * 2], 5)


def ogive(g, mat, x, f, z, l, h, r=.012, n=8):
    """Un arc brisé de largeur `l` et de flèche `h`, en moulure ronde."""
    for s in (-1, 1):
        g.fus(mat, [(x + s * l / 2 * math.cos(math.pi / 2 * k / n) ** .8, f, z + h * math.sin(math.pi / 2 * k / n)) for k in range(n + 1)], [(r, r)] * (n + 1), 6)


def charpentier(g, mat, x, f, z, h, geste, sens=1):
    """Un compagnon en demi-relief, haut de `h` : 0 il scie, 1 il lève le maillet, 2 il porte une poutre."""
    q = lambda u, v, w=0.0: (x + sens * u * h, f + w * h, z + v * h)
    for t, u in ((-1, -.1), (1, .12)):
        g.fus(mat, [q(.02 * t, .5, .05), q(u * .9, .27, .07), q(u, .03, .04)], [(h * .07, h * .06), (h * .05, h * .05), (h * .035, h * .035)], 7); g.fus(mat, [q(u - .02, .025, .05), q(u + .09, .02, .07)], [(h * .035, h * .03), (h * .025, h * .02)], 6)
    haut = .06 if geste == 0 else 0; g.fus(mat, [q(0, .4, .05), q(.02 + haut / 2, .56, .07), q(.03 + haut, .74, .07), q(.03 + haut, .82, .06)], [(h * .11, h * .07), (h * .085, h * .07), (h * .12, h * .07), (h * .05, h * .04)], 9)
    g.fus(mat, [q(.05 + haut, .81, .07), q(.06 + haut, .88, .08), q(.06 + haut, .955, .07)], [(h * .04, h * .04), (h * .062, h * .06), (h * .04, h * .04)], 8); g.fus(mat, [q(-.02 + haut, .925, .07), q(.13 + haut, .95, .08)], [(h * .05, h * .025), (h * .03, h * .02)], 7)
    bras = {0: (((.1, .72), (.24, .6), (.36, .62)), ((-.04, .72), (.1, .56), (.3, .56))), 1: (((.1, .73), (.22, .84), (.2, .99)), ((-.05, .72), (.12, .58), (.26, .56))), 2: (((.1, .72), (.2, .8), (.16, .9)), ((-.06, .72), (-.14, .82), (-.08, .92)))}[geste]
    for b in bras:
        g.fus(mat, [q(u, v, .1) for u, v in b], [(h * .042, h * .04), (h * .036, h * .034), (h * .026, h * .026)], 6)
    if geste == 0:
        g.b(mat, x + sens * .5 * h, f + .09 * h, z + .5 * h, .3 * h, .012, .07 * h); g.b(mat, x + sens * .52 * h, f + .07 * h, z + .42 * h, .42 * h, .09 * h, .07 * h)
        for u in (.38, .66):
            g.fus(mat, [q(u, .43, .07), q(u - .06, .02, .07)], [(h * .02,) * 2] * 2, 5); g.fus(mat, [q(u, .43, .07), q(u + .06, .02, .07)], [(h * .02,) * 2] * 2, 5)
    elif geste == 1:
        g.fus(mat, [q(.18, .97, .1), q(.27, 1.09, .1)], [(h * .014,) * 2] * 2, 5); g.fus(mat, [q(.2, 1.13, .1), q(.33, 1.04, .1)], [(h * .04,) * 2] * 2, 7)
        g.fus(mat, [q(.27, .56, .1), q(.36, .5, .1)], [(h * .014,) * 2, (h * .01,) * 2], 5); g.b(mat, x + sens * .44 * h, f + .06 * h, z, .13 * h, .1 * h, .52 * h)
    else:
        g.fus(mat, [q(-.42, .93, .1), q(.46, .97, .1)], [(h * .05, h * .045)] * 2, 4)


def ferme(g, mat, x, f, z, l, h, e, axe="x"):
    """Une ferme de charpente : son entrait, ses arbalétriers, son poinçon et ses contrefiches."""
    p = (lambda u, v: (x + u, f, z + v)) if axe == "x" else (lambda u, v: (x, f + u, z + v)); r = [(e, e)] * 2
    for a, b in (((-l / 2, 0), (l / 2, 0)), ((-l / 2, 0), (0, h)), ((l / 2, 0), (0, h)), ((0, -e * .6), (0, h * .98)), ((0, h * .2), (-l * .24, h * .5)), ((0, h * .2), (l * .24, h * .5))):
        g.fus(mat, [p(*a), p(*b)], r, 4)


def panneau_plisse(g, mat, x, f, z, l, h):
    """Un panneau à plis de serviette."""
    n = 5; prof = [(x - l / 2 + l * j / (4 * n), f + .012 * (1 - math.cos(TOUR * j / 4)) / 2 + .003) for j in range(4 * n + 1)]
    ligne = lambda t: [(u, v, z + h * t + (.03 * h * math.cos(TOUR * j / 4) * (1 if t > .5 else -1) if t in (0, 1) else 0)) for j, (u, v) in enumerate(prof)]
    g.nappe(mat, [ligne(t) for t in (0, .08, .92, 1)], (0, -.02, 0))


# la façade
def chene_sculpte(g):
    """Un grand chêne taillé dans son tronc, dressé contre la façade : racines, écorce, et la ramure qui s'ouvre sous l'étage."""
    h = 4.3; axe = lambda t: (.05 * math.sin(4 * t), .16 + .03 * math.sin(3 * t + 1), h * t); r = lambda t: .4 - .3 * t + .12 * t * t + .28 * math.exp(-14 * t)
    n = 12; g.fus("bois", [axe(k / n) for k in range(n + 1)], [(r(k / n) * (1 + .05 * math.sin(5 * k)), .8 * r(k / n)) for k in range(n + 1)], 16)
    for j in range(17):  # les côtes de l'écorce
        a = math.pi * (j + .5) / 17; pts = []
        for k in range(1, n + 1):
            x, f, z = axe(k / n); q = r(k / n); b = a + .16 * math.sin(3.1 * k / n * 2 + j * 1.3); pts.append((x + 1.0 * q * math.cos(b), f + .8 * q * math.sin(b), z + .05 * math.sin(j)))
        g.fus("clair", pts, [(.042 * (1 - .5 * k / n), .034 * (1 - .4 * k / n)) for k in range(1, n + 1)], 6)
    for a, l in ((.05, .3), (.7, .32), (1.4, .4), (2.1, .34), (2.75, .3), (3.1, .26)):  # les racines
        u, v = math.cos(a), math.sin(a) * .62; g.fus("clair", [(.18 * u, .16 + .14 * v, .62), (.4 * u, .14 + .34 * v, .24), ((.3 + l * .7) * u, .1 + (.24 + l * .7) * v, .07), ((.32 + l) * u, .08 + (.26 + l * .9) * v, .03)], [(.13, .1), (.12, .11), (.075, .07), (.03, .03)], 7)
    for x, f, z, q in ((.12, .42, 1.6, .09), (-.16, .37, 2.7, .07)):  # deux nœuds du bois
        g.tore("clair", "f", x, f, z, q, .035, (12, 5)); g.t("bois", x, f - .04, z, [(0, q * .9), (.03, q * .5)], 9, "f")
    branches = []
    for k, (z, l, m) in enumerate(((2.55, .42, .5), (3.15, .5, .62), (3.75, .52, .7), (4.35, .5, .72), (4.85, .4, .62))):  # étages de branches, de part et d'autre
        for s in (-1, 1):
            d = .14 * (s if k % 2 else -s); branches.append(((s * .05, .17, z + d), (s * l * .5, .24, z + d + m * .3), (s * l * .86, .2, z + d + m * .52), (s * l, .17, z + d + m)))
    branches.append(((0, .16, 4.2), (.03, .22, 4.8), (-.04, .18, 5.25), (.02, .16, 5.6)))
    for k, pts in enumerate(branches):
        rameau(g, "bois", pts, .075 + .006 * (k // 2), 6, .4, "clair", .12)


def fronton_aux_charpentiers(g):
    """Le relief au-dessus de la porte : trois niches, la ferme au milieu entre deux compagnons, sous une guirlande de feuilles de chêne."""
    l, h = 2.4, 1.24; planches(g, "bois", -l / 2, l / 2, .03, .0, h, 9, .05, .002, .002)
    for z, p, e in ((0, .2, .09), (.09, .15, .05), (h - .12, .16, .05), (h - .07, .22, .09)):
        g.b("bois", 0, p / 2, z, l + p * .5, p, e, .012)
    for x in (-1.12, -.42, .42, 1.12):
        g.b("bois", x, .09, .14, .1, .1, h - .26, .012); g.t("bois", x, .15, .14, [(0, .04), (.05, .045), (.08, .026), (.5, .024), (.78, .026), (.82, .044), (.88, .04)], 9)
    for x, q in ((-.77, .54), (0, .68), (.77, .54)):
        ogive(g, "clair", x, .09, .74, q, .3, .018)
    ferme(g, "clair", 0, .12, .5, .62, .42, .03); ferme(g, "clair", 0, .09, .2, .62, .2, .022)
    for x in (-.29, .29):
        g.b("clair", x, .1, .14, .05, .05, .38)
    charpentier(g, "clair", -.9, .06, .14, .74, 0, 1); charpentier(g, "clair", .88, .06, .14, .72, 1, -1)
    for s in (-1, 1):  # la guirlande qui court sur la corniche
        rameau(g, "bois", [(s * .02, .13, h + .05), (s * .32, .17, h + .16), (s * .66, .15, h + .06), (s * .98, .16, h + .15), (s * 1.2, .14, h + .07)], .032, 11, .24, "clair", .05)
        volute(g, "bois", s * 1.08, .15, h + .24, .12, -s, .02, 1.3, -math.pi / 2)
    fleuron(g, "clair", 0, .13, h + .06, .34)


def banniere_des_charpentiers(g):
    """La bannière noire de la guilde à sa hampe : l'équerre et le compas d'or, sa frange."""
    g.fil("bois", (-.46, .06, 1.72), (.46, .06, 1.72), .02, 8)
    for s in (-1, 1):
        g.t("or", s * .46 - .03, .06, 1.72, [(0, .024), (.02, .036), (.04, .034), (.06, .01)], 9, "x"); g.b("or", s * .3, .02, 1.7, .03, .06, .05, .004)
    onde = lambda j, z: .055 + .016 * math.sin(j * .95 + z) * (1.75 - z) ** .5
    bas = lambda j: .3 - .24 * (1 - abs(j / 6 - 1))
    rangs = [[(-.4 + .8 * j / 12, onde(j, z), z if k < 4 else bas(j)) for j in range(13)] for k, z in enumerate((1.72, 1.3, .9, .5, .2))]; g.nappe("noir", rangs, (0, -.008, 0))
    for j in range(24):  # la frange
        t = j / 23 * 12; i = min(11, int(t)); u = t - i; x = -.4 + .8 * t / 12; z = bas(i) + (bas(i + 1) - bas(i)) * u; f = onde(i, .2) + (onde(i + 1, .2) - onde(i, .2)) * u; g.fil("or", (x, f, z + .01), (x, f + .004, z - .07), .008, 4)
    for s in (-1, 1):  # le compas
        g.fus("or", [(0, .088, 1.42), (s * .13, .09, 1.02), (s * .17, .088, .82)], [(.022, .01), (.018, .01), (.004, .005)], 5)
        g.fus("or", [(0, .088, .66), (s * .22, .092, .88)], [(.022, .008)] * 2, 4)
    g.t("or", 0, .08, 1.43, [(0, .04), (.02, .036)], 12, "f"); g.fus("or", [(-.11, .09, 1.08), (0, .094, 1.04), (.11, .09, 1.08)], [(.012, .007)] * 3, 4)


# la Salle des Maîtres
def lambris_aux_feuilles(g):
    """Un pan de lambris de chêne : plis de serviette, une cimaise, deux panneaux de feuillage et leurs arcs, une corniche à denticules."""
    l, f, h = 2.0, -.15, 2.56; g.b("bois", 0, f, 0, l, .04, h - .01); g.b("bois", 0, f + .04, 0, l, .06, .14, .008)
    for z, p, e in ((1.0, .1, .07), (1.07, .13, .03), (2.3, .08, .06), (2.36, .16, .05), (2.45, .2, .05), (2.5, .16, .06)):
        g.b("bois", 0, f + p / 2, z, l, p, e, .006)
    for k in range(20):
        g.b("bois", -.95 + .1 * k, f + .08, 2.405, .045, .12, .045)
    for x in (-.98, -.5, 0, .5, .98):
        g.b("bois", x, f + .035, .14, .07 if abs(x) < .9 else .04, .05, .86, .006)
    for x in (-.98, 0, .98):
        g.b("bois", x, f + .04, 1.1, .1 if not x else .04, .06, 1.2, .006)
    for k in range(4):
        panneau_plisse(g, "bois", -.74 + .49 * k, f + .022, .18, .36, .76)
    for s in (-1, 1):  # un rinceau de chêne par panneau, sous son arc
        ogive(g, "clair", s * .49, f + .045, 1.72, .8, .5, .018); x = s * .49
        rameau(g, "clair", [(x, f + .035, 1.16), (x - .05 * s, f + .05, 1.42), (x + .06 * s, f + .05, 1.72), (x, f + .045, 2.02)], .026, 9, .27, "clair", .03)
        for t in (-1, 1):
            volute(g, "clair", x + t * .24, f + .035, 1.26, .11, t, .016, 1.3, math.pi / 2); feuille_de_chene(g, "clair", x + t * .3, f + .03, 2.02, t * .8, .17, .02)


def chaire_du_maitre(g):
    """Le siège du Maître de la Guilde sur sa marche : haut dossier à gâble ajouré, deux montants à fleurons, accotoirs à crosse, siège de velours."""
    g.b("bois", 0, .06, 0, 1.16, 1.02, .16, .012); g.b("bois", 0, 0, .16, .92, .72, .1, .01)
    for s in (-1, 1):
        g.b("bois", s * .41, -.3, .26, .1, .12, 1.86, .012); fleuron(g, "clair", s * .41, -.3, 2.12, .3); g.b("bois", s * .41, .28, .26, .09, .1, .62, .01)
        g.fus("bois", [(s * .41, -.26, .98), (s * .41, .0, .96), (s * .41, .2, .92), (s * .41, .36, .93)], [(.05, .035), (.05, .035), (.052, .04), (.05, .035)], 8); g.t("bois", s * .41 - .055, .37, .9, [(0, .05), (.02, .062), (.09, .062), (.11, .05)], 12, "x")
        g.b("bois", s * .41, .0, .3, .035, .5, .42); feuille_de_chene(g, "clair", s * .41, .335, .34, 0, .3, .01)
        for k in range(3):
            g.fil("bois", (s * .41, -.16 + .14 * k, .72), (s * .41, -.16 + .14 * k, .94), .014, 6)
    g.b("bois", 0, .02, .3, .76, .62, .32, .008); g.b("bois", 0, .02, .62, .8, .66, .04, .012); g.b("rouge", 0, .03, .66, .68, .52, .07, .025); g.b("bois", 0, -.31, .7, .74, .05, 1.3)
    for s in (-1, 1):
        ogive(g, "clair", s * .17, .345, .34, .3, .2, .012); panneau_plisse(g, "bois", s * .17, -.27, .78, .28, .46)
    g.b("bois", 0, -.27, 1.28, .74, .06, .05, .006)
    # l'arbre de la guilde au dossier, sous l'arc
    ogive(g, "clair", 0, -.26, 1.62, .68, .4, .02); rameau(g, "clair", [(0, -.27, 1.34), (.02, -.25, 1.55), (-.01, -.25, 1.8)], .024, 7, .2, "clair", .03)
    for s in (-1, 1):
        g.fus("bois", [(s * .4, -.31, 1.98), (s * .2, -.31, 2.24), (0, -.31, 2.5)], [(.035, .05)] * 3, 4)
        for k in range(4):
            feuille_de_chene(g, "clair", s * (.36 - .09 * k), -.29, 2.05 + .115 * k, s * .5, .15, .03)
        volute(g, "clair", s * .14, -.29, 2.1, .1, s, .016, 1.3)
    g.plaque("bois", [(-.36, -.34, 1.98), (.36, -.34, 1.98), (0, -.34, 2.46)], FACE, .04, .003); fleuron(g, "clair", 0, -.31, 2.46, .34); g.t("or", 0, -.29, 2.12, [(0, .045), (.02, .04)], 12, "f")


def armoire_de_maitrise(g):
    """L'armoire de maîtrise : quatre vantaux marquetés en étoiles, des colonnettes torses, une corniche à feuilles."""
    l, p, h = 1.6, .58, 2.3; g.b("bois", 0, 0, .1, l - .08, p - .06, h - .22); g.b("bois", 0, 0, 0, l + .04, p + .04, .12, .012); g.b("bois", 0, 0, 1.12, l, p, .08, .01)
    for z, q, e in ((h - .14, .02, .05), (h - .09, .08, .05), (h - .04, .14, .06)):
        g.b("bois", 0, 0, z, l + q, p + q, e, .012)
    w = p / 2 - .03
    for x in (-.74, 0, .74):
        for z in (.13, 1.22):
            t = .96 if z < 1 else .93; g.t("brun", x, w + .035, z, [(0, .045), (.04, .05), (.06, .03)], 10); g.t("brun", x, w + .035, z + t - .07, [(0, .03), (.03, .05), (.07, .045)], 10)
            for k in range(2):
                g.fus("brun", [(x + .017 * math.cos(math.pi * k + j * .9), w + .035 + .017 * math.sin(math.pi * k + j * .9), z + .06 + (t - .13) * j / 12) for j in range(13)], [(.02, .02)] * 13, 6)
    for sx in (-1, 1):
        for z in (.17, 1.25):
            x, q, t = sx * .37, .6, .86; g.b("bois", x, w + .01, z, q, .03, t, .006); g.b("clair", x, w + .02, z + .06, q - .1, .02, t - .12, .004); g.b("brun", x, w + .026, z + .09, q - .16, .014, t - .18, .003); c = z + t / 2
            for k in range(8):  # l'étoile marquetée
                a = TOUR * k / 8; r = .2 if k % 2 == 0 else .15; m = lambda b, d: (x + d * math.sin(b), w + .033, c + 1.35 * d * math.cos(b))
                g.plaque("clair" if k % 2 else "nuit", [m(a, .02), m(a - .32, r * .45), m(a, r), m(a + .32, r * .45)], FACE, .005, .001)
            g.tore("clair", "f", x, w + .035, c, .035, .008, (12, 4)); g.t("laiton", x - sx * .23, w + .03, c - .02, [(0, .012), (.015, .012), (.03, .02), (.04, .012)], 9, "f"); g.b("laiton", x - sx * .23, w + .028, c + .02, .02, .008, .06, .002)
            for u in (-1, 1):
                for v in (-1, 1):
                    g.plaque("clair", [(x + u * .2, w + .033, c + v * .33), (x + u * .12, w + .033, c + v * .33), (x + u * .2, w + .033, c + v * .24)], FACE, .004, .0008)
    for s in (-1, 1):
        rameau(g, "bois", [(0, w + .08, h - .02), (s * .3, w + .1, h + .1), (s * .6, w + .08, h + .03)], .024, 7, .2, "clair", .04)
        fleuron(g, "clair", s * .74, w, h + .02, .24)
    fleuron(g, "clair", 0, w, h + .06, .28)


def maquette_de_charpente(g):
    """Une table à tréteaux où se montre la charpente d'une halle à l'échelle : ses fermes, ses pannes, sa flèche en ossature, l'épure et le compas."""
    h = .82; plateau(g, "bois", 0, 0, h - .05, 1.7, .8, 4, .05)
    for s in (-1, 1):
        g.b("bois", s * .6, 0, h - .13, .08, .72, .08, .006)
        for t in (-1, 1):
            g.fus("bois", [(s * .6, t * .2, h - .1), (s * .6, t * .34, 0)], [(.035, .035)] * 2, 4)
        g.b("bois", s * .6, 0, .24, .05, .5, .06, .006)
    g.b("bois", 0, 0, .26, 1.16, .05, .05, .006); x0, z = -.2, h; g.b("clair", x0, -.06, z, .84, .5, .025, .004); e = .0095
    for k in range(6):
        x = x0 - .35 + .14 * k
        for t in (-1, 1):
            g.b("clair", x, -.06 + t * .19, z + .025, .02, .02, .17); g.fus("clair", [(x, -.06 + t * .19, z + .12), (x, -.06 + t * .1, z + .195)], [(e * .8,) * 2] * 2, 4)
        ferme(g, "clair", x, -.06, z + .2, .44, .25, e, "f")
    for t in (-1, 0, 1):  # les pannes et le faîte
        for q in ((.0,) if not t else (.33, .66, 1)):
            f, y = -.06 + t * .22 * q, z + .2 + .25 * (1 - q); g.fus("clair", [(x0 - .4, f, y + .012), (x0 + .4, f, y + .012)], [(e * .8,) * 2] * 2, 4)
    for k in range(17):  # les chevrons d'un versant, l'autre reste ouvert
        x = x0 - .39 + .78 * k / 16; g.fus("clair", [(x, -.06, z + .468), (x, -.3, z + .19)], [(.005, .005)] * 2, 4)
    c = (x0, -.06, z + .45)
    for a in range(4):  # la flèche
        u, v = (.045, .045, -.045, -.045)[a], (.045, -.045, .045, -.045)[a]; g.fus("clair", [(c[0] + u, c[1] + v, c[2]), (c[0] + u, c[1] + v, c[2] + .13)], [(.006,) * 2] * 2, 4); g.fus("clair", [(c[0] + u * 1.2, c[1] + v * 1.2, c[2] + .13), (c[0], c[1], c[2] + .42)], [(.006,) * 2, (.004,) * 2], 4)
    g.b("clair", c[0], c[1], c[2] + .125, .12, .12, .012); g.t("laiton", c[0], c[1], c[2] + .41, [(0, .008), (.012, .012), (.03, .003)], 7)
    # l'épure, le compas, l'équerre, deux assemblages
    g.nappe("papier", [[(.3 + .1 * u, -.28 + .12 * v, h + .006 + (.02 * (u - 3) ** 2 if u > 3 else 0) + (.012 if u == 0 else 0)) for u in range(6)] for v in range(5)], (0, 0, -.003))
    for a, b in (((.36, -.14), (.68, -.14)), ((.36, -.14), (.52, .1)), ((.68, -.14), (.52, .1)), ((.52, -.2), (.52, .12)), ((.44, -.02), (.6, -.02))):
        g.fil("noir", (*a, h + .009), (*b, h + .009), .002, 4)
    for s in (-1, 1):
        g.fus("laiton", [(.7, .2, h + .02), (.7 + s * .04 - .08, .32, h + .012)], [(.007,) * 2, (.002,) * 2], 5)
    g.t("laiton", .7, .2, h + .012, [(0, .012), (.018, .012)], 8); g.b("bois", .3, .32, h, .24, .03, .012, .002); g.b("bois", .195, .25, h, .03, .17, .01, .002)
    for x, d in ((-.68, .0), (-.6, .04)):
        g.b("bois", x, .26 + d, h, .06, .2, .05, .004); g.b("clair", x, .15 + d, h + .015, .024, .06, .02, .002)


def escalier_de_chef_d_oeuvre(g):
    """Le chef-d'œuvre du compagnon : un escalier à double révolution en réduction, sur son piédestal."""
    g.b("bois", 0, 0, 0, .7, .7, .1, .012); g.b("bois", 0, 0, .1, .58, .58, .62, .01); g.b("bois", 0, 0, .72, .68, .68, .06, .012)
    for x, f, a in ((0, .292, 0), (.292, 0, 1), (-.292, 0, 1)):
        g.b("clair", x, f, .18, .4 if not a else .012, .012 if not a else .4, .46, .004)
    feuille_de_chene(g, "bois", 0, .3, .22, 0, .38, .01); z, h, n = .78, .92, 30; g.t("brun", 0, 0, z, [(0, .29), (.02, .3), (.03, .28)], 28); g.t("clair", 0, 0, z + .03, [(0, .05), (.03, .034), (h - .06, .034), (h - .02, .05)], 12)
    for c in (0, math.pi):
        for k in range(n):
            a = c + 1.5 * TOUR * k / n; y = z + .05 + (h - .1) * k / n; da = TOUR * 1.5 / n * .62; p = lambda r, b: (r * math.cos(b), r * math.sin(b), y)
            g.plaque("clair" if k % 2 else "bois", [p(.03, a - .3), p(.24, a - da), p(.25, a), p(.24, a + da), p(.03, a + .3)], (0, 0, 1), .012, .001); g.fil("bois", (.232 * math.cos(a), .232 * math.sin(a), y + .01), (.232 * math.cos(a), .232 * math.sin(a), y + .1), .0045, 5)
        g.fus("brun", [(.232 * math.cos(c + 1.5 * TOUR * k / n), .232 * math.sin(c + 1.5 * TOUR * k / n), z + .15 + (h - .1) * k / n) for k in range(n)], [(.009, .008)] * n, 6)
        g.fus("bois", [(.246 * math.cos(c + 1.5 * TOUR * k / n), .246 * math.sin(c + 1.5 * TOUR * k / n), z + .045 + (h - .1) * k / n) for k in range(n)], [(.006, .02)] * n, 4)
    y = z + h; g.t("brun", 0, 0, y, [(0, .26), (.02, .27), (.03, .25)], 24)
    for k in range(8):
        a = TOUR * k / 8; g.t("clair", .22 * math.cos(a), .22 * math.sin(a), y + .03, [(0, .014), (.02, .009), (.18, .009), (.2, .015)], 7); g.fus("clair", [(.22 * math.cos(a), .22 * math.sin(a), y + .23), (.16 * math.cos(a), .16 * math.sin(a), y + .36), (.05 * math.cos(a), .05 * math.sin(a), y + .43), (0, 0, y + .45)], [(.009,) * 2] * 4, 5)
    g.tore("brun", "z", 0, 0, y + .235, .22, .012, (24, 5)); g.t("laiton", 0, 0, y + .44, [(0, .012), (.02, .02), (.05, .008), (.09, .002)], 8)


def etabli_de_charpentier(g):
    """L'ouvrage en cours : une poutre sculptée à demi sur deux chevalets, la scie, l'herminette, le maillet, les gouges et les copeaux."""
    for x in (-.6, .6):
        g.b("bois", x, 0, .54, .1, .62, .1, .008)
        for s in (-1, 1):
            for t in (-1, 1):
                g.fus("bois", [(x + t * .02, s * .2, .56), (x + t * .15, s * .28, 0)], [(.03, .03)] * 2, 4)
    g.b("clair", 0, -.1, .64, 1.9, .24, .22, .012)
    for k in range(3):  # la moitié déjà taillée
        feuille_de_chene(g, "clair", -.72 + .3 * k, .022, .68 + .06 * (k % 2), 1.35, .3, .01)
    g.fus("clair", [(-.92, .03, .74), (-.6, .035, .78), (-.3, .035, .73), (.0, .03, .76)], [(.014,) * 2] * 4, 6); g.b("brun", .1, .19, .64, 1.1, .2, .03, .004)
    for k in range(7):
        x = -.3 + .1 * k; g.t("bois", x, .12, .682, [(0, .009), (.03, .015), (.09, .012), (.1, .007)], 7, "f"); g.fus("acier", [(x, .22, .682), (x, .3 - .008 * k, .682)], [(.004, .003), (.007 + .001 * k, .002)], 5)
    g.fus("bois", [(.52, .14, .69), (.72, .24, .69)], [(.014,) * 2] * 2, 6); g.fus("bois", [(.46, .17, .71), (.54, .08, .71)], [(.045, .04)] * 2, 8)
    # la scie à cadre contre le chevalet et l'herminette fichée
    g.fus("bois", [(.78, .26, .02), (.86, .2, .72)], [(.014, .02)] * 2, 5); g.fus("bois", [(.3, .34, .02), (.38, .28, .72)], [(.014, .02)] * 2, 5); g.fus("bois", [(.34, .31, .36), (.82, .23, .37)], [(.012, .016)] * 2, 5); g.fus("acier", [(.78, .26, .05), (.3, .34, .05)], [(.022, .002)] * 2, 4); g.fus("fer", [(.86, .2, .7), (.38, .28, .7)], [(.004,) * 2] * 2, 5)
    g.fus("bois", [(.7, -.06, .88), (.78, .0, 1.06), (.9, .02, 1.2)], [(.014,) * 2, (.013,) * 2, (.016,) * 2], 6); g.fus("fer", [(.62, -.06, .845), (.68, -.06, .9), (.76, -.06, .9)], [(.035, .004), (.03, .012), (.022, .018)], 6)
    for k in range(34):  # les copeaux
        a, d = k * 2.4, .16 + .55 * math.sqrt((k + .5) / 34); x, f, r = d * 1.1 * math.cos(a), min(.33, max(-.33, d * .5 * math.sin(a))), .016 + .006 * (k % 3)
        g.tube("clair", [(x + r * math.cos(t), f + .012 * t / 2, .004 + r + r * math.sin(t)) for t in (0, 1.1, 2.2, 3.3, 4.4, 5.2)], .004, 4)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
