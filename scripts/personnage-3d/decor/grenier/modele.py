"""Le Vieux Grenier à Grains et ses meuniers (#7264) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom,
chaque pièce une coque close (`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from geometrie import coque
from gestes import Gestes, P

TOUR = 2 * math.pi


def tas(g, mat, x, f, z, lx, lf, h, bord=0., n=8, k=6):
    """Du grain ou de la farine en tas, d'emprise `lx` par `lf`, haut de `h` en son milieu et de `bord` à sa rive."""
    def haut(i, j):
        u, v = 2 * i / n - 1, 2 * j / k - 1
        return bord + (h - bord) * (1 - u * u) ** .7 * (1 - v * v) ** .7 * (.94 + .06 * math.sin(5 * i + 3 * j))
    g.nappe(mat, [[(x + lx * (i / n - .5), f + lf * (j / k - .5), z + haut(i, j)) for i in range(n + 1)] for j in range(k + 1)], (0, 0, -bord - .02))


def poudre(g, x, f, r, h=.034, n=18):
    """De la farine répandue au sol : une flaque au bord ondé, qui s'amincit jusqu'à rien."""
    a = g.a.random() * TOUR
    bords = [.8 + .13 * math.sin(2 * TOUR * i / n + a) + .07 * math.sin(3 * TOUR * i / n + 2 * a) for i in range(n)]
    anneaux = [(.34, .86), (.72, .4), (1., .03)]
    points = [P(x, f, h)] + [P(x + r * q * b * math.cos(TOUR * i / n), f + r * q * b * math.sin(TOUR * i / n) * .74, h * z) for q, z in anneaux for i, b in enumerate(bords)] + [P(x, f, -.004)]
    k = lambda a, i: 1 + a * n + i % n
    faces = [[0, k(0, i), k(0, i + 1)] for i in range(n)] + [[k(a, i), k(a + 1, i), k(a + 1, i + 1), k(a, i + 1)] for a in range(2) for i in range(n)] + [[len(points) - 1, k(2, i + 1), k(2, i)] for i in range(n)]
    g.m["farine"].ajouter([tuple(p) for p in points], faces, "farine")


def sac_couche(g, mat, x, f, z, l, r, lacet=0.):
    """Un sac plein couché sur le flanc, sa gueule liée au bout `lacet`."""
    c, s = math.cos(lacet), math.sin(lacet)
    q = lambda t, dz=0.: (x + t * c, f + t * s, z + r * .72 + dz)
    g.fus(mat, [q(-l / 2), q(-l * .42), q(-l * .1), q(l * .24), q(l * .4), q(l * .45)], [(r * .55, r * .4), (r * .98, r * .68), (r, r * .72), (r * .94, r * .68), (r * .4, r * .32), (r * .18, r * .16)], 9)
    g.fus(mat, [q(l * .45), q(l * .52, .015)], [(r * .18, r * .16), (r * .36, r * .24)], 7)
    a, b = q(l * .435), q(l * .465)
    g.fil("corde", a, b, r * .26, 7)


def sac_debout(g, mat, x, f, z, r, h, lien="corde"):
    g.t(mat, x, f, z, [(0, r * .78), (h * .06, r), (h * .4, r * 1.02), (h * .68, r * .8), (h * .8, r * .32), (h * .84, r * .28), (h * .94, r * .5), (h, r * .56)], 10)
    g.tore(lien, "z", x, f, z + h * .82, r * .31, .012, (10, 4))


def meule(g, mat, x, f, z, r, e, axe="f"):
    """Une meule dormante, son œillard et ses rayons creusés, face au regard."""
    n, o = 20, r * .16
    for s in range(n):
        a, b = TOUR * s / n, TOUR * (s + 1) / n
        g.plaque(mat, [(x + q * math.cos(t), f, z + q * math.sin(t)) for q, t in ((o, a), (r, a), (r, b), (o, b))], (0, 1, 0), e * (.86 if s % 2 else 1), .001)


# le grain
def bac_a_grain(g):
    """Un bac à grain plein aux trois quarts : la jauge à encoches, la pelle plantée, le boisseau, et l'ardoise du moulin à qui il est."""
    for s in (-1, 1):
        for d in (-1, 1):
            g.b("bois", s * .92, d * .44, 0, .1, .1, 1.08, .012)
        for k in range(4):
            g.b("bois", s * .89, 0, .1 + .22 * k, .04, .8, .205, .006)
        g.b("fer", s * .945, 0, .5, .012, .9, .045)
    for d in (-1, 1):
        for k in range(4):
            g.b("bois", 0, d * .41, .1 + .22 * k, 1.8, .04, .205, .006)
        for z in (.28, .72):
            g.b("fer", 0, d * .436, z, 1.8, .012, .045)
    g.b("bois", 0, 0, .06, 1.76, .8, .04)
    tas(g, "ble", 0, 0, .1, 1.74, .78, .94, .68)
    g.b("bois", -.62, -.1, .5, .05, .03, 1.12, .006)
    for k in range(7):
        g.b("fer", -.62, -.082, .96 + .09 * k, .05, .008, .012)
    g.fil("clair", (.3, .02, .92), (.62, .12, 1.52), .017, 7); g.fil("clair", (.57, .12, 1.52), (.67, .12, 1.52), .016, 6)
    g.plaque("clair", [(.18, -.1, .78), (.3, -.12, .98), (.36, .06, .98), (.24, .1, .78)], (.7, 0, -.4), .014, .003)
    g.b("ardoise", .5, .445, .47, .34, .014, .2, .004)
    for a, b in (((.38, .52), (.44, .62)), ((.44, .62), (.5, .52)), ((.5, .52), (.56, .62)), ((.56, .62), (.62, .52))):
        g.fil("drap", (a[0], .455, a[1]), (b[0], .455, b[1]), .005, 3)
    g.t("clair", -.55, .68, 0, [(0, .15), (.02, .16), (.24, .165)], 14)
    for z in (.03, .2):
        g.tore("fer", "z", -.55, .68, z, .164, .007, (14, 3))
    g.t("ble", -.55, .68, .24, [(0, .15), (.03, .1), (.055, .03)], 12)


def crible_a_grain(g):
    """Un crible en pente : sa caisse, sa toile de lattes, le grain propre au pied et les balles dans leur sac."""
    pente = lambda x, t, e=0.: (x, -.62 + 1.16 * t + .5 * e, 1.62 - 1.24 * t + .86 * e)
    for s in (-1, 1):
        g.plaque("bois", [pente(s * .5, 0, -.08), pente(s * .5, 1, -.08), pente(s * .5, 1, .1), pente(s * .5, 0, .1)], (s, 0, 0), .035, .004)
        g.fil("bois", (s * .54, -.56, .01), (s * .54, -.56, 1.66), .036, 6); g.fil("bois", (s * .54, .44, .01), (s * .54, .4, .72), .034, 6)
        g.fil("bois", (s * .54, -.56, .22), (s * .54, .42, .22), .024, 5)
    for k in range(17):
        g.fil("clair", pente(-.49 + .98 * k / 16, .03), pente(-.49 + .98 * k / 16, .97), .009, 4)
    for t in (.02, .34, .66, .98):
        g.fil("fer", pente(-.5, t, -.015), pente(.5, t, -.015), .012, 4)
    g.b("bois", 0, -.78, 1.52, 1.0, .3, .025); g.b("bois", 0, -.92, 1.52, 1.0, .025, .26)
    for s in (-1, 1):
        g.b("bois", s * .49, -.78, 1.52, .025, .3, .26)
    tas(g, "ble", 0, -.78, 1.54, .94, .26, .24, .1, 6, 4)
    for x, t in ((-.3, .2), (.1, .32), (.28, .55), (-.12, .7), (-.34, .84)):
        g.t("ble", *pente(x, t, .02), [(0, .05), (.018, .02)], 6)
    g.t("ble", 0, .7, 0, [(0, .27), (.04, .25), (.13, .15), (.19, .04)], 14)
    sac_debout(g, "jute", .72, -.1, 0, .2, .72, "jute")


def tremie_d_ensachage(g):
    """La trémie du plancher d'au-dessus, sa manche de toile et le sac qui se remplit sur son plateau ; la farine blanchit tout autour."""
    for s in (-1, 1):
        for d in (-1, 1):
            g.b("bois", s * .52, d * .42, 0, .09, .09, 1.9, .012)
        g.b("bois", s * .52, 0, 1.9, .1, .94, .1, .01); g.b("bois", s * .52, 0, .5, .05, .76, .07)
    for d in (-1, 1):
        g.b("bois", 0, d * .42, 1.905, .94, .09, .09, .01)
    haut, bas = (.47, .37, 1.98), (.12, .12, 1.3)
    coins = lambda q: [(-q[0], -q[1], q[2]), (q[0], -q[1], q[2]), (q[0], q[1], q[2]), (-q[0], q[1], q[2])]
    for i, n in enumerate(((0, -1, -.3), (1, 0, -.3), (0, 1, -.3), (-1, 0, -.3))):
        a, b = coins(haut), coins(bas); j = (i + 1) % 4
        g.plaque("clair", [a[i], a[j], b[j], b[i]], n, .02, .003)
    tas(g, "farine", 0, 0, 1.84, .82, .62, .12, .04, 6, 4)
    g.b("fer", 0, 0, 1.26, .27, .27, .05); g.b("fer", 0, .2, 1.27, .1, .2, .02)
    g.t("jute", 0, 0, .92, [(0, .1), (.12, .13), (.24, .12), (.35, .13)], 10)
    g.t("jute", 0, 0, .12, [(0, .2), (.05, .25), (.4, .26), (.62, .22), (.78, .15), (.86, .155)], 12)
    g.tore("corde", "z", 0, 0, .9, .155, .013, (12, 4))
    g.b("bois", 0, 0, .05, .66, .62, .05, .01); g.b("bois", 0, 0, 0, .5, .46, .05)
    for x, f, r in ((-.3, .62, .2), (.24, .7, .26), (.62, .54, .14)):
        poudre(g, x, f, r * 1.25)
    g.fil("clair", (.62, .3, .01), (.6, .16, 1.1), .015, 6)
    g.plaque("fer", [(.5, .32, .04), (.74, .32, .04), (.72, .3, .3), (.52, .3, .3)], (0, 1, .1), .008, .002)


def sacs_de_farine(g):
    """Dix sacs de farine couchés sur leurs lattes, plombés à la meule de la Guilde ; l'un a crevé et poudre le plancher."""
    for d in (-.34, 0, .34):
        g.b("bois", 0, d, 0, 1.7, .1, .07, .006)
    for k in range(8):
        g.b("bois", -.77 + .22 * k, 0, .07, .17, .94, .025, .004)
    pose = [(-.5, .0, 1.57), (.0, .02, 1.6), (.5, -.01, 1.53)]
    n = 0
    for rang, z in enumerate((.095, .375, .655)):
        for k, (x, f, t) in enumerate(pose if rang < 2 else pose[:2]):
            x += (.05 if rang % 2 else -.04) + .02 * g.a.random(); sac_couche(g, "jute", x, f - .04, z, .9, .235, t + (math.pi if (n + rang) % 2 else 0))
            n += 1
            dos = z + .235 * 1.42
            if rang == 2 or (rang == 1 and k == 2):
                for j in range(8):
                    a = TOUR * j / 8
                    g.plaque("noir", [(x + q * math.cos(u), f - .06 + q * math.sin(u), dos - .012) for q, u in ((.05, a), (.085, a), (.085, a + .6), (.05, a + .6))], (0, 0, 1), .014, .001)
    sac_debout(g, "jute", .98, .1, 0, .2, .74)
    poudre(g, .56, .62, .3, .05); poudre(g, .16, .66, .2)


def treuil_a_sacs(g):
    """Le treuil des portes de charge : son tambour, ses deux manivelles, le cliquet, et le sac en élingue au bout de la corde."""
    for s in (-1, 1):
        for d in (-1, 1):
            g.fil("bois", (s * .5, d * .38, .018), (s * .5, d * .06, 1.12), .05, 6)
        g.b("bois", s * .5, 0, 0, .1, .96, .09, .01); g.b("bois", s * .5, 0, .98, .12, .24, .2, .02)
    for d in (-.4, .4):
        g.b("bois", 0, d, .02, .92, .08, .08, .01)
    g.t("bois", -.46, 0, 1.08, [(0, .1), (.92, .1)], 14, "x"); g.fil("fer", (-.66, 0, 1.08), (.66, 0, 1.08), .022, 7)
    for k in range(13):
        g.tore("corde", "x", -.24 + .036 * k, 0, 1.08, .115, .018, (14, 4))
    for s, a in ((-1, .6), (1, .6 + math.pi)):
        u, v = .3 * math.cos(a), .3 * math.sin(a)
        g.fil("fer", (s * .66, 0, 1.08), (s * .66, u, 1.08 + v), .018, 6); g.t("clair", s * .66 + (0 if s > 0 else -.2), u, 1.08 + v, [(0, .02), (.1, .026), (.2, .02)], 8, "x")
    for k in range(12):
        a = TOUR * k / 12
        g.plaque("fer", [(.42, q * math.cos(t), 1.08 + q * math.sin(t)) for q, t in ((.09, a), (.17, a), (.135, a + .5), (.09, a + .5))], (1, 0, 0), .02, .001)
    g.fil("fer", (.45, .3, 1.02), (.45, .13, 1.14), .014, 5)
    g.tube("corde", [(.2, .115, 1.08), (.2, .13, .7), (.16, .3, .12), (-.02, .5, .03), (-.3, .62, .03), (-.32, .72, .1), (-.2, .74, .5), (-.12, .74, .82)], .017, 5)
    sac_debout(g, "jute", -.12, .74, 0, .22, .7)
    for a in (0, math.pi / 2):
        c, s = math.cos(a), math.sin(a)
        g.tube("corde", [(-.12 + .06 * c, .74 + .06 * s, .76), (-.12 + .235 * c, .74 + .235 * s, .42), (-.12 + .2 * c, .74 + .2 * s, .02)], .012, 4)
        g.tube("corde", [(-.12 - .06 * c, .74 - .06 * s, .76), (-.12 - .235 * c, .74 - .235 * s, .42), (-.12 - .2 * c, .74 - .2 * s, .02)], .012, 4)


# le décret et la garde
def panneau_du_decret(g):
    """Le décret, en images pour qui ne lit pas : ni flamme, ni ingénieur, ni magicien, chacun barré de rouge, à trois pas."""
    for s in (-1, 1):
        g.b("bois", s * .5, 0, 0, .1, .1, 2.02, .014)
        coque(g.m["ardoise"], [[P(s * u, f, z) for f, z in ((-.2, .0 + h), (.2, 0. + h), (0, .13 + h))] for u, h in ((0, 2.18), (.72, 1.94))], "ardoise")
    g.b("clair", 0, 0, .84, .92, .045, 1.12, .006)
    for z in (.82, 1.93):
        g.b("bois", 0, 0, z, .96, .07, .05, .008)
    f = .0225
    for k, z in enumerate((1.73, 1.4, 1.07)):
        if k == 0:
            g.signe("noir", g.D["FLAMME"], -.24, f, z, .13, .008)
        elif k == 1:
            for i in range(8):
                a = TOUR * i / 8
                g.plaque("noir", [(-.24 + q * math.cos(t), f, z + q * math.sin(t)) for q, t in ((.045, a), (.1, a), (.135, a + .16), (.135, a + .42), (.1, a + .56), (.1, a + .785), (.045, a + .785))], (0, 1, 0), .008, .001)
        else:
            g.plaque("noir", [(-.24 + u * .14, f, z + v * .14) for u, v in ((-.85, -.9), (.85, -.9), (.12, -.6), (.1, .95), (.42, .7), (-.02, 1.05), (-.32, .5), (-.3, -.6))], (0, 1, 0), .008, .001)
        c, s = .16 * math.cos(.7), .16 * math.sin(.7)
        g.fil("rouge", (-.24 - c, f + .016, z - s), (-.24 + c, f + .016, z + s), .014, 5)
        g.tore("rouge", "f", -.24, f + .014, z, .165, .012, (18, 4))
        for j in range(4):
            l = (.36, .3, .38, .2)[(j + k) % 4]
            g.b("noir", .02 + l / 2, f + .003, z + .1 - .062 * j, l, .008, .02)
    g.fil("laque", (.32, f, .93), (.32, f + .02, .93), .05, 12); g.b("rouge", .3, f + .004, .855, .03, .006, .06); g.b("rouge", .345, f + .004, .85, .03, .006, .06)
    for s in (-1, 1):
        for z in (.94, 1.86):
            g.t("fer", s * .42, f, z, [(0, .014), (.01, .01)], 7, "f")


def lanterne_fermee(g):
    """La seule lumière admise : une lanterne close de verre et de fer, pendue à sa potence au-dessus d'un seau d'eau."""
    g.b("bois", 0, -.18, 0, .44, .14, .07, .01); g.b("bois", 0, 0, 0, .14, .5, .07, .01)
    g.b("bois", 0, -.18, .07, .08, .08, 1.72, .012); g.b("bois", 0, 0, 1.7, .07, .44, .08, .01)
    g.fil("bois", (0, -.16, 1.44), (0, .06, 1.7), .026, 6)
    z = 1.08; f = .12
    g.fil("fer", (0, f, 1.7), (0, f, 1.58), .008, 5); g.tore("fer", "x", 0, f, 1.55, .035, .007, (10, 4))
    for h, r in ((z, .125), (z + .34, .125)):
        g.t("fer", 0, f, h, [(0, r), (.018, r)], 6)
    g.t("fer", 0, f, z + .355, [(0, .14), (.05, .09), (.09, .045), (.11, .05), (.125, .02)], 6)
    for k in range(6):
        a = TOUR * k / 6
        x, y = .112 * math.cos(a), .112 * math.sin(a)
        g.fil("fer", (x, f + y, z + .01), (x, f + y, z + .35), .008, 4)
        b = a + TOUR / 6
        g.plaque("verre", [(q * math.cos(t), f + q * math.sin(t), h) for q, t, h in ((.104, a, z + .02), (.104, b, z + .02), (.104, b, z + .34), (.104, a, z + .34))], (math.cos((a + b) / 2), math.sin((a + b) / 2), 0), .003, .0005)
    for h in (z + .12, z + .23):
        g.tore("fer", "z", 0, f, h, .118, .005, (6, 3))
    g.t("cire", 0, f, z + .018, [(0, .032), (.12, .03), (.128, .01)], 8); g.flamme(0, f, z + .144, .07)
    g.t("bois", 0, f, .07, [(0, .13), (.02, .14), (.26, .17), (.262, .15)], 12); g.t("eau", 0, f, .3, [(0, .14), (.035, .155)], 12)
    for h, r in ((.13, .152), (.27, .17)):
        g.tore("fer", "z", 0, f, h, r, .008, (12, 3))


def seaux_a_incendie(g):
    """Le râtelier d'incendie : les seaux de cuir pleins, les crocs à démolir, la corde et le bac de sable."""
    for s in (-1, 1):
        g.b("bois", s * .78, -.04, 0, .09, .09, 2.12, .012)
    for z in (1.1, 1.82):
        g.b("bois", 0, -.02, z, 1.6, .06, .11, .01)
    g.b("bois", 0, .08, .5, 1.6, .28, .04, .006)
    def seau(x, f, z, plein):
        g.t("cuir", x, f, z, [(0, .085), (.01, .095), (.25, .13), (.262, .125)], 11)
        for h, r in ((.02, .1), (.24, .131)):
            g.tore("bois", "z", x, f, z + h, r, .007, (11, 3))
        if plein: g.t("eau", x, f, z + .262, [(0, .115), (.004, .11)], 11)
        g.tube("corde", [(x + .125 * math.cos(math.pi * j / 6), f, z + .25 + .14 * math.sin(math.pi * j / 6)) for j in range(7)], .008, 4)
    for k in range(5):
        x = -.6 + .3 * k
        seau(x, .1, .54, True)
        g.t("bois", x, .01, 1.15, [(0, .015), (.13, .013), (.145, .022)], 7, "f"); seau(x, .1, .785, False)
    for z, d in ((1.985, 1), (2.09, -1)):
        for s in (-.5, .5):
            g.tube("fer", [(s, -.04, z - .03), (s, .05, z - .03), (s, .075, z + .01)], .009, 5)
        g.fil("bois", (-.72 * d, .04, z), (.55 * d, .04, z), .017, 6)
        g.fus("fer", [(.55 * d, .04, z), (.7 * d, .04, z), (.79 * d, .05, z)], [(.022, .022), (.016, .016), (.003, .003)], 6)
        g.tube("fer", [(.62 * d, .04, z), (.69 * d, .06, z + .06), (.66 * d, .1, z + .1)], .009, 5)
    for k in range(4):
        g.tore("corde", "f", 0, .03 + .02 * k, 1.71, .15 - .008 * (k % 2), .013, (16, 4))
    g.t("bois", 0, 0, 1.855, [(0, .016), (.11, .014), (.125, .024)], 7, "f")
    g.b("bois", 0, .1, 0, 1.3, .3, .3, .01); tas(g, "sable", 0, .1, .28, 1.2, .24, .1, .03, 8, 4)


# les plaques d'argile
def empreinte(g, k, x, f, z, r, debout):
    """Une plaque d'argile ronde et l'empreinte du jour `k`, debout face au regard ou couchée."""
    forme = [(u * r * .62, v * r * .62) for u, v in g.D["EMPREINTES"][k % 7]]
    if debout:
        g.t("terre", x, f, z, [(0, r * .96), (.004, r), (.014, r), (.018, r * .94)], 14, "f"); g.plaque("terre", [(x + u, f + .018, z + v) for u, v in forme], (0, 1, 0), .008, .001)
    else:
        g.t("terre", x, f, z, [(0, r * .96), (.004, r), (.014, r), (.018, r * .94)], 14); g.plaque("terre", [(x + u, f + v, z + .018) for u, v in forme], (0, 0, 1), .008, .001)


def table_des_plaques(g):
    """La table où se pressent les plaques de demain : la terre, le rouleau, les sept moules, celles qui sèchent, et les tessons de la veille."""
    g.table("bois", 0, 0, 1.6, .78, .84, .05, .08)
    z = .84
    g.b("clair", -.36, .06, z, .5, .42, .02, .004); g.b("terre", -.36, .06, z + .02, .42, .33, .022, .02)
    for x, f in ((-.46, .12), (-.3, .0)):
        g.tore("clair", "z", x, f, z + .044, .062, .005, (12, 3))
    g.t("clair", -.62, -.2, z + .038, [(0, .016), (.05, .016), (.06, .036), (.4, .036), (.41, .016), (.46, .016)], 10, "x")
    for k in range(7):
        x = -.68 + .1 * k
        g.b("clair", x, -.33, z, .085, .06, .1, .01); g.plaque("terre", [(x + u * .03, -.3, z + .05 + v * .03) for u, v in g.D["EMPREINTES"][k]], (0, 1, 0), .005, .0008)
    g.t("faience", .08, -.22, z, [(0, .05), (.02, .08), (.07, .11), (.074, .1)], 13); g.t("eau", .08, -.22, z + .07, [(0, .095), (.005, .09)], 13)
    g.b("clair", .46, .02, z, .56, .56, .025, .006)
    for i in range(4):
        for j in range(4):
            empreinte(g, 3, .26 + .135 * i, -.18 + .135 * j, z + .025 + (.024 if (i + j) % 5 == 4 else 0), .056, False)
    g.nappe("ecru", [[(-.72, .3, z + .004), (-.6, .34, z + .01), (-.5, .33, z + .004)], [(-.72, .4, z + .004), (-.6, .41, z + .008), (-.5, .4, z + .004)], [(-.71, .42, z - .16), (-.6, .425, z - .18), (-.51, .42, z - .15)]], (0, .008, .004))
    g.b("bois", 0, 0, .16, 1.42, .58, .03)
    g.b("terre", -.42, 0, .19, .36, .3, .24, .05); g.nappe("jute", [[(-.62 + .4 * i / 3, f, .44 - .02 * abs(i - 1.5) - (.06 if abs(f) > .15 else 0)) for i in range(4)] for f in (-.2, -.1, .1, .2)], (0, 0, .008))
    g.t("clair", .4, 0, .19, [(0, .16), (.18, .2), (.185, .18)], 12)
    for k in range(9):
        a = 2.4 * k; r = .05 + .012 * k
        q = lambda u, v: (.4 + r * math.cos(a) + u * .05, r * math.sin(a) + v * .05, .365 + .012 * (k % 3))
        g.plaque("terre", [q(-1, -.4), q(.3, -.9), q(.9, .3), q(-.2, .8)], (.2, .1, 1), .016, .002)


def tableau_des_plaques(g):
    """Le tableau de la porte : les sept empreintes de la semaine à leurs clous, celle du jour encadrée de fer."""
    g.b("bois", 0, -.015, 1.02, 1.3, .03, .92, .008)
    for z in (.98, 1.9):
        g.b("bois", 0, 0, z, 1.38, .06, .06, .008)
    for k in range(7):
        x, z = -.48 + .32 * (k % 4) + (.16 if k > 3 else 0), 1.68 if k < 4 else 1.3
        g.t("fer", x, 0, z + .125, [(0, .006), (.03, .006), (.036, .011)], 6, "f"); empreinte(g, k, x, .004, z, .1, True)
        g.fil("drap", (x - .07, .003, z - .145), (x + .07, .003, z - .145), .004, 3)
        for j in range(k + 1):
            g.fil("drap", (x - .06 + .02 * j, .003, z - .18), (x - .06 + .02 * j, .003, z - .155), .0035, 3)
    x, z = -.48 + .32 * 3, 1.68
    for a, b in (((-.135, -.135), (.135, -.135)), ((.135, -.135), (.135, .16)), ((.135, .16), (-.135, .16)), ((-.135, .16), (-.135, -.135))):
        g.fil("fer", (x + a[0], .012, z + a[1]), (x + b[0], .012, z + b[1]), .011, 5)


# la maison des Maîtres Meuniers
def enseigne_des_meuniers(g):
    """L'emblème de la Sainte Guilde : une vieille meule scellée au mur, trois épis dorés en gerbe et la devise sur sa planche."""
    meule(g, "granit", 0, 0, 1.55, .52, .13)
    g.tore("fer", "f", 0, .065, 1.55, .525, .018, (24, 4)); g.t("bois", 0, 0, 1.55, [(0, .08), (.15, .08), (.17, .05)], 10, "f")
    for s in (-1, 0, 1):
        q = lambda t, d=0.: (s * .3 * t * t + d * math.cos(s * .5), .16, 1.12 + .86 * t - d * s * .3)
        g.tube("or", [q(t) for t in (0, .25, .5, .72, .95)], .012, 5)
        for k in range(7):
            t = .56 + .068 * k
            for c in ((-1, 1) if k < 6 else (0,)):
                a, b = q(t, c * .012), q(t + .09, c * .05)
                g.fus("or", [a, tuple((u + v) / 2 for u, v in zip(a, b)), b], [(.008, .008), (.022, .018), (.004, .004)], 5)
    g.nappe("rouge", [[(-.14, .17, 1.24), (0, .185, 1.23), (.14, .17, 1.24)], [(-.13, .17, 1.16), (0, .185, 1.15), (.13, .17, 1.16)]], (0, .008, 0))
    for s in (-1, 1):
        g.nappe("rouge", [[(s * .03, .185, 1.17), (s * .1, .18, 1.17)], [(s * .1, .18, .98), (s * .18, .175, 1.0)]], (0, .008, 0))
    g.b("bois", 0, .01, .78, 1.24, .05, .17, .01)
    for k in range(9):
        l = (.09, .13, .06, .11, .08, .12, .07, .1, .06)[k]
        g.b("or", -.52 + .125 * k + .02, .037, .83, l, .008, .065, .002)
    for s in (-1, 1):
        g.t("fer", s * .57, .035, .865, [(0, .018), (.012, .012)], 7, "f")


def comptoir_a_farine(g):
    """Le comptoir du kiosque : le bac à farine et sa main, la balance, les plaques du jour en piles et la sébile des paiements."""
    g.b("bois", 0, 0, .9, 1.7, .46, .05, .008); g.b("bois", 0, .19, 0, 1.6, .03, .9)
    for s in (-1, 1):
        g.b("bois", s * .8, 0, 0, .05, .42, .9)
    g.b("bois", 0, -.02, .42, 1.56, .38, .025)
    z = .95
    for s in (-1, 1):
        g.b("clair", -.56 + s * .23, -.02, z, .025, .36, .15); g.b("clair", -.56, -.02 + s * .17, z, .46, .025, .15)
    tas(g, "farine", -.56, -.02, z, .43, .31, .2, .1, 6, 5)
    g.fus("clair", [(-.42, .04, z + .16), (-.5, -.02, z + .17), (-.6, -.06, z + .165)], [(.016, .014), (.03, .02), (.055, .012)], 7); g.fil("clair", (-.42, .04, z + .16), (-.3, .13, z + .2), .013, 6)
    x = .08
    g.b("bois", x, -.04, z, .3, .16, .04, .008); g.t("laiton", x, -.04, z + .04, [(0, .035), (.02, .02), (.05, .014), (.4, .012), (.42, .022), (.45, .008)], 9)
    for s in (-1, 1):
        a = (x + s * .24, -.04, z + .43 - s * .02); g.fil("laiton", (x, -.04, z + .45), a, .009, 5); bas = a[2] - .28
        for k in range(3):
            t = TOUR * k / 3
            g.fil("fer", a, (a[0] + .09 * math.cos(t), a[1] + .09 * math.sin(t), bas), .0025, 3)
        g.t("laiton", a[0], a[1], bas - .02, [(0, .02), (.006, .06), (.022, .1), (.026, .1), (.014, .055)], 13)
    g.t("farine", x + .24, -.04, z + .118, [(0, .08), (.03, .05), (.05, .015)], 10); g.t("laiton", x - .24, -.04, z + .158, [(0, .03), (.05, .03), (.06, .012), (.075, .016)], 8)
    for i in range(3):
        for j in range(3 - i % 2):
            empreinte(g, 3, .52 + .1 * i, .1, z + .019 * j, .045, False)
    g.b("clair", .62, -.09, z, .34, .16, .02, .004)
    for k in range(5):
        g.t("laiton", .52 + .045 * k, -.09 + .02 * (k % 2), z + .02, [(0, .015), (.004 + .004 * (k % 3), .015)], 8)
    sac_debout(g, "jute", -.5, -.04, .445, .15, .42, "jute"); sac_debout(g, "jute", -.12, -.02, .445, .14, .38, "jute"); sac_debout(g, "jute", .5, -.05, 0, .17, .4, "jute")
    g.b("bois", .5, -.02, .445, .5, .3, .2, .01)


def pateres_aux_blouses(g):
    """Les patères des meuniers de passage : les blouses blanches de farine, les chapeaux de paille, une besace, et la fleur de farine dessous."""
    g.b("bois", 0, -.02, 1.6, 1.5, .035, .12, .01); g.b("bois", 0, .04, 1.86, 1.5, .24, .03, .008)
    for s in (-1, 1):
        g.plaque("bois", [(s * .66, -.03, 1.66), (s * .66, .13, 1.86), (s * .66, -.03, 1.86)], (1, 0, 0), .03, .004)
    for k in range(4):
        x = -.54 + .36 * k
        g.t("bois", x, 0, 1.66, [(0, .014), (.1, .013), (.115, .026), (.13, .016)], 7, "f")
        if k == 2:
            g.b("cuir", x, .07, 1.12, .3, .09, .28, .03); g.plaque("cuir", [(x - .155, .118, 1.41), (x + .155, .118, 1.41), (x + .14, .125, 1.24), (x - .14, .125, 1.24)], (0, 1, 0), .012, .003)
            g.tube("cuir", [(x - .13, .07, 1.38), (x, .09, 1.68), (x + .13, .07, 1.38)], .012, 5); continue
        coul = ("ecru", "drap", "", "ecru")[k]
        g.nappe(coul, [[(x + l * (2 * j / 8 - 1), .08 + c * math.sin(math.pi * j / 8) + .014 * math.cos(math.pi * j), z) for j in range(9)] for z, l, c in
                        ((1.68, .04, .03), (1.6, .13, .06), (1.3, .15, .08), (.95, .17, .085), (.62 + .04 * k, .19, .09))], (0, -.022, 0))
        for s in (-1, 1):
            g.fus(coul, [(x + s * .13, .1, 1.56), (x + s * .19, .11, 1.3), (x + s * .18, .13, 1.04)], [(.05, .05), (.052, .05), (.045, .042)], 7)
        g.fil("jute", (x - .16, .175, 1.14), (x + .16, .175, 1.14), .009, 4)
    for x in (-.45, .3):
        g.t("ble", x, .06, 1.89, [(0, .17), (.014, .165), (.02, .1), (.09, .085), (.105, .05)], 14)
        g.tore("cuir", "z", x, .06, 1.915, .098, .008, (12, 3))
    g.b("bois", 0, .16, .34, 1.4, .28, .04, .008)
    for s in (-1, 1):
        g.b("bois", s * .6, .16, 0, .05, .24, .34, .006)
    for x in (-.4, .1):
        for s in (-1, 1):
            g.fus("bois", [(x + s * .06, .08, .045), (x + s * .06, .2, .05), (x + s * .06, .33, .05)], [(.045, .042), (.05, .045), (.016, .026)], 7)


def restes_de_la_fete(g):
    """Ce que la nuit d'Adelmann a laissé : les bouteilles, les gobelets, les dés, le luth sur sa chaise et une étole de velours oubliée."""
    g.table("bois", -.2, -.06, .86, .62, .74, .045, .07)
    z = .74
    for x, f, m, h in ((-.5, -.2, "vert", .3), (-.38, -.27, "ambre", .27), (.1, -.24, "vert", .29)):
        g.t(m, x, f, z, [(0, .04), (.01, .046), (h * .5, .046), (h * .68, .018), (h * .95, .016), (h, .02)], 10)
    g.t("vert", -.32, .1, z + .046, [(0, .04), (.01, .046), (.15, .046), (.2, .018), (.28, .016), (.3, .02)], 10, "x")
    for x, f in ((-.54, .04), (-.12, -.12), (.14, -.02)):
        g.t("laiton", x, f, z, [(0, .03), (.012, .012), (.05, .012), (.07, .034), (.13, .042), (.132, .036)], 10)
    g.t("laiton", -.5, .18, z + .04, [(0, .03), (.012, .012), (.05, .012), (.07, .034), (.13, .04)], 10, "x")
    for x, f in ((-.1, .02), (-.06, .06)):
        g.b("clair", x, f, z, .022, .022, .022, .003)
    for k in range(5):
        a = .3 * k - .5
        q = lambda u, v: (.1 + .02 * k + u * math.cos(a) - v * math.sin(a), .14 + u * math.sin(a) + v * math.cos(a), z + .002 * k)
        g.plaque("papier", [q(-.035, -.05), q(.035, -.05), q(.035, .05), q(-.035, .05)], (0, 0, 1), .0018, .0004)
    # la chaise tirée, le luth couché dessus, l'étole au dossier
    x, f = .56, 0
    g.chaise("bois", x, f, 1)
    g.fus("brun", [(x - .12, f - .16, .55), (x - .06, f - .1, .56), (x + .02, f - .0, .57), (x + .08, f + .1, .58)], [(.06, .04), (.14, .085), (.15, .085), (.05, .035)], 10)
    g.fus("brun", [(x + .06, f + .07, .6), (x + .14, f + .24, .67)], [(.026, .016), (.02, .014)], 6); g.fus("brun", [(x + .14, f + .24, .67), (x + .13, f + .31, .62)], [(.026, .012), (.03, .01)], 6)
    for d in (-.012, 0, .012):
        g.fil("corde", (x - .07 + d, f - .1, .652), (x + .135 + d, f + .23, .69), .002, 3)
    g.nappe("velours", [[(x + e, f - .2 + .3 * j / 4, h + .01 * math.sin(3 * j)) for j in range(5)] for e, h in ((.13, .66), (.15, .9), (.19, 1.035), (.23, .9), (.25, .5))], (.012, 0, .008))
    g.t("vert", -.6, .3, .047, [(0, .04), (.01, .046), (.15, .046), (.2, .018), (.28, .016), (.3, .02)], 10, "x")


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
