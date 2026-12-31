"""Les décors du Bureau des Douanes (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, P, clous, planches, tourne

TOUR = 2 * math.pi


# les objets du bureau
def pieces(g, mat, x, f, z, n, r=.013):
    """Une pile de `n` pièces, chacune un peu de travers."""
    for k in range(n): g.t(mat, x + g.a.uniform(-.0015, .0015), f + g.a.uniform(-.0015, .0015), z + .0042 * k, [(0, r), (.0038, r)], 10)


def registre(g, x, f, z, l=.3, h=.22):
    """Un registre ouvert : sa couverture, deux cahiers bombés et leurs lignes."""
    g.b("cuir", x, f, z, 2 * l + .03, h * 1.5 + .03, .012, .004)
    for s in (-1, 1):
        rang = lambda v: [(x + s * l * t, v, z + .014 + .034 * math.sin(math.pi * min(1, .12 + t * .95)) * (1 - .3 * t)) for t in (0.01, .12, .3, .55, .8, 1)]
        g.nappe("papier", [rang(f - h * .75), rang(f), rang(f + h * .75)], (0, 0, -.004))
        for k in range(7): v = f - h * .58 + h * 1.16 * k / 6; g.fil("noir", (x + s * l * .3, v, z + .0475), (x + s * l * g.a.uniform(.62, .78), v, z + .0425), .0014, 3)


def encrier(g, x, f, z):
    """Un encrier de laiton et sa plume."""
    g.t("laiton", x, f, z, [(0, .036), (.008, .038), (.03, .034), (.042, .018), (.05, .022)], 12); g.t("noir", x, f, z + .049, [(0, .016), (.0035, .016)], 10)
    g.nappe("plume", [[(x + .02 + .05 * t + s * .013 * math.sin(math.pi * t ** .7), f, z + .05 + .22 * t) for s in (-1, 0, 1)] for t in (.02, .2, .45, .7, .9, .99)], (0, .003, 0))


def sceau(g, x, f, z, k=1.):
    g.t("laiton", x, f, z, [(0, .022 * k), (.012 * k, .024 * k), (.02 * k, .012 * k)], 12); g.t("brun", x, f, z + .019 * k, [(0, .01 * k), (.02 * k, .009 * k), (.045 * k, .018 * k), (.062 * k, .014 * k)], 10)


def cachet(g, x, f, z, r=.022, debout=True):
    """Un cachet de cire, et le bout de parchemin qu'il tient."""
    if debout:
        g.plaque("papier", [(x - .022, f, z), (x + .02, f, z), (x + .032, f, z - .13), (x + .005, f, z - .115), (x - .02, f, z - .14)], (0, 1, 0), .002, .0005); g.t("laque", x, f + .002, z, [(0, r), (.006, r * .95), (.008, r * .6)], 11, "f")
    else:
        g.b("papier", x, f, z, .15, .1, .002); g.t("laque", x + .03, f, z + .002, [(0, r), (.006, r * .95), (.008, r * .6)], 11)


# les emballages
def ballot(g, x, f, z, lx, lf, lz, mat="jute", liens=((0, 1), (1, 1)), n=9):
    """Un ballot cordé : sa toile gonfle entre les cordes et ses coins se pincent."""
    phase = g.a.uniform(0, TOUR)
    def point(u, v, w):
        gonfle = lambda a, b: 1 - .17 * abs(a) ** 5 - .17 * abs(b) ** 5
        serre = 1 - .055 * math.exp(-(u * 2.6 - .95) ** 2 * 9) - .055 * math.exp(-(u * 2.6 + .95) ** 2 * 9)
        pli = 1 + .012 * math.sin(9 * u + 7 * w + phase) * math.cos(8 * v)
        return x + lx / 2 * u * gonfle(v, w) * pli, f + lf / 2 * v * gonfle(u, w) * serre * pli, z + lz / 2 + lz / 2 * w * gonfle(u, v) * serre
    sommets, faces, vus = [], [], {}
    def rang(p):
        cle = tuple(round(c, 6) for c in p)
        if cle not in vus: vus[cle] = len(sommets); sommets.append(tuple(P(*point(*p))))
        return vus[cle]
    pas = [-1 + 2 * k / n for k in range(n + 1)]
    for axe in range(3):
        for s in (-1, 1):
            q = lambda a, b: rang(((s, a, b), (b, s, a), (a, b, s))[axe])
            for a, A in zip(pas, pas[1:]):
                for b, B in zip(pas, pas[1:]): t = [q(a, b), q(A, b), q(A, B), q(a, B)]; faces.append(t if s > 0 else t[::-1])
    g.m[mat].ajouter(sommets, faces, mat)
    tour_ = lambda fixe, c: [point(*((fixe, a, b) if c == 0 else (a, fixe, b))) for a, b in [(-1 + .25 * k, -1) for k in range(8)] + [(1, -1 + .25 * k) for k in range(8)] + [(1 - .25 * k, 1) for k in range(8)] + [(-1, 1 - .25 * k) for k in range(9)]]
    for u in (-.365, .365): g.tube("corde", tour_(u, 0), .011, 5)
    g.tube("corde", tour_(0, 1), .011, 5)
    return point


def fut(g, axe, x, f, z, r, l, n=14, cercles=(.08, .24, .76, .92), bois="bois"):
    """Un petit fût de douves, long de `l`, ses cercles et ses deux fonds en retrait."""
    q = {"z": lambda u, v, w: (x + u, f + v, z + w), "f": lambda u, v, w: (x + u, f + w, z + v), "x": lambda u, v, w: (x + w, f + u, z + v)}[axe]
    R = lambda t: r * (1 - .13 * (2 * t - 1) ** 2); e = .018
    for j in range(n):
        a, b = TOUR * (j + .02) / n, TOUR * (j + .98) / n; m = (a + b) / 2; d = g.a.uniform(-.001, .002)
        s = [[q((R(h / 6) + d) * math.cos(c), (R(h / 6) + d) * math.sin(c), l * h / 6) for c in (a, m, b)] for h in range(7)]
        o, p = q(0, 0, 0), q(-e * math.cos(m), -e * math.sin(m), 0); g.nappe(bois, s, tuple(i - k for i, k in zip(p, o)))
    for t in cercles:
        m = 24; bords = [(R(t - .02) + .005, t - .02), (R(t + .02) + .005, t + .02), (R(t + .02) - .003, t + .02), (R(t - .02) - .003, t - .02)]
        pts = [q(k * math.cos(TOUR * h / m), k * math.sin(TOUR * h / m), l * w) for k, w in bords for h in range(m)]
        g.m["fer"].ajouter([tuple(P(*p)) for p in pts], [[a * m + h, a * m + (h + 1) % m, ((a + 1) % 4) * m + (h + 1) % m, ((a + 1) % 4) * m + h] for a in range(4) for h in range(m)], "fer")
    for s in (0, 1):
        w = .02 if s == 0 else l - .036; g.t(bois, *q(0, 0, w), [(0, R(s) - e + .003), (.016, R(s) - e + .003)], 18, axe)


# les décors
def guichet_a_claire_voie(g):
    """Le comptoir des déclarations : ses panneaux de chêne, sa claire-voie de montants et de barreaux, l'ouverture basse où passe l'argent."""
    lx, lf, h = 2.6, .7, 1.02
    g.b("bois", 0, 0, 0, lx - .06, lf - .1, .1, .006); g.b("bois", 0, 0, .1, lx - .1, lf - .16, h - .15)
    for k in range(4):
        x = -lx / 2 + .33 + .647 * k
        for s in (-1, 1): g.b("brun", x + s * .27, lf / 2 - .068, .1, .07, .035, h - .15, .004)
        for z, e in ((.1, .09), (h - .16, .1)): g.b("brun", x, lf / 2 - .068, z, .47, .035, e, .004)
        g.plaque("brun", [(x - .17, lf / 2 - .08, .26), (x + .17, lf / 2 - .08, .26), (x + .17, lf / 2 - .08, .79), (x - .17, lf / 2 - .08, .79)], (0, 1, 0), .022, .016)
    g.b("bois", 0, 0, h - .05, lx, lf, .055, .01); g.b("laiton", 0, lf / 2 - .06, h + .003, 1.5, .045, .004)
    # la claire-voie
    F = -.02; Z = h + .005; H = 2.36
    for x in (-1.24, -.52, .52, 1.24): g.b("bois", x, F, Z, .085, .09, H - Z, .012)
    g.b("bois", 0, F, H - .1, lx, .15, .11, .014); g.b("brun", 0, F, H - .15, lx - .1, .11, .05, .008)
    g.b("bois", 0, F, 1.86, lx - .1, .06, .06, .006)
    for a, b, bas in ((-1.2, -.56, Z), (.56, 1.2, Z), (-.48, .48, 1.42)):
        if bas > Z: g.b("bois", 0, F, bas - .05, .96, .07, .05, .006)
        else: g.b("bois", (a + b) / 2, F, Z, b - a, .06, .05, .006)
        n = round((b - a) / .125)
        for k in range(1, n): x = a + (b - a) * k / n; tourne(g, "bois", x, F, bas + (.045 if bas == Z else 0), 1.865 - bas - (.045 if bas == Z else 0), .021, 3, 8)
    for k in range(1, 20): x = -1.2 + 2.4 * k / 20; g.fil("fer", (x, F, 1.915), (x, F, H - .14), .0075, 5)
    # sur le plateau : côté patron et côté commis
    for x, f, n in ((-.3, .1, 9), (-.255, .115, 7), (-.31, .152, 5), (-.21, .09, 8), (-.15, .16, 3), (.08, .2, 1), (.13, .17, 1), (.1, .245, 2), (-.26, .16, 6)): pieces(g, "argent", x, f, Z + .001, n)
    registre(g, .02, -.2, Z, .2, .17); encrier(g, .42, -.16, Z); sceau(g, .36, .12, Z); sceau(g, .43, .06, Z, .85); cachet(g, .3, .22, Z, debout=False)
    for k, (x, y) in enumerate(((-.9, -.18), (-.88, -.17), (-.91, -.19))): g.b("cuir" if k != 1 else "brun", x, y, Z + .042 * k, .3, .22, .04, .006); g.b("papier", x + .006, y, Z + .042 * k + .006, .296, .212, .028)
    g.sac("cuir", .86, -.16, Z, .07, .17); g.t("fer", .86, -.16, Z, [(0, .03), (.01, .03)], 6)
    for k in range(3): g.fus("papier", [(-.7 + .05 * k, .1, Z + .02 + .001 * k), (-1.05 + .04 * k, .16 + .04 * k, Z + .02)], [(.017, .017)] * 2, 9)


def fleau_a_ballots(g):
    """Le fléau à ballots : sa potence jambée, le grand bras de fer, un plateau chargé, l'autre à ses poids de fonte."""
    H = 2.42
    for s in (-1, 1):
        g.b("bois", 0, s * .46, 0, 1.06, .13, .1, .012)
        for d in (-1, 1): g.fus("bois", [(d * .42, s * .46, .05), (0, s * .1, H - .22)], [(.052, .052)] * 2, 4)
        g.b("bois", 0, s * .32, .86, .62, .06, .09, .008)
    g.b("bois", 0, 0, H - .26, .2, .4, .2, .02); g.b("fer", 0, 0, H - .055, .1, .44, .012, .002)
    g.fil("fer", (0, 0, H - .26), (0, 0, H - .34), .02, 8); g.plaque("fer", [(-.03, -.03, H - .3), (.03, -.03, H - .3), (.022, -.03, H - .62), (-.022, -.03, H - .62)], (0, 1, 0), .06, .004)
    p = .07; bras = lambda x: H - .47 + p * x
    g.fus("fer", [(x, 0, bras(x)) for x in (-1.06, -.6, 0, .6, 1.06)], [(.017, .022), (.024, .034), (.03, .052), (.024, .034), (.017, .022)], 8); g.plaque("fer", [(-.02, .034, bras(0)), (.02, .034, bras(0)), (0, .034, bras(0) + .3)], (0, 1, 0), .008, .002)
    for s in (-1, 1):
        x = 1.02 * s; z = bras(x); b = .5 + p * x * 1.0; g.tore("fer", "f", x, 0, z - .03, .032, .008, (12, 5)); g.t("fer", x, 0, z - .15, [(0, .012), (.03, .03), (.05, .03), (.09, .012)], 8)
        for u in (-1, 1):
            for v in (-1, 1): g.tube("fer", [(x, 0, z - .14), (x + u * .15, v * .16, (z + b) / 2 + .1), (x + u * .33, v * .34, b + .03)], .009, 5)
        for k in range(5): g.b("clair", x, -.28 + .14 * k, b, .76, .134, .03, .003)
        for v in (-.22, .22): g.b("bois", x, v, b - .04, .72, .07, .04, .005)
        for u in (-.33, .33): g.b("fer", x + u, 0, b + .03, .03, .72, .008, .002)
    z = .5 - p * 1.02 + .032; pt = ballot(g, -1.02, 0, z, .58, .6, .56); c = pt(-.1, 1, .3); cachet(g, c[0], c[1] + .004, c[2])
    z = .5 + p * 1.02 + .032
    for x, f, k in ((.92, -.1, 1.25), (1.16, .08, 1.05), (.9, .16, .8), (1.12, -.18, .7)):
        g.t("fer", x, f, z, [(0, .085 * k), (.012 * k, .092 * k), (.13 * k, .08 * k), (.145 * k, .06 * k), (.15 * k, .025 * k), (.175 * k, .02 * k)], 14); g.tore("fer", "f", x, f, z + .195 * k, .032 * k, .008 * k, (14, 5))
    for x, f, k in ((-.18, .56, 1.1), (.05, .6, .8)): g.t("fer", x, f, 0, [(0, .085 * k), (.012 * k, .092 * k), (.13 * k, .08 * k), (.145 * k, .06 * k), (.15 * k, .025 * k), (.175 * k, .02 * k)], 14); g.tore("fer", "f", x, f, .195 * k, .032 * k, .008 * k, (14, 5))


def etalons_de_mesure(g):
    """Les étalons de la douane sur leur dressoir : boisseaux emboîtés, poids de laiton, jauge à fûts et aunes de fer."""
    lx, lf = 1.6, .5
    for x in (-lx / 2 + .04, lx / 2 - .04): g.b("bois", x, 0, 0, .06, lf, 1.86, .006)
    for z in (.12, .72, 1.28, 1.84): g.b("bois", 0, 0, z, lx - .1 if z < 1.8 else lx + .06, lf - .01, .04, .005)
    planches(g, "brun", -lx / 2 + .06, lx / 2 - .06, -lf / 2 + .02, .12, 1.85, 9, .02, 0)
    def boisseau(x, f, z, r, h):
        n = 20
        for a in range(n): t, u = TOUR * (a + .02) / n, TOUR * (a + .98) / n; g.nappe("clair", [[(x + r * math.cos(c), f + r * math.sin(c), z + w) for c in (t, u)] for w in (0, h)], (-.014 * math.cos((t + u) / 2), -.014 * math.sin((t + u) / 2), 0))
        g.t("clair", x, f, z + .004, [(0, r - .012), (.012, r - .012)], n)
        for w in (.08, .9): g.tore("fer", "z", x, f, z + h * w, r + .001, .006, (n, 4))
        g.b("fer", x, f, z + h - .006, 2 * r, .016, .006)
    for x, r, h in ((-.5, .21, .3), (.0, .17, .24), (.4, .13, .19)): boisseau(x, .0, .162, r, h)
    g.t("ble", -.5, 0, .17, [(0, .19), (.2, .19), (.225, .12), (.235, .03)], 16)
    def poids(x, f, z, k): g.t("laiton", x, f, z, [(0, .05 * k), (.006 * k, .054 * k), (.09 * k, .054 * k), (.1 * k, .046 * k), (.104 * k, .02 * k), (.12 * k, .014 * k), (.135 * k, .024 * k), (.15 * k, .02 * k)], 16)
    for k in range(8): poids(-.64 + .16 * k + .02 * (k > 3) + .012 * k * (k < 4), .04, .761, 1.5 - .15 * k)
    for x, r in ((-.5, .15), (-.16, .12), (.12, .09)): g.t("laiton", x, .02, 1.321, [(0, r * .7), (.01, r * .72), (.02, r * .3), (.05, r * .25), (.065, r * .8), (.1, r), (.105, r * .97), (.075, r * .7)], 18)
    for k in range(5): g.t("laiton", .34 + .075 * k, .03, 1.321, [(0, .03 - .003 * k), (.12 - .015 * k, .032 - .003 * k), (.122 - .015 * k, .026 - .003 * k), (.02, .025 - .003 * k)], 12)
    # les règles et la jauge, contre le flanc
    for k, (x, h) in enumerate(((.7, 1.9), (.755, 1.72))): g.fus("fer" if k else "clair", [(x, .22, .02), (x - .02, .16, h)], [(.014, .009)] * 2, 4)
    for k in range(9): g.b("fer", .7 - .002 * k, .226 - .0064 * k, .2 + .18 * k, .032, .024, .006)


def ballots_sous_scelles(g):
    """Des ballots saisis, empilés et cordés, un parchemin et un cachet rouge sur chacun."""
    for x in (-.55, .05, .62): g.b("bois", x, 0, 0, .1, 1.02, .07, .008)
    pose = ((-.46, .1, .07, .84, .8, .5, "jute"), (.43, .06, .07, .82, .86, .54, "jute"), (-.36, .02, .55, .76, .72, .44, "ecru"), (.42, -.02, .59, .7, .7, .4, "jute"), (.02, -.02, .97, .7, .62, .36, "bleu"))
    for x, f, z, lx, lf, lz, mat in pose:
        q = ballot(g, x, f, z, lx, lf, lz, mat); c = q(.06, 1, .32); cachet(g, c[0], c[1] + .006, c[2], .026)


def eau_de_vie_saisie(g):
    """L'eau-de-vie de contrebande : trois tonnelets couchés sous scellés, un debout, et la caisse de bouteilles dans leur paille."""
    for f in (-.2, .2): g.b("bois", -.28, f - .02, 0, 1.1, .09, .1, .01)
    for x, z in ((-.6, .33), (-.1, .33), (-.35, .745)):
        fut(g, "f", x, -.33, z, .23, .62)
        if z < .5: [g.plaque("bois", [(x + s * .25, v, .1), (x + s * .1, v, .1), (x + s * .25, v, .24)], (0, 1, 0), .06, .004) for s in (-1, 1) for v in (-.24, .16)]
        g.t("clair", x, .272, z - .05, [(0, .022), (.03, .018)], 9, "f"); g.plaque("papier", [(x - .025, .27, z + .16), (x + .025, .27, z + .16), (x + .02, .27, z + .02), (x - .028, .27, z + .03)], (0, 1, 0), .002, .0005); g.t("laque", x, .272, z + .05, [(0, .032), (.007, .03), (.009, .02)], 12, "f")
        for s in (-1, 1): g.plaque("laque", [(x + s * .015 - .012, .272, z + .02), (x + s * .015 + .012, .272, z + .02), (x + s * .05 + .01, .272, z - .13), (x + s * .05 - .012, .272, z - .12)], (0, 1, 0), .002, .0005)
    # la caisse, son couvercle décloué
    X, F, lx, lf, h = .62, .02, .62, .5, .34
    for s in (-1, 1):
        for k in range(3): g.b("clair", X, F + s * (lf / 2 - .01), .012 + .11 * k, lx, .018, .1, .003); g.b("clair", X + s * (lx / 2 - .01), F, .012 + .11 * k, .018, lf - .05, .1, .003)
        for t in (-1, 1): g.b("bois", X + s * (lx / 2 - .035), F + t * (lf / 2 - .035), 0, .035, .035, h + .02, .003)
    g.b("clair", X, F, .005, lx - .03, lf - .03, .018)
    for _ in range(150):
        x, f, a, l = X + g.a.uniform(-.24, .24), F + g.a.uniform(-.18, .18), g.a.uniform(0, TOUR), g.a.uniform(.03, .09); z = g.a.uniform(.2, .285); g.fil("ble", (x, f, z), (x + l * math.cos(a) * .6, f + l * math.sin(a) * .6, z + g.a.uniform(-.02, .03)), .0028, 3)
    g.b("ble", X, F, .03, lx - .05, lf - .05, .19, .02)
    for i in range(4):
        for j in range(3):
            if (i, j) == (2, 2): continue
            x, f, z = X - .2 + .133 * i, F - .15 + .15 * j, .14 + g.a.uniform(-.008, .012)
            g.t("vert", x, f, z, [(0, .04), (.01, .046), (.14, .046), (.18, .03), (.21, .015), (.265, .0135), (.27, .017), (.285, .0165)], 12); g.t("laque", x, f, z + .283, [(-.025, .0185), (.004, .0175), (.012, .009)], 9)
    g.t("vert", .3, .42, .046, [(-.17, .04), (-.16, .046), (-.02, .046), (.02, .03), (.05, .015), (.105, .0135), (.11, .017), (.125, .0165)], 12, "x")
    for k in range(4): g.plaque("clair", [(.36 + .145 * k, -.27, .008 + .0), (.5 + .145 * k, -.27, .008), (.5 + .145 * k, -.36, .56), (.36 + .145 * k, -.36, .56)], (0, 1, .16), .016, .003)
    for z in (.12, .44): g.fus("bois", [(.36, -.27 + .02 - .09 * z / .56, z), (.93, -.27 + .02 - .09 * z / .56, z)], [(.008, .03)] * 2, 4)


def coffre_a_claire_voie(g):
    """Le coffre de la recette : ses flancs de barres rivetées laissent voir l'argent, ses trois serrures le gardent."""
    lx, lf, h = 1.3, .76, .92; b = .1
    for x in (-.52, .52):
        for f in (-.27, .27): g.b("bois", x, f, 0, .14, .14, b, .012)
    g.b("bois", 0, 0, b - .01, lx, lf, .07, .01); g.b("fer", 0, 0, b + .06, lx - .02, lf - .02, .008)
    for x in (-1, 1):
        for f in (-1, 1): g.b("fer", x * (lx / 2 - .03), f * (lf / 2 - .03), b + .05, .055, .055, h - b - .25, .004)
    for z in (b + .06, b + .3, h - .26):
        for s in (-1, 1): g.b("fer", 0, s * (lf / 2 - .018), z, lx, .02, .055, .002); g.b("fer", s * (lx / 2 - .018), 0, z, .02, lf - .04, .055, .002)
    rivets = []
    for k in range(1, 9): x = -lx / 2 + lx * k / 9; [g.b("fer", x, s * (lf / 2 - .03), b + .07, .034, .014, h - b - .3, .001) for s in (-1, 1)]; rivets += [(x, lf / 2 - .008, z + .028) for z in (b + .06, b + .3, h - .26)]
    for k in range(1, 5): f = -lf / 2 + lf * k / 5; [g.b("fer", s * (lx / 2 - .03), f, b + .07, .014, .034, h - b - .3, .001) for s in (-1, 1)]
    clous(g, "fer", rivets, .012)
    # l'argent : le tas roule contre les barreaux, trois sacs dessus
    def piece(x, f, z, u, v, w=None):
        d = (u, v, math.sqrt(max(.05, 1 - u * u - v * v)) if w is None else w); k = math.hypot(*d)
        g.fus("argent" if g.a.random() < .5 else "or", [(x, f, z), tuple(i + .0045 * j / k for i, j in zip((x, f, z), d))], [(.017, .017)] * 2, 7)
    X, F, z0 = .575, .305, b + .07; cote = lambda x, f: .3 + .05 * math.cos(3 * x + .4) + .03 * math.sin(9 * x + 5 * f)
    g.b("laiton", 0, 0, z0, 2 * X - .03, 2 * F - .03, .24, .02)
    for f in (-.2, 0, .2): g.fus("laiton", [(-X + .06, f, z0 + .2), (-.2, f, z0 + .23), (.2, f, z0 + .19), (X - .06, f, z0 + .16)], [(.09, .09), (.12, .1), (.12, .1), (.09, .08)], 10)
    for _ in range(170): x, f = g.a.uniform(-X, X), g.a.uniform(-F, F); piece(x, f, z0 + cote(x, f) - .03 * g.a.random(), g.a.uniform(-.5, .5), g.a.uniform(-.5, .5))
    for s in (-1, 1):
        for _ in range(108): x = g.a.uniform(-X, X); piece(x, s * (F - .012), z0 + .02 + (cote(x, F) - .02) * g.a.random(), g.a.uniform(-.6, .6), s * .8, g.a.uniform(-.2, .9))
        for _ in range(40): f = g.a.uniform(-F, F); piece(s * (X - .012), f, z0 + .02 + (cote(X, f) - .02) * g.a.random(), s * .8, g.a.uniform(-.6, .6), g.a.uniform(-.2, .9))
    for x, f, r in ((-.36, -.1, .13), (.1, -.12, .12), (.4, .06, .11)): g.sac("jute", x, f, z0 + .27, r, .27)
    # le couvercle de chêne bardé, et ses serrures
    z = h - .2; g.b("bois", 0, 0, z, lx, lf, .05, .008)
    K = [(math.cos(math.pi * j / 10), math.sin(math.pi * j / 10)) for j in range(11)]
    geometrie.coque(g.m["bois"], [[P(s * lx / 2, u * lf / 2, z + .045 + v * .14) for u, v in K] for s in (-1, 1)], "bois")
    for x in (-.6, -.3, 0, .3, .6): g.nappe("fer", [[(x + d, u * (lf / 2 + .006), z + .045 + v * .148) for u, v in K] for d in (-.03, .03)], (0, 0, -.004))
    for x in (-.3, 0, .3):
        g.b("fer", x, lf / 2 + .006, z - .1, .07, .014, .16, .003); g.b("laiton", x, lf / 2 + .03, z - .13, .085, .035, .09, .008); g.tube("laiton", [(x - .025, lf / 2 + .03, z - .045), (x - .022, lf / 2 + .03, z - .01), (x + .022, lf / 2 + .03, z - .01), (x + .025, lf / 2 + .03, z - .045)], .007, 6); g.t("fer", x, lf / 2 + .047, z - .08, [(0, .011), (.003, .01)], 8, "f")
    for s in (-1, 1): g.tube("fer", [(s * (lx / 2 + .002), -.09, .56), (s * (lx / 2 + .045), -.08, .53), (s * (lx / 2 + .05), 0, .5), (s * (lx / 2 + .045), .08, .53), (s * (lx / 2 + .002), .09, .56)], .012, 6)


def aigle_de_pierre(g):
    """L'aigle de l'Empire taillé en haut-relief, les ailes ouvertes, la tête tournée, sur sa console."""
    m = "pierre"; F = -.16
    g.b(m, 0, F + .03, 0, .92, .16, .12, .02); g.b(m, 0, F + .05, .12, .74, .2, .08, .016); g.b(m, 0, F + .06, .2, .6, .22, .05, .01)
    # le corps, ses plumes en écailles, les cuisses et les serres
    g.fus(m, [(0, F + .05, .48), (0, F + .09, .62), (0, F + .12, .84), (0, F + .12, 1.04), (.0, F + .1, 1.2), (.0, F + .1, 1.32)], [(.07, .07), (.13, .1), (.19, .13), (.2, .14), (.13, .11), (.085, .085)], 18)
    for i in range(6):
        for k in range(-2, 3):
            x = (k + .5 * (i % 2)) * .075; z = .72 + .085 * i
            if abs(x) > .17: continue
            f = F + .12 + .152 * math.sqrt(max(.1, 1 - (x / .21) ** 2)); g.plaque(m, [(x - .032, f, z + .05), (x + .032, f, z + .05), (x + .03, f, z), (x, f, z - .032), (x - .03, f, z)], (x * 2, 1, -.15), .012, .004)
    for s in (-1, 1):
        g.fus(m, [(s * .1, F + .12, .72), (s * .16, F + .14, .58), (s * .17, F + .13, .44), (s * .16, F + .13, .34)], [(.075, .08), (.08, .085), (.045, .05), (.028, .03)], 10)
        for d in (-1, 0, 1): g.fus(m, [(s * .16, F + .13, .345), (s * .16 + d * .05, F + .17, .33), (s * .16 + d * .075, F + .195, .26)], [(.022, .022), (.02, .022), (.007, .009)], 7)
    # la queue
    for k in range(-3, 4): a = k * .15; g.plaque(m, [(math.sin(a) * .1 - .035, F, .6), (math.sin(a) * .1 + .035, F, .6), (math.sin(a) * .4 + .04, F, .6 - .36 * math.cos(a)), (math.sin(a) * .42, F, .56 - .36 * math.cos(a)), (math.sin(a) * .4 - .04, F, .6 - .36 * math.cos(a))], (0, 1, 0), .06 + .014 * (3 - abs(k)), .008)
    # la tête, son bec et sa huppe
    g.fus(m, [(0, F + .1, 1.26), (.005, F + .11, 1.37), (.035, F + .12, 1.46), (.1, F + .13, 1.485)], [(.088, .09), (.082, .085), (.082, .084), (.055, .06)], 14)
    g.fus(m, [(.11, F + .13, 1.495), (.17, F + .135, 1.5), (.215, F + .135, 1.47), (.222, F + .135, 1.42)], [(.036, .042), (.03, .036), (.018, .022), (.005, .006)], 9); g.fus(m, [(.11, F + .13, 1.455), (.18, F + .135, 1.445)], [(.022, .016), (.008, .006)], 7)
    g.t(m, .085, F + .19, 1.505, [(0, .016), (.008, .013), (.012, .005)], 9, "f"); g.fus(m, [(.05, F + .18, 1.525), (.12, F + .185, 1.525)], [(.012, .012), (.008, .008)], 6)
    for k in range(5): a = 2.3 + .3 * k; g.fus(m, [(.02 + .06 * math.cos(a), F + .12, 1.46 + .06 * math.sin(a)), (.02 + .15 * math.cos(a), F + .11, 1.45 + .13 * math.sin(a))], [(.026, .026), (.004, .006)], 6)
    # les ailes : le bras, trois rangs de plumes
    for s in (-1, 1):
        g.fus(m, [(s * .14, F + .09, 1.12), (s * .28, F + .1, 1.3), (s * .45, F + .09, 1.46), (s * .6, F + .07, 1.6)], [(.07, .07), (.075, .07), (.06, .06), (.03, .035)], 11)
        for rang, (n, l0, l1, e, large) in enumerate(((9, .46, .66, .035, .056), (8, .32, .42, .062, .052), (7, .16, .22, .088, .048))):
            for k in range(n):
                t = (k + .3) / n; x, z = s * (.17 + .44 * t), 1.14 + .47 * t; l = l0 + (l1 - l0) * math.sin(math.pi * (.15 + .6 * t)); a = (.12 + .85 * t ** 1.3)
                dx, dz = s * math.sin(a), -math.cos(a); nx, nz = -dz, dx; q = lambda u, v: (min(max(x + dx * u + nx * v, -.98), .98), F, z + dz * u + nz * v)
                g.plaque(m, [q(-.02, -large * .7), q(-.02, large * .7), q(l * .5, large), q(l * .86, large * .9), q(l, 0), q(l * .86, -large * .9), q(l * .5, -large)], (0, 1, 0), e + .004 * (k % 2), .006)


def construire(D, id_):
    def batir(D, G, pieces_, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces_, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
