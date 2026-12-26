"""La Charcuterie de Satrioli (#7264) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque
close (`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, planches, tourne

TOUR = 2 * math.pi
FACE = (0, 1, 0)


def aplat(g, mat, pts, f, e=.012):
    if sum(a * d - c * b for (a, b), (c, d) in zip(pts, pts[1:] + pts[:1])) < 0:
        pts = pts[::-1]
    g.plaque(mat, [(x, f, z) for x, z in pts], FACE, e, .002)


def rond(x, z, r, n=12, k=1.):
    return [(x + r * k * math.cos(TOUR * j / n), z + r * math.sin(TOUR * j / n)) for j in range(n)]


# les salaisons
def jambon(g, x, f, z, k=1., peau="brique"):
    """Un jambon pendu par son jarret : la noix large, l'os au bout, le gras du bord."""
    a = g.a.uniform(0, TOUR); u, v = math.cos(a), math.sin(a)
    g.tube("corde", [(x, f, z), (x + .012 * k * u, f + .012 * k * v, z - .06 * k), (x, f, z - .1 * k)], .006, 4)
    g.fus("ivoire", [(x, f, z - .07 * k), (x, f, z - .1 * k), (x, f, z - .17 * k)], [(.02 * k, .02 * k), (.026 * k, .024 * k), (.018 * k, .018 * k)], 7)
    pts = [(0, .14, .034), (.01, .21, .05), (.03, .3, .088), (.045, .39, .118), (.04, .47, .115), (.015, .54, .072), (0, .565, .02)]
    g.fus(peau, [(x + d * k * u, f + d * k * v, z - h * k) for d, h, _ in pts], [(r * k * .82, r * k) for *_, r in pts], 11)
    g.tore("corde", "z", x + .02 * k * u, f + .02 * k * v, z - .26 * k, .068 * k, .006, (10, 3))
    g.fus("ivoire", [(x + (.045 + .095) * k * u, f + (.045 + .095) * k * v, z - h * k) for h in (.33, .4, .47)], [(.012 * k, .03 * k), (.016 * k, .045 * k), (.01 * k, .025 * k)], 6)


def saucisson(g, x, f, z, h=.34, r=.035, peau="laque"):
    """Un saucisson pendu, ficelé."""
    g.fil("corde", (x, f, z), (x, f, z - .07), .005, 4)
    g.t(peau, x, f, z - .06 - h, [(0, r * .25), (h * .05, r * .8), (h * .2, r), (h * .55, r * 1.04), (h * .85, r * .96), (h * .96, r * .6), (h, r * .2)], 9)
    for t in (.22, .42, .62, .82):
        g.tore("corde", "z", x, f, z - .06 - h * t, r * 1.03, .0035, (9, 3))


def chapelet(g, x0, x1, f, z, chute, n=5, r=.022, mat="brique"):
    """Un chapelet de saucisses entre deux crochets."""
    q = lambda t: (x0 + (x1 - x0) * t, f, z - chute * 4 * t * (1 - t))
    for k in range(n):
        a, m, b = q((k + .06) / n), q((k + .5) / n), q((k + .94) / n); d = [(s - t) / 6 for s, t in zip(b, a)]
        m = (m[0], m[1], m[2] - .008)
        g.fus(mat, [a, tuple(p + e for p, e in zip(a, d)), m, tuple(p - e for p, e in zip(b, d)), b], [(r * .3, r * .3), (r * .9, r * .9), (r, r), (r * .9, r * .9), (r * .3, r * .3)], 7)


def meule(g, x, f, z, r, h, croute, pate=None, part=0.):
    """Une meule de fromage, `part` (rad) ôtée du côté du front, sa pâte au jour."""
    if not part:
        g.t(croute, x, f, z, [(0, r * .96), (h * .12, r), (h * .88, r), (h, r * .96)], 20); return
    n = 16; a0, a1 = math.pi / 2 + part / 2, math.pi / 2 + TOUR - part / 2; arc = lambda q, m=n: [(x + q * math.cos(a0 + (a1 - a0) * k / m), f + q * math.sin(a0 + (a1 - a0) * k / m)) for k in range(m + 1)]
    g.plaque(croute, [(x, f, z)] + [(u, v, z) for u, v in arc(r)], (0, 0, 1), h, .004)
    for a in (a0, a1):
        u, v = math.cos(a), math.sin(a); s = 1 if a == a0 else -1; w = (s * v, -s * u)
        g.plaque(pate, [(x + .02 * u, f + .02 * v, z + .012), (x + r * .955 * u, f + r * .955 * v, z + .012), (x + r * .955 * u, f + r * .955 * v, z + h - .012), (x + .02 * u, f + .02 * v, z + h - .012)][::s], (w[0], w[1], 0), .004, .001)


def tranches(g, x, f, z, n, r, coeur="laque", gras="ivoire", pas=.022, axe=1):
    """Des tranches couchées en éventail."""
    for k in range(n):
        u = x + axe * pas * k; h = z + .004 * k
        g.t(coeur, u, f, h, [(0, r), (.004, r)], 12); g.tore(gras, "z", u, f, h + .003, r, .0035, (12, 3))
        for j in range(3): g.t(gras, u + r * .5 * math.cos(2.1 * j + k), f + r * .5 * math.sin(2.1 * j + k), h + .003, [(0, .006), (.002, .005)], 5)


def balance(g, x, f, z, h=.5, l=.24):
    """Une balance à deux plateaux, une saucisse d'un côté, les poids de l'autre."""
    tourne(g, "laiton", x, f, z, h, .035, 4, 10); g.t("laiton", x, f, z, [(0, .09), (.014, .092), (.024, .05)], 14)
    dz = .02; g.fus("laiton", [(x - l, f, z + h - .02 - dz), (x, f, z + h - .02), (x + l, f, z + h - .02 + dz)], [(.008, .01), (.012, .02), (.008, .01)], 7); g.t("laiton", x, f, z + h, [(0, .02), (.02, .026), (.045, .006)], 8)
    for s in (-1, 1):
        top = z + h - .02 + s * dz; bas = top - .3
        for k in range(3):
            a = TOUR * k / 3 + .4; g.fil("laiton", (x + s * l, f, top), (x + s * l + .1 * math.cos(a), f + .1 * math.sin(a), bas), .0035, 4)
        g.t("laiton", x + s * l, f, bas - .024, [(0, .04), (.01, .085), (.024, .108), (.03, .11), (.026, .1), (.012, .07)], 16)
    for k, r in enumerate((.026, .02, .015)): g.t("fer", x + l - .035 + .035 * k, f + .02 * (-1) ** k, z + h - .02 + dz - .312, [(0, r), (r * 1.5, r), (r * 1.7, r * .5), (r * 2.2, r * .55)], 9)
    g.fus("brique", [(x - l - .06, f, z + h - .315), (x - l, f + .02, z + h - .32), (x - l + .06, f, z + h - .315)], [(.01, .01), (.022, .022), (.01, .01)], 8)


def comptoir_du_charcutier(g):
    """Le comptoir plein : saucissons entamés, tranches, balance, meules ouvertes et bocal d'olives."""
    l, p, h = 2.5, .72, .96
    planches(g, "bois", -l / 2 + .08, l / 2 - .08, p / 2 - .07, .1, h - .08, 14, .03, .004)
    g.b("bois", 0, -.05, .1, l - .16, p - .3, h - .2)
    for s in (-1, 1): g.b("brun", s * (l / 2 - .06), 0, 0, .1, p - .1, h - .05, .01)
    for x in (-.42, .42): g.b("brun", x, p / 2 - .05, .1, .08, .05, h - .16, .006)
    g.b("brun", 0, 0, 0, l - .02, p - .06, .1, .01); g.b("brun", 0, 0, h - .06, l + .04, p + .06, .06, .012)
    z = h
    # à gauche, les saucissons sur leur planche, les tranches devant
    g.b("bois", -.86, .03, z, .62, .42, .024, .006)
    for k, (f, m) in enumerate(((-.1, "brique"), (.02, "laque"), (.13, "brique"))):
        r = .052 - .006 * k; x0, x1 = -1.1, -.8 + .05 * k
        g.fus(m, [(x0 - .03, f, z + .024 + r), (x0, f, z + .024 + r), ((x0 + x1) / 2, f, z + .024 + r), (x1, f, z + .024 + r)], [(r * .3, r * .3), (r * .92, r * .92), (r, r), (r, r)], 12)
        g.t("ivoire", x1, f, z + .024 + r, [(0, r * .98), (.003, r * .98)], 12, "x"); g.t("laque" if m == "brique" else "brique", x1 + .003, f, z + .024 + r, [(0, r * .88), (.002, r * .88)], 12, "x")
        tranches(g, x1 + .06, f, z + .026, 5, r * .95, "laque" if m == "brique" else "brique", pas=.028)
    balance(g, -.18, -.02, z)
    # à droite, les fromages : une pile, une meule ouverte, un quartier
    meule(g, .42, -.08, z, .2, .11, "ocre"); meule(g, .42, -.08, z + .112, .17, .1, "brique")
    meule(g, .86, .02, z, .23, .13, "ocre", "jaune", 1.15)
    g.plaque("jaune", [(.98, .3, z), (1.13, .3, z), (1.13, .12, z)], (0, 0, 1), .1, .003); g.plaque("ocre", [(1.13, .306, z), (1.139, .306, z), (1.139, .11, z), (1.13, .11, z)], (0, 0, 1), .102, .001)
    for x, f in ((.72, .27), (.77, .3)): g.b("jaune", x, f, z, .035, .03, .03, .003)
    g.t("farine", 1.08, -.2, z, [(0, .055), (.02, .075), (.12, .078), (.15, .05), (.165, .056)], 14); g.t("vegetal", 1.08, -.2, z + .15, [(0, .048), (.014, .03)], 8)
    # le couteau, le papier d'emballage
    for k in range(6): g.b("papier", .1 + .003 * k, .22, z + .003 * k, .2, .16, .0025)
    g.plaque("fer", [(-.5, .3, z + .004), (-.26, .3, z + .004), (-.28, .336, z + .004), (-.5, .336, z + .004)], (0, 0, 1), .003, .001); g.fus("brun", [(-.62, .318, z + .012), (-.56, .318, z + .014), (-.5, .318, z + .012)], [(.012, .01), (.014, .012), (.011, .009)], 7)


def barre_a_salaisons(g):
    """Deux barres pendues aux solives : cinq jambons derrière, saucissons et chapelets devant."""
    z = 2.72
    for f in (-.16, .16):
        g.fil("bois", (-1.2, f, z), (1.2, f, z), .026, 8)
        for x in (-1, 1): g.fil("fer", (x, f, z), (x, f, 2.98), .009, 5); g.tore("fer", "x", x, f, z, .033, .007, (10, 4))
    for k in range(5):
        x = -.94 + .47 * k; g.tore("fer", "x", x, -.16, z, .031, .005, (9, 4)); jambon(g, x, -.16, z - .03, .98 + .12 * math.sin(2.3 * k), ("brique", "sang")[k % 2])
    x = -1.1; k = 0
    while x < 1.05:
        if k % 4 == 3:
            chapelet(g, x, x + .36, .16, z - .02, .34, 6); x += .43
        else:
            saucisson(g, x, .16, z - .02, .3 + .07 * math.cos(k * 1.9), .034 + .006 * math.cos(k * 2.7), ("laque", "ocre", "brique")[k % 3]); x += .115
        k += 1


def enseigne_des_salaisons(g):
    """Le tableau peint de la boutique : un jambon, un chapelet de saucisses et une part de fromage."""
    F = -.25; g.b("bois", 0, F, 1.52, 1.8, .03, .6, .006); aplat(g, "jade", [(-.85, 1.57), (.85, 1.57), (.85, 2.07), (-.85, 2.07)], F + .015, .008)
    for s in (-1, 1): g.b("or", 0, F + .026, 1.815 + s * .23, 1.62, .008, .014); g.b("or", s * .81, F + .026, 1.58 + .005, .014, .008, .47)
    f = F + .024
    aplat(g, "brique", [(-.7, 1.72), (-.62, 1.66), (-.5, 1.67), (-.4, 1.74), (-.35, 1.83), (-.28, 1.9), (-.3, 1.93), (-.4, 1.92), (-.5, 1.96), (-.62, 1.93), (-.7, 1.84)], f, .012)
    aplat(g, "ivoire", rond(-.55, 1.8, .06, 12), f + .012, .006); aplat(g, "ivoire", [(-.3, 1.9), (-.22, 1.95), (-.2, 1.98), (-.245, 1.985), (-.31, 1.93)], f, .014)
    for k in range(5):
        a = math.pi * (k + .5) / 5; x, z = .02 - .19 * math.cos(a), 1.93 - .2 * math.sin(a); u, v = .055 * math.sin(a), -.055 * math.cos(a) * 1
        g.fus("brique", [(x - u, f + .012, z - v), (x, f + .016, z), (x + u, f + .012, z + v)], [(.012, .012), (.022, .03), (.012, .012)], 7)
    aplat(g, "jaune", [(.36, 1.68), (.72, 1.68), (.72, 1.86), (.36, 1.74)], f, .014); aplat(g, "or", [(.36, 1.74), (.72, 1.86), (.68, 1.93), (.36, 1.79)], f, .01)
    for x, z, r in ((.5, 1.72, .018), (.62, 1.77, .025), (.66, 1.71, .014)): aplat(g, "jade", rond(x, z, r, 9), f + .014, .003)


def billot_de_charcutier(g):
    """Le billot debout, son bois entaillé, le hachoir planté et le jambon qu'on désosse."""
    g.t("clair", 0, 0, .3, [(0, .35), (.04, .37), (.44, .375), (.48, .36)], 18)
    for k in range(3):
        a = TOUR * k / 3 + .5; g.fus("bois", [(.22 * math.cos(a), .22 * math.sin(a), .32), (.3 * math.cos(a), .3 * math.sin(a), 0)], [(.055, .055), (.045, .045)], 8)
    for z in (.42, .68): g.tore("fer", "z", 0, 0, z, .372, .012, (18, 4))
    z = .78
    for k in range(6):
        a = k * 1.1; g.b("brun", .16 * math.cos(a), .16 * math.sin(a), z - .002, .12 if k % 2 else .008, .008 if k % 2 else .12, .003)
    g.plaque("acier", [(.13, .1, z - .02), (.17, .14, z - .02), (.17, .14, z + .13), (.13, .1, z + .13)][::-1], (.7, -.7, 0), .006, .001)
    g.plaque("acier", [(.09, .06, z - .02), (.2, .17, z - .02), (.21, .18, z + .12), (.09, .06, z + .14)], (.7, -.7, 0), .005, .001); g.fus("brun", [(.2, .17, z + .13), (.26, .23, z + .17), (.32, .29, z + .21)], [(.013, .013), (.016, .016), (.014, .014)], 7)
    pts = [(.2, .035), (.12, .06), (.02, .1), (-.08, .115), (-.17, .1), (-.23, .05)]
    g.fus("brique", [(x - .02, -.1 + .02 * k, z + r * .9) for k, (x, r) in enumerate(pts)], [(r, r * .9) for _, r in pts], 11); g.fus("ivoire", [(.17, -.1, z + .035), (.24, -.12, z + .04), (.27, -.125, z + .04)], [(.016, .016), (.018, .018), (.024, .022)], 7)
    g.t("laque", -.249, 0, z + .062, [(0, .055), (.008, .05)], 10, "x"); tranches(g, -.08, .2, z, 4, .06, "laque")


def rayon_des_salaisons(g):
    """Le rayon du fond : bocaux d'olives, pots de rillettes coiffés de toile, meules et tresses d'ail."""
    l, p = 1.9, .36; etages = (.12, .6, 1.08, 1.56)
    planches(g, "bois", -l / 2 + .03, l / 2 - .03, -p / 2 + .012, .05, 1.96, 8, .02, 0, .004)
    for s in (-1, 1): g.b("bois", s * (l / 2 - .025), 0, 0, .05, p, 1.96, .006)
    for z in etages: g.b("bois", 0, .01, z, l - .1, p - .03, .03, .004)
    g.b("bois", 0, .01, 1.93, l + .06, p + .06, .045, .01)
    for i, z in enumerate(etages):
        z += .03; x = -l / 2 + .16; k = i
        while x < l / 2 - .14:
            if k % 3 == 0:
                r = .13 + .015 * math.cos(k); h = .09 + .02 * math.sin(k * 2); meule(g, x + .02, .0, z, r, h, ("ocre", "brique")[k % 2])
                if k % 2 == 0: meule(g, x + .02, .0, z + h + .002, r * .85, h * .9, "jaune")
                x += .31
            elif k % 3 == 1:
                g.t("terre", x, 0, z, [(0, .075), (.05, .095), (.15, .098), (.2, .07), (.215, .078)], 12); g.t("ecru", x, 0, z + .205, [(-.03, .092), (0, .086), (.02, .05), (.024, .01)], 11); g.tore("corde", "z", x, 0, z + .19, .08, .006, (12, 3)); x += .23
            else:
                g.t("vegetal", x, 0, z, [(0, .068), (.19, .072), (.215, .045)], 11); g.t("ecru", x, 0, z + .21, [(0, .052), (.02, .05), (.028, .03)], 10); x += .19
            k += 1
    for s in (-1, 1):  # deux tresses d'ail aux montants
        for k in range(7):
            z = 1.78 - .085 * k
            for t in (-1, 1): g.t("ecru", s * (l / 2 - .01) + t * .026, p / 2 + .035, z, [(-.026, .008), (-.012, .028), (.004, .03), (.022, .012), (.036, .004)], 7)
        g.fil("corde", (s * (l / 2 - .01), p / 2 + .02, 1.9), (s * (l / 2 - .01), p / 2 + .025, 1.15), .009, 4)
        g.fil("laque", (s * (l / 2 - .01) - .03, p / 2 + .03, 1.84), (s * (l / 2 - .01) + .03, p / 2 + .03, 1.84), .012, 5)


def saloir(g):
    """Le saloir de bois : son gros sel, deux pièces de lard qui en sortent."""
    lx, lf, h = 1.2, .66, .62
    for s in (-1, 1):
        planches(g, "bois", -lx / 2, lx / 2, s * (lf / 2 - .02), .08, h, 6, .035, .003); g.b("bois", s * (lx / 2 - .02), 0, .08, .035, lf - .06, h - .08)
        for t in (-1, 1): g.b("bois", s * (lx / 2 - .06), t * (lf / 2 - .06), 0, .09, .09, h + .02, .008)
        g.b("fer", s * .3, 0, .3, .04, lf + .012, .025); g.b("fer", s * .3, 0, .06, .04, lf - .04, .02)
    g.b("bois", 0, 0, .07, lx - .06, lf - .06, .04)
    n, m = 14, 8; grille = [[(-lx / 2 + .05 + (lx - .1) * i / n, -lf / 2 + .05 + (lf - .1) * j / m, .5 + .03 * math.sin(i * 1.7) * math.cos(j * 2.1) + g.a.uniform(-.008, .008)) for i in range(n + 1)] for j in range(m + 1)]
    g.nappe("sel", grille, (0, 0, -.3))
    for x, f, a in ((-.26, .02, .3), (.27, -.04, -.5)):
        c, s = math.cos(a), math.sin(a)
        for mat, z0, e in (("ivoire", .5, .05), ("brique", .55, .035), ("ivoire", .585, .018)):
            g.plaque(mat, [(x + u * c - v * s, f + u * s + v * c, z0) for u, v in ((-.2, -.11), (.17, -.12), (.2, .1), (-.18, .12))], (0, 0, 1), e, .006)


def autel_de_myrmidia(g):
    """L'autel de la cave : la lance et le bouclier de Myrmidia devant l'aigle, son rameau, ses cierges."""
    g.b("pierre", 0, 0, 0, 1.3, .6, .12, .02); g.b("pierre", 0, -.02, .12, 1.1, .46, .62, .015); g.b("pierre", 0, 0, .74, 1.3, .58, .09, .02)
    g.b("rouge", 0, .02, .83, .52, .565, .008); g.b("rouge", 0, .3, .42, .52, .012, .416); g.b("or", 0, .307, .44, .5, .006, .018); g.b("or", 0, .307, .8, .5, .006, .012)
    # le soleil de la déesse sur l'étoffe
    aplat(g, "or", [(.13 * (1 if k % 2 == 0 else .55) * math.cos(TOUR * k / 24), .62 + .13 * (1 if k % 2 == 0 else .55) * math.sin(TOUR * k / 24)) for k in range(24)], .306, .008)
    # le bouclier rond appuyé sur la lance
    zc, r = 1.2, .33; g.t("bronze", 0, -.1, zc, [(0, r), (.02, r), (.034, r * .9), (.03, r * .82), (.055, r * .5), (.066, r * .2), (.08, 0.004)], 28, "f"); g.tore("or", "f", 0, -.075, zc, r * .86, .012, (28, 5))
    for k in range(12): a = TOUR * k / 12; g.t("or", r * .93 * math.cos(a), -.085, zc + r * .93 * math.sin(a), [(0, .014), (.01, .006)], 6, "f")
    # l'aigle d'or au centre : corps, ailes en éventail, tête
    f = -.03
    for s in (-1, 1):
        for k in range(5):
            a = .25 + .28 * k; l = .24 - .024 * k; g.plaque("or", [(s * .02, f, zc + .03 - .016 * k), (s * (.02 + l * math.cos(a) * .7), f, zc + .055 + l * math.sin(a) * .7), (s * (.02 + l * math.cos(a)), f, zc + l * math.sin(a)), (s * (.02 + l * math.cos(a - .16) * .7), f, zc + l * math.sin(a - .16) * .6)][::s], FACE, .012, .001)
    g.fus("or", [(0, f + .01, zc - .16), (0, f + .02, zc - .04), (0, f + .02, zc + .06), (0, f + .03, zc + .12)], [(.008, .02), (.022, .05), (.024, .04), (.02, .022)], 8); g.fus("or", [(0, f + .03, zc + .12), (.02, f + .034, zc + .15), (.06, f + .034, zc + .14)], [(.024, .02), (.024, .02), (.005, .005)], 7)
    # la lance debout derrière
    g.fil("bronze", (.0, -.19, .83), (.0, -.19, 1.78), .018, 8); g.plaque("or", [(0, -.19, 2.1), (-.055, -.19, 1.9), (-.02, -.19, 1.78), (.02, -.19, 1.78), (.055, -.19, 1.9)], FACE, .014, .003); g.b("rouge", 0, -.19, 1.68, .05, .05, .09, .01)
    # les cierges, les rameaux d'olivier
    for s in (-1, 1):
        for x, h in ((.48, .26), (.38, .17), (.56, .13)): g.bougie(s * x, .12 if h < .2 else .02, .83, h, .024); g.flamme(s * x, .12 if h < .2 else .02, .83 + .04 + h, .055)
        pts = [(s * (.12 + .06 * k), .17 - .012 * k, .85 + .02 * math.sin(k)) for k in range(6)]; g.tube("vegetal", pts, .006, 5)
        for k, (x, y, z) in enumerate(pts):
            for t in (-1, 1): g.plaque("vegetal", [(x, y, z), (x + s * .03, y + t * .022, z + .01), (x + s * .065, y + t * .03, z + .014), (x + s * .035, y + t * .006, z + .01)][::s * t], (0, 0, 1), .003, .0006)
    g.t("laiton", 0, .16, .838, [(0, .04), (.02, .05), (.05, .085), (.056, .087), (.05, .078), (.024, .04)], 16)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
