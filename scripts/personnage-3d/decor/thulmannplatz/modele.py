"""Les décors du Strohmann Markt et de Thulmannplatz (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes

TOUR = 2 * math.pi


def brins(g, mat, n, x, f, z, lx, lf, lz, l, r=.006):
    """`n` brins de paille ou de foin jetés dans la boîte de milieu (`x`, `f`) posée en `z`."""
    a = g.a
    for _ in range(n):
        p = (x + a.uniform(-.5, .5) * lx, f + a.uniform(-.5, .5) * lf, z + a.uniform(0, 1) * lz); t = a.uniform(0, TOUR); d = l * a.uniform(.5, 1)
        q = (max(x - lx / 2, min(x + lx / 2, p[0] + d * math.cos(t))), max(f - lf / 2, min(f + lf / 2, p[1] + d * math.sin(t))), max(z, min(z + lz, p[2] + a.uniform(-.4, .4) * d))); g.fil(mat, p, q, r, 3)


def bat_flanc(g):
    """La cloison d'une stalle : ses planches dégressives entre deux poteaux, sa barre ferrée, une bride pendue."""
    g.b("bois", 0, -1.2, 0, .13, .13, 1.75, .012); g.b("bois", 0, 1.19, 0, .15, .15, 1.95, .015); g.t("bois", 0, 1.19, 1.95, [(0, .06), (.03, .1), (.08, .11), (.14, .07), (.17, .02)], 10)
    haut = lambda f: 1.5 - .34 * max(0, (f + .5) / 1.6) ** 1.3
    for k in range(5): z = .1 + .25 * k; g.fus("clair" if k % 3 == 1 else "bois", [(g.a.uniform(-.004, .004), -1.14, z + .11), (0, 1.12, z + .11 + g.a.uniform(-.01, .01))], [(.02, .116)] * 2, 4)
    g.fus("bois", [(0, f, haut(f)) for f in (-1.14, -.5, .1, .6, 1.12)], [(.045, .055)] * 5, 6)
    for f in (-.55, .25): g.b("bois", .035, f, .06, .03, .1, haut(f) - .1, .004); g.b("bois", -.035, f, .06, .03, .1, haut(f) - .1, .004)
    for z in (.5, 1.05): g.b("fer", 0, 1.19, z, .164, .164, .035, .015)
    g.tore("fer", "x", .085, 1.19, 1.36, .04, .007); g.fus("fer", [(0, 1.265, 1.72), (0, 1.33, 1.72), (0, 1.35, 1.78)], [(.012, .012)] * 3, 6)
    g.tube("cuir", [(0, 1.33, 1.74), (.05, 1.32, 1.45), (.045, 1.32, 1.2), (0, 1.33, 1.08), (-.045, 1.32, 1.2), (-.05, 1.32, 1.45), (0, 1.33, 1.74)], .011, 5); g.tore("fer", "f", 0, 1.32, 1.09, .035, .007)
    g.tube("corde", [(.09, 1.19, 1.33), (.1, 1.2, .98), (.075, 1.21, .82), (.09, 1.24, .95)], .01, 5)


def ratelier_et_mangeoire(g):
    """Le râtelier penché plein de foin, la mangeoire de chêne dessous, son anneau d'attache."""
    L = 1.5
    g.b("bois", 0, -.24, .62, L, .025, .34, .003); g.b("bois", 0, .1, .62, L, .03, .3, .004); g.b("bois", 0, -.07, .6, L, .36, .03, .003)
    for s in (-1, 1): g.b("bois", s * (L / 2 - .015), -.07, .62, .03, .36, .3, .003); g.b("bois", s * (L / 2 - .1), -.05, 0, .09, .26, .6, .008); g.b("bois", s * (L / 2 - .04), -.23, .94, .07, .05, 1.1, .006)
    g.fus("bois", [(-L / 2, .1, .935), (L / 2, .1, .935)], [(.03, .022)] * 2, 6); brins(g, "ble", 60, 0, -.07, .7, L - .1, .28, .14, .2, .005)
    bas, haut = (-.18, 1.22), (.17, 1.9)
    for f, z in (bas, haut): g.fus("bois", [(-L / 2 + .02, f, z), (L / 2 - .02, f, z)], [(.03, .03)] * 2, 7)
    for k in range(13): x = -L / 2 + .09 + (L - .18) * k / 12; g.fus("bois", [(x, bas[0], bas[1]), (x, haut[0], haut[1])], [(.011, .011)] * 2, 5)
    for s in (-1, 1): g.fus("fer", [(s * (L / 2 - .04), .16, 1.9), (s * (L / 2 - .04), -.22, 2.02)], [(.01, .01)] * 2, 5)
    for k in range(6): x = -.6 + .24 * k; g.fus("ble", [(x - .15, -.13, 1.32 + .02 * (k % 2)), (x, -.08, 1.56), (x + .13, -.07, 1.8 + .05 * (k % 3))], [(.07, .09), (.09, .13), (.07, .06)], 7)
    brins(g, "ble", 190, 0, -.04, 1.28, L - .06, .3, .7, .26); brins(g, "vegetal", 70, 0, -.02, 1.35, L - .08, .28, .6, .22, .005); brins(g, "ble", 40, 0, .06, 1.05, L - .3, .1, .35, .2)
    g.tore("fer", "f", 0, .13, .82, .05, .008)


def selle(g, x, f, z, mat, tapis):
    """Une selle sur sa barre : quartiers, siège creusé, pommeau, étrier au bout de son étrivière."""
    arc = lambda r, u, h: [(x + r * math.sin(a), f + u, z + h + r * .9 * math.cos(a)) for a in [math.radians(d) for d in range(-120, 121, 24)]]
    for m, r, u0, u1, h in ((tapis, .165, -.24, .24, -.05), (mat, .185, -.2, .2, -.035)):
        g.nappe(m, [arc(r + .012 * math.sin(math.pi * k / 4), u0 + (u1 - u0) * k / 4, h) for k in range(5)], (0, 0, .014))
    g.fus(mat, [(x, f - .22, z + .24), (x, f - .13, z + .17), (x, f + .04, z + .15), (x, f + .15, z + .19), (x, f + .22, z + .25)], [(.1, .03), (.1, .045), (.085, .045), (.07, .05), (.035, .035)], 9); g.t("laiton", x, f + .225, z + .27, [(0, .018), (.014, .016), (.02, .006)], 8)
    for s in (-1, 1): g.b(mat, x + s * .212, f + .04, z - .36, .008, .03, .3, .001); g.tore("fer", "f", x + s * .21, f + .04, z - .41, .05, .008, (10, 4))


def porte_selles(g):
    """Le porte-selles : ses trois barres, leurs selles et tapis, les brides au-dessus, une couverture pliée dessous."""
    for s in (-1, 1): g.b("bois", s * .98, -.27, 0, .1, .08, 1.95, .01)
    for z in (.5, 1.1, 1.72): g.b("bois", 0, -.29, z, 1.96, .035, .13, .005)
    for x, m, t in ((-.62, "cuir", "rouge"), (0, "brun", "laine"), (.62, "cuir", "laine")):
        g.fus("bois", [(x, -.29, 1.16), (x, .27, 1.19)], [(.05, .05)] * 2, 8); g.fus("bois", [(x, -.28, .82), (x, .05, 1.14)], [(.025, .025)] * 2, 6); selle(g, x, .0, 1.16, m, t)
        g.fus("fer", [(x, -.27, 1.79), (x, -.17, 1.79), (x, -.155, 1.84)], [(.01, .01)] * 3, 6)
        for d in (-.05, .06): g.tube("brun", [(x, -.18, 1.8), (x + d, -.2, 1.62), (x + d * 1.5, -.21, 1.5), (x + d * .4, -.2, 1.42)], .009, 5)
    g.b("bois", 0, -.05, .18, 1.9, .46, .035, .004)
    for s in (-1, 1): g.b("bois", s * .93, .12, 0, .07, .07, .19, .006)
    for x, m, n in ((-.6, "laine", 4), (0, "rouge", 2), (.02, "laine", 3)):
        z = .215 + (.12 if m == "laine" and x > 0 else 0)
        for k in range(n): g.b(m, x + g.a.uniform(-.012, .012), -.04 + g.a.uniform(-.01, .01), z + .06 * k, .46, .36, .055, .02)
    g.coffre(.64, -.04, .215, .44, .32, .26)


def brouette_a_fumier(g):
    """La brouette chargée de litière souillée, sa roue cerclée, la fourche plantée."""
    for s in (-1, 1): g.fus("bois", [(s * .1, .74, .27), (s * .2, .1, .36), (s * .3, -.78, .5)], [(.026, .032)] * 2 + [(.02, .022)], 6); g.fus("bois", [(s * .25, -.24, .42), (s * .29, -.32, .0)], [(.026, .026)] * 2, 5)
    fond, bord = [(-.2, .42, .36), (.2, .42, .36), (.24, -.3, .43), (-.24, -.3, .43)], [(-.3, .58, .66), (.3, .58, .66), (.35, -.36, .72), (-.35, -.36, .72)]
    g.plaque("bois", fond, (0, .1, 1), .02)
    for i in range(4): j = (i + 1) % 4; a, b, c, d = fond[i], fond[j], bord[j], bord[i]; u, v = [b[k] - a[k] for k in range(3)], [d[k] - a[k] for k in range(3)]; n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); g.plaque("bois", [a, b, c, d], n, .018)
    g.t("bois", -.028, .74, .27, [(0, .22), (.056, .22)], 16, "x"); g.tore("fer", "x", 0, .74, .27, .238, .02, (18, 4)); g.t("fer", -.14, .74, .27, [(0, .016), (.28, .016)], 7, "x")
    g.fus("terreau", [(0, -.26, .62), (0, .0, .68), (0, .25, .69), (0, .46, .62)], [(.2, .08), (.27, .16), (.26, .15), (.18, .06)], 10); brins(g, "ble", 150, 0, .08, .66, .56, .74, .22, .2)
    g.fus("bois", [(.12, .1, .82), (.2, -.18, 1.68)], [(.017, .017)] * 2, 6); g.fus("fer", [(.02, .12, .84), (.12, .1, .83), (.22, .12, .84)], [(.011, .011)] * 3, 5)
    for u in (.02, .12, .22): g.fus("fer", [(u, .12, .84), (u, .15, .7), (u - .01, .2, .58)], [(.009, .009), (.008, .008), (.003, .003)], 5)


def chaise_d_hocheim(g):
    """La chaise bien rembourrée de Sabina Hocheim : accoudoirs de chêne et capiton grenat, sa couverture de cheval, le tabouret pour la jambe, le vieux sabre."""
    for sx in (-1, 1):
        for f in (-.3, .28): g.t("bois", sx * .3, f, 0, [(0, .02), (.03, .035), (.08, .024), (.16, .036), (.24, .036)], 9)
        g.b("bois", sx * .32, -.02, .22, .07, .62, .1, .01); g.t("bois", sx * .335, .28, .3, [(0, .035), (.05, .024), (.12, .036), (.2, .024), (.28, .034)], 9)
        g.fus("bois", [(sx * .335, -.32, .61), (sx * .335, .26, .61), (sx * .335, .34, .61)], [(.05, .035), (.055, .035), (.045, .03)], 8); g.fus("velours", [(sx * .335, -.26, .65), (sx * .335, 0, .65), (sx * .335, .22, .65)], [(.04, .03), (.048, .035), (.04, .025)], 9)
        g.b("bois", sx * .31, -.33, .22, .07, .07, 1.06, .008); g.t("bois", sx * .31, -.33, 1.28, [(0, .03), (.03, .042), (.06, .02)], 9)
    g.b("bois", 0, -.02, .22, .6, .6, .08, .008); g.b("velours", 0, .0, .3, .56, .6, .1, .035); g.b("velours", 0, .0, .4, .52, .56, .06, .028); g.b("velours", 0, .0, .46, .42, .46, .03, .014)
    g.b("bois", 0, -.36, .24, .66, .05, 1.0, .01); g.fus("bois", [(-.33, -.34, 1.24), (0, -.34, 1.33), (.33, -.34, 1.24)], [(.03, .035)] * 3, 7)
    for i in range(3):
        for j in range(4): g.t("velours", -.19 + .19 * i, -.34, .6 + .175 * j, [(0, .105), (.05, .1), (.085, .06), (.095, .015)], 9, "f")
    for i in range(2):
        for j in range(3): g.t("laiton", -.095 + .19 * i, -.29, .69 + .175 * j, [(0, .014), (.01, .01)], 6, "f")
    # la couverture sur l'accoudoir, le tabouret, le sabre au flanc
    g.nappe("laine", [[(.335 + r * u, -.12 + .28 * k / 4, z) for u, z in ((-.075, .5), (-.085, .62), (-.05, .688), (.04, .69), (.09, .63), (.098, .45), (.1, .24))] for k in range(5) for r in (1,)], (.004, 0, .01)); g.nappe("rouge", [[(.335 + u, -.02 + .06 * k, z) for u, z in ((-.05, .7), (.04, .702), (.102, .635), (.11, .45), (.112, .26))] for k in range(2)], (.003, 0, .006))
    g.pieds("bois", 0, .66, .34, .22, .26, .045); g.b("bois", 0, .66, .24, .42, .3, .03, .006); g.fus("rouge", [(-.19, .66, .3), (0, .66, .32), (.19, .66, .3)], [(.12, .035), (.14, .05), (.12, .035)], 9)
    g.fus("cuir", [(-.44, .24, .06), (-.42, .06, .45), (-.41, -.1, .8)], [(.008, .02), (.01, .024), (.01, .026)], 6); g.fus("acier", [(-.43, -.17, .8), (-.41, -.1, .82), (-.39, -.03, .84)], [(.012, .012)] * 3, 6); g.fus("cuir", [(-.41, -.1, .82), (-.405, -.15, .95)], [(.014, .014)] * 2, 7); g.t("laiton", -.405, -.15, .945, [(0, .01), (.02, .02), (.035, .006)], 8)


def pilori(g, x, f, z):
    """Un pilori : ses deux poteaux, son carcan à trois trous fermé d'une ferrure."""
    for s in (-1, 1): g.b("bois", x + s * .5, f, z, .13, .13, 1.72, .012); g.fus("bois", [(x + s * .5, f + .36, z + .02), (x + s * .5, f + .04, z + .55)], [(.035, .04)] * 2, 4); g.b("bois", x + s * .5, f + .02, z, .14, .8, .08, .008)
    g.b("bois", x, f, z + 1.66, 1.16, .16, .09, .01); lame = .055
    for bas, haut, m in ((1.02, 1.235, "bois"), (1.245, 1.46, "clair")):  # chaque moitié, mordue de ses demi-trous
        inf = m == "bois"; bord = 1.235 if inf else 1.245; pts = []
        for c, r in ((-.3, .055), (0, .088), (.3, .055)): pts += [(c + r * math.cos(a), bord + (-1 if inf else 1) * r * math.sin(a)) for a in [math.pi - math.pi * k / 8 for k in range(9)]]
        contour = [(-.435, bord)] + pts + [(.435, bord), (.435, bas if inf else haut), (-.435, bas if inf else haut)]
        g.plaque(m, [(x + u, f - lame / 2, z + v) for u, v in contour], (0, 1, 0), lame, .004)
    for s in (-1, 1): g.b("fer", x + s * .4, f + .03, z + 1.12, .045, .012, .24, .002)
    g.b("fer", x + .4, f + .045, z + 1.2, .08, .03, .1, .006)


def estrade_des_piloris(g):
    """L'estrade des exécutions publiques : son plancher sur poteaux, ses marches, ses trois piloris, les légumes jetés de la foule."""
    L, F, H = 5.4, 2.2, 1.05
    for x in (-2.6, -.87, .87, 2.6):
        for f in (-1.35, .65): g.b("bois", x, f, 0, .16, .16, H - .1, .012)
    for f in (-1.35, .65): g.b("bois", 0, f, H - .2, L, .1, .16, .008)
    for s in (-1, 1): g.fus("bois", [(s * 2.55, .74, .06), (s * .95, .74, H - .16)], [(.03, .06)] * 2, 4); g.fus("bois", [(s * 2.66, -1.25, .06), (s * 2.66, .55, H - .16)], [(.03, .06)] * 2, 4)
    n = 23
    for k in range(n): x = -L / 2 + L * (k + .5) / n; g.b("clair" if k % 7 == 3 else "bois", x, -.35 + g.a.uniform(-.015, .015), H - .045 + g.a.uniform(-.004, .004), L / n - .012, F, .045, .003)
    for x in (-1.65, 0, 1.65): pilori(g, x, -.6, H)
    for k in range(5): g.b("bois", 0, .75 + .11 + .2 * k, H - .19 * (k + 1), 1.2, .23, .045, .004)
    for s in (-1, 1): g.fus("bois", [(s * .57, .74, H - .16), (s * .57, 1.74, .03)], [(.03, .1)] * 2, 4); g.b("bois", s * .66, .68, H, .08, .08, .85, .008); g.b("bois", s * .66, 1.62, 0, .08, .08, .95, .008); g.fus("bois", [(s * .66, .64, H + .82), (s * .66, 1.68, .92)], [(.035, .03)] * 2, 6)
    for _ in range(16):
        x, f = g.a.uniform(-2.4, 2.4), g.a.uniform(-1.2, .55); r = g.a.uniform(.03, .065); m = "rouge" if g.a.random() < .4 else "vegetal"; g.t(m, x, f, H, [(0, r * .7), (r * .5, r), (r * 1.2, r * .8), (r * 1.6, r * .25)], 8)
    g.t("fer", 2.45, .2, H, [(0, .012), (.012, .1), (.04, .11), (.05, .1)], 12); g.tube("fer", [(1.2, -.62, H + 1.2), (1.0, -.5, H + .7), (.9, -.45, H + .1), (.7, -.3, H + .02)], .012, 5)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_]), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
