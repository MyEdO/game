"""Les décors de la Forteresse Harataken (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py` et les livres de `livres.py`."""
import math

import geometrie
from gestes import Gestes
from livres import livre_ouvert

TOUR = 2 * math.pi


# l'ornement nain : le trait anguleux, la frise, le nœud et le visage de l'ancêtre, en relief face au regard
def trait(g, mat, x, f, z, k, pts, r=.05, e=.012):
    """Une ligne brisée à section carrée par les `pts` (en `k`), épaisse de `e` vers le front."""
    for (a, b), (c, d) in zip(pts, pts[1:]):
        l = math.hypot(c - a, d - b); u, v = (c - a) / l * r, (d - b) / l * r; q = lambda s, t: (x + s * k, f, z + t * k)
        g.plaque(mat, [q(a - u - v, b - v + u), q(a - u + v, b - v - u), q(c + u + v, d + v - u), q(c + u - v, d + v + u)], (0, 1, 0), e, min(.002, e / 4))


def frise(g, mat, x0, x1, f, z, h, e=.01):
    """Une grecque naine entre deux filets, de `x0` à `x1`, haute de `h`."""
    n = max(1, round((x1 - x0) / (1.6 * h))); p = (x1 - x0) / n
    for s in (0, 1): g.b(mat, (x0 + x1) / 2, f + e / 2, z + s * h - (.05 * h if s else 0), x1 - x0, e, .07 * h)
    for j in range(n): trait(g, mat, x0 + p * (j + .5), f, z + h / 2, p / 2, [(-.92, -.18), (-.5, -.18), (-.2, .2), (.2, -.2), (.5, .18), (.92, .18)], .055, e); trait(g, mat, x0 + p * (j + .5), f, z + h / 2, p / 2, [(-.24, -.24), (0, -.02), (.24, .24)], .03, e * .8)


def noeud(g, mat, x, f, z, k, e=.012, r=.055):
    """Le nœud du clan : deux losanges pris dans un carré."""
    trait(g, mat, x, f, z, k, [(0, 1), (.62, .38), (0, -.24), (-.62, .38), (0, 1)], r, e); trait(g, mat, x, f, z, k, [(0, .24), (.62, -.38), (0, -1), (-.62, -.38), (0, .24)], r, e * 1.3)
    for s in (-1, 1): trait(g, mat, x, f, z, k, [(s * .5, .82), (s * .9, .42), (s * .9, -.42), (s * .5, -.82)], r, e)


def ancetre(g, mat, x, f, z, k, or_="or", e=1.):
    """Le visage d'un ancêtre, de demi-hauteur `k` : le heaume, les sourcils, le nez et la barbe à cinq tresses."""
    q = lambda u, v, w=0: (x + u * k, f + w * k * e, z + v * k)
    g.plaque(mat, [q(-.42, .3), q(-.42, .72), q(-.24, .94), q(.24, .94), q(.42, .72), q(.42, .3)], (0, 1, 0), .16 * k * e, .004)
    g.b(or_, x, f + .1 * k * e, z + .54 * k, .92 * k, .24 * k * e, .1 * k, .003); g.b(or_, x, f + .1 * k * e, z + .6 * k, .12 * k, .24 * k * e, .36 * k, .003)
    g.plaque(mat, [q(-.36, .02), q(-.4, .54), q(.4, .54), q(.36, .02)], (0, 1, 0), .1 * k * e, .003)
    for s in (-1, 1):
        g.fus(mat, [q(s * .06, .42, .12), q(s * .22, .46, .13), q(s * .38, .36, .08)], [(.06 * k * e, .05 * k), (.07 * k * e, .06 * k), (.03 * k * e, .03 * k)], 5)
        g.t(mat, *q(s * .19, .31, .09), [(0, .055 * k), (.04 * k * e, .04 * k)], 7, "f")
        g.fus(mat, [q(s * .04, .04, .16), q(s * .24, -.02, .16), q(s * .42, -.2, .12), q(s * .46, -.42, .1)], [(.06 * k * e, .06 * k), (.07 * k * e, .075 * k), (.05 * k * e, .055 * k), (.03 * k * e, .03 * k)], 6)
    g.plaque(mat, [q(-.05, .42, .1), q(.05, .42, .1), q(.13, .1, .1), q(-.13, .1, .1)], (0, 1, 0), .13 * k * e, .006)
    for j, (u, bas) in enumerate(((-.36, -.5), (-.19, -.78), (0, -1.), (.19, -.78), (.36, -.5))):
        n = 5; g.fus(mat, [q(u * (1 - .25 * i / n), .02 + (bas - .02) * i / n, .07 + .05 * (i % 2)) for i in range(n + 1)], [((.1 if i % 2 else .075) * k * e, (.115 if i % 2 else .085) * k) for i in range(n)] + [(.03 * k * e, .035 * k)], 6)
        g.b(or_, x + u * .8 * k, f + .1 * k * e, z + (bas + .12) * k, .17 * k, .2 * k * e, .07 * k, .003)


def table_de_la_reine(g):
    """La table au drap pourpre : la poignée de pièces, le coffret, la coupe, la chope et la carte de la forteresse perdue."""
    L, W, H = 2.0, 1.0, .78
    g.b("bois", 0, 0, .05, L - .12, W - .12, H - .08, .01); g.b("pourpre", 0, 0, H - .03, L + .03, W + .03, .03, .012)
    for s in (-1, 1):  # le drap, ses plis et sa bande d'or
        g.nappe("pourpre", [[(-L / 2 - .01 + (L + .02) * j / 40, s * (W / 2 + .012 + (.012 + .012 * math.sin(j * 1.35)) * i / 5), H - .01 - (H - .05) * i / 5) for j in range(41)] for i in range(6)], (0, -s * .01, 0))
        g.nappe("pourpre", [[(s * (L / 2 + .012 + (.012 + .012 * math.sin(j * 1.5)) * i / 5), -W / 2 + W * j / 20, H - .01 - (H - .05) * i / 5) for j in range(21)] for i in range(6)], (-s * .01, 0, 0))
    frise(g, "or", -L / 2 + .05, L / 2 - .05, W / 2 + .036, .1, .16, .008); g.b("or", 0, W / 2 + .032, .06, L - .06, .008, .012)
    for x in (-.55, .1, .75): noeud(g, "or", x, W / 2 + .028, .48, .13, .008)
    z = H; g.b("jute", -.05, .08, z, .92, .56, .006, .002)  # la carte de Karak Branar, à l'encre
    for a, b, c, d in ((-.44, -.1, .3, -.14), (-.4, .2, -.1, .26), (-.1, .26, .3, .16), (-.3, -.1, -.24, .22), (.1, -.12, .04, .2)): g.fus("noir", [(a, b + .02, z + .006), (c, d + .02, z + .006)], [(.004, .002)] * 2, 4)
    for x, f in ((-.2, .22), (-.05, .0), (.2, .1)): g.plaque("noir", [(x - .04, f - .03, z + .006), (x + .04, f - .03, z + .006), (x, f + .045, z + .006)], (0, 0, 1), .003, .0005)
    for k in range(17):  # la poignée de pièces, comptée
        a = g.a.uniform(0, TOUR); r = .02 + .17 * math.sqrt(k / 17); g.t("or" if k % 3 else "argent", -.12 + r * 1.3 * math.cos(a), .3 + r * .55 * math.sin(a), z + .006 + .0004 * k, [(0, .017), (.001, .018), (.004, .018), (.005, .016)], 10)
    for x, n in ((.16, 4), (.22, 6), (.28, 3)):
        for k in range(n): g.t("or", x + g.a.uniform(-.002, .002), .27, z + .006 + .0052 * k, [(0, .017), (.001, .018), (.004, .018), (.005, .016)], 10)
    x, f = .55, -.14; g.b("bronze", x, f, z, .36, .24, .17, .008); g.b("bronze", x, f, z + .172, .38, .26, .02, .006)  # le coffret
    g.fus("bronze", [(x - .18, f, z + .19), (x + .18, f, z + .19)], [(.115, .055)] * 2, 8); frise(g, "or", x - .16, x + .16, f + .121, z + .05, .07, .006); g.b("or", x, f + .128, z + .12, .05, .016, .06, .003)
    g.t("or", .86, .1, z, [(0, .05), (.012, .052), (.02, .018), (.08, .014), (.09, .022), (.1, .014), (.11, .03), (.13, .05), (.2, .056), (.215, .058), (.2, .048)], 14)
    x, f = -.72, .1; g.t("argent", x, f, z, [(0, .062), (.012, .068), (.024, .06), (.15, .056), (.16, .062), (.172, .06)], 14); g.fus("argent", [(x - .055, f, z + .14), (x - .11, f, z + .12), (x - .11, f, z + .05), (x - .055, f, z + .035)], [(.01, .012)] * 4, 6); ancetre(g, "argent", x, f + .052, z + .09, .06, "argent", 1.2)
    x, f = -.74, -.26; g.t("bronze", x, f, z, [(0, .07), (.012, .075), (.03, .05), (.09, .085), (.17, .09), (.24, .055), (.3, .035), (.34, .045), (.35, .03), (.39, .012)], 14); g.fus("bronze", [(x + .07, f, z + .26), (x + .15, f, z + .24), (x + .15, f, z + .12), (x + .08, f, z + .1)], [(.01, .012)] * 4, 6)
    g.b("cuir", .2, -.3, z, .3, .2, .045, .006); g.b("or", .2, -.3, z + .045, .1, .07, .004, .001)  # le livre de comptes


def siege_de_la_reine(g):
    """Un siège de pierre et de chêne, deux ancêtres à ses accoudoirs, le nœud du clan au dossier."""
    g.b("granit", 0, 0, 0, .86, .78, .12, .02); g.b("granit", 0, -.02, .12, .74, .66, .24, .01); g.b("bois", 0, .02, .36, .72, .64, .06, .008); g.b("pourpre", 0, .05, .42, .52, .52, .07, .025)
    g.plaque("granit", [(-.4, -.38, .36), (.4, -.38, .36), (.4, -.38, 1.14), (.26, -.38, 1.36), (.12, -.38, 1.44), (-.12, -.38, 1.44), (-.26, -.38, 1.36), (-.4, -.38, 1.14)], (0, 1, 0), .13, .012)
    g.plaque("pourpre", [(-.25, -.25, .5), (.25, -.25, .5), (.25, -.25, .92), (-.25, -.25, .92)], (0, 1, 0), .035, .012); noeud(g, "or", 0, -.25, 1.15, .17, .018, .07)
    trait(g, "or", 0, -.25, 0, 1., [(-.36, .5), (-.36, 1.12), (-.24, 1.31), (-.11, 1.39), (.11, 1.39), (.24, 1.31), (.36, 1.12), (.36, .5)], .013, .012)
    for s in (-1, 1):
        g.b("granit", s * .35, .04, .36, .13, .62, .28, .008); g.b("bois", s * .35, .05, .64, .15, .66, .05, .008); g.b("or", s * .35, .374, .64, .16, .02, .055, .003); ancetre(g, "granit", s * .35, .345, .47, .125, "or", 1.1)
    frise(g, "or", -.36, .36, .312, .17, .13, .01)


def livre_des_rancunes(g):
    """Le livre du clan, ouvert sur son lutrin de pierre, enchaîné, sa page fraîche encore marquée d'une main."""
    g.b("granit", 0, 0, 0, .7, .56, .12, .02); g.b("granit", 0, 0, .12, .56, .44, .08, .01); g.b("granit", 0, -.02, .2, .38, .32, .62, .012); g.b("granit", 0, 0, .82, .62, .48, .1, .02)
    ancetre(g, "granit", 0, .13, .5, .24, "or", .9); frise(g, "or", -.3, .3, .24, .835, .07, .008)
    n = 12; h = .92  # le livre, posé à plat au sommet, ses pages gonflées
    livre_ouvert(g, 0, .0, h, .31, .42, 11); 
    for s in (-1, 1):
        for v in (-.18, .18): g.b("fer", s * .29, v, h - .004, .08, .075, .02, .004)
        g.t("or", s * .3, 0, h, [(0, .03), (.018, .026), (.026, .01)], 8)
    pts = [(.33, .05, h + .01), (.37, .12, h - .12), (.36, .2, h - .32), (.31, .24, h - .5), (.24, .22, h - .62)]
    for i in range(22):
        t = i / 21 * (len(pts) - 1); k = min(int(t), len(pts) - 2); u = t - k; p = [a + (b - a) * u for a, b in zip(pts[k], pts[k + 1])]; g.tore("fer", "x" if i % 2 else "f", *p, .017, .0045, (8, 4))
    for s in (-1, 1): g.t("laiton", s * .25, -.22, .92, [(0, .045), (.01, .048), (.02, .02), (.04, .02)], 10); g.t("cire", s * .25, -.22, .955, [(0, .022), (.13 + .04 * s, .02), (.142 + .04 * s, .006)], 8); g.flamme(s * .25, -.22, 1.1 + .04 * s, .05)


def vasque_de_braises(g):
    """Une vasque de bronze sur son pied de pierre, ses braises et ses flammes courtes."""
    g.b("granit", 0, 0, 0, .66, .66, .14, .03); g.b("granit", 0, 0, .14, .46, .46, .08, .02)
    for k in range(3): g.b("granit", 0, 0, .22 + .13 * k, .34 - .02 * k, .34 - .02 * k, .125, .025)
    noeud(g, "or", 0, .172, .4, .13, .01)
    g.b("granit", 0, 0, .61, .44, .44, .08, .02)
    g.t("bronze", 0, 0, .69, [(0, .16), (.03, .2), (.12, .36), (.2, .43), (.27, .45), (.3, .46), (.32, .45), (.31, .42), (.24, .4), (.2, .37)], 24)
    for j in range(8): a = TOUR * (j + .5) / 8; g.fus("or", [(.375 * math.cos(a), .375 * math.sin(a), .82), (.455 * math.cos(a), .455 * math.sin(a), .93)], [(.025, .02), (.03, .02)], 5)
    for k in range(46):
        a = k * 2.39996; r = .36 * math.sqrt(k / 46); s = .045 + g.a.uniform(0, .025); g.t("braise" if k % 3 else "noir", r * math.cos(a), r * math.sin(a), .88 + .05 * (1 - (r / .38) ** 2) + g.a.uniform(0, .015), [(0, s * .5), (s * .4, s), (s, s * .8), (s * 1.3, s * .3)], 6)
    for k in range(9): a = k * 2.39996; r = .24 * math.sqrt(k / 9); g.flamme(r * math.cos(a), r * math.sin(a), .97, .17 + .08 * math.sin(k * 2.2))


def vantaux_des_ancetres(g):
    """La grande porte sauvée de Karak Branar, dressée contre le mur : deux ancêtres gardent ses vantaux."""
    L, H = 2.66, 2.26
    for s in (-1, 1): g.b("granit", s * (L / 2 - .15), 0, 0, .3, .28, H - .34, .02); g.b("or", s * (L / 2 - .15), .132, H - .44, .34, .035, .08, .004); frise_debout(g, "or", s * (L / 2 - .15), .14, .28, H - .56, .15)
    g.plaque("granit", [(-L / 2, -.14, H - .34), (L / 2, -.14, H - .34), (L / 2 - .1, -.14, H - .08), (.5, -.14, H), (-.5, -.14, H), (-L / 2 + .1, -.14, H - .08)], (0, 1, 0), .28, .015); frise(g, "or", -1.02, 1.02, .14, H - .29, .19, .014)
    g.b("granit", 0, .0, 0, 2.08, .24, .06, .01)
    for s in (-1, 1):
        g.b("ardoise", s * .515, -.03, .06, 1.01, .14, H - .4, .008); c = s * .515
        trait(g, "granit", c, .04, 1.0, 1., [(-.46, -.88), (-.46, .82), (.46, .82), (.46, -.88), (-.46, -.88)], .03, .03)
        ancetre(g, "granit", c, .045, 1.0, .43, "or", .8)
        trait(g, "granit", c, .04, 1.0, 1., [(-.42, .62), (-.24, .62), (-.12, .74), (.12, .74), (.24, .62), (.42, .62)], .018, .025); trait(g, "granit", c, .04, 1.0, 1., [(-.42, -.5), (-.2, -.72), (.2, -.72), (.42, -.5)], .022, .025); trait(g, "granit", c, .04, 1.0, 1., [(-.42, -.66), (-.28, -.82), (.28, -.82), (.42, -.66)], .015, .02)
        g.tore("fer", "f", s * .1, .075, .96, .075, .013, (16, 6)); g.t("fer", s * .1, .04, 1.035, [(0, .04), (.02, .036), (.04, .015)], 8, "f")
    noeud(g, "or", 0, .045, 1.5, .13, .025, .07)


def frise_debout(g, mat, x, f, z0, z1, l):
    """La grecque d'un montant, de `z0` à `z1`."""
    n = round((z1 - z0) / .3); p = (z1 - z0) / n
    for j in range(n): trait(g, mat, x, f, z0 + p * (j + .5), p / 2, [(-.2, -.92), (-.2, -.5), (.2, -.2), (-.2, .2), (.2, .5), (.2, .92)], .05, .012)


def pateres_vides(g):
    """Les crochets où pendaient les armes du clan : leurs traces pâles au mur, un seul chiffon."""
    g.b("bois", 0, .02, 1.72, 1.86, .035, .12, .004); g.b("bois", 0, .02, 1.3, 1.86, .035, .1, .004)
    for j in range(9):
        x = -.82 + .205 * j; z = 1.78 if j % 2 else 1.34; g.t("fer", x, .036, z, [(0, .024), (.006, .022)], 8, "f"); g.fus("fer", [(x, .04, z), (x, .085, z - .035), (x, .115, z - .02), (x, .118, z + .025)], [(.007, .007)] * 3 + [(.004, .004)], 5)
    for x, z, l, h in ((-.55, 1.42, .2, .28), (-.12, 1.42, .1, .28), (.3, 1.42, .3, .27), (.72, 1.42, .1, .28)): g.b("clair", x, .004, z, l, .006, h, .001)
    g.nappe("pourpre", [[(.41 + (.02 + .055 * i / 5) * math.sin(1.4 * j - 2.8) + .03 * (j - 2) * i / 5, .1 + .012 * math.cos(j * 2.1), 1.32 - (.34 + .05 * math.sin(j * 1.7)) * i / 5) for j in range(5)] for i in range(6)], (0, .006, 0))


def banniere_des_harataki(g):
    """La tenture pourpre du clan : trois nœuds d'or, sa frange et sa tringle."""
    l, h, b = .72, 1.98, .42; g.fus("bois", [(-.45, .07, h), (.45, .07, h)], [(.02, .02)] * 2, 8)
    for s in (-1, 1): g.t("or", s * .45, .07, h, [(-.04, .01), (-.015, .034), (.015, .034), (.04, .01)], 8, "x"); g.fus("fer", [(s * .33, 0, h + .05), (s * .33, .07, h)], [(.012, .012)] * 2, 6)
    n, m = 18, 10; fin = lambda j: b + (.0 if abs(j - n / 2) > 5 else -.12 * (1 - abs(j - n / 2) / 5)); y = lambda j, t: .07 + .012 * math.sin(j * .7) * t
    g.nappe("pourpre", [[(-l / 2 + l * j / n, y(j, i / m), h + (fin(j) - h) * i / m) for j in range(n + 1)] for i in range(m + 1)], (0, .01, 0))
    for s in (-1, 1): g.b("or", s * (l / 2 - .03), .078, b + .02, .025, .01, h - b - .06)
    for z, k in ((1.68, .2), (1.2, .24), (.74, .18)): noeud(g, "or", 0, .084, z, k, .009, .06)
    for j in range(n): x = -l / 2 + l * (j + .5) / n; g.fus("or", [(x, .08, fin(j) + .005), (x, .08, fin(j) - .075)], [(.011, .008), (.015, .009)], 5)


def heaume(g, x, f, z, k):
    g.t("or", x, f, z, [(0, k), (.5 * k, 1.02 * k), (.9 * k, .94 * k), (1.25 * k, .7 * k), (1.45 * k, .38 * k), (1.52 * k, .1 * k)], 14); g.tore("bronze", "z", x, f, z + .62 * k, 1.02 * k, .07 * k, (18, 5)); g.b("bronze", x, f, z + .7 * k, .14 * k, 2.0 * k, .86 * k, .01)
    for s in (-1, 1): g.plaque("bronze", [(x + s * .32 * k, f + .92 * k, z + .5 * k), (x + s * .95 * k, f + .3 * k, z + .5 * k), (x + s * .85 * k, f + .35 * k, z - .25 * k), (x + s * .35 * k, f + .92 * k, z - .12 * k)], (s * .6, 1, 0), .05 * k, .002)
    g.b("bronze", x, f + 1.0 * k, z + .1 * k, .15 * k, .08 * k, .5 * k, .003)


def gradins_des_reliques(g):
    """Ce qui reste du trésor : le heaume, la couronne, l'écu rond, la corne, le pic et la tête de pierre, sur trois gradins tendus de pourpre."""
    L = 1.86
    for k, (h, p) in enumerate(((.5, .62), (.86, .42), (1.22, .22))):
        g.b("bois", 0, -.31 + p / 2, .0 if not k else (.5, .86)[k - 1], L, p, h - (0 if not k else (.5, .86)[k - 1]), .008); g.b("pourpre", 0, -.31 + p / 2 + .004, h, L - .3, p + .012, .012, .003); g.b("pourpre", 0, -.31 + p + .008, h - .16, L - .3, .008, .17); g.b("or", 0, -.31 + p + .014, h - .15, L - .3, .006, .014)
        for s in (-1, 1): noeud(g, "or", s * (L / 2 - .08), -.31 + p, h - .16, .065, .008, .08)
    heaume(g, -.55, .17, .515, .13); g.t("granit", -.16, .18, .512, [(0, .07), (.02, .075), (.05, .05)], 10)  # la couronne sur son coussin
    g.t("or", -.16, .18, .56, [(0, .078), (.045, .082), (.05, .08), (.045, .074), (0, .07)], 16)
    for j in range(8): a = TOUR * j / 8; g.fus("or", [(-.16 + .079 * math.cos(a), .18 + .079 * math.sin(a), .6), (-.16 + .086 * math.cos(a), .18 + .086 * math.sin(a), .66)], [(.014, .014), (.003, .003)], 5)
    pts = [(.2 + .22 * math.cos(3.3 + 2.2 * j / 9), .17, .82 + .22 * math.sin(3.3 + 2.2 * j / 9)) for j in range(10)]; g.fus("ivoire", pts, [(.014 + .0052 * j,) * 2 for j in range(10)], 10); g.fus("or", pts[-2:], [(.066, .066)] * 2, 10); g.fus("or", pts[4:6], [(.044, .044)] * 2, 10); g.b("bronze", .2, .17, .512, .1, .08, .09, .006)
    g.b("bois", .66, .18, .512, .2, .1, .05, .006); g.fus("bois", [(.66, .18, .55), (.66, .18, 1.02)], [(.017, .017)] * 2, 7); g.fus("acier", [(.45, .18, .93), (.56, .18, 1.0), (.66, .18, 1.02), (.76, .18, 1.0), (.87, .18, .93)], [(.004, .004), (.014, .018), (.024, .026), (.014, .018), (.004, .004)], 5)  # le pic
    c, z = -.42, 1.16; g.t("bronze", c, -.06, z, [(0, .26), (.015, .265), (.03, .25), (.05, .12), (.06, .1)], 26, "f"); g.tore("or", "f", c, -.04, z, .245, .016, (28, 5)); ancetre(g, "bronze", c, -.03, z, .15, "or", .7)
    for j in range(12): a = TOUR * j / 12; g.t("or", c + .2 * math.cos(a), -.04, z + .2 * math.sin(a), [(0, .014), (.012, .012), (.018, .004)], 7, "f")
    g.b("granit", .5, .0, .87, .26, .2, .06, .008); ancetre(g, "granit", .5, -.02, 1.17, .22, "granit", 1.7); g.fus("granit", [(.5, -.06, .95), (.5, -.06, 1.34)], [(.09, .1), (.09, .1)], 8)
    g.fus("poil", [(-.12, .0, .9), (.1, .02, .905), (.26, .06, .88), (.28, .13, .7)], [(.09, .035), (.1, .045), (.1, .04), (.07, .02)], 9)  # la fourrure
    for x, z, k in ((-.05, 1.232, .1), (.72, 1.232, .085)): g.t("fer" if x > 0 else "bronze", x, -.2, z, [(0, k * .7), (.02, k * .75), (.04, k * .3), (.1, k * .25), (.13, k * .8), (.24, k), (.3, k * .9)], 12)
    x = -.75; g.b("fer", x, -.2, 1.232, .16, .14, .3, .01); noeud(g, "or", x, -.13, 1.38, .06, .008, .08)


def pilastre_de_l_ancetre(g):
    """Le pilastre des salles du clan : sa base, son fût à pans et le visage d'un ancêtre sous un bandeau d'or."""
    H = 2.3; g.b("granit", 0, .16, 0, .62, .34, .2, .02); g.b("granit", 0, .15, .2, .52, .28, .1, .02); g.b("granit", 0, .13, .3, .42, .22, H - .62, .03)
    g.b("granit", 0, .15, H - .32, .52, .28, .12, .02); g.b("granit", 0, .16, H - .2, .62, .34, .2, .02); frise(g, "or", -.28, .28, .33, H - .17, .13, .01); frise(g, "or", -.28, .28, .33, .05, .11, .01)
    ancetre(g, "granit", 0, .235, 1.34, .4, "or", .85); noeud(g, "or", 0, .24, .6, .17, .012, .07); g.b("or", 0, .15, .84, .46, .27, .035, .02); g.b("or", 0, .15, H - .4, .46, .27, .035, .02)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
