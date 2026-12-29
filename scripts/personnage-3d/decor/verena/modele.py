"""Le Temple de Verena et son Annexe (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`, le marbre de `marbre.py` et les livres de `livres.py`."""
import math

import geometrie
from gestes import Gestes
from livres import livre, livre_ouvert, rangee, rouleau
from marbre import drapee, piedestal

TOUR = 2 * math.pi
FACE = (0, 1, 0)


# les emblèmes
def chouette(g, mat, x, f, z, h):
    """Une chouette posée, de face, haute de `h`, son poitrail de plumes en écailles."""
    k = h
    g.fus(mat, [(x, f, z + .1 * k), (x, f + .01 * k, z + .24 * k), (x, f + .02 * k, z + .46 * k), (x, f + .01 * k, z + .64 * k), (x, f + .02 * k, z + .72 * k)], [(.13 * k, .12 * k), (.225 * k, .19 * k), (.25 * k, .2 * k), (.19 * k, .165 * k), (.17 * k, .15 * k)], 18)
    g.fus(mat, [(x, f + .02 * k, z + .66 * k), (x, f + .03 * k, z + .75 * k), (x, f + .035 * k, z + .86 * k), (x, f + .02 * k, z + .95 * k), (x, f + .01 * k, z + .97 * k)], [(.16 * k, .13 * k), (.205 * k, .165 * k), (.21 * k, .16 * k), (.13 * k, .1 * k), (.03 * k, .02 * k)], 18)
    for s in (-1, 1):
        g.fus(mat, [(x + s * .1 * k, f + .1 * k, z + .9 * k), (x + s * .16 * k, f + .1 * k, z + .96 * k), (x + s * .21 * k, f + .06 * k, z + 1.0 * k)], [(.05 * k, .04 * k), (.035 * k, .03 * k), (.006 * k, .006 * k)], 7)  # l'aigrette
        g.t(mat, x + s * .085 * k, f + .165 * k, z + .82 * k, [(0, .092 * k), (.02 * k, .098 * k), (.026 * k, .082 * k), (.014 * k, .058 * k)], 20, "f"); g.t("or", x + s * .085 * k, f + .172 * k, z + .82 * k, [(0, .046 * k), (.018 * k, .042 * k), (.03 * k, .022 * k)], 14, "f")
        for j in range(12): a = TOUR * j / 12; g.fus(mat, [(x + s * .085 * k + .06 * k * math.cos(a), f + .186 * k, z + .82 * k + .06 * k * math.sin(a)), (x + s * .085 * k + .094 * k * math.cos(a), f + .19 * k, z + .82 * k + .094 * k * math.sin(a))], [(.007 * k, .006 * k)] * 2, 4)
        # l'aile repliée, ses trois rangs de rémiges
        g.fus(mat, [(x + s * .2 * k, f + .03 * k, z + .62 * k), (x + s * .27 * k, f + .02 * k, z + .44 * k), (x + s * .22 * k, f - .06 * k, z + .16 * k), (x + s * .13 * k, f - .13 * k, z + .0 * k)], [(.05 * k, .1 * k), (.06 * k, .15 * k), (.045 * k, .11 * k), (.015 * k, .03 * k)], 10)
        for r in range(3):
            for j in range(4): u = (j - 1.5) * .07 * k; q = z + (.56 - .14 * r) * k; g.fus(mat, [(x + s * (.262 + .012 * (r == 1)) * k, f + .02 * k + u, q), (x + s * (.298 + .012 * (r == 1)) * k, f + u, q - .08 * k), (x + s * (.27) * k, f - .02 * k + u, q - .17 * k)], [(.014 * k, .03 * k), (.018 * k, .036 * k), (.006 * k, .012 * k)], 6)
        for j in range(3): g.fus(mat, [(x + s * (.05 + .045 * j) * k, f + .12 * k, z + .1 * k), (x + s * (.045 + .05 * j) * k, f + .19 * k, z + .07 * k), (x + s * (.045 + .052 * j) * k, f + .22 * k, z + .015 * k)], [(.026 * k, .026 * k), (.022 * k, .022 * k), (.006 * k, .006 * k)], 6)
    g.fus("or", [(x, f + .2 * k, z + .8 * k), (x, f + .24 * k, z + .765 * k), (x, f + .215 * k, z + .72 * k)], [(.024 * k, .022 * k), (.02 * k, .02 * k), (.004 * k, .004 * k)], 7)
    for r in range(5):
        n = 5 - (r % 2) - (r == 4); y = z + (.58 - .09 * r) * k; prof = .2 - .01 * abs(r - 1.5)
        for j in range(n): u = (j - (n - 1) / 2) * .072 * k; c = math.sqrt(max(0, 1 - (u / (.26 * k)) ** 2)); g.fus(mat, [(x + u, f + prof * c * k, y), (x + u, f + (prof + .022) * c * k, y - .045 * k), (x + u, f + prof * c * k, y - .095 * k)], [(.024 * k, .01 * k), (.034 * k, .012 * k), (.004 * k, .004 * k)], 6)


def balance(g, mat, x, f, z, h, l, plateau=.09, a=.0):
    """Une balance de demi-fléau `l`, haute de `h`, son fléau incliné de `a`."""
    g.t(mat, x, f, z, [(0, .3 * l), (.02 * h, .32 * l), (.05 * h, .12 * l), (.08 * h, .05 * l), (.4 * h, .035 * l), (.44 * h, .07 * l), (.48 * h, .035 * l), (.9 * h, .03 * l), (.94 * h, .06 * l), (h, .01 * l)], 12)
    fleau(g, mat, x, f, z + .9 * h, l, .5 * h, plateau, a)


def fleau(g, mat, x, f, z, l, chute, plateau, a=0., ep=.03):
    c, s = math.cos(a), math.sin(a)
    g.fus(mat, [(x - l * c, f, z - l * s), (x - .5 * l * c, f, z - .5 * l * s + .06 * l), (x, f, z + .02 * l), (x + .5 * l * c, f, z + .5 * l * s + .06 * l), (x + l * c, f, z + l * s)], [(ep * l * .6,) * 2, (ep * l * 1.2,) * 2, (ep * l * 2,) * 2, (ep * l * 1.2,) * 2, (ep * l * .6,) * 2], 7)
    for d in (-1, 1):
        q = (x + d * l * c, f, z + d * l * s); g.tore(mat, "f", *q, .05 * l, .016 * l, (10, 5))
        for j in range(3): b = TOUR * (j + .25) / 3; g.fus(mat, [q, (q[0] + plateau * .9 * math.cos(b), f + plateau * .9 * math.sin(b), q[2] - chute)], [(.011 * l,) * 2] * 2, 4)
        g.t(mat, q[0], f, q[2] - chute - .3 * plateau, [(0, .3 * plateau), (.06 * plateau, .55 * plateau), (.18 * plateau, .85 * plateau), (.3 * plateau, plateau), (.36 * plateau, 1.02 * plateau), (.32 * plateau, .9 * plateau)], 18)


def colonne_lisse(g, x, f, z, h, r):
    """Une colonne trapue, à fût lisse et renflé."""
    g.b("sable", x, f, z, 2.6 * r, 2.6 * r, .4 * r, .006); g.t("sable", x, f, z + .4 * r, [(0, 1.2 * r), (.12 * r, 1.27 * r), (.26 * r, 1.2 * r), (.34 * r, 1.02 * r)], 24)
    b, t = z + .7 * r, z + h - 1.0 * r; g.t("sable", x, f, b, [((t - b) * u, r * k) for u, k in ((0, 1.), (.3, 1.0), (.6, .95), (.92, .85), (.93, .92), (.945, .92), (.95, .85), (1, .85))], 24)
    g.t("sable", x, f, t, [(0, .86 * r), (.2 * r, .95 * r), (.42 * r, 1.22 * r), (.5 * r, 1.24 * r)], 24); g.b("sable", x, f, t + .5 * r, 2.6 * r, 2.6 * r, .5 * r, .008)


def portail_de_verena(g):
    """Le portique modeste de la façade : deux marches, quatre colonnes trapues, la chouette et la balance au fronton."""
    g.b("pierre", 0, .49, 0, 7.5, .96, .15, .02); g.b("sable", 0, .46, .15, 7.2, .88, .13, .02)
    H = 3.4
    for x in (-3.2, -1.2, 1.2, 3.2):
        colonne_lisse(g, x, .62, .28, H, .21); g.b("sable", x, .1, .28, .44, .2, H, .01); g.b("sable", x, .12, H + .02, .52, .24, .26, .01)
    z = H + .28
    g.b("sable", 0, .46, z, 7.0, .84, .24, .01); g.b("pierre", 0, .45, z + .24, 6.9, .78, .26); g.b("sable", 0, .49, z + .5, 7.36, .94, .12, .012)
    for k in range(17): g.b("sable", (k - 8) * .42, .855, z + .26, .15, .05, .22)
    for k in range(17):
        for d in (-.045, 0, .045): g.b("pierre", (k - 8) * .42 + d, .885, z + .27, .018, .012, .19)
    b, T = z + .62, 1.62
    g.plaque("pierre", [(-3.5, .0, b), (3.5, .0, b), (0, .0, b + T - .06)], FACE, .66)
    for s in (-1, 1): g.fus("sable", [(s * 3.62, .49, b + .05), (0, .49, b + .05 + T)], [(.47, .09)] * 2, 4); g.fus("sable", [(s * 3.3, .83, b + .06), (0, .83, b - .06 + T)], [(.1, .05)] * 2, 6)
    # la chouette au milieu du fronton, le fléau de la balance passe derrière elle
    g.b("sable", 0, .76, b, .9, .34, .12, .01); chouette(g, "sable", 0, .73, b + .12, 1.06)
    fleau(g, "laiton", 0, .72, b + .78, 1.32, .4, .22, 0, .024)
    for s in (-1, 1):
        for k in range(3): g.b("sable", s * (1.98 + .3 * k), .74, b + .03, .24, .16, .3 - .07 * k, .01)  # les volumes de pierre, posés en degrés vers l'angle
        for k in range(3): g.b("pierre", s * (1.98 + .3 * k), .825, b + .08, .18, .012, .2 - .07 * k)
        g.b("sable", s * 3.55, .49, b + .1, .34, .4, .16, .01); g.t("sable", s * 3.55, .49, b + .26, [(0, .1), (.04, .15), (.14, .17), (.24, .1), (.28, .07), (.34, .1), (.42, .05), (.46, .01)], 14)


def autel_de_verena(g):
    """L'autel : la déesse couronnée lit dans sa niche, la chouette, la balance et les cierges sur la table au linge brodé."""
    g.b("pierre", 0, 0, 0, 2.7, 1.44, .16, .012); g.b("sable", 0, -.52, .16, 2.36, .14, 3.62)
    n = 20; arc = [(-.56, 1.2)] + [(.56 * math.cos(math.pi - math.pi * k / n), 2.92 + .56 * math.sin(math.pi - math.pi * k / n)) for k in range(n + 1)] + [(.56, 1.2)]
    g.plaque("bleu", [(x, -.45, z) for x, z in arc], FACE, .012); g.fus("sable", [(x, -.4, z) for x, z in arc], [(.07, .08)] * len(arc), 8); g.fus("or", [(x * .9, -.42, 2.92 + (z - 2.92) * .9 if z > 2.92 else z) for x, z in arc], [(.012, .012)] * len(arc), 5)
    for j in range(13):  # les étoiles du ciel de la niche
        a, r = j * 2.4, .16 + .3 * ((j * .618) % 1); g.plaque("or", [(r * math.cos(a) + .022 * (1 if q % 2 == 0 else .4) * math.cos(TOUR * q / 8), -.437, 2.92 + abs(r * math.sin(a)) + .022 * (1 if q % 2 == 0 else .4) * math.sin(TOUR * q / 8)) for q in range(8)], FACE, .005)
    for s in (-1, 1):  # les pilastres, et sur chacun une épée la pointe en bas
        g.b("sable", s * .98, -.38, .16, .36, .2, 3.3, .01); g.b("pierre", s * .98, -.27, 1.3, .26, .02, 1.9); g.b("sable", s * .98, -.36, 3.4, .46, .28, .12, .01)
        g.fus("laiton", [(s * .98, -.25, 2.78), (s * .98, -.25, 1.5), (s * .98, -.25, 1.4)], [(.03, .008), (.026, .008), (.003, .003)], 4); g.b("or", s * .98, -.245, 2.78, .2, .022, .03); g.b("or", s * .98, -.245, 2.81, .026, .022, .16); g.t("or", s * .98, -.245, 3.0, [(-.022, .008), (0, .026), (.022, .008)], 9)
    g.b("sable", 0, -.38, 3.66, 2.5, .44, .1, .01); fronton = [(-1.2, 3.76), (1.2, 3.76), (0, 4.24)]; g.plaque("pierre", [(x, -.56, z) for x, z in fronton], FACE, .34)
    for s in (-1, 1): g.fus("sable", [(s * 1.24, -.38, 3.8), (0, -.38, 4.3)], [(.2, .05)] * 2, 4)
    livre_dresse(g, 0, -.2, 3.8, .2, .26)
    # la statue
    g.b("sable", 0, -.24, 1.0, .72, .5, .16, .01); g.t("farine", 0, -.26, 1.16, [(0, .24), (.04, .25), (.07, .22)], 24); drapee(g, "farine", 0, -.27, 1.23, 1.78, bras=False)
    q = lambda u, w, v: (1.78 * u, -.27 + 1.78 * w, 1.23 + 1.78 * v)
    for s in (-1, 1):
        g.fus("farine", [q(s * .112, -.005, .795), q(s * .142, .02, .7), q(s * .14, .06, .62), q(s * .11, .11, .61), q(s * .07, .145, .635)], [(.068, .064), (.073, .068), (.082, .08), (.08, .09), (.05, .06)], 12); g.fus("farine", [q(s * .07, .14, .635), q(s * .06, .165, .65), q(s * .05, .175, .66)], [(.03, .026), (.034, .02), (.014, .01)], 8)
        g.plaque("farine", [q(s * .004, .15, .655), q(s * .125, .165, .672), q(s * .125, .2, .772), q(s * .004, .185, .755)], (0, -.55, .2), .02); g.plaque("papier", [q(s * .008, .146, .66), q(s * .118, .161, .677), q(s * .118, .194, .766), q(s * .008, .179, .75)], (0, -.55, .2), .008)
    g.t("or", 0, -.29, 1.23 + 1.78 * .965, [(0, .075), (.012, .08), (.03, .076)], 20)
    for j in range(9): a = math.pi * j / 8; g.fus("or", [(.077 * math.cos(a), -.29 + .077 * math.sin(a), 1.23 + 1.78 * .97), (.086 * math.cos(a), -.29 + .086 * math.sin(a), 1.23 + 1.78 * .97 + (.09 if j == 4 else .06))], [(.011, .008), (.002, .002)], 5)
    # la table
    g.b("pierre", 0, .24, .16, 1.9, .54, .74, .01); g.b("sable", 0, .24, .9, 2.24, .74, .1, .014); g.b("sable", 0, .24, .16, 2.02, .64, .1, .012)
    for s in (-1, 1): g.b("sable", s * .84, .5, .26, .18, .05, .64, .008)
    g.b("ecru", .24, .24, 1.0, .92, .752, .012, .003); g.nappe("ecru", [[(-.22 + .92 * j / 20, .622 + .01 * k * math.cos(j * 1.8), 1.008 - (.11 + .02 * (1 - abs(2 * j / 20 - 1))) * k) for j in range(21)] for k in range(5)], (0, .008, 0))
    g.b("or", .24, .645, .63, .88, .012, .02); fleau(g, "or", .24, .652, .88, .17, .1, .05, 0, .04)
    chouette(g, "sable", -.78, .16, 1.0, .5); balance(g, "laiton", .86, .3, 1.0, .5, .2, .085, .1)
    for x, f, h in ((-.36, .1, .3), (-.24, .22, .2), (.52, .08, .34)):
        g.t("laiton", x, f, 1.012, [(0, .06), (.012, .065), (.02, .02), (.05, .028), (.07, .015), (.12, .015), (.13, .046), (.145, .05)], 12); g.t("cire", x, f, 1.15, [(0, .022), (h, .02), (h + .012, .006)], 9); g.flamme(x, f, 1.162 + h, .05)
    livre_ouvert(g, .22, .36, 1.014, .15, .21); rouleau(g, -.42, .46, 1.0, .3, .026, .3, "rouge"); rouleau(g, -.4, .53, 1.0, .26, .022, -.2)


def livre_dresse(g, x, f, z, l, h):
    """Un livre ouvert, dressé en bas-relief."""
    for s in (-1, 1):
        g.plaque("sable", [(x, f, z), (x + s * l, f, z + .03), (x + s * l, f, z + h + .03), (x, f, z + h)], FACE, .03)
        for k in range(4): g.b("pierre", x + s * l * .52, f + .034, z + .06 + h * .2 * k, l * .66, .008, .012)


def chouette_de_verena(g):
    """La chouette gardienne sur son piédestal : trois livres de pierre lui servent de perchoir."""
    piedestal(g, 0, 0, 0, .58, .8, "pierre", "sable")
    for k, (l, p, e, a) in enumerate(((.44, .34, .07, .0), (.4, .32, .06, .12), (.38, .3, .065, -.1))):
        z = .8 + sum((.07, .06, .065)[:k]); c, s = math.cos(a), math.sin(a); r = lambda u, v, h: (u * c - v * s, u * s + v * c, h)
        for w, m, dz, q in ((l, "sable", 0, .012), (l - .02, "pierre", .012, e - .024), (l, "sable", e - .012, .012)): g.plaque(m, [r(-w / 2, -p / 2, z + dz), r(w / 2, -p / 2, z + dz), r(w / 2, p / 2, z + dz), r(-w / 2, p / 2, z + dz)], (0, 0, 1), q, .002)
    chouette(g, "sable", 0, -.02, .995, .78)


# l'Annexe
def table_de_lecture(g):
    """La longue table de la salle de lecture : deux rangs de pupitres dos à dos, les livres ouverts, les lampes à globe, l'acte scellé déroulé."""
    g.b("bois", 0, 0, .7, 3.2, 1.2, .06, .014); g.b("bois", 0, 0, .58, 3.0, 1.0, .12)
    for x in (-1.36, 0, 1.36):
        for s in (-1, 1): g.t("bois", x, s * .4, 0, [(0, .05), (.05, .062), (.09, .045), (.16, .07), (.3, .055), (.44, .072), (.5, .045), (.58, .062)], 12)
        g.b("bois", x, 0, .12, .09, .8, .07, .01)
    g.b("bois", 0, 0, .13, 2.8, .07, .05, .008); g.b("bois", 0, 0, .76, 2.96, .06, .3, .006); g.b("clair", 0, 0, 1.06, 3.0, .24, .03, .008)
    for s in (-1, 1):
        for i, x in enumerate((-1.0, 0, 1.0)):
            if s == 1 and i == 1: continue  # la place de l'acte scellé
            A = [[(x + u * .44, s * (.13 + .32 * t), 1.0 - .2 * t) for u in (-1, 1)] for t in (0, 1)]; g.plaque("clair", [A[0][0], A[0][1], A[1][1], A[1][0]], (0, s * .2, .32), .02); g.b("clair", x, s * .47, .795, .88, .024, .045, .004)
            for u in (-1, 1): g.plaque("clair", [(x + u * .42 - .01, s * .12, .76), (x + u * .42 - .01, s * .12, .99), (x + u * .42 - .01, s * .45, .8), (x + u * .42 - .01, s * .45, .76)], (1, 0, 0), .02)
            # le livre ouvert, couché sur la pente
            l, k = .2, .06 * ((i + s) % 2); n = (0, s * .2 / .377, .32 / .377)
            r = lambda u, t, e: (x + k + u, s * (.16 + .27 * t) + n[1] * e, .981 - .169 * t + n[2] * (e + .022))
            for c in (-1, 1):
                g.plaque("cuir" if (i + s) % 3 else "rouge", [r(c * .002, -.02, 0), r(c * (l + .01), -.02, 0), r(c * (l + .01), 1.02, 0), r(c * .002, 1.02, 0)], n, .008)
                h = lambda u: .01 + .026 * math.sin(math.pi * min(1, u * 1.1)) ** .6
                g.nappe("papier", [[r(c * (.004 + l * u), t, h(u)) for u in (0, .15, .4, .7, 1)] for t in (0, 1)], (0, n[1] * .006, n[2] * .006))
                for w in range(9): t = .1 + .8 * w / 8; g.tube("noir", [r(c * (.004 + l * u), t, h(u) + .0075) for u in (.16, .4, .7, .88 if w % 4 else .6)], .0016, 3)
    for x in (-.5, .5):  # les lampes
        g.t("laiton", x, 0, 1.09, [(0, .075), (.012, .08), (.03, .03), (.07, .02), (.12, .034), (.16, .016), (.2, .016), (.215, .07), (.235, .075)], 16); g.t("cire", x, 0, 1.325, [(0, .034), (.12, .032), (.13, .01)], 10); g.flamme(x, 0, 1.455, .055)
        for k in range(4): a = TOUR * (k + .5) / 4; g.fus("laiton", [(x + .07 * math.cos(a), .07 * math.sin(a), 1.32), (x + .085 * math.cos(a), .085 * math.sin(a), 1.43), (x + .06 * math.cos(a), .06 * math.sin(a), 1.54), (x + .02 * math.cos(a), .02 * math.sin(a), 1.59)], [(.005,) * 2] * 4, 5)
        g.t("laiton", x, 0, 1.57, [(0, .03), (.02, .034), (.03, .014), (.05, .018), (.06, .006)], 10)
    # l'acte de la ville, déroulé, ses trois sceaux de cire
    N = 14; g.nappe("papier", [[(-.36 + .72 * j / N, v, .765 + .05 * abs(2 * j / N - 1) ** 6 + .003 * math.sin(j)) for j in range(N + 1)] for v in (.2, .56)], (0, 0, .004))
    for k in range(10): g.b("noir", -.02 + .01 * (k % 3), .235 + .025 * k, .771, .46 - .05 * (k % 4), .005, .0014)
    for k, x in enumerate((-.2, 0, .2)): g.nappe("rouge", [[(x - .012 + .024 * j, .54 + .075 * i, .772 - (.006 * i if i else 0)) for j in (0, 1)] for i in (0, .8)], (0, 0, .002)); g.t("rouge", x, .545, .771, [(0, .034), (.008, .036), (.012, .024), (.008, .02)], 14)
    for x, f, a in ((-1.42, .0, 0), (1.42, 0, 0)):  # les piles aux deux bouts
        h = 1.09
        for k in range(3 if x < 0 else 4): e = .04 + .013 * ((k * 2) % 3); livre(g, ("cuir", "bleu", "brun", "rouge")[k], x + .01 * (k % 2), f, h, .15 + .02 * (k == 0), .2, e, .1 * (k % 3 - 1)); h += e
    g.t("laiton", -.44, .47, .76, [(0, .035), (.04, .04), (.05, .02), (.06, .024)], 10); g.fus("plume", [(-.44, .47, .8), (-.47, .46, .95), (-.52, .44, 1.06)], [(.004, .004), (.022, .005), (.003, .003)], 5)
    rouleau(g, .5, .5, .76, .3, .024, .5, "rouge"); rouleau(g, -1.5, .48, .76, .1, .02, 1.4)


def caisse(g, x, f, z, lx, lf, h, planches=4, ouverte=True):
    """Une caisse de planches cerclée aux coins de fer ; `ouverte`, elle montre son dedans."""
    e, c = .022, h / planches
    for k in range(planches):
        for s in (-1, 1): g.b("bois" if k % 2 else "clair", x, f + s * (lf / 2 - e / 2), z + c * k + .002, lx - .002 * k, e, c - .005, .003); g.b("clair" if k % 2 else "bois", x + s * (lx / 2 - e / 2), f, z + c * k + .002, e, lf - 2 * e - .002, c - .005, .003)
    g.b("bois", x, f, z + .004, lx - 2 * e, lf - 2 * e, .02)
    for sx in (-1, 1):
        for sf in (-1, 1):
            g.b("bois", x + sx * (lx / 2 - .05), f + sf * (lf / 2 + .008), z, .07, .018, h, .003)
            for q in (.12, .88): g.b("fer", x + sx * (lx / 2 - .035), f + sf * (lf / 2 + .02), z + h * q - .02, .1, .006, .04, .002); g.t("fer", x + sx * (lx / 2 - .05), f + sf * (lf / 2 + .022), z + h * q, [(0, .009), (.005, .007)] if sf > 0 else [(-.005, .007), (0, .009)], 6, "f")
    if not ouverte:
        for k in range(4): g.b("clair" if k % 2 else "bois", x, f + (k - 1.5) * lf / 4, z + h, lx + .01, lf / 4 - .006, .022, .003)


def caisse_de_livres(g):
    """La caisse ouverte pleine de livres : une rangée debout, des volumes jetés par-dessus, des rouleaux au coin."""
    caisse(g, 0, 0, 0, 1.0, .66, .52); g.b("noir", 0, 0, .2, .94, .6, .02)
    rangee(g, -.46, .2, .02, .22, .32); rangee(g, -.46, .1, .27, .22, .3); rangee(g, -.44, .46, -.1, .22, .28)
    livre(g, "rouge", -.2, .04, .53, .24, .32, .06, .35); livre(g, "bleu", -.17, .02, .59, .2, .28, .05, -.2); livre(g, "brun", .16, -.14, .5, .2, .26, .055, .8); livre_ouvert(g, .06, .14, .545, .13, .2, 6)
    for x, f, r, h in ((.3, .12, .03, .72), (.37, .06, .026, .8), (.36, .18, .032, .66), (.42, .14, .024, .76), (.27, .2, .025, .62)):
        g.fus("papier", [(x, f, .22), (x + .03, f - .02, h)], [(r, r)] * 2, 9); g.fus("papier", [(x + .02, f - .015, h - .05), (x + .031, f - .021, h + .012)], [(r * .55,) * 2] * 2, 7); g.fus("rouge", [(x + .019, f - .012, h * .7), (x + .02, f - .013, h * .7 + .02)], [(r * 1.1,) * 2] * 2, 9)
    g.b("papier", -.2, .352, .2, .3, .003, .13); [g.b("noir", -.2, .3545, .23 + .03 * k, .22 - .05 * (k == 0), .001, .006) for k in range(3)]


def caisses_de_parchemins(g):
    """Les actes de la ville : trois caisses empilées, étiquetées, celle du haut ouverte sur ses rouleaux scellés."""
    caisse(g, -.42, 0, 0, .86, .62, .5, ouverte=False); caisse(g, .46, .02, 0, .8, .6, .46, ouverte=False); caisse(g, -.28, 0, .524, .76, .54, .38, 3); g.b("noir", -.28, 0, .7, .7, .48, .02)
    for i in range(3):
        for j in range(4 - (i == 2)):
            for q in (0, 1): rouleau(g, -.48 + .4 * q + .02 * ((i + j) % 2), -.2 + .125 * j + .06 * (i % 2) * (i < 2), .72 + .09 * i, .37 - .03 * ((i * 2 + j + q) % 3), .046 - .004 * ((i + j) % 3), .06 * ((i + j + q) % 3 - 1), "laque" if (i + j + q) % 3 == 0 else None)
    for i, (x, f, z, a) in enumerate(((.3, -.05, .482, .2), (.56, .1, .482, -.3), (.44, .06, .56, .7), (.7, -.12, .482, 1.2))): rouleau(g, x, f, z, .42, .04, a, "laque" if i % 2 == 0 else None)
    for x, f, z in ((-.42, .34, .14), (.46, .342, .12), (-.28, .3, .6)):
        g.b("papier", x, f, z, .26, .003, .16); g.b("noir", x, f + .002, z + .11, .16, .001, .012); [g.b("noir", x, f + .002, z + .03 + .028 * k, .2 - .04 * k, .001, .005) for k in range(3)]; g.t("laque", x + .09, f + .002, z + .03, [(0, .02), (.004, .018)], 9, "f")


def armoire_aux_livres_enchaines(g):
    """L'armoire des livres dangereux : ses deux portes grillées, sa barre et ses trois serrures, les volumes enchaînés à leur tringle."""
    L, H, F, B = 1.7, 2.3, .24, -.24
    g.b("bois", 0, 0, 0, L + .1, .56, .12, .01); g.b("bois", 0, B + .015, .12, L, .03, H - .12); g.b("bois", 0, 0, H, L + .12, .58, .05, .01); g.b("bois", 0, 0, H + .05, L + .04, .52, .05, .01)
    for x in (-L / 2 + .03, 0, L / 2 - .03): g.b("bois", x, .0, .12, .06, .48, H - .12, .006)
    for k in range(5):
        z = .12 + .43 * k; g.b("bois", 0, -.02, z, L - .1, .42, .03)
        if k < 4 + 1:
            for s in (-1, 1): rangee(g, min(s * .06, s * (L / 2 - .09)), max(s * .06, s * (L / 2 - .09)), .06, z + .03, .36 if k < 4 else .3, "cuir brun rouge bleu noir")
            g.fus("fer", [(-L / 2 + .06, .1, z + .3), (L / 2 - .06, .1, z + .3)], [(.007,) * 2] * 2, 6)
            for j in range(12):
                x = -.72 + .13 * j + (.04 if j > 5 else -.0)
                if abs(x) < .06: continue
                for q in range(5): t = q / 4; g.tore("fer", "x" if q % 2 else "f", x + .012 * math.sin(q), .085 + .012 * math.sin(math.pi * t), z + .29 - .15 * t, .016, .0036, (7, 4))
    for s in (-1, 1):  # les portes grillées
        x0, x1 = s * .035, s * (L / 2 - .005); m, w = (x0 + x1) / 2, abs(x1 - x0)
        for z in (.13, 1.2, H - .1): g.b("brun", m, F + .015, z, w, .036, .09, .005)
        for x in (x0 + s * .04, x1 - s * .04): g.b("brun", x, F + .015, .13, .08, .034, H - .14, .005)
        for k in range(6): x = x0 + s * (.13 + (w - .26) * k / 5); g.fus("fer", [(x, F + .015, .2), (x, F + .015, H - .08)], [(.0085,) * 2] * 2, 6)
        for z in (.55, .88, 1.55, 1.9): g.b("fer", m, F + .015, z, w - .14, .02, .028)
        for z in (.35, 1.24, 2.05): g.b("fer", x1 - s * .16, F + .037, z - .025, .3, .008, .05, .004); g.t("fer", x1 - s * .005, F + .03, z - .06, [(0, .014), (.12, .014)], 8)
        g.tore("laiton", "f", s * .1, F + .045, 1.06, .036, .007, (14, 5))
    g.b("fer", 0, F + .052, 1.215, 1.3, .016, .06, .004)
    for x in (-.42, 0, .42): g.b("laiton", x, F + .072, 1.13, .13, .036, .15, .012); g.fus("fer", [(x - .035, F + .072, 1.28), (x - .035, F + .072, 1.33), (x, F + .072, 1.36), (x + .035, F + .072, 1.33), (x + .035, F + .072, 1.28)], [(.009,) * 2] * 5, 6); g.t("noir", x, F + .0895, 1.215, [(0, .013), (.002, .013)], 9, "f"); g.b("noir", x, F + .0905, 1.165, .008, .002, .05)
    # le parchemin qui interdit, et l'œil de la chouette au fronton
    g.plaque("bois", [(-.42, -.05, H + .1), (.42, -.05, H + .1), (.3, -.05, H + .24), (0, -.05, H + .34), (-.3, -.05, H + .24)], FACE, .06)
    for s in (-1, 1): g.t("or", s * .075, .012, H + .2, [(0, .055), (.012, .058), (.016, .04)], 16, "f"); g.t("noir", s * .075, .026, H + .2, [(0, .026), (.006, .02)], 12, "f")
    g.fus("or", [(0, .016, H + .19), (0, .03, H + .16), (0, .016, H + .13)], [(.014, .008), (.012, .008), (.002, .002)], 5)
    g.b("papier", .42, F + .04, 1.62, .22, .003, .3); [g.b("noir", .42, F + .042, 1.66 + .035 * k, .16 - .03 * (k % 3), .001, .006) for k in range(6)]; g.t("rouge", .42, F + .042, 1.655, [(0, .022), (.004, .018)], 9, "f")


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
