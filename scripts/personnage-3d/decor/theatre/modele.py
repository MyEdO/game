"""Le Théâtre des Variétés (#7264) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque
close (`geometrie.par_noeuds`), par les gestes de `gestes.py`. Le front regarde la salle."""
import math

import geometrie
from gestes import Gestes, clous, planches, plateau, tourne

TOUR = 2 * math.pi
FACE = (0, 1, 0)


def cercle(x, z, r, n, a0=0., a1=TOUR):
    return [(x + r * math.cos(a0 + (a1 - a0) * k / n), z + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + (a1 - a0 < TOUR - 1e-6))]


def aplat(g, mat, pts, f, e=.012):
    """Une découpe peinte, son contour (x, haut) dans le plan du front."""
    if sum(a * d - c * b for (a, b), (c, d) in zip(pts, pts[1:] + pts[:1])) < 0:
        pts = pts[::-1]
    g.plaque(mat, [(x, f, z) for x, z in pts], FACE, e, .002)


def rosace(g, mat, x, f, z, r, n=8):
    aplat(g, mat, [(x + r * (1 if k % 2 else .5) * math.cos(math.pi * k / n), z + r * (1 if k % 2 else .5) * math.sin(math.pi * k / n)) for k in range(2 * n)], f, .014)


def feston(g, mat, x0, x1, f, z, chute, creux, rangs=7, pas=14, e=.012):
    """Un tombant d'étoffe entre deux attaches, ses plis en croissants qui s'approfondissent vers le bas."""
    grille = []
    for i in range(rangs + 1):
        t = i / rangs; rang = []
        for j in range(pas + 1):
            u = j / pas; arc = 4 * u * (1 - u)
            rang.append((x0 + (x1 - x0) * u, f + creux * arc * (.35 + .65 * t) + creux * .5 * arc * math.sin(t * rangs * math.pi) ** 2, z - chute * (.16 * t + .84 * t * arc)))
        grille.append(rang)
    g.nappe(mat, grille, (0, -e, 0)); return grille[-1]


def frange(g, mat, pts, long, pas=.03):
    """Un galon et ses fils le long d'une suite de points."""
    g.tube(mat, pts, .012, 5)
    for a, b in zip(pts, pts[1:]):
        n = max(1, round(math.dist(a, b) / pas))
        for k in range(n):
            p = tuple(u + (v - u) * (k + .5) / n for u, v in zip(a, b)); g.fil(mat, p, (p[0], p[1], p[2] - long), .006, 3)


# la scène
def plateau_de_scene(g):
    """Le plancher en planches, sa face à panneaux peints entre des montants moulurés."""
    lx, lf, h = 5.3, 3.3, .92
    plateau(g, "bois", 0, 0, h - .045, lx, lf, 15, .045)
    g.b("noir", 0, -.05, 0, lx - .3, lf - .3, h - .05)
    f = lf / 2 - .06
    g.b("brun", 0, f, 0, lx, .1, .12, .008); g.b("brun", 0, f, h - .16, lx, .1, .1, .008)
    for k in range(7):
        g.b("brun", -lx / 2 + .06 + (lx - .12) * k / 6, f + .012, 0, .12, .11, h - .05, .008)
    for k in range(6):
        x = -lx / 2 + .06 + (lx - .12) * (k + .5) / 6; l = (lx - .12) / 6 - .16
        g.b("rouge", x, f - .02, .13, l, .05, h - .3)
        for s in (-1, 1):
            g.b("or", x + s * (l / 2 - .05), f + .008, .18, .018, .012, h - .4); g.b("or", x, f + .008, .18 + (h - .418) * (s + 1) / 2, l - .1, .012, .018)
        rosace(g, "or", x, f + .006, .13 + (h - .3) / 2, .12)
    for s in (-1, 1):
        g.b("brun", s * (lx / 2 - .03), -.05, 0, .05, lf - .2, h - .05)


def rampe_de_chandelles(g):
    """La rampe : neuf chandelles, chacune devant sa coquille de laiton."""
    g.b("bois", 0, 0, 0, 4.5, .15, .035, .006)
    for k in range(9):
        x = -2 + .5 * k; g.bougie(x, -.012, .035, .075, .017); g.flamme(x, -.012, .15, .05)
        # la coquille, du côté de la salle
        for j in range(7):
            a = math.pi * (j + .5) / 7; b0, b1 = math.pi * j / 7, math.pi * (j + 1) / 7
            g.plaque("laiton", [(x + .02 * math.cos(b0), .045, .04), (x + .105 * math.cos(b0), .06, .04 + .125 * math.sin(b0)), (x + .118 * math.cos(a), .062, .04 + .142 * math.sin(a)), (x + .105 * math.cos(b1), .06, .04 + .125 * math.sin(b1)), (x + .02 * math.cos(b1), .045, .045)][::-1], (0, -1, 0), .006, .001)
        g.t("or", x, .066, .05, [(0, .022), (.006, .02), (.012, .008)], 8, "f")


def pan_de_rideau(g, s, lx, h, f):
    """Un pan ouvert : large sous la tringle, serré à l'embrasse, évasé au sol."""
    prof = [(0, 1.42, 1), (.08, 1.32, 1), (.25, 1.02, .9), (.42, .7, .72), (.55, .5, .55), (.6, .46, .5), (.66, .52, .56), (.8, .7, .8), (.93, .78, .95), (1, .8, 1)]
    plis, pas = 9, 6; grille = []
    for t, large, creux in prof:
        rang = []
        for j in range(plis * pas + 1):
            u = j / (plis * pas); c = math.cos(TOUR * j / pas)
            rang.append((s * (lx / 2 - large * u - .02), f + .085 * creux * c + .05 * creux * math.sin(3 * u + 5 * t), h * (1 - t) + .02 + (.02 * c if t == 1 else 0)))
        grille.append(rang if s > 0 else rang[::-1])
    g.nappe("rouge", grille, (0, -.02, 0))
    z = h * .4; x0, x1 = s * (lx / 2 - .02), s * (lx / 2 - .5)
    g.tube("or", [(x0, f - .02, z + .1), (x0 - s * .05, f + .12, z + .06), ((x0 + x1) / 2, f + .16, z), (x1 + s * .02, f + .1, z + .02), (x1, f - .03, z + .06)], .03, 7)
    g.t("or", (x0 + x1) / 2, f + .17, z - .34, [(0, .055), (.2, .05), (.22, .02), (.25, .04), (.29, .012), (.34, .012)], 9)


def rideau_rouge(g):
    """Le rideau à l'italienne : deux pans retenus par leurs embrasses, le lambrequin en cinq festons à franges d'or."""
    lx, h = 5.3, 3.5
    g.fil("brun", (-lx / 2, -.05, h + .1), (lx / 2, -.05, h + .1), .045, 9)
    for s in (-1, 1):
        g.t("or", s * lx / 2 - (.1 if s > 0 else 0), -.05, h + .1, [(0, .03), (.02, .07), (.05, .085), (.08, .07), (.1, .03)], 10, "x"); pan_de_rideau(g, s, lx, h, -.06)
    g.b("brun", 0, .1, h + .12, lx, .12, .09, .01); g.b("or", 0, .165, h + .145, lx - .04, .012, .03)
    n = 5; l = (lx - .1) / n
    for k in range(n):
        x0 = -lx / 2 + .05 + l * k; bas = feston(g, "velours", x0, x0 + l, .12, h + .14, .62 + .1 * (k == 2), .13); frange(g, "or", [(x, f + .004, z) for x, f, z in bas], .07, .035)
    for k in range(n + 1):
        x = -lx / 2 + .05 + l * k; g.drape("velours", x - .1, x + .1, .19, h + .14, h - .62, .028, 3, .012); frange(g, "or", [(x - .1, .2, h - .6), (x + .1, .2, h - .6)], .06)
        rosace(g, "or", x, .23, h + .08, .075)


def tour_peinte(g, x, z0, l, h, f, mat="ardoise", toit="rouge"):
    """Une tour de toile : son fût, sa corniche, son toit pointu, son fanion et ses fenêtres allumées."""
    aplat(g, mat, [(x - l / 2, z0), (x + l / 2, z0), (x + l / 2, z0 + h), (x - l / 2, z0 + h)], f)
    aplat(g, "or", [(x - l * .56, z0 + h), (x + l * .56, z0 + h), (x + l * .56, z0 + h + .035), (x - l * .56, z0 + h + .035)], f + .004)
    p = l * 1.5; aplat(g, toit, [(x - l * .62, z0 + h + .035), (x + l * .62, z0 + h + .035), (x + l * .1, z0 + h + p * .75), (x, z0 + h + p), (x - l * .1, z0 + h + p * .75)], f + .002)
    g.fil("or", (x, f + .008, z0 + h + p - .03), (x, f + .008, z0 + h + p + .2), .008, 4); aplat(g, "jaune", [(x, z0 + h + p + .19), (x + .15, z0 + h + p + .14), (x, z0 + h + p + .09)], f + .004)
    n = max(1, int(h / .34))
    for k in range(n):
        for s in ((0,) if l < .34 else (-1, 1)):
            if (k * 3 + (s > 0) + round(x * 10)) % 5 == 4: continue
            c = x + s * l * .23; z = z0 + h - .24 - .33 * k
            if z > z0 + .05: aplat(g, "jaune", [(c - .04, z - .07), (c + .04, z - .07), (c + .04, z + .02)] + [(c + .04 * math.cos(math.pi * j / 4), z + .02 + .045 * math.sin(math.pi * j / 4)) for j in range(1, 4)] + [(c - .04, z + .02)], f + .012, .006)


def toile_de_fond(g):
    """La ville de toile : la nuit, sa lune, ses montagnes et ses tours aux fenêtres allumées."""
    lx, h = 5.1, 3.4
    g.nappe("violet", [[(-lx / 2 + lx * j / 24, -.06 + .012 * math.sin(j * 1.3) * (i / 3), h * (1 - i / 3) + .03) for j in range(25)] for i in range(4)], (0, -.012, 0))
    g.fil("bois", (-lx / 2 - .06, -.06, h + .03), (lx / 2 + .06, -.06, h + .03), .035, 8); g.fil("bois", (-lx / 2 - .04, -.06, .03), (lx / 2 + .04, -.06, .03), .028, 8)
    f = -.035
    # la nuit en bandes, puis la lune et les étoiles
    aplat(g, "nuit", [(-lx / 2 + .02, h - .02), (-lx / 2 + .02, 2.62)] + [(-lx / 2 + .02 + (lx - .04) * k / 20, 2.55 + .12 * math.sin(k * .9) + .05 * math.sin(k * 2.3)) for k in range(21)] + [(lx / 2 - .02, h - .02)], f, .006)
    c = (.35, 2.86)
    aplat(g, "or", cercle(*c, .33, 20, .5, TOUR - 1.1) + cercle(c[0] + .14, c[1] + .05, .26, 16, TOUR - 1.05, .65)[0:], f + .012, .012)
    for k in range(34):
        x = -2.4 + 4.8 * ((k * .618) % 1); z = 2.35 + .95 * ((k * .381 + .1) % 1)
        if math.dist((x, z), c) < .5: continue
        r = .035 if k % 4 else .06; aplat(g, "or", [(x + r * (1 if j % 2 == 0 else .35) * math.cos(math.pi * j / 4 + .4), z + r * (1 if j % 2 == 0 else .35) * math.sin(math.pi * j / 4 + .4)) for j in range(8)], f + .008, .005)
    # deux chaînes de montagnes, ourlées
    for pts, mat, d in (([(-2.53, 1.5), (-2.1, 2.05), (-1.75, 1.8), (-1.2, 2.42), (-.75, 1.95), (-.3, 2.2), (.2, 1.7), (.8, 2.32), (1.25, 1.9), (1.75, 2.5), (2.2, 2.0), (2.53, 2.2)], "pourpre", .016),
                        ([(-2.53, 1.1), (-1.9, 1.62), (-1.4, 1.3), (-.8, 1.72), (-.2, 1.25), (.45, 1.6), (1.0, 1.28), (1.6, 1.75), (2.1, 1.4), (2.53, 1.6)], "ardoise", .026)):
        aplat(g, mat, [(pts[0][0], .06), *pts, (pts[-1][0], .06)], f + d, .008)
        for (a, b), (u, v) in zip(pts, pts[1:]):
            g.fil("or", (a, f + d + .01, b), (u, f + d + .01, v), .009, 4)
    # la ville, trois tours à gauche, quatre à droite, le rempart devant
    for x, l, hh in ((-2.25, .42, 1.35), (-1.72, .36, 1.72), (-1.25, .44, .98), (-.86, .28, .72), (1.02, .34, .86), (1.42, .46, 1.28), (1.92, .4, 1.62), (2.32, .36, 1.12)):
        tour_peinte(g, x, .06, l, hh, f + .042 + .006 * (hh < 1.2), "nuit" if round(l * 100) % 4 else "pourpre")
    for s in (-1, 1):
        x0, x1 = s * 2.53, s * .62; n = 9
        creneaux = []
        for k in range(n):
            a, b = x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n; z = .42 if k % 2 else .52; creneaux += [(a, z), (b, z)]
        aplat(g, "ardoise", [(x0, .06), *creneaux, (x1, .06)], f + .066, .01)
    # la route qui mène à la ville
    aplat(g, "jaune", [(-.5, .06), (.5, .06), (.22, .5), (.3, .85), (.1, 1.18), (.06, 1.18), (.16, .85), (-.02, .5)], f + .038, .006)


def chassis_de_coulisse(g):
    """Un châssis de coulisse peint d'une façade de bourg, un arbre au coin, et ses béquilles derrière."""
    h = 2.5
    for x in (-.52, .52):
        g.b("bois", x, -.06, 0, .05, .035, h - .1); g.fil("bois", (x, -.07, 1.7), (x, -.5, .03), .02, 5); g.b("bois", x, -.3, 0, .06, .5, .035)
    aplat(g, "ecru", [(-.58, .03), (.58, .03), (.58, 1.72), (-.58, 1.72)], -.04, .02)
    aplat(g, "terre", [(-.66, 1.7), (.66, 1.7), (.1, 2.44), (0, 2.5), (-.1, 2.44)], -.034, .02)
    for k in range(5):
        z = 1.78 + .13 * k; l = .6 * (1 - k / 5.6)
        g.b("brun", 0, -.01, z, 2 * l, .012, .016)
    for x, z, dx, dz in ((0, .84, .58, .025), (0, 1.67, .58, .03), (-.55, .86, .03, .84), (.55, .86, .03, .84), (0, .86, .025, .84)):
        g.b("brun", x, -.014, z if dz > .1 else z - dz, dx * 2, .016, dz if dz > .1 else 2 * dz)
    for s in (-1, 1):
        g.fil("brun", (s * .04, -.01, .9), (s * .52, -.01, 1.64), .022, 4)
        aplat(g, "noir", [(s * .28 - .13, 1.05), (s * .28 + .13, 1.05), (s * .28 + .13, 1.42), (s * .28 - .13, 1.42)], -.008, .012); aplat(g, "jaune", [(s * .28 - .1, 1.08), (s * .28 + .1, 1.08), (s * .28 + .1, 1.39), (s * .28 - .1, 1.39)], .004, .006)
        g.b("noir", s * .28, .01, 1.08, .012, .006, .31); g.b("noir", s * .28, .01, 1.22, .2, .006, .012)
    aplat(g, "ardoise", [(-.2, .03), (.16, .03), (.16, .6)] + [(-.02 + .18 * math.cos(math.pi * k / 6), .6 + .16 * math.sin(math.pi * k / 6)) for k in range(1, 6)] + [(-.2, .6)], -.012, .014)
    g.t("jaune", .1, .004, .38, [(0, .02), (.012, .012)], 7, "f")
    g.fil("brun", (.44, .02, .03), (.42, .03, .62), .035, 6)
    for x, z, r in ((.4, .8, .24), (.52, .66, .15), (.26, .68, .16), (.42, 1.0, .15)):
        aplat(g, "vegetal", [(x + r * (1 if k % 2 else .86) * math.cos(TOUR * k / 16), z + r * (1 if k % 2 else .86) * math.sin(TOUR * k / 16)) for k in range(16)], .02 + .01 * (r < .2), .014)


# la salle
def fauteuil(g, x, f=0., l=.5):
    """Un fauteuil : assise et dossier rembourrés, clous dorés au pourtour, dossier chantourné."""
    g.fus("velours", [(x - l / 2 + .05, f + .02, .43), (x, f + .02, .45), (x + l / 2 - .05, f + .02, .43)], [(.2, .045), (.215, .06), (.2, .045)], 10)
    g.b("brun", x, f + .02, .34, l - .04, .42, .06, .006)
    pts = [(x - l / 2 + .03, .44), (x + l / 2 - .03, .44), (x + l / 2 - .03, .9)] + [(x + (l / 2 - .03) * math.cos(math.pi * k / 8), .9 + .13 * math.sin(math.pi * k / 8)) for k in range(1, 8)] + [(x - l / 2 + .03, .9)]
    aplat(g, "brun", pts, f - .235, .035)
    aplat(g, "velours", [(x + (u - x) * .82, .5 + (z - .44) * .85) for u, z in pts], f - .2, .035); aplat(g, "velours", [(x + (u - x) * .8, .52 + (z - .44) * .8) for u, z in pts], f - .262, .03)
    for k in range(5):
        a = math.pi * (k + .5) / 5; g.t("laiton", x + (l / 2 - .055) * math.cos(a), f - .2, .895 + .1 * math.sin(a), [(0, .009), (.006, .006)], 6, "f")
    g.t("or", x, f - .2, 1.0, [(0, .026), (.01, .02), (.014, .008)], 8, "f")


def rang_de_fauteuils(g):
    """Quatre fauteuils solidaires, leurs accoudoirs tournés."""
    for k in range(4):
        fauteuil(g, -.81 + .54 * k)
    for k in range(5):
        x = -1.08 + .54 * k; tourne(g, "brun", x, .2, 0, .6, .028, 2, 8); g.b("brun", x, -.21, 0, .045, .05, .7)
        g.fus("brun", [(x, -.2, .64), (x, 0, .655), (x, .18, .64), (x, .235, .605), (x, .225, .57)], [(.026, .02), (.03, .02), (.034, .022), (.03, .024), (.014, .012)], 8)


def appui_de_velours(g, l=2., h=.98):
    """Le garde-corps du balcon : ses balustres tournés, son coussin de velours, sa guirlande dorée."""
    g.b("brun", 0, 0, 0, l, .13, .07, .008); g.b("brun", 0, 0, h - .1, l, .14, .05, .008)
    g.fus("velours", [(-l / 2, 0, h - .025), (-l / 2 + .04, 0, h - .02), (0, 0, h - .016), (l / 2 - .04, 0, h - .02), (l / 2, 0, h - .025)], [(.075, .025), (.09, .035), (.092, .036), (.09, .035), (.075, .025)], 10)
    n = round(l / .167)
    for k in range(n):
        tourne(g, "brun", -l / 2 + l * (k + .5) / n, 0, .07, h - .17, .034, 2, 8)
    m = round(l / .5)
    for k in range(m):
        x0, x1 = -l / 2 + l * k / m, -l / 2 + l * (k + 1) / m
        g.tube("or", [(x0 + (x1 - x0) * j / 8, .078, h - .1 - .11 * 4 * (j / 8) * (1 - j / 8)) for j in range(9)], .014, 5); g.t("or", x0 if k else x0 + .03, .07, h - .09, [(0, .03), (.012, .024), (.018, .008)], 8, "f")


def loge_d_apparat(g):
    """Une loge : son appui de velours, son baldaquin à festons et ses rideaux, deux fauteuils dorés derrière."""
    l, h = 1.9, 2.5
    a = .58
    g.b("brun", 0, a, 0, l, .13, .07, .008); g.b("brun", 0, a, .82, l, .14, .05, .008)
    g.fus("velours", [(-l / 2, a, .895), (-l / 2 + .04, a, .9), (0, a, .905), (l / 2 - .04, a, .9), (l / 2, a, .895)], [(.075, .025), (.09, .035), (.092, .036), (.09, .035), (.075, .025)], 10)
    g.b("rouge", 0, a - .01, .07, l - .1, .06, .75)
    for s in (-1, 0, 1):
        aplat(g, "or", [(s * .58 + u * .22, .45 + v * .25) for u, v in ((0, -1), (1, 0), (0, 1), (-1, 0))], a + .02, .01); aplat(g, "rouge", [(s * .58 + u * .16, .45 + v * .18) for u, v in ((0, -1), (1, 0), (0, 1), (-1, 0))], a + .028, .008); rosace(g, "or", s * .58, a + .034, .45, .075)
    for s in (-1, 1):
        x = s * (l / 2 - .06); tourne(g, "brun", x, a, .92, h - 1.15, .05, 4, 10); g.t("or", x, a, h - .24, [(0, .05), (.03, .075), (.06, .06), (.08, .08)], 10)
        x0, x1 = sorted((s * (l / 2 - .04), s * (l / 2 - .42))); g.drape("rouge", x0, x1, a - .1, h - .18, .95, .035, 5, .014, 4, lambda t, s=s: .5 * (1 - t if s > 0 else t) ** 2)
        g.tube("or", [(s * (l / 2 - .03), a - .15, 1.55), (s * (l / 2 - .2), a - .03, 1.5), (s * (l / 2 - .36), a - .1, 1.53)], .018, 6)
    g.b("brun", 0, a - .02, h - .16, l + .04, .2, .09, .01); g.b("or", 0, a + .085, h - .13, l, .012, .03)
    for k in range(3):
        x0 = -l / 2 + .03 + (l - .06) * k / 3; bas = feston(g, "velours", x0, x0 + (l - .06) / 3, a + .07, h - .13, .3, .06, 5, 10, .01); frange(g, "or", bas, .045, .03)
    pts = [(-.42, h - .07), (.42, h - .07), (.3, h + .02), (.14, h + .05), (0, h + .16), (-.14, h + .05), (-.3, h + .02)]; aplat(g, "or", pts, a - .02, .03); aplat(g, "rouge", [(u * .8, h - .05 + (z - h + .07) * .72) for u, z in pts], a + .012, .012)
    for s in (-1, 1):
        fauteuil(g, s * .4, -.22, .56)
        for t in (-1, 1):
            x = s * .4 + t * .27; tourne(g, "brun", x, -.02, 0, .6, .026, 2, 8); g.b("brun", x, -.43, 0, .04, .045, .7); g.fus("or", [(x, -.42, .64), (x, -.2, .655), (x, -.02, .62), (x, .0, .58)], [(.024, .018), (.028, .02), (.028, .02), (.012, .012)], 8)
    g.b("laiton", 0, -.44, .0, l - .3, .02, .03)


def masque(g, x, f, z, k, humeur, mat="or", ombre="noir"):
    """Un masque de théâtre haut de deux `k` : son ovale bombé, ses sourcils, son nez, ses yeux et sa bouche percés de noir ; `humeur` : 1 rit, -1 pleure."""
    n = 14; bord = [(x + k * .74 * math.cos(TOUR * i / n), z + k * (1 if math.sin(TOUR * i / n) > 0 else 1.12) * math.sin(TOUR * i / n)) for i in range(n)]
    for part, av in ((1, 0), (.86, k * .16), (.62, k * .28)):
        aplat(g, mat, [(x + (u - x) * part, z + (v - z) * part) for u, v in bord], f + av, k * .18)
    fa = f + k * .46
    for t in (-1, 1):
        aplat(g, ombre, [(x + t * k * (.27 + .17 * math.cos(TOUR * i / 8)), z + k * (.2 + .1 * math.sin(TOUR * i / 8)) + humeur * k * .04 * math.cos(TOUR * i / 8)) for i in range(8)], fa + k * .004, k * .02)
        g.tube(mat, [(x + t * k * .1, fa, z + k * (.36 + .1 * (humeur < 0))), (x + t * k * .3, fa + k * .03, z + k * .44), (x + t * k * .52, fa - k * .06, z + k * (.36 - .12 * (humeur < 0)))], k * .05, 6)
    g.fus(mat, [(x, fa, z + k * .3), (x, fa + k * .16, z - k * .06), (x, fa + k * .1, z - k * .16)], [(k * .06, k * .06), (k * .12, k * .1), (k * .1, k * .04)], 7)
    arc = [(x + k * .4 * math.cos(math.pi * i / 8), z - k * .48 - humeur * k * .22 * math.sin(math.pi * i / 8) + humeur * k * .08) for i in range(9)]
    creux = [(x + k * .3 * math.cos(math.pi * i / 8), z - k * .48 - humeur * k * .03 * math.sin(math.pi * i / 8) + humeur * k * .06) for i in range(8, -1, -1)]
    aplat(g, ombre, arc + creux, fa + k * .004, k * .02)


def cadre_de_scene(g):
    """L'avant-scène : ses colonnes jumelles sur leurs socles à panneaux, son entablement à losanges, son fronton aux deux masques."""
    h = 4.62
    for s in (-1, 1):
        g.b("brun", s * 3.0, 0, 0, .74, .46, .1, .012); g.b("bois", s * 3.0, 0, .1, .66, .4, .8, .01); g.b("brun", s * 3.0, 0, .9, .74, .46, .09, .012)
        g.b("jade", s * 3.0, .2, .22, .44, .02, .56); rosace(g, "or", s * 3.0, .212, .5, .15)
        g.b("bois", s * 3.0, -.12, .99, .6, .1, h - .99)
        for x in (2.83, 3.17):
            g.t("brun", s * x, .05, .99, [(0, .13), (.05, .13), (.08, .1), (.12, .115), (.16, .09), (1.2, .1), (2.4, .088), (3.3, .078)], 14)
            for z, r in ((.13, .105), (1.15, .112), (1.22, .112), (3.28, .09)): g.tore("or", "z", s * x, .05, .99 + z, r, .014, (14, 5))
            for k in range(9):  # le lierre doré qui monte au fût
                a = k * 1.9; g.fus("or", [(s * x + .1 * math.cos(a), .05 + .1 * math.sin(a), 2.3 + .2 * k), (s * x + .118 * math.cos(a + .5), .05 + .118 * math.sin(a + .5), 2.38 + .2 * k), (s * x + .1 * math.cos(a + .9), .05 + .1 * math.sin(a + .9), 2.44 + .2 * k)], [(.008, .008), (.03, .01), (.006, .006)], 5)
            g.t("or", s * x, .05, h - .34, [(0, .08), (.05, .1), (.12, .1), (.2, .15), (.26, .16), (.3, .16)], 12)
            for k in range(6):
                a = TOUR * k / 6; g.fus("or", [(s * x + .09 * math.cos(a), .05 + .09 * math.sin(a), h - .27), (s * x + .15 * math.cos(a), .05 + .15 * math.sin(a), h - .16), (s * x + .19 * math.cos(a), .05 + .19 * math.sin(a), h - .13), (s * x + .18 * math.cos(a), .05 + .18 * math.sin(a), h - .18)], [(.03, .012), (.036, .014), (.024, .012), (.01, .01)], 5)
    g.b("brun", 0, 0, h, 6.78, .46, .1, .014); g.b("bois", 0, 0, h + .1, 6.6, .34, .52, .01); g.b("brun", 0, .02, h + .62, 6.9, .54, .09, .014); g.b("or", 0, .03, h + .71, 6.96, .58, .045, .012)
    g.b("jade", 0, .17, h + .15, 6.4, .02, .42)
    for k in range(13):
        x = -2.94 + .49 * k
        if abs(x) < .6: continue
        for s in (-1, 1):
            g.fil("or", (x + s * .2, .19, h + .36), (x, .19, h + .53), .013, 5); g.fil("or", (x + s * .2, .19, h + .36), (x, .19, h + .19), .013, 5)
        rosace(g, "or", x, .182, h + .36, .07)
    # le cartouche et les deux masques, leurs rubans
    pts = [(-.95, h + .1), (.95, h + .1), (1.0, h + .5), (.78, h + .86), (.36, h + .98), (0, h + 1.16), (-.36, h + .98), (-.78, h + .86), (-1.0, h + .5)]
    aplat(g, "or", pts, .2, .05); aplat(g, "rouge", [(x * .92, h + .5 + (z - h - .5) * .9) for x, z in pts], .25, .02)
    masque(g, -.42, .26, h + .56, .31, 1); masque(g, .42, .26, h + .52, .31, -1)
    for s in (-1, 1):
        g.tube("or", [(s * .98, .22, h + .75), (s * 1.3, .2, h + .92), (s * 1.62, .2, h + .84), (s * 1.75, .2, h + .96), (s * 1.6, .2, h + 1.04), (s * 1.48, .2, h + .97)], .035, 7)


def tableau_des_varietes(g):
    """Le grand tableau noir pendu sous l'enseigne : sa potence de fer, son cadre de planches pâles, et le programme dessiné à la craie."""
    f, x1, z0, z1 = -.02, 1.42, 2.42, 3.98
    g.b("ardoise", 0, f - .02, z0, 2 * x1, .03, z1 - z0)
    for z in (z0 - .1, z1 - .06):
        g.b("clair", .01, f + .004, z, 2 * x1 + .3, .06, .16, .012)
    for s in (-1, 1):
        g.b("clair", s * x1, f, z0 - .16, .16, .056, z1 - z0 + .3, .012); clous(g, "fer", [(s * x1 + d, f + .032, z) for d in (-.03, .03) for z in (z0 - .02, z1 + .02)], .014)
        # la potence : son bras, sa volute, ses deux chaînons
        g.fil("fer", (s * .98, -.2, 4.5), (s * .98, .16, 4.5), .02, 6); g.fil("fer", (s * .98, -.2, 4.28), (s * .98, .06, 4.49), .013, 5)
        g.tube("fer", [(s * .98, .16, 4.5), (s * .98, .22, 4.52), (s * .98, .23, 4.46), (s * .98, .18, 4.45)], .012, 5)
        for k in range(3): g.tore("fer", "x" if k % 2 else "y", s * .98, f, 4.42 - .11 * k, .055, .011, (10, 4))
    g.fil("fer", (-1.3, f, 4.5), (1.3, f, 4.5), .018, 6)
    for s in (-1, 1): g.tube("fer", [(s * 1.3, f, 4.5), (s * 1.42, f, 4.52), (s * 1.46, f, 4.62), (s * 1.38, f, 4.68), (s * 1.32, f, 4.62)], .014, 5)
    F = f + .002
    def craie(pts, r=.011, mat="ecru"):
        for a, b in zip(pts, pts[1:]): g.fil(mat, (a[0], F, a[1]), (b[0], F, b[1]), r, 4)
    # CE SOIR, en capitales de craie
    L = {"C": [[(.9, .85), (.6, 1), (.2, .9), (0, .5), (.2, .1), (.6, 0), (.9, .15)]], "E": [[(.8, 1), (0, 1), (0, 0), (.8, 0)], [(0, .52), (.6, .52)]], "S": [[(.85, .85), (.5, 1), (.1, .85), (.15, .6), (.75, .42), (.85, .15), (.45, 0), (0, .15)]],
         "O": [[(.5, 1), (.12, .82), (0, .5), (.12, .18), (.5, 0), (.88, .18), (1, .5), (.88, .82), (.5, 1)]], "I": [[(.3, 1), (.3, 0)]], "R": [[(0, 0), (0, 1), (.6, 1), (.82, .78), (.6, .5), (0, .5)], [(.4, .5), (.85, 0)]]}
    x = -.86
    for c in "CE SOIR":
        if c == " ": x += .16; continue
        for t in L[c]: craie([(x + u * .19, 3.6 + v * .23) for u, v in t])
        x += .27 if c != "I" else .17
    craie([(-1.2, 3.55), (-.4, 3.57), (.5, 3.545), (1.22, 3.565)], .007)
    # le luth, la danseuse, le masque du bouffon, la lune et l'heure : pour qui ne lit pas
    def rond(cx, cz, rx, rz, n=18, a0=0., a1=TOUR): return [(cx + rx * math.cos(a0 + (a1 - a0) * i / n), cz + rz * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    def courbe(pts, mat="ecru", r=.006, pas=5):
        """Un trait de craie qui passe par `pts`, repris d'une main moins sûre."""
        q = [pts[0], *pts, pts[-1]]; fin = [pts[0]]
        for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
            fin += [tuple(.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3) for e in (0, 1)) for t in [k / pas for k in range(1, pas + 1)]]
        craie(fin, r, mat); craie([(x + g.a.uniform(-.004, .004), z + g.a.uniform(-.004, .004)) for x, z in fin[1::2]], r * .6, mat)
    def frotte(x, z, l, h, n, mat="ecru", biais=.35):
        """Un aplat frotté du plat de la craie, en hachures."""
        for k in range(n): craie([(x + l * k / n, z), (x + l * k / n + h * biais, z + h * g.a.uniform(.7, 1))], .0035, mat)
    courbe([(-.92, 2.5), (-1.06, 2.54), (-1.13, 2.7), (-1.06, 2.9), (-.96, 3.04), (-.88, 3.04), (-.78, 2.9), (-.71, 2.7), (-.78, 2.54), (-.92, 2.5)]); courbe(rond(-.92, 2.82, .05, .05, 8)); frotte(-1.06, 2.56, .2, .16, 9)
    for d in (-.035, .035): courbe([(-.92 + d, 3.04), (-.92 + d, 3.36)])
    courbe([(-.96, 3.36), (-.84, 3.37), (-.74, 3.3)]); courbe([(-.92, 3.38), (-.8, 3.42), (-.7, 3.35)])
    for d in (-.018, 0, .018): craie([(-.92 + d, 2.62), (-.92 + d, 3.36)], .0025)
    for k in range(4): craie([(-.79 + .03 * k, 3.31 + .01 * k), (-.77 + .03 * k, 3.45)], .005)
    courbe([(-1.0, 2.63), (-.92, 2.61), (-.84, 2.63)])
    or_ = "jaune"
    courbe([(-.27, 3.26), (-.31, 3.3), (-.3, 3.37), (-.25, 3.39), (-.2, 3.35), (-.21, 3.29), (-.27, 3.26)], or_); courbe([(-.31, 3.36), (-.36, 3.42), (-.33, 3.46), (-.27, 3.42)], or_); frotte(-.31, 3.36, .08, .05, 7, or_)
    courbe([(-.24, 3.26), (-.23, 3.22), (-.17, 3.18), (-.18, 3.08), (-.21, 2.99)], or_); courbe([(-.28, 3.26), (-.29, 3.22), (-.35, 3.18), (-.31, 3.08), (-.3, 2.98)], or_); courbe([(-.3, 2.98), (-.25, 2.96), (-.21, 2.99)], or_); frotte(-.31, 3.0, .08, .15, 8, or_, .1)
    courbe([(-.35, 3.18), (-.47, 3.2), (-.53, 3.3), (-.5, 3.43), (-.46, 3.47)], or_); courbe([(-.17, 3.18), (-.06, 3.12), (.03, 3.16), (.08, 3.26), (.07, 3.3)], or_)
    courbe([(-.3, 2.98), (-.4, 2.88), (-.55, 2.72), (-.62, 2.67)], or_); courbe([(-.21, 2.99), (-.1, 2.9), (.02, 2.78), (.06, 2.7)], or_); courbe([(-.62, 2.67), (-.52, 2.63), (-.44, 2.68), (-.34, 2.62), (-.24, 2.67), (-.14, 2.62), (-.04, 2.68), (.06, 2.7)], or_)
    for a, b in ((-.29, -.46), (-.265, -.33), (-.24, -.2), (-.22, -.06)): courbe([(a, 2.96), ((a + b) / 2 - .02, 2.82), (b, 2.68)], or_, .004)
    courbe([(-.31, 2.63), (-.32, 2.54), (-.3, 2.47), (-.34, 2.45)], or_); courbe([(-.27, 2.64), (-.28, 2.55), (-.27, 2.47)], or_); courbe([(-.16, 2.63), (-.06, 2.58), (.03, 2.6), (.09, 2.57)], or_)
    courbe([(.42, 2.74), (.29, 2.82), (.23, 2.98), (.25, 3.16), (.42, 3.2), (.59, 3.16), (.61, 2.98), (.55, 2.82), (.42, 2.74)]); courbe([(.32, 2.92), (.42, 2.85), (.53, 2.92), (.42, 2.89), (.32, 2.92)])
    for s in (-1, 1): courbe([(.42 + s * .13, 3.05), (.42 + s * .085, 3.09), (.42 + s * .04, 3.05), (.42 + s * .085, 3.03), (.42 + s * .13, 3.05)]); courbe([(.42 + s * .15, 3.12), (.42 + s * .09, 3.15), (.42 + s * .03, 3.12)])
    courbe([(.42, 3.07), (.44, 2.98), (.4, 2.96)]); frotte(.25, 2.86, .06, .24, 5)
    courbe([(.25, 3.16), (.15, 3.3), (.08, 3.28), (.05, 3.2)]); courbe([(.33, 3.19), (.32, 3.36), (.42, 3.46)]); courbe([(.42, 3.46), (.52, 3.36), (.51, 3.19)]); courbe([(.59, 3.16), (.69, 3.3), (.76, 3.28), (.79, 3.2)]); courbe([(.33, 3.19), (.24, 3.32), (.15, 3.3)]); courbe([(.51, 3.19), (.6, 3.32), (.69, 3.3)])
    for a, b in ((.05, 3.18), (.42, 3.48), (.79, 3.18)): courbe(rond(a, b, .02, .02, 6))
    courbe(rond(1.05, 3.24, .15, .15, 14, .75, TOUR - .75), or_); courbe([(1.16, 3.34), (1.07, 3.3), (1.05, 3.24), (1.07, 3.18), (1.16, 3.14)], or_); frotte(.93, 3.16, .06, .14, 6, or_, .1)
    for k in range(7): courbe([(.8 + .066 * k, 2.6), (.805 + .066 * k, 2.7), (.8 + .066 * k, 2.8)], "ecru", .008, 2)  # sept coups
    courbe([(.74, 2.86), (1.0, 2.875), (1.3, 2.86)], "ecru", .004)



def masque_dore(g):
    """Le masque d'acier au bord doré, pendu au mur par son ruban : une moitié de visage, ses joues gravées, l'œil d'une pierre rouge."""
    F, z = -.25, 1.72; n = 18
    bord = [(.17 * math.cos(TOUR * i / n), z + (.2 if math.sin(TOUR * i / n) > 0 else .25) * math.sin(TOUR * i / n)) for i in range(n)]
    aplat(g, "bois", [(u * 1.45, z + (v - z) * 1.32) for u, v in bord], F, .02); aplat(g, "or", bord, F + .012, .02)
    for part, av in ((.93, .03), (.8, .052), (.6, .066)): aplat(g, "acier", [(u * part, z + (v - z) * part) for u, v in bord], F + av - .01, .02)
    f = F + .078
    g.tube("or", [(u * .97, F + .034, z + (v - z) * .97) for u, v in bord + bord[:1]], .012, 6)
    for t in (-1, 1):
        aplat(g, "noir", [(t * .068 + .04 * math.cos(TOUR * i / 8), z + .035 + .017 * math.sin(TOUR * i / 8)) for i in range(8)], f, .004); g.tube("or", [(t * .068 + .046 * math.cos(TOUR * i / 10), f + .002, z + .035 + .023 * math.sin(TOUR * i / 10)) for i in range(11)], .005, 5)
        g.tube("or", [(t * .02, f, z + .09), (t * .07, f + .004, z + .108), (t * .125, f - .016, z + .08)], .007, 5); g.tube("or", [(t * .06, f - .006, z - .05), (t * .1, f - .016, z - .09), (t * .09, f - .016, z - .14), (t * .06, f - .01, z - .12)], .005, 5)
        g.drape("rouge", t * .17 - .03, t * .17 + .03, F + .02, z + .02, z - .44, .012, 2, .006)
    g.fus("acier", [(0, f, z + .07), (0, f + .035, z - .03), (0, f + .02, z - .06)], [(.014, .014), (.026, .022), (.02, .01)], 8); aplat(g, "noir", [(-.045, z - .115), (0, z - .108), (.045, z - .115), (.03, z - .13), (-.03, z - .13)], f, .004)
    g.t("laque", 0, f - .01, z + .15, [(0, .02), (.01, .016), (.016, .006)], 8, "f"); g.t("fer", 0, F + .01, z + .3, [(0, .008), (.03, .012)], 6, "f")


def gradin_de_balcon(g, h=.36):
    """Une marche du balcon, large d'un rang de fauteuils, sa contremarche à panneaux bordée de laiton."""
    g.b("brun", 0, -.01, 0, 2.28, .8, h - .04); plateau(g, "bois", 0, 0, h - .04, 2.3, .86, 5, .04); g.b("laiton", 0, .43, h - .036, 2.3, .012, .03)
    for k in range(4): g.b("bois", -.86 + .573 * k, .394, .05, .5, .012, h - .14)


def gradin_de_balcon_haut(g):
    gradin_de_balcon(g, .72)


def colonne_de_balcon(g):
    """La colonne de bois qui porte le balcon, ses bagues dorées, son chapiteau à consoles."""
    h = 3.86
    g.b("brun", 0, 0, 0, .36, .36, .22, .02); g.t("brun", 0, 0, .22, [(0, .15), (.06, .15), (.1, .115), (.16, .13), (.22, .1), (1.4, .108), (3.0, .088), (3.1, .12), (3.2, .13), (3.3, .13)], 16)
    for z, r in ((.33, .124), (1.3, .112), (1.38, .112), (3.18, .1)): g.tore("or", "z", 0, 0, z, r, .013, (16, 5))
    g.b("brun", 0, 0, h - .34, .4, .4, .12, .02)
    for s in (-1, 1): g.fus("brun", [(s * .1, 0, h - .5), (s * .24, 0, h - .3), (s * .44, 0, h - .17)], [(.05, .05), (.07, .07), (.06, .05)], 8)
    g.b("brun", 0, 0, h - .2, 1.0, .26, .2, .015)


# l'entrée
def guichet_du_theatre(g):
    """La caisse : sa guérite à panneaux, sa tablette, sa grille dorée et son fronton aux deux masques."""
    l, p, h = 1.3, .8, 2.2; f = p / 2
    for s in (-1, 1):
        g.b("brun", s * (l / 2 - .05), f - .05, 0, .1, .1, h - .1, .01); g.b("brun", s * (l / 2 - .05), -f + .05, 0, .1, .1, h - .1, .01)
        g.b("bois", s * (l / 2 - .05), 0, .05, .035, p - .18, h - .2)
    planches(g, "bois", -l / 2 + .1, l / 2 - .1, f - .06, .04, .98, 7, .03, 0)
    for s in (-1, 1):
        g.b("rouge", s * .28, f - .035, .16, .44, .03, .7, .004); rosace(g, "or", s * .28, f - .018, .51, .13)
    g.b("brun", 0, f - .02, 0, l, .1, .1, .01); g.b("brun", 0, f + .02, .98, l + .06, .26, .045, .008)
    g.b("bois", 0, f - .05, 1.72, l - .16, .06, .3); g.b("brun", 0, -.02, h - .12, l + .1, p + .1, .09, .012)
    for k in range(8):
        x = -.49 + .14 * k; g.fil("laiton", (x, f - .05, 1.025), (x, f - .05, 1.72), .008, 6)
    g.fil("laiton", (-.55, f - .05, 1.42), (.55, f - .05, 1.42), .01, 6)
    pts = [(-.62, h - .03), (.62, h - .03), (.4, h + .1), (0, h + .24), (-.4, h + .1)]; aplat(g, "rouge", pts, f - .04, .03); aplat(g, "or", [(-.62, h - .03), (.62, h - .03), (.62, h), (-.62, h)], f - .008, .01)
    for s in (-1, 1):  # la comédie et la tragédie
        x, z = s * .17, h + .075
        aplat(g, "or", cercle(x, z, .085, 12), f - .008, .012)
        for t in (-1, 1): aplat(g, "noir", [(x + t * .034 - .016, z + .022), (x + t * .034 + .016, z + .022), (x + t * .034, z + .036)], f + .005, .004)
        aplat(g, "noir", [(x + .046 * math.cos(math.pi * k / 6), z - .03 - s * .026 * math.sin(math.pi * k / 6)) for k in range(7)], f + .005, .004)
    # la caisse, les billets, la clochette
    g.b("bois", -.36, f + .02, 1.025, .24, .16, .08, .004); g.t("laiton", .4, f + .04, 1.025, [(0, .04), (.012, .042), (.03, .03), (.05, .012), (.062, .006)], 10)
    for k in range(5):
        g.b("papier", .1 + .012 * k, f + .04, 1.025 + .004 * k, .13, .07, .004)


def affiches_de_theatre(g):
    """Trois affiches clouées : la Lune, la Dame et le Diable."""
    F = -.245
    for x in (-.66, 0, .66):
        g.b("bois", x, F - .012, .92, .6, .02, 1.02, .004); g.b("papier", x, F + .004, .96, .54, .006, .94)
        clous(g, "noir", [(x + s * .25, F + .008, z) for s in (-1, 1) for z in (.99, 1.87)], .008)
        for k in range(3):
            g.b("noir", x, F + .009, 1.78 - .055 * k if k else 1.79, (.44, .3, .36)[k], .003, (.05, .014, .014)[k])
        for k in range(2):
            g.b("laque", x, F + .009, 1.04 + .05 * k, .4 - .12 * k, .003, .018)
    z = 1.38; f = F + .008
    # la lune sur les toits
    aplat(g, "nuit", [(-.88, 1.14), (-.44, 1.14), (-.44, 1.64), (-.88, 1.64)], f, .004); aplat(g, "or", cercle(-.66, z + .06, .13, 14, .5, TOUR - 1.1) + cercle(-.605, z + .08, .1, 12, TOUR - 1.05, .65), f + .004, .004)
    for a, h in ((-.82, .16), (-.7, .1), (-.58, .14), (-.49, .2)): aplat(g, "noir", [(a - .05, 1.14), (a + .05, 1.14), (a + .05, 1.14 + h), (a, 1.2 + h), (a - .05, 1.14 + h)], f + .004, .004)
    # la dame à l'éventail
    aplat(g, "ecru", cercle(0, z, .25, 18), f, .003); aplat(g, "rouge", [(-.15, 1.15), (.15, 1.15), (.05, 1.36), (.075, 1.45), (-.075, 1.45), (-.05, 1.36)], f + .003, .004); aplat(g, "ecru", cercle(0, 1.52, .052, 12), f + .008, .004)
    aplat(g, "noir", cercle(0, 1.55, .06, 10, -.2, math.pi + .2) + [(0, 1.545)], f + .006, .004); aplat(g, "or", [(.07, 1.4)] + cercle(.07, 1.4, .13, 6, .3, 1.9), f + .008, .004)
    # le diable en boîte
    aplat(g, "laque", [(.44, 1.14), (.88, 1.14), (.88, 1.64), (.44, 1.64)], f, .004); aplat(g, "noir", cercle(.66, 1.4, .11, 14), f + .004, .004)
    for s in (-1, 1):
        aplat(g, "noir", [(.66 + s * .06, 1.47), (.66 + s * .1, 1.44), (.66 + s * .15, 1.6)], f + .004, .004); aplat(g, "or", [(.66 + s * .06, 1.42), (.66 + s * .02, 1.41), (.66 + s * .05, 1.445)], f + .008, .004)
    aplat(g, "or", [(.66 + .06 * math.cos(math.pi * k / 6), 1.36 - .035 * math.sin(math.pi * k / 6)) for k in range(7)], f + .008, .004)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
