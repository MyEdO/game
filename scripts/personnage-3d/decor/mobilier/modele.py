"""Le mobilier d'Ubersreik selon la bourse de la maison (#7264) : un GLB par décor de `DECORS`, chaque matériau un nœud à son
nom, chaque pièce une coque close (`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, clous, planches, plateau, tourne

TOUR = 2 * math.pi
FACE = (0, 1, 0)


def panneau(g, mat, x, f, z, lx, lz, releve=.012, pointe=None):
    """Un panneau mouluré au front : son cadre, sa table saillante, son losange."""
    for s in (-1, 1):
        g.b(mat, x + s * (lx / 2 - .012), f, z, .024, releve, lz, .002); g.b(mat, x, f, z + (lz - .024) * (s + 1) / 2, lx - .048, releve, .024)
    g.b(mat, x, f - .002, z + .045, lx - .09, releve * .8, lz - .09, .003)
    if pointe:
        u, v = lx * .24, lz * .24
        g.plaque(pointe, [(x - u, f + releve * .4, z + lz / 2), (x, f + releve * .4, z + lz / 2 - v), (x + u, f + releve * .4, z + lz / 2), (x, f + releve * .4, z + lz / 2 + v)], FACE, .008, .003)


def coussin(g, mat, x, f, z, lx, lf, h, n=6):
    """Un coussin rebondi, plat dessous."""
    haut = lambda i, j: h * (.35 + .65 * (1 - abs(2 * i / n - 1) ** 3) * (1 - abs(2 * j / n - 1) ** 3))
    g.nappe(mat, [[(x + lx * (i / n - .5), f + lf * (j / n - .5), z + haut(i, j)) for i in range(n + 1)] for j in range(n + 1)][::-1], (0, 0, -h * .34))


def drap_de_lit(g, mat, x0, x1, lf, z, tombe, e=.018, n=10, plis=.012):
    """Une couverture sur le matelas, qui retombe des deux côtés."""
    prof = [(-1, -tombe), (-1.0, -tombe * .5), (-1.0, -.018), (-.8, .012), (-.3, .02), (.3, .02), (.8, .012), (1.0, -.018), (1.0, -tombe * .5), (1, -tombe)]
    g.nappe(mat, [[(x0 + (x1 - x0) * i / n, u * (lf / 2 + (.014 + plis * math.sin(i * 2.3) if abs(u) == 1 else 0)), z + v + plis * .5 * math.sin(i * 1.7 + 3 * u)) for i in range(n + 1)] for u, v in prof][::-1], (0, 0, -e))


# les coffres
def coffre_de_planches(g):
    """Une caisse à linge : des planches clouées, deux poignées de corde, un bout de jute qui dépasse du couvercle."""
    for s in (-1, 1):
        plateau_debout = [(s * .395, f, .02) for f in (-.18, 0, .18)]
        for x, f, z in plateau_debout:
            g.b("clair", x, f, z, .024, .172, .42 - .01 * g.a.random(), .003)
        for k in range(3):
            g.b("clair", 0, s * .265, .02 + .143 * k, .8 - .012 * g.a.random(), .022, .137, .003)
        g.b("clair", s * .33, .282, .02, .06, .02, .42); g.b("clair", s * .33, -.282, .02, .06, .02, .42)
        g.b("clair", s * .33, 0, 0, .07, .56, .03)
        g.tube("corde", [(s * .407, -.09, .33), (s * .43, -.07, .25), (s * .436, 0, .215), (s * .43, .07, .25), (s * .407, .09, .33)], .011, 5)
        clous(g, "fer", [(s * .33, .292, z) for z in (.08, .22, .37)])
    plateau(g, "clair", 0, .005, .452, .87, .58, 4, .024)
    for s in (-1, 1):
        g.b("clair", s * .3, 0, .474, .06, .55, .02, .003)
    g.nappe("jute", [[(x, f, z + .004 * math.sin(20 * x)) for x in (-.12, -.04, .04, .12, .19)] for f, z in ((.2, .455), (.306, .452), (.318, .4), (.312, .33))][::-1], (0, -.004, -.006))


def coffre_peint(g):
    """Un coffre de mariage peint : fond bleu, deux cadres blancs, une rosace rouge et des feuilles, ferrures plates."""
    g.b("email", 0, 0, .06, .84, .54, .4, .006); g.b("email", 0, 0, .47, .88, .58, .035, .008); g.b("laque", 0, 0, .505, .8, .5, .03, .012); g.b("laque", 0, 0, .03, .88, .58, .04, .006)
    for sx in (-1, 1):
        for sf in (-1, 1):
            g.t("laque", sx * .36, sf * .21, 0, [(0, .03), (.02, .04), (.035, .03)], 8)
    f = .27
    for x in (-.215, .215):
        g.b("faience", x, f, .1, .34, .008, .32, .004); g.b("or", x, f + .003, .115, .31, .007, .29, .003); g.b("faience", x, f + .006, .123, .294, .006, .274, .002)
        for k in range(8):
            a = TOUR * k / 8
            g.plaque("laque", [(x + q * math.cos(a + t), f + .009, .26 + q * math.sin(a + t)) for q, t in ((.022, 0), (.052, -.3), (.078, 0), (.052, .3))], FACE, .004, .001)
        g.t("or", x, f + .009, .26, [(0, .022), (.007, .015)], 9, "f")
        for s in (-1, 1):
            for t in (-1, 1):
                g.plaque("email", [(x + s * (.095 + u), f + .009, .26 + t * (.085 + v)) for u, v in ((0, 0), (.032, .0), (.036, .034), (.02, .018), (.004, .036))], FACE, .004, .001)
    for s in (-1, 1):
        g.b("fer", s * .02, f + .002, .1, .012, .008, .34); g.b("fer", s * .4, f + .002, .43, .03, .01, .05)
    g.b("fer", 0, f + .008, .38, .07, .012, .09, .004); g.t("or", 0, f + .02, .41, [(0, .012), (.004, .01)], 8, "f")


def coffre_sculpte(g):
    """Un coffre de noyer : quatre pieds tournés, trois arcatures au front, un couvercle bombé cerclé de laiton."""
    for sx in (-1, 1):
        for sf in (-1, 1):
            g.t("brun", sx * .37, sf * .22, 0, [(0, .035), (.03, .05), (.06, .045), (.08, .03)], 10)
            tourne(g, "brun", sx * .405, sf * .255, .13, .3, .022, 2, 8)
    g.b("brun", 0, 0, .08, .88, .58, .05, .01); g.b("brun", 0, 0, .13, .8, .5, .3); g.b("brun", 0, 0, .43, .88, .58, .035, .008)
    n, r = 8, .255
    arc = [(math.cos(math.pi * k / n) * r, .465 + .16 * math.sin(math.pi * k / n)) for k in range(n + 1)]
    geometrie.coque(g.m["brun"], [[(x, -f, z) for f, z in arc] for x in (-.42, .42)], "brun")
    for x in (-.36, 0, .36):
        for (a, b), (c, d) in zip(arc, arc[1:]):
            g.fil("laiton", (x, a * 1.012, b + .003), (x, c * 1.012, d + .003), .011, 5)
    f = .25
    for x in (-.26, 0, .26):
        for s in (-1, 1):
            tourne(g, "brun", x + s * .105, f + .008, .15, .17, .013, 1, 7)
        g.plaque("brun", [(x + q * math.cos(t), f, .32 + q * .75 * math.sin(t)) for q, t in [(.12, math.pi * k / 8) for k in range(9)] + [(.088, math.pi * k / 8) for k in range(8, -1, -1)]], FACE, .022, .003)
        for k in range(6):
            a = TOUR * k / 6 + .52
            g.plaque("brun", [(x + q * math.cos(a + t), f, .25 + q * math.sin(a + t)) for q, t in ((.01, 0), (.032, -.35), (.055, 0), (.032, .35))], FACE, .012, .003)
        g.t("or", x, f + .006, .25, [(0, .013), (.008, .008)], 8, "f")
    g.b("laiton", 0, .285, .4, .07, .014, .1, .005); g.t("laiton", 0, .29, .47, [(0, .02), (.012, .016)], 10, "f")


# les armoires et les rayonnages
def armoire_de_planches(g):
    """Une penderie clouée : une porte à écharpe entrouverte sur un bliaud, l'autre moitié en planches."""
    for s in (-1, 1):
        g.b("clair", s * .47, 0, 0, .035, .46, 1.7, .004)
    planches(g, "clair", -.45, .45, -.22, .04, 1.68, 5)
    for z in (.06, 1.66):
        g.b("clair", 0, 0, z, .9, .44, .028, .004)
    g.b("clair", 0, .01, 1.705, 1.0, .52, .03, .006)
    planches(g, "clair", -.45, .0, .225, .1, 1.66, 3)
    for z in (.3, 1.4):
        g.b("clair", -.225, .243, z, .43, .018, .07, .003)
    c, s = math.cos(.42), math.sin(.42); q = lambda u, d: (.45 - u * c + d * s, .22 + u * s * .1 + d * c)  # la porte, ouverte d'un doigt
    for k in range(3):
        a, b = q(.02 + .145 * k, 0), q(.155 + .145 * k, 0)
        g.plaque("clair", [(*a, .1), (*b, .1), (*b, 1.65 - .01 * k), (*a, 1.65)], (s * .1, 1, 0), .02, .003)
    for z in (.3, 1.4):
        a, b = q(.03, .02), q(.43, .02)
        g.plaque("clair", [(*a, z), (*b, z), (*b, z + .07), (*a, z + .07)], FACE, .018, .002); g.fil("fer", (q(0, .04)[0], q(0, .04)[1], z + .035), (*q(.2, .042), z + .035), .009, 5)
    a, b = q(.05, .02), q(.4, .02)
    g.plaque("clair", [(*a, .37), (a[0] - .07, a[1], .37), (*b, 1.4), (b[0] + .07, b[1], 1.4)], FACE, .016, .002)
    g.tube("fer", [(-.03, .245, .86), (-.03, .268, .88), (-.03, .268, .98), (-.03, .245, 1.0)], .008, 5)
    g.fil("clair", (-.44, 0, 1.58), (.44, 0, 1.58), .014, 6)
    for x, m in ((.02, "jute"), (.1, "drap")):
        g.nappe(m, [[(x + .02 * math.cos(j), .17 * (j / 3 - 1), z) for j in range(7)] for z in (1.54, 1.1, .5)], (.02, 0, 0))


def armoire_a_corniche(g):
    """Une armoire de noyer : ses colonnes, ses quatre panneaux à pointe, sa corniche et son fronton."""
    for sx in (-1, 1):
        for sf in (-1, 1):
            g.t("brun", sx * .45, sf * .2, 0, [(0, .035), (.03, .052), (.07, .05), (.09, .03)], 10)
        tourne(g, "brun", sx * .445, .215, .24, 1.55, .03, 3, 10)
        g.b("brun", sx * .445, .21, .2, .075, .075, .045, .004); g.b("brun", sx * .445, .21, 1.785, .075, .075, .045, .004)
    g.b("brun", 0, 0, .09, 1.0, .5, .11, .012); g.b("brun", 0, -.015, .2, .92, .46, 1.63); g.b("brun", 0, 0, 1.83, 1.0, .5, .06, .01); g.b("brun", 0, .005, 1.89, 1.03, .52, .035, .008); g.b("brun", 0, .01, 1.925, 1.06, .54, .03, .006)
    f = .215
    for s in (-1, 1):
        g.b("brun", s * .2, f, .23, .385, .02, 1.57, .004)
        for z, h in ((.27, .62), (.93, .82)):
            panneau(g, "brun", s * .2, f + .014, z, .32, h, .014, "brun")
        for z in (.5, 1.5):
            g.t("laiton", s * .396, f + .01, z, [(0, .009), (.09, .009)], 7)
    g.t("laiton", .025, f + .016, .98, [(0, .016), (.02, .009), (.03, .014), (.038, .006)], 9, "f"); g.b("laiton", .025, f + .01, .92, .03, .006, .1, .003)
    g.plaque("brun", [(-.5, .16, 1.95), (-.42, .16, 2.01), (-.16, .16, 2.06), (-.1, .16, 2.12), (0, .16, 2.15), (.1, .16, 2.12), (.16, .16, 2.06), (.42, .16, 2.01), (.5, .16, 1.95)], FACE, .05, .006)
    g.t("or", 0, .205, 2.06, [(0, .045), (.014, .035), (.02, .012)], 12, "f")


def etagere_de_planches(g):
    """Quatre planches qui plient sur deux montants, calées de corde : pots de terre, un sac, une botte de paille."""
    for s in (-1, 1):
        for f in (-.12, .12):
            g.b("clair", s * .42, f, 0, .035, .045, 1.66 - .05 * g.a.random(), .004)
        g.fil("corde", (s * .4, -.13, .55), (s * .4, .13, .55), .012, 5)
    g.fil("clair", (-.42, -.15, .1), (.42, -.15, 1.55), .014, 5)
    etages = (.12, .55, .98, 1.4)
    for z in etages:
        n = 6
        g.nappe("clair", [[(.45 * (2 * i / n - 1), f, z + .022 - .018 * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)] for f in (.155, -.155)], (0, 0, -.022))
    z = [e + .004 for e in etages]
    g.sac("jute", -.2, 0, z[0], .14, .32); g.t("terre", .2, .01, z[0], [(0, .08), (.08, .13), (.18, .13), (.25, .07), (.28, .085)], 12)
    for x, r, h in ((-.3, .06, .2), (-.12, .075, .16), (.3, .055, .24)):
        g.t("terre", x, 0, z[1], [(0, r * .7), (h * .35, r), (h * .75, r * .75), (h * .88, r * .5), (h, r * .65)], 10)
    g.t("vert", .1, .02, z[1], [(0, .035), (.01, .04), (.14, .04), (.19, .015), (.25, .014), (.26, .018)], 9)
    for k in range(5):
        g.t("terre", -.22 + .004 * k, .01, z[2] + .018 * k, [(0, .05), (.012, .085), (.02, .088)], 12)
    for k in range(9):
        g.fil("ble", (.06 + .03 * (k % 3), -.05 + .035 * (k // 3), z[2] + .03), (.36 + .02 * (k % 2), -.05 + .035 * (k // 3), z[2] + .04 + .02 * (k % 3)), .014, 4)
    g.tore("corde", "x", .22, -.012, z[2] + .05, .065, .009, (10, 4)); g.sac("jute", .24, 0, z[3], .09, .2)
    g.t("terre", -.2, 0, z[3], [(0, .07), (.06, .11), (.13, .11), (.16, .09)], 12)


def bibliotheque_a_fronton(g):
    """Une bibliothèque de noyer : cinq rayons de reliures, deux pilastres, un fronton brisé à boule dorée."""
    g.b("brun", 0, 0, 0, .98, .36, .1, .01); g.b("brun", 0, -.15, .1, .94, .025, 1.75)
    for s in (-1, 1):
        g.b("brun", s * .46, 0, .1, .03, .32, 1.75); g.b("brun", s * .46, .15, .1, .07, .045, 1.75, .006)
        for d in (-.018, 0, .018):
            g.b("brun", s * .46 + d, .172, .2, .008, .01, 1.52)
        g.b("or", s * .46, .155, 1.76, .078, .05, .02, .004)
    g.b("brun", 0, .005, 1.85, .98, .37, .05, .01)
    dos = ("cuir", "rouge", "nuit", "jade", "cuir", "brun")
    for r in range(5):
        z = .1 + .35 * r
        g.b("brun", 0, 0, z, .9, .3, .022, .003)
        x = -.435; n = 0
        while x < .4:
            e = g.a.uniform(.026, .055); h = g.a.uniform(.2, .285)
            if r in (1, 3) and n == 7:
                x += .05
                g.plaque("papier", [(x, .1, z + .03), (x + .09, .1, z + .03), (x + .12, .1, z + .2), (x + .03, .1, z + .2)], FACE, .03, .003); x += .13; n += 1; continue
            m = dos[(n * 5 + r * 3 + int(g.a.random() * 2)) % 6]
            g.b(m, x + e / 2, .01, z + .022, e - .003, .2, h, .004)
            if m != "brun" and e > .033:
                g.b("or", x + e / 2, .11, z + .022 + h * .72, e * .75, .004, .008); g.b("or", x + e / 2, .11, z + .022 + h * .2, e * .75, .004, .006)
            x += e; n += 1
    for s in (-1, 1):
        g.plaque("brun", [(s * .47, .13, 1.9), (s * .06, .13, 1.9), (s * .06, .13, 1.99), (s * .1, .13, 2.03), (s * .16, .13, 2.02)], FACE, .05, .006)
    g.t("or", 0, .15, 1.9, [(0, .035), (.02, .018), (.05, .04), (.09, .045), (.125, .025), (.14, .008)], 12)


# les sièges
def chaise_paillee(g):
    """Une chaise de cuisine : quatre bâtons, deux barreaux de dossier et une assise de paille tressée."""
    for sx in (-1, 1):
        g.fil("clair", (sx * .19, .17, .01), (sx * .185, .16, .46), .02, 7); g.fil("clair", (sx * .18, -.17, .01), (sx * .17, -.22, .93), .02, 7)
        g.fil("clair", (sx * .188, .165, .2), (sx * .178, -.18, .2), .012, 5); g.fil("clair", (sx * .186, .162, .32), (sx * .177, -.185, .32), .012, 5)
    for z in (.17, .3):
        g.fil("clair", (-.188, .167, z), (.188, .167, z), .012, 5)
    for z, l in ((.62, .16), (.76, .165), (.89, .165)):
        g.plaque("clair", [(-l, -.2 - .1 * (z - .6), z), (l, -.2 - .1 * (z - .6), z), (l * .8, -.21 - .1 * (z - .6), z + .055), (-l * .8, -.21 - .1 * (z - .6), z + .055)], FACE, .012, .003)
    q = ((-.19, .17), (.19, .17), (.18, -.18), (-.18, -.18))
    for i in range(4):  # les quatre pans de paille, rang à rang vers le milieu
        a, b = q[i], q[(i + 1) % 4]
        for k in range(7):
            t = 1 - k / 7.4
            g.fil("ble", (a[0] * t, a[1] * t, .452 - .0022 * k), (b[0] * t, b[1] * t, .452 - .0022 * k), .0145, 4)


def chaise_a_haut_dossier(g):
    """Un siège d'apparat : pieds tournés, entretoise, assise et dossier de velours cloutés, couronnement chantourné."""
    for sx in (-1, 1):
        tourne(g, "brun", sx * .21, .19, 0, .42, .027, 2, 9); g.b("brun", sx * .21, -.2, 0, .046, .046, 1.16, .005); g.b("brun", sx * .21, 0, .13, .03, .36, .035, .005)
        g.t("brun", sx * .21, -.2, 1.16, [(0, .02), (.015, .028), (.04, .026), (.06, .01)], 9)
    g.b("brun", 0, 0, .135, .4, .035, .03, .005); g.b("brun", 0, 0, .41, .48, .45, .045, .008)
    coussin(g, "velours", 0, .01, .45, .45, .42, .06)
    g.b("brun", 0, -.2, .56, .38, .03, .05, .005); g.b("brun", 0, -.2, 1.06, .38, .034, .06, .005); g.b("velours", 0, -.185, .6, .36, .035, .47, .012)
    g.plaque("brun", [(-.18, -.215, 1.12), (-.13, -.215, 1.16), (-.08, -.215, 1.15), (0, -.215, 1.2), (.08, -.215, 1.15), (.13, -.215, 1.16), (.18, -.215, 1.12)], FACE, .03, .004)
    clous(g, "laiton", [(s * .165, -.166, .625 + .07 * k) for s in (-1, 1) for k in range(7)] + [(-.14 + .07 * k, -.166, z) for z in (.62, 1.05) for k in range(5)] + [(-.2 + .05 * k, .226, .432) for k in range(9)], .0075)


def tabouret_a_trois_pieds(g):
    """Un tabouret de traite : un rond de bois creusé par l'usage, trois pieds écartés dont la cheville affleure, leurs barreaux."""
    n, k = 20, 4
    creux = lambda q, t: .006 * math.cos(3 * t) * q - .012 * (1 - q * q)
    geometrie.coque(g.m["clair"], [[(r * (1 + .02 * math.cos(3 * t + 1)) * math.cos(t), r * (1 + .02 * math.cos(3 * t + 1)) * math.sin(t), z + (creux(r / .165, t) if haut else 0))
                                    for t in (TOUR * i / n for i in range(n))] for r, z, haut in ((.03, .366, 0), (.15, .366, 0), (.166, .374, 0), (.17, .39, 0), (.166, .404, 0), (.152, .411, 1), (.1, .411, 1), (.04, .411, 1))], "clair")
    pieds = [(TOUR * q / 3 + .5, .03 * g.a.random()) for q in range(3)]
    au = lambda t, z, r: (r * math.cos(t), r * math.sin(t), z)
    for t, _ in pieds:
        g.fus("clair", [au(t, .402, .098), au(t, .3, .118), au(t, .14, .148), au(t, .012, .172)], [(.014, .014), (.021, .021), (.02, .02), (.015, .015)], 9)
    for (t, d), (u, _) in zip(pieds, pieds[1:] + pieds[:1]):
        g.fus("clair", [au(t, .15 + d, .145), tuple((p + q) / 2 for p, q in zip(au(t, .15 + d, .145), au(u, .15 + d, .145))), au(u, .15 + d, .145)], [(.008, .008), (.012, .012), (.008, .008)], 6)


def tabouret_de_velours(g):
    """Un tabouret de salon : pieds tournés, entretoise en croix, coussin de velours clouté."""
    for sx in (-1, 1):
        for sf in (-1, 1):
            tourne(g, "brun", sx * .15, sf * .15, 0, .36, .023, 2, 9)
        g.fil("brun", (-.15, -.15 * sx, .1), (.15, .15 * sx, .1), .013, 6)
    g.t("brun", 0, 0, .09, [(0, .02), (.02, .028), (.04, .012)], 9); g.b("brun", 0, 0, .35, .36, .36, .045, .008); coussin(g, "velours", 0, 0, .39, .355, .355, .07)
    clous(g, "laiton", [(-.14 + .04 * k, .18, .375) for k in range(8)], .007)
    for s in (-1, 1):
        for k in range(8):
            g.t("laiton", s * .18, -.14 + .04 * k, .375, [(-.004 if s > 0 else -.005, .007), (.005 if s > 0 else .004, .007)], 6, "x")


def banc_de_rondin(g):
    """Un demi-tronc fendu sur quatre pieds plantés de biais : son dessus usé, ses fentes, son écorce qui part par plaques."""
    n, rangs = 14, 12
    def rayon(x):
        return .152 * math.sin(math.pi * ((x + .46) / .92 * rangs + 1) / (rangs + 2)) ** .15 * (1 + .035 * math.sin(5 * x + 1) + .02 * math.sin(17 * x))
    def section(i):
        x = -.46 + .92 * i / rangs
        r = rayon(x)
        dessous = [(x, -r * math.cos(math.pi * q / n), .418 - .62 * r * math.sin(math.pi * q / n) * (1 + .05 * math.sin(9 * q + 7 * x))) for q in range(n + 1)]
        dessus = [(x, r * (1 - 2 * q / 7), .426 - .012 * math.sin(math.pi * q / 7) * (.6 + .4 * math.cos(6 * x)) + .002 * math.sin(31 * x + 5 * q)) for q in range(1, 7)]
        return dessous + dessus
    geometrie.coque(g.m["clair"], [section(i) for i in range(rangs + 1)][::-1], "clair")
    for k in range(9):
        x, t, large = -.34 + .085 * k + .03 * g.a.random(), .4 + 2.3 * g.a.random(), .05 + .035 * g.a.random()
        lame = [[(x + large * u, -(rayon(x + large * u) + .004) * math.cos(t + .24 * v), .418 - .65 * (rayon(x + large * u) + .004) * math.sin(t + .24 * v)) for v in (-1, 0, 1)] for u in (-1, -.5, 0, .5, 1)]
        g.nappe("bois", lame, (0, .007 * math.cos(t), .007 * math.sin(t)))
    for sx in (-1, 1):
        for sf in (-1, 1):
            d = .02 * (g.a.random() - .5)
            g.fus("bois", [(sx * .32, sf * .065, .36), (sx * .36, sf * .1 + d, .2), (sx * .4, sf * .138, .012)], [(.022, .022), (.027, .027), (.02, .02)], 8)


def table_ronde_2_bancs(g):
    """Une table de taverne : un rond de planches chevillées sur deux traverses, un fût carré à quatre jambes de force, deux bancs de tréteaux."""
    r, n = 1.2, 7
    l = 2 * r / n
    for k in range(n):
        f0, f1, dz = -r + l * k + .005, -r + l * (k + 1) - .005, .006 * g.a.random()
        bord = lambda f: math.sqrt(max(r * r - f * f, .02))
        fs = [f0 + (f1 - f0) * q / 5 for q in range(6)]
        g.plaque("bois", [(bord(f), f, .91 + dz) for f in fs] + [(-bord(f), f, .91 + dz) for f in fs[::-1]], (0, 0, 1), .05, .005)
        for x in (-.42, .42):
            g.t("fer", x, (f0 + f1) / 2, .958 + dz, [(0, .011), (.004, .009), (.006, .003)], 7)
    for x in (-.42, .42):
        g.b("bois", x, 0, .85, .13, 2 * math.sqrt(r * r - .42 ** 2) - .3, .06, .01)
    g.b("bois", 0, 0, .06, .17, .17, .8, .018); g.b("bois", 0, 0, .8, .98, .15, .055, .01)
    for c, s in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        g.b("bois", c * .3, s * .3, 0, *((.52, .12) if c else (.12, .52)), .075, .012)
        g.fus("bois", [(c * .07, s * .07, .52), (c * .26, s * .26, .68), (c * .42, s * .42, .84)], [(.032, .04)] * 3, 4)
        g.fus("bois", [(c * .07, s * .07, .32), (c * .25, s * .25, .16), (c * .46, s * .46, .06)], [(.03, .038)] * 3, 4)
    for s in (-1, 1):
        x = s * 1.35
        for k in (-1, 1):
            g.b("bois", x + k * .118, .01 * g.a.random(), .488, .224, 1.8 + .03 * g.a.random(), .046, .008)
            f = k * .66
            g.b("bois", x, f, .43, .44, .09, .058, .008); g.b("bois", x, f, .15, .36, .05, .06, .006)
            for t in (-1, 1):
                g.fus("bois", [(x + t * .13, f, .44), (x + t * .225, f, .01)], [(.03, .034), (.026, .03)], 4)
            for t in (-1, 1):
                g.t("fer", x + t * .118, f, .534, [(0, .01), (.003, .009), (.005, .003)], 7)
        g.b("bois", x, 0, .165, .05, 1.44, .035, .005)


def banc_a_dossier(g):
    """Un banc de salle : dossier à trois arcades, accoudoirs tournés, long coussin de velours."""
    for sx in (-1, 1):
        for f in (-.18, .17):
            tourne(g, "brun", sx * .44, f, 0, .42, .026, 1, 9)
        g.b("brun", sx * .44, -.18, .42, .045, .045, .535, .005); tourne(g, "brun", sx * .44, .16, .42, .22, .02, 1, 8); g.b("brun", sx * .44, -.01, .64, .055, .4, .03, .008)
    g.b("brun", 0, 0, .4, .94, .4, .04, .006); coussin(g, "velours", 0, .015, .44, .84, .35, .06)
    g.b("brun", 0, -.18, .54, .86, .03, .035, .004); g.b("brun", 0, -.18, .88, .92, .035, .06, .006)
    for x in (-.28, 0, .28):
        for s in (-1, 1):
            tourne(g, "brun", x + s * .115, -.18, .575, .2, .014, 1, 7)
        g.plaque("brun", [(x + q * math.cos(t), -.193, .775 + q * .8 * math.sin(t)) for q, t in [(.135, math.pi * k / 6) for k in range(7)] + [(.1, math.pi * k / 6) for k in range(6, -1, -1)]], FACE, .026, .003)


# les lits, la tête vers -x
def lit_de_planches(g):
    """Une couchette de planches : paille qui dépasse, sac de jute, une couverture de laine rapiécée."""
    for s in (-1, 1):
        g.b("clair", 0, s * .45, .12, 1.98, .025, .2, .004)
        for x in (-.97, .97):
            g.b("clair", x, s * .42, 0, .06, .06, .62 if x < 0 else .4, .005)
    for x, h, n in ((-1.0, .56, 3), (1.0, .34, 2)):
        for k in range(n):
            g.b("clair", x, 0, .08 + h / n * k, .025, .9, h / n - .008, .003)
    g.b("clair", 0, 0, .13, 1.94, .88, .02)
    for k in range(9):  # le lacis du sommier, noué par-dessus les longerons
        for s in (-1, 1):
            g.tube("corde", [(-.8 + .2 * k, s * .435, .17), (-.8 + .2 * k, s * .435, .328), (-.8 + .2 * k, s * .467, .328), (-.8 + .2 * k, s * .467, .2)], .008, 4)
    g.b("ble", 0, 0, .15, 1.92, .86, .12, .03)
    for k in range(46):
        a = g.a.uniform(0, TOUR); s = -1 if k % 2 else 1; x = g.a.uniform(-.92, .92); f = s * g.a.uniform(.38, .44)
        g.fil("ble", (x, f, .27), (x + .1 * math.cos(a), f + s * abs(.045 * math.sin(a)), .27 + g.a.uniform(-.0, .05)), .004, 3)
    drap_de_lit(g, "jute", -.93, .9, .8, .3, .02, .03); coussin(g, "jute", -.72, 0, .31, .36, .6, .1)
    drap_de_lit(g, "laine", -.3, .93, .86, .325, .13, .016)
    for x, f, l in ((.1, .12, .17), (.55, -.16, .2), (.3, -.05, .12)):
        g.b("jute", x, f, .33, l, l * .8, .024, .004)


def _lit_a_colonnettes(g, lf, couvre):
    d = lf / 2
    for s in (-1, 1):
        tourne(g, "brun", -1.08, s * d, 0, 1.5, .042, 4, 10); tourne(g, "brun", 1.02, s * d, 0, 1.02, .042, 3, 10); g.b("brun", -.03, s * d, .22, 2.05, .035, .14, .006)
        g.t("or", -1.08, s * d, 1.5, [(0, .02), (.015, .035), (.045, .035), (.075, .008)], 10); g.t("or", 1.02, s * d, 1.02, [(0, .02), (.015, .035), (.045, .035), (.075, .008)], 10)
    g.b("brun", 1.02, 0, .22, .035, lf, .4, .006)
    n = 10  # le chevet chantourné et sa coquille
    haut = [(d * (1 - 2 * k / n), 1.0 + .22 * (1 - abs(1 - 2 * k / n) ** 2.2)) for k in range(n + 1)]
    g.plaque("brun", [(-1.1, d, .3), *[(-1.1, f, z) for f, z in haut], (-1.1, -d, .3)], (1, 0, 0), .04, .006)
    for k in range(7):
        a = math.pi * (k + .5) / 7
        g.plaque("or", [(-1.06, q * math.cos(a + t), .98 + q * math.sin(a + t)) for q, t in ((.02, 0), (.09, -.18), (.12, 0), (.09, .18))], (1, 0, 0), .012, .003)
    g.b("ecru", -.03, 0, .3, 2.04, lf - .06, .2, .04)
    m = 2 if lf > 1.2 else 1
    for k in range(m):
        f = (k - (m - 1) / 2) * lf * .48
        coussin(g, "ecru", -.8, f, .5, .4, min(.72, lf * .74 / m), .15); coussin(g, "drap", -.66, f, .53, .28, min(.5, lf * .5 / m), .15)
    drap_de_lit(g, couvre, -.42, 1.0, lf - .04, .525, .24, .02); drap_de_lit(g, "drap", -.52, -.36, lf - .03, .53, .22, .022, 3)
    for s in (-1, 1):
        for q, k in ((.36, 1), (.33, .94)):
            g.fil("or", (-.28, s * lf * q, .5625), (.88, s * lf * q, .5625), .004, 4)
    for x in (-.02, .3, .62):
        g.plaque("or", [(x + u, v, .556) for u, v in ((-.11, 0), (0, -.11), (.11, 0), (0, .11))], (0, 0, 1), .012, .002); g.plaque(couvre, [(x + u, v, .56) for u, v in ((-.07, 0), (0, -.07), (.07, 0), (0, .07))], (0, 0, 1), .012, .002)


def lit_a_colonnettes(g):
    """Un lit de maître à une place : quatre colonnettes, un chevet à coquille, deux oreillers, un couvre-lit de velours galonné."""
    _lit_a_colonnettes(g, .98, "velours")


def lit_double_a_colonnettes(g):
    """Le même à deux places, son couvre-lit bleu nuit."""
    _lit_a_colonnettes(g, 1.48, "nuit")


# les tables et les bureaux
def table_a_treteaux(g):
    """Quatre planches sur deux tréteaux, un pichet et une écuelle ébréchés."""
    plateau(g, "clair", 0, 0, .73, .96, .82, 4, .032)
    for x in (-.32, .32):
        g.b("clair", x, 0, .665, .06, .76, .06, .005)
        for s in (-1, 1):
            for d in (-1, 1):
                g.fil("clair", (x + d * .015, s * .3, .67), (x + d * .11, s * .36, .015), .021, 6)
            g.fil("clair", (x - .08, s * .343, .22), (x + .08, s * .343, .22), .013, 5)
        g.fil("clair", (x, -.34, .22), (x, .34, .22), .014, 5)
    g.t("terre", .2, -.12, .763, [(0, .042), (.008, .048), (.03, .062), (.06, .07), (.095, .064), (.125, .047), (.145, .041), (.17, .044), (.185, .052), (.181, .046), (.15, .036), (.11, .04)], 24); g.tube("terre", [(.26, -.12, .905), (.3, -.12, .89), (.305, -.12, .85), (.262, -.12, .815)], .009, 8)
    g.t("terre", -.12, .1, .763, [(0, .04), (.008, .042), (.02, .066), (.045, .088), (.045, .081), (.024, .058), (.013, .03)], 24)


def table_a_balustres(g):
    """Une table de noyer : quatre balustres, une ceinture à pointes, un chemin de velours frangé d'or, une coupe et deux verres."""
    for sx in (-1, 1):
        for sf in (-1, 1):
            tourne(g, "brun", sx * .38, sf * .33, .03, .62, .042, 2, 11); g.t("brun", sx * .38, sf * .33, 0, [(0, .03), (.015, .045), (.035, .03)], 10)
        g.b("brun", sx * .38, 0, .1, .045, .62, .04, .008)
    g.b("brun", 0, 0, .105, .74, .04, .035, .008); g.b("brun", 0, 0, .65, .86, .76, .085, .005); g.b("brun", 0, 0, .735, .97, .87, .035, .012)
    for s in (-1, 1):
        for k in range(7):
            g.plaque("brun", [(-.36 + .12 * k + u, s * .38, .692 + v) for u, v in ((-.045, 0), (0, -.03), (.045, 0), (0, .03))][::s], (0, s, 0), .012, .004)
    z = .77
    g.nappe("velours", [[(x, f, h) for x in (-.17, -.06, .06, .17)] for f, h in ((-.447, .6), (-.445, .76), (-.43, z + .008), (0, z + .008), (.43, z + .008), (.445, .76), (.447, .6))][::-1], (0, 0, -.007))
    for s in (-1, 1):
        for k in range(12):
            g.fil("or", (-.16 + .029 * k, s * .443, .605), (-.16 + .029 * k, s * .443, .565), .005, 4)
    g.t("argent", 0, 0, z + .008, [(0, .06), (.012, .055), (.02, .015), (.07, .012), (.085, .06), (.12, .115), (.128, .11), (.095, .03)], 16)
    for k, (x, f) in enumerate(((-.03, .01), (.04, .02), (.0, -.04), (.01, .015))):
        g.t("velours" if k % 2 else "or", x, f, z + .105 + (.045 if k == 3 else 0), [(0, .015), (.02, .034), (.045, .034), (.062, .012)], 9)
    for x, f in ((-.3, .22), (.3, -.2)):
        g.t("verre", x, f, z, [(0, .032), (.006, .03), (.01, .006), (.07, .006), (.085, .028), (.14, .036), (.144, .033), (.09, .02)], 11)


def bureau_de_planches(g):
    """Un pupitre de fortune : un plateau sur deux caisses, des feuilles sous un caillou, un encrier de terre, un bout de chandelle éteint."""
    plateau(g, "clair", 0, 0, .7, 1.52, .72, 4, .032)
    for s in (-1, 1):
        for z in (0, .347):
            for sf in (-1, 1):
                for k in range(2):
                    g.b("clair", s * .52, sf * .27, z + .176 * k + .01, .42, .02, .166, .003)
            for e in (-1, 1):
                g.b("clair", s * .52 + e * .2, 0, z + .01, .02, .52, .342, .003)
            g.b("clair", s * .52, 0, z + .01, .39, .52, .018)
    z = .735
    for k, (x, f, a) in enumerate(((-.1, .05, .1), (-.06, .07, -.12), (.18, .02, .3))):
        c, s = math.cos(a), math.sin(a)
        g.plaque("papier", [(x + u * c - v * s, f + u * s + v * c, z + .003 * k) for u, v in ((-.1, -.14), (.1, -.14), (.1, .14), (-.1, .14))], (0, 0, 1), .002, .0004)
        for j in range(6):
            g.b("noir", x, f - .09 + .035 * j, z + .0025 + .003 * k, .13 - .02 * (j % 3), .005, .0008)
    g.t("terre", -.42, -.1, z, [(0, .035), (.03, .042), (.05, .03), (.06, .02)], 10); g.fil("sel", (-.42, -.1, z + .04), (-.36, -.16, z + .26), .006, 4)
    g.plaque("sel", [(-.4, -.12, z + .1), (-.35, -.165, z + .29), (-.385, -.165, z + .2)], (.4, .6, .3), .003, .0005)
    g.t("terre", .45, -.12, z, [(0, .05), (.01, .065), (.014, .06)], 10); g.t("cire", .45, -.12, z + .012, [(0, .026), (.05, .022), (.058, .008)], 8)


def bureau_a_caissons(g):
    """Un bureau de maître : deux caissons de tiroirs, un cuir doré au fer, le registre ouvert, l'encrier et deux bougies éteintes."""
    for s in (-1, 1):
        g.b("brun", s * .56, 0, .05, .42, .7, .6, .008); g.b("brun", s * .56, 0, 0, .46, .74, .05, .01)
        for k in range(3):
            z = .08 + .185 * k
            for face in (1, -1):
                g.b("brun", s * .56, face * .353, z, .36, .014, .165, .005); g.b("brun", s * .56, face * .36, z + .025, .3, .012, .115, .004)
                g.t("laiton", s * .56, face * .366, z + .082, [(0, .013), (.012 * face, .007), (.022 * face, .013), (.028 * face, .005)][::1], 8, "f")
    g.b("brun", 0, 0, .57, .72, .66, .08, .006); g.b("brun", 0, 0, .65, 1.6, .8, .03, .008); g.b("brun", 0, 0, .68, 1.56, .77, .02, .005)
    z = .7
    g.b("cuir", 0, 0, z - .004, 1.3, .56, .007, .002)
    for s in (-1, 1):
        g.b("laiton", 0, s * .27, z + .001, 1.26, .006, .004); g.b("laiton", s * .63, 0, z + .001, .006, .54, .004)
    for s in (-1, 1):
        g.nappe("papier", [[(s * .19 * i / 5, f, z + .012 + .03 * math.sin(math.pi * min(1, .15 + i / 5.6))) for i in range(6)][::s] for f in (.17, -.13)], (0, 0, -.012))
        for j in range(7):
            g.b("noir", s * .1, -.09 + .033 * j, z + .0395, .1, .005, .003)
    g.b("rouge", 0, .02, z + .001, .42, .33, .008, .002)
    g.b("laiton", -.42, -.2, z, .22, .11, .02, .006)
    for x in (-.48, -.37):
        g.t("laiton", x, -.2, z + .02, [(0, .03), (.03, .032), (.04, .02), (.048, .022)], 10)
    g.fil("sel", (-.48, -.2, z + .05), (-.43, -.27, z + .3), .005, 4); g.plaque("sel", [(-.465, -.22, z + .13), (-.425, -.275, z + .33), (-.455, -.28, z + .24)], (.4, .6, .3), .003, .0005)
    for x in (.42, .52):
        g.bougie(x, -.22 + (x - .42) * .6, z, .15 if x < .5 else .1, allumee=False)
    for k, m in enumerate(("cuir", "rouge", "cuir")):
        g.b(m, .5 - .02 * k, .15, z + .04 * k, .2 - .02 * k, .14, .037, .006); g.b("papier", .5 - .02 * k, .154, z + .04 * k + .006, .19 - .02 * k, .142, .025)


# les lumières
def roue_aux_bougies(g):
    """Une vieille roue de charrette pendue à trois cordes : ses rais, son bandage, huit chandelles qui ont coulé."""
    z, r = 2.4, .58
    n = 24
    g.t("bois", 0, 0, z - .06, [(0, .07), (.03, .09), (.1, .09), (.13, .06)], 12)
    for k in range(8):
        a = TOUR * k / 8
        g.fil("bois", (.08 * math.cos(a), .08 * math.sin(a), z), ((r - .02) * math.cos(a), (r - .02) * math.sin(a), z), .02, 6)
        a += TOUR / 16; x, f = r * math.cos(a), r * math.sin(a)
        g.t("fer", x, f, z + .04, [(0, .045), (.008, .05), (.012, .03)], 9); h = g.a.uniform(.07, .13); g.t("cire", x, f, z + .05, [(0, .032), (.02, .024), (h, .02), (h + .01, .008)], 8); g.flamme(x, f, z + .058 + h, .055)
    for a, b, m, e in ((r - .045, r + .035, "bois", .04), (r + .03, r + .048, "fer", .03)):
        for k in range(n):
            t, u = TOUR * k / n, TOUR * (k + 1) / n
            g.plaque(m, [(q * math.cos(w), q * math.sin(w), z - e) for q, w in ((a, t), (b, t), (b, u), (a, u))], (0, 0, 1), 2 * e, .003)
    for k in range(3):
        a = TOUR * k / 3 + .2
        g.fil("corde", (r * .97 * math.cos(a), r * .97 * math.sin(a), z), (0, 0, 2.98), .012, 5); g.tore("corde", "z", r * math.cos(a), r * math.sin(a), z + .045, .03, .012, (8, 4))
    g.t("corde", 0, 0, 2.95, [(0, .02), (.03, .035), (.06, .02), (.15, .014)], 8)


def lustre_de_laiton(g):
    """Un lustre à boule : son fût tourné, deux étages de bras en S, douze bougies."""
    g.t("laiton", 0, 0, 2.29, [(0, .012), (.02, .03), (.05, .025), (.07, .05), (.13, .1), (.2, .115), (.27, .09), (.31, .035), (.36, .03), (.4, .055), (.45, .05), (.5, .022), (.58, .03), (.63, .02), (.7, .012)], 16)
    g.fil("laiton", (0, 0, 2.95), (0, 0, 3.09), .009, 6); g.tore("laiton", "x", 0, 0, 3.0, .026, .006, (10, 4))
    for n, r, z, d in ((8, .62, 2.55, .06), (4, .34, 2.78, .4)):
        for k in range(n):
            a = TOUR * k / n + d; c, s = math.cos(a), math.sin(a); q = lambda u, h: (u * c, u * s, h)
            g.tube("laiton", [q(.05, z), q(r * .3, z - .07), q(r * .62, z - .1), q(r * .9, z - .06), q(r, z)], .011, 6)
            g.tube("laiton", [q(r * .52, z - .1), q(r * .46, z - .04), q(r * .55, z - .02), q(r * .6, z - .055)], .007, 5)
            x, f = r * c, r * s
            g.t("laiton", x, f, z, [(0, .014), (.01, .055), (.018, .058), (.022, .02), (.045, .022)], 10); g.t("cire", x, f, z + .04, [(0, .017), (.11, .016), (.118, .006)], 7); g.flamme(x, f, z + .158, .055)


def chandelle_au_clou(g):
    """Une planchette clouée au mur, un rond de fer blanc pour renvoyer la lumière, une chandelle de suif."""
    f = -.25
    g.b("clair", 0, f, 1.45, .13, .022, .4, .004); g.b("clair", 0, f + .075, 1.47, .13, .14, .02, .004)
    g.plaque("clair", [(-.01, f + .01, 1.47), (-.01, f + .12, 1.47), (-.01, f + .01, 1.38 + .075)], (1, 0, 0), .02, .002)
    g.t("argent", 0, f + .011, 1.7, [(0, .085), (.006, .09), (.012, .084)], 26, "f"); clous(g, "fer", [(0, f + .012, 1.82), (0, f + .012, 1.55)], .009)
    g.t("fer", 0, f + .085, 1.49, [(0, .04), (.006, .046), (.01, .02)], 20); g.t("cire", 0, f + .085, 1.496, [(0, .03), (.02, .02), (.11, .018), (.12, .008)], 14); g.flamme(0, f + .085, 1.616, .06)


def applique_au_miroir(g):
    """Une applique de salon : un cadre de laiton à coquille, un miroir qui double la flamme, deux bras en S."""
    f = -.25; ovale = lambda a, b, n=20: [(a * math.cos(TOUR * k / n), 1.72 + b * math.sin(TOUR * k / n)) for k in range(n)]
    g.plaque("laiton", [(x, f, z) for x, z in ovale(.17, .24)], FACE, .022, .006); g.plaque("argent", [(x, f + .018, z) for x, z in ovale(.125, .19)], FACE, .01, .003)
    for k in range(20):
        a = TOUR * k / 20
        g.t("laiton", .15 * math.cos(a), f + .02, 1.72 + .217 * math.sin(a), [(0, .013), (.008, .009)], 6, "f")
    for k in range(5):
        a = math.pi * (k + .5) / 5
        g.plaque("laiton", [(q * math.cos(a + t), f + .01, 1.94 + q * math.sin(a + t)) for q, t in ((.012, 0), (.055, -.24), (.075, 0), (.055, .24))], FACE, .014, .003)
    for s in (-1, 1):
        g.tube("laiton", [(0, f + .02, 1.5), (s * .1, f + .1, 1.46), (s * .2, f + .15, 1.5), (s * .24, f + .16, 1.59)], .01, 6); g.tube("laiton", [(s * .12, f + .11, 1.465), (s * .08, f + .12, 1.52), (s * .13, f + .12, 1.545)], .007, 5)
        g.t("laiton", s * .24, f + .16, 1.585, [(0, .012), (.012, .05), (.02, .052), (.024, .02), (.045, .022)], 11); g.t("cire", s * .24, f + .16, 1.625, [(0, .017), (.12, .016), (.128, .006)], 8); g.flamme(s * .24, f + .16, 1.752, .06)
    g.t("laiton", 0, f + .005, 1.49, [(0, .04), (.02, .03), (.035, .012)], 10, "f")


def miroir_dore(g):
    """Un grand miroir de pied : cadre doré à feuillages, glace biseautée, sur ses deux griffes."""
    for s in (-1, 1):
        g.b("brun", s * .3, 0, 0, .06, .42, .05, .01); g.b("brun", s * .33, 0, .05, .045, .05, 1.0, .006); g.t("or", s * .33, 0, 1.05, [(0, .02), (.015, .032), (.045, .03), (.07, .008)], 9)
        g.t("or", s * .305 if s > 0 else -.33, 0, .82, [(0, .02), (.025, .02)], 9, "x")
    n = 24; z0 = .82
    forme = lambda a, b: [(a * math.copysign(abs(math.cos(t)) ** .7, math.cos(t)), z0 + b * math.copysign(abs(math.sin(t)) ** .7, math.sin(t))) for t in (TOUR * (k + .5) / n for k in range(n))]
    g.plaque("or", [(x, -.02, z) for x, z in forme(.3, .64)], FACE, .045, .012); g.plaque("argent", [(x, .02, z) for x, z in forme(.235, .565)], FACE, .012, .008)
    for k in range(n):
        x, z = forme(.268, .603)[k]; a = math.atan2(z - z0, x * 2)
        g.plaque("or", [(x + q * math.cos(a + 1.2 + t), .022, z + q * math.sin(a + 1.2 + t)) for q, t in ((.034, 0), (.02, 1.3), (.026, math.pi), (.02, -1.3))], FACE, .016, .005)
    for k in range(5):
        a = math.pi * (k + .5) / 5
        g.plaque("or", [(q * math.cos(a + t), .0, 1.45 + q * .95 * math.sin(a + t)) for q, t in ((.015, 0), (.07, -.25), (.1, 0), (.07, .25))], FACE, .025, .005)


# ce qui se range
def caisse_a_claire_voie(g):
    """Une caisse à claire-voie, ses lattes écartées sur la paille et les choux."""
    for sx in (-1, 1):
        for sf in (-1, 1):
            g.b("clair", sx * .4, sf * .33, 0, .05, .05, .6, .004)
        for k in range(4):
            g.b("clair", sx * .437, 0, .04 + .145 * k, .02, .7, .1 - .01 * g.a.random(), .003)
    for sf in (-1, 1):
        for k in range(4):
            g.b("clair", 0, sf * .367, .04 + .145 * k, .88, .02, .1 - .01 * g.a.random(), .003)
            clous(g, "fer", [(s * .4, .379, .085 + .145 * k) for s in (-1, 1)] if sf > 0 else [])
    plateau(g, "clair", 0, 0, .03, .82, .66, 4, .02); g.b("ble", 0, 0, .05, .8, .64, .34, .04)
    for k in range(34):
        a, x, f = g.a.uniform(0, TOUR), g.a.uniform(-.34, .34), g.a.uniform(-.26, .26)
        g.fil("ble", (x, f, .39), (x + .12 * math.cos(a) * .6, f + .1 * math.sin(a) * .6, .39 + g.a.uniform(.02, .07)), .004, 3)
    for k, (x, f, r) in enumerate(((-.24, .12, .13), (.03, .14, .125), (.27, .1, .13), (-.16, -.14, .125), (.13, -.13, .135), (.3, -.18, .1), (.02, .0, .12))):
        z = .4 if k < 6 else .54
        g.t("vegetal", x, f, z, [(0, r * .5), (r * .35, r * .92), (r * .9, r), (r * 1.35, r * .75), (r * 1.6, r * .25)], 9)
        for j in range(6):
            a = TOUR * j / 6 + k; c, s = math.cos(a), math.sin(a)
            g.plaque("vegetal", [(x + r * (.8 * c - .5 * s), f + r * (.8 * s + .5 * c), z + r * .1), (x + r * (.8 * c + .5 * s), f + r * (.8 * s - .5 * c), z + r * .1), (x + r * 1.3 * c + r * .42 * s, f + r * 1.3 * s - r * .42 * c, z + r * .95), (x + r * 1.3 * c - r * .42 * s, f + r * 1.3 * s + r * .42 * c, z + r * .95)], (c, s, .3), .008, .002)


def tonneau_ouvert(g):
    """Un fût défoncé plein de pommes, son couvercle appuyé contre lui."""
    n = 14
    for k in range(n):  # les douelles, dont le dedans se voit
        a, b = TOUR * k / n, TOUR * (k + .97) / n
        for (z0, r0), (z1, r1) in zip([(0, .29), (.2, .335), (.42, .35), (.64, .335)], [(.2, .335), (.42, .35), (.64, .335), (.84, .3)]):
            m = (a + b) / 2
            g.plaque("bois", [(r0 * math.cos(a), r0 * math.sin(a), z0), (r0 * math.cos(b), r0 * math.sin(b), z0), (r1 * math.cos(b), r1 * math.sin(b), z1), (r1 * math.cos(a), r1 * math.sin(a), z1)], (-math.cos(m), -math.sin(m), 0), .022, .001)
    for z, r in ((.08, .312), (.24, .345), (.6, .345), (.77, .32)):
        g.tore("fer", "z", 0, 0, z, r, .012, (20, 4))
    g.t("bois", 0, 0, .68, [(0, .29), (.02, .29)], 14)
    for k, (r, m, z) in enumerate(((.21, 9, .7), (.1, 5, .73), (0, 1, .77), (.16, 5, .775))):
        for j in range(m):
            a = TOUR * j / m + k * .7; x, f = r * math.cos(a), r * math.sin(a); q = .052
            g.t("rouge" if (j + k) % 3 else "vegetal", x, f, z, [(0, q * .4), (q * .5, q * .95), (q * 1.1, q), (q * 1.6, q * .6), (q * 1.55, q * .15)], 8)


# les tableaux, le dos au mur
def cadre_de_tableau(g, mat, filet, lx, lz, z, f=-.25, large=.06):
    """Un cadre à gorge, son filet et ses coins."""
    for s in (-1, 1):
        for d, e, m in ((0, .03, mat), (large * .72, .038, filet)):
            l = large * .7 if d == 0 else large * .28
            g.b(m, s * (lx / 2 - d - l / 2), f + e / 2, z + d, l, e, lz - 2 * d, .003); g.b(m, 0, f + e / 2, z + (lz - d - l if s > 0 else d), lx - 2 * d - 2 * l, e, l, .003)
        for t in (0, 1):
            g.b(filet, s * (lx / 2 - large * .35), f + .02, z + (lz - large) * t + .008, large * .5, .044, large * .72, .01)


class Toile:
    """Une toile de demi-largeur `a` et de demi-hauteur `b` : ses plages de couleur, du fond au front, en parts d'elle."""

    def __init__(self, g, fond, a, b, z, f=-.245):
        self.g, self.a, self.b, self.z, self.f, self.rang = g, a, b, z, f, 0
        g.b(fond, 0, f + .003, z - b, 2 * a, .006, 2 * b)

    def __call__(self, mat, pts, e=.0025):
        self.rang += 1
        f = self.f + .005 + .0011 * self.rang
        self.g.plaque(mat, [(x * self.a, f, self.z + y * self.b) for x, y in pts], FACE, e, .0006)

    def rond(self, mat, x, y, u, v, n=14, t0=0., t1=TOUR):
        self(mat, [(x + u * math.cos(t0 + (t1 - t0) * k / n), y + v * math.sin(t0 + (t1 - t0) * k / n)) for k in range(n + (t1 - t0 < TOUR))])


def portrait_de_dame(g):
    """Une dame au col montant : robe de velours, coiffe de perles, collier."""
    cadre_de_tableau(g, "or", "laiton", .66, .84, 1.28)
    t = Toile(g, "nuit", .27, .36, 1.7)
    t("velours", [(-.95, -1), (.95, -1), (.86, -.62), (.5, -.4), (.24, -.3), (-.24, -.3), (-.5, -.4), (-.86, -.62)]); t("ivoire", [(-.2, -.42), (0, -.56), (.2, -.42), (.15, -.1), (-.15, -.1)])
    t.rond("cuir", 0, .2, .4, .36); t.rond("ivoire", 0, .1, .27, .3); t("cuir", [(-.28, .16), (-.2, .34), (0, .4), (.2, .34), (.28, .16), (.31, .4), (0, .56), (-.31, .4)])
    for k in range(9):
        a = math.pi * k / 8; t.rond("ecru", .32 * math.cos(a), .24 + .3 * math.sin(a), .032, .026, 6)
        t.rond("laiton", -.19 + .0475 * k, -.36 - .1 * math.sin(math.pi * k / 8), .024, .02, 6)
    for s in (-1, 1):
        t.rond("nuit", s * .1, .13, .04, .017, 6); t("cuir", [(s * .05, .205), (s * .16, .175), (s * .16, .19), (s * .05, .225)][::s])
    t("ecru", [(-.01, .12), (.02, .0), (-.03, .0)]); t("velours", [(-.07, -.06), (0, -.045), (.07, -.06), (0, -.085)])


def portrait_d_ancien(g):
    """Un ancêtre à grande barbe blanche, bonnet rouge et chaîne d'or, dans un cadre sombre."""
    cadre_de_tableau(g, "brun", "or", .66, .84, 1.28)
    t = Toile(g, "noir", .27, .36, 1.7)
    t("laine", [(-1, -1), (1, -1), (.95, -.55), (.6, -.26), (-.6, -.26), (-.95, -.55)])
    for s in (-1, 1):
        t("brun", [(s * 1, -1), (s * .42, -1), (s * .3, -.3), (s * .62, -.24), (s * .97, -.52)][::s])
    t.rond("ivoire", 0, .16, .29, .3); t("rouge", [(-.36, .3), (.36, .3), (.4, .46), (.3, .66), (.05, .76), (-.28, .68), (-.4, .46)]); t("or", [(-.37, .28), (.37, .28), (.38, .35), (-.38, .35)])
    t("ecru", [(-.3, .12), (-.2, .0), (0, .03), (.2, .0), (.3, .12), (.36, -.2), (.24, -.55), (.08, -.78), (0, -.72), (-.08, -.78), (-.24, -.55), (-.36, -.2)])
    for s in (-1, 1):
        t.rond("noir", s * .11, .17, .04, .018, 6); t("ecru", [(s * .04, .22), (s * .18, .22), (s * .2, .26), (s * .04, .25)][::s]); t("ecru", [(0, .0), (s * .17, -.02), (s * .22, -.07), (s * .02, -.05)][::-s])
        for k in range(6):
            t.rond("or", s * (.5 - .06 * k), -.36 - .085 * k, .035, .028, 6)
    t("ivoire", [(-.05, .14), (.05, .14), (.075, .02), (-.075, .02)]); t.rond("or", 0, -.84, .1, .08, 8)


def paysage_au_mur(g):
    """La vallée du Teufel : collines, rivière, un pont et un château sur son roc."""
    cadre_de_tableau(g, "or", "or", .92, .66, 1.36)
    t = Toile(g, "bleu", .4, .27, 1.69)
    t("farine", [(-1, -.1), (1, -.1), (1, .3), (.4, .42), (-.2, .3), (-1, .44)]); t("cendre", [(-1, -.1), (1, -.1), (1, .28), (.7, .42), (.45, .2), (.1, .36), (-.3, .12), (-.65, .3), (-1, .1)])
    t("cendre", [(.42, .2), (.42, .62), (.47, .7), (.52, .62), (.52, .46), (.6, .46), (.6, .78), (.66, .9), (.72, .78), (.72, .4), (.8, .4), (.8, .2)])
    t("vegetal", [(-1, -1), (1, -1), (1, .05), (.6, .16), (.2, -.02), (-.4, .1), (-1, -.05)]); t("canard", [(-.1, -1), (.62, -1), (.3, -.62), (.42, -.3), (.18, -.02), (.12, -.02), (.2, -.3), (-.02, -.6)])
    t("bois", [(-.12, -.42), (.55, -.36), (.55, -.28), (.2, -.2), (-.12, -.34)])
    for x, y, r in ((-.75, -.2, .16), (-.55, -.32, .2), (-.86, -.5, .22), (.8, -.3, .18), (.9, -.6, .2)):
        t("bois", [(x - .02, y - r * 1.9), (x + .02, y - r * 1.9), (x + .015, y), (x - .015, y)]); t.rond("vegetal", x, y, r * .8, r * 1.1, 9)
    for x, y in ((-.5, .66), (-.38, .72), (-.1, .62)):
        t("ecru", [(x - .06, y + .03), (x, y), (x + .06, y + .03), (x, y - .025)])


def nature_morte_au_mur(g):
    """Une table servie : un pichet d'étain, des pommes, un fromage et un couteau, sur fond noir."""
    cadre_de_tableau(g, "brun", "or", .84, .66, 1.36)
    t = Toile(g, "noir", .36, .27, 1.69)
    t("brun", [(-1, -1), (1, -1), (1, -.4), (-1, -.4)]); t("ecru", [(-.8, -1), (.1, -1), (.3, -.72), (.4, -.4), (-.9, -.4)])
    t("argent", [(-.62, -.5), (-.28, -.5), (-.22, -.2), (-.3, .2), (-.34, .48), (-.56, .48), (-.6, .2), (-.68, -.2)]); t("argent", [(-.68, .15), (-.8, .1), (-.82, -.18), (-.7, -.28), (-.68, -.22), (-.76, -.14), (-.75, .05), (-.66, .08)]); t("argent", [(-.58, .5), (-.32, .5), (-.42, .64), (-.48, .64)])
    for x, y, m in ((-.08, -.36, "rouge"), (.1, -.44, "ocre"), (.02, -.2, "rouge"), (.76, -.5, "rouge")):
        t.rond(m, x, y, .11, .15, 10); t("vegetal", [(x, y + .14), (x + .06, y + .22), (x + .11, y + .2), (x + .04, y + .13)])
    t("ocre", [(.24, -.4), (.68, -.46), (.7, -.2), (.46, -.02), (.26, -.14)]); t("ecru", [(.24, -.4), (.46, -.02), (.26, -.14)]); t("argent", [(.2, -.74), (.62, -.6), (.6, -.56), (.2, -.68)]); t("brun", [(.62, -.61), (.86, -.52), (.84, -.46), (.6, -.55)])


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
