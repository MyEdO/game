"""Le visage de l'ancêtre du grand pilier (#7949), en relief au-dessus du fût : `relief(x, z)`, l'avance (m) à `x` de son axe et à la cote `z`. Des coups
de ciseau, chacun une bande ou une bosse à bords abattus, où le plus saillant l'emporte ; gauche et droite se répondent."""
import math

BORD = .5
"""Le demi-développé (m) du visage autour du fût."""
PIED, CIME = .42, 2.6

# Les bandes : leur fil [(x, z, demi-largeur, avance)], leur chanfrein (part de la demi-largeur), leurs mèches.
CAPUCHE = [(0, 2.5, .075, .15), (.17, 2.46, .075, .15), (.33, 2.34, .07, .14), (.42, 2.14, .065, .12), (.455, 1.9, .05, .09)]
SOURCIL = [(.035, 2.085, .038, .19), (.13, 2.125, .058, .21), (.26, 2.185, .055, .17), (.355, 2.15, .04, .11), (.385, 2.08, .02, .08)]
RIDES = ([(0, 2.27, .016, .085), (.12, 2.33, .018, .09), (.25, 2.3, .01, .07)], [(0, 2.345, .013, .085), (.1, 2.395, .015, .09), (.19, 2.385, .009, .07)])
PAUPIERE = [(.075, 2.03, .012, .1), (.14, 2.058, .015, .115), (.21, 2.05, .014, .1), (.255, 2.015, .008, .07)]
CERNE = [(.075, 1.985, .008, .085), (.15, 1.962, .012, .095), (.24, 1.985, .008, .075)]
MOUSTACHE = [(.0, 1.785, .035, .2), (.09, 1.79, .06, .225), (.2, 1.72, .075, .215), (.285, 1.58, .07, .19), (.325, 1.41, .05, .16), (.315, 1.27, .012, .11)]
MECHES = ([(.36, 1.78, .03, .1), (.4, 1.6, .055, .12), (.4, 1.38, .055, .12), (.345, 1.16, .045, .11), (.265, .98, .01, .08)],
          [(.21, 1.5, .03, .11), (.25, 1.32, .06, .15), (.24, 1.1, .055, .14), (.19, .9, .045, .12), (.13, .74, .01, .08)],
          [(.1, 1.64, .02, .11), (.155, 1.5, .045, .15), (.2, 1.34, .04, .14)],
          [(.15, 1.16, .015, .12), (.165, 1.0, .042, .16), (.15, .82, .038, .15), (.12, .66, .01, .11)],
          [(.44, 1.36, .03, .07), (.445, 1.14, .05, .09), (.39, .9, .045, .085), (.3, .72, .01, .06)],
          [(.33, .98, .02, .06), (.3, .8, .045, .08), (.23, .62, .04, .07), (.17, .5, .01, .05)])
LOSANGE = ((0, 1.33), .165, .04, .215)
"""Le losange noué dans la barbe : son centre, sa demi-diagonale, la demi-largeur de sa bande et son avance."""
NATTE = (1.12, .56, 5, .105)
"""La natte qui en descend : ses cotes, ses croisements, sa demi-largeur."""


def bande(x, z, fil, chanfrein=.45, brins=0):
    """L'avance d'une bande le long de `fil` en (`x`, `z`), creusée entre ses `brins` ; 0 hors d'elle."""
    haut = 0
    for (x0, z0, l0, h0), (x1, z1, l1, h1) in zip(fil, fil[1:]):
        dx, dz = x1 - x0, z1 - z0; t = max(0, min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)))
        l, h = l0 + (l1 - l0) * t, h0 + (h1 - h0) * t; e = math.hypot(x - x0 - dx * t, z - z0 - dz * t) / l
        if e < 1:
            rase = 1 if e < 1 - chanfrein else .35 + .65 * (1 - e) / chanfrein
            if brins and abs(((e * brins) % 1) - .5) > .38 and e < 1 - chanfrein / 2: rase -= .1
            haut = max(haut, h * rase)
    return haut


def bosse(x, z, cx, cz, rx, rz, haut):
    d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2
    return haut * math.sqrt(1 - d) if d < 1 else 0


def nez(x, z):
    """Le nez : une arête qui s'élargit et s'avance jusqu'au bout, ses deux plans, ses ailes."""
    if not 1.815 < z < 2.13: return 0
    t = (2.13 - z) / .3; plat, large, haut = .02 + .025 * t, .045 + .06 * t, .15 + .15 * min(1, t)
    if z < 1.85: haut *= .75 + .25 * (z - 1.815) / .035
    if x > large: return bosse(x, z, .085, 1.865, .045, .042, .2)
    return max(haut if x < plat else haut - (haut - .1) * ((x - plat) / (large - plat)) ** 1.2, bosse(x, z, .085, 1.865, .045, .042, .2))


def noue(x, z):
    """Le losange de la barbe, sa bande passée dessus dessous, son grain au milieu ; puis la natte et son anneau."""
    (cx, cz), r, l, h = LOSANGE; d = x + abs(z - cz)
    if abs(d - r + l) < l * 1.42: return h * (1 if abs(d - r + l) < l else .8)
    if d < .05: return h * (.8 + .2 * min(1, (.05 - d) / .02))
    if d < r: return .1
    haut, bas, n, l = NATTE
    if bas < z < haut and x < l:
        k = (haut - z) / (haut - bas) * n; rang, f = int(k), k % 1; f = f if rang % 2 else 1 - f
        e = abs(x / l - f) if rang % 2 == 0 else abs(1 - x / l - f)
        return .19 - .11 * min(1, e / .62) if x / l < .93 else .1
    if .5 < z <= bas and x < .1: return .19 if abs(z - .53) < .022 else .17
    return 0


def relief(x, z):
    """L'avance du visage en (`x`, `z`)."""
    x = abs(x)
    fond = .075 * math.sqrt(max(0, 1 - (x / .44) ** 2)) * max(0, min(1, (z - 1.55) / .2, (2.5 - z) / .1)) if z > 1.55 else 0
    barbe = .1 * max(0, 1 - (x / (.4 if z > 1.1 else .4 - .42 * (1.1 - z))) ** 4) if .46 < z < 1.72 else 0
    orbite = 1 - .75 * max(0, 1 - ((x - .165) / .13) ** 2 - ((z - 2.02) / .075) ** 2)
    d = ((x - .25) / .2) ** 2 + ((z - 1.9 + .5 * (x - .25)) / .15) ** 2; joue = .085 * min(1, 1.5 * (1 - d)) if d < 1 else 0
    visage = (fond + joue) * orbite
    traits = [visage, barbe, bosse(x, z, .165, 2.012, .062, .036, .1), bosse(x, z, 0, 1.685, .085, .03, .15), bosse(x, z, 0, 1.6, .1, .06, .14), nez(x, z), noue(x, z),
              bande(x, z, CAPUCHE, .3), bande(x, z, SOURCIL, .6), bande(x, z, PAUPIERE, .7), bande(x, z, CERNE, .8), bande(x, z, MOUSTACHE, .5, 2)]
    traits += [bande(x, z, r, .8) for r in RIDES] + [bande(x, z, m, .55, 2) for m in MECHES]
    return max(traits)
