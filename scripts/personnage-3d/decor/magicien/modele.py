"""Les échoppes du Chemin du Magicien et l'apothicairerie qui le termine (#7264, #7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce
une coque close (`geometrie.par_noeuds`), par les gestes de `gestes.py`."""
import math

import geometrie
from gestes import Gestes, clous, planches, plateau, tourne

TOUR = 2 * math.pi
FACE = (0, 1, 0)
DOS = ("cuir", "rouge", "nuit", "jade")


# la marchandise
def livre(g, mat, x, f, z, e, p, h):
    """Un livre debout : ses plats, sa tranche en retrait, deux filets au dos."""
    g.b(mat, x, f + p / 2 - .008, z, e, .016, h)
    for s in (-1, 1):
        g.b(mat, x + s * (e / 2 - .003), f - .006, z, .006, p - .014, h)
    g.b("papier", x, f - .008, z + .008, e - .012, p - .03, h - .02)
    if e > .042:
        for t in (.2, .74):
            g.b("or", x, f + p / 2 + .001, z + h * t, e * .8, .003, .007)


def rang_de_livres(g, x0, x1, f, z, h, p=.19):
    """Un rang de livres serrés, quelques-uns couchés contre leurs voisins."""
    x, n = x0, g.a.randrange(4)
    while x < x1 - .05:
        e = min(g.a.uniform(.028, .058), x1 - x)
        if g.a.random() < .09 and x < x1 - .28:
            pile(g, x + .13, f, z, g.a.randrange(2, 5), .22); x += .27; continue
        livre(g, DOS[(n * 3 + g.a.randrange(2)) % 4], x + e / 2, f, z, e - .003, p, h * g.a.uniform(.7, .97)); x += e; n += 1


def pile(g, x, f, z, n, l=.26, p=.2):
    """Des livres à plat, de travers."""
    dos = [m for m in DOS if m in g.m]
    for k in range(n):
        e, d = g.a.uniform(.034, .055), g.a.uniform(-.012, .012)
        m = dos[k % len(dos)]
        for t in (0, e - .007):
            g.b(m, x + d, f, z + t, l, p, .007)
        g.b(m, x + d - l / 2 + .006, f, z + .007, .012, p, e - .014); g.b("papier", x + d + .006, f, z + .007, l - .03, p - .02, e - .014)
        z += e
    return z


def livre_ouvert(g, x, f, z, l=.44, p=.3, encre="noir"):
    """Un registre ouvert à plat : ses deux cahiers bombés et ses lignes."""
    g.b("rouge", x, f, z, l + .03, p + .03, .012, .004)
    for s in (-1, 1):
        u = lambda t: x + s * t * l / 2
        prof = ((.0, .018), (.12, .046), (.4, .05), (.75, .034), (1, .016))
        g.nappe("papier", [[(u(t), f + v * p / 2, z + h) for t, h in prof] for v in (-s, s)], (0, 0, -.008))
        for k in range(6):
            v = f - p * .36 + k * p * .135
            g.nappe(encre, [[(u(t), v + w * .006, z + h) for t, h in ((.18, .0515), (.4, .0525), (.62 + .12 * ((k * 5) % 3), .042))] for w in (-s, s)], (0, 0, -.003))


def dirige(a, k=1.0):
    n = math.sqrt(sum(q * q for q in a)) or 1
    return tuple(q * k / n for q in a)


def autour(n, a):
    """La direction d'angle `a` dans le plan de normale `n`, et sa perpendiculaire."""
    u = (1, 0, 0) if abs(n[0]) < .9 else (0, 0, 1)
    k = sum(p * q for p, q in zip(u, n)); u = dirige([p - k * q for p, q in zip(u, n)])
    v = (n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]); c, s = math.cos(a), math.sin(a)
    return [c * p + s * q for p, q in zip(u, v)], [c * q - s * p for p, q in zip(u, v)]


def petale(g, mat, c, n, a, l, w, leve, creux=.3, retombe=0.0, pointe=1.0):
    """Un pétale ou une feuille : sa lame de longueur `l` et de demi-largeur `w`, levée de `leve` (rad) sur le plan de normale `n`,
    creusée en gouttière, son bout qui retombe, long de `pointe` après son plus large."""
    d, cote = autour(n, a); cl, sl = math.cos(leve), math.sin(leve); dehors = [cl * p - sl * q for p, q in zip(n, d)]
    q = lambda s, t, h: tuple(o + l * s * (cl * p + sl * m) - retombe * l * s * s * m + t * w * v + (h + abs(t) * creux * w) * e for o, p, m, v, e in zip(c, d, n, cote, dehors))
    pts = [q(0, 0, 0), q(.32, .72, 0), q(.72, 1, 0), q(1, .12 if pointe > 1 else .45, 0), q(1, -.12 if pointe > 1 else -.45, 0), q(.72, -1, 0), q(.32, -.72, 0), q(.55, 0, .0012), q(.55, 0, -.0012)]
    g.m[mat].ajouter([(x, -f, z) for x, f, z in pts], [f for k in range(7) for f in ([k, (k + 1) % 7, 7], [(k + 1) % 7, k, 8])], mat)


def coeur(g, mat, c, n, r, h):
    """Le cœur bombé d'une fleur."""
    anneaux = [(0, 1), (.6, .8), (1, .3)]
    pts = [tuple(o + r * k * p + h * t * m for o, p, m in zip(c, autour(n, TOUR * j / 7)[0], n)) for t, k in anneaux for j in range(7)]
    faces = [[7 * i + j, 7 * i + (j + 1) % 7, 7 * i + 7 + (j + 1) % 7, 7 * i + 7 + j] for i in (0, 1) for j in range(7)] + [list(range(7))[::-1], list(range(14, 21))]
    g.m[mat].ajouter([(x, -f, z) for x, f, z in pts], faces, mat)


# Par espèce, ses couronnes de pétales du dehors au dedans (matière, nombre, longueur, demi-largeur, levée, creux, retombée), puis son cœur (matière, rayon, bombé).
ESPECES = {
    "marguerite": ([("blanc", 13, 1, .15, .12, .25, .12)], ("jaune", .3, .14)),
    "coquelicot": ([("rougevif", 2, .95, .62, .5, .5, .1), ("rougevif", 2, .85, .58, .75, .55, .05)], ("noir", .16, .2)),
    "souci": ([("jaune", 12, 1, .17, .1, .3, .1), ("jaune", 10, .75, .16, .45, .3, .05), ("jaune", 7, .5, .14, .85, .3, 0)], ("jaune", .2, .2)),
    "bleuet": ([("azur", 9, 1, .24, .45, .7, -.1), ("azur", 7, .55, .13, 1.0, .5, 0)], ("violet", .16, .3)),
    "rose": ([("rose", 5, 1, .55, .3, .5, .35), ("rose", 5, .78, .48, .75, .6, .15), ("rose", 4, .6, .4, 1.15, .7, 0)], ("rose", .16, .5)),
}
JAUGE = {"marguerite": .034, "coquelicot": .036, "souci": .03, "bleuet": .028, "rose": .032}
FLEURS = tuple(ESPECES)


def fleur(g, espece, c, n, k=1.0):
    """Une fleur de l'espèce au point `c`, tournée vers `n`."""
    r, n = JAUGE[espece] * k, dirige(n); couronnes, (mat, rc, h) = ESPECES[espece]; tour0 = g.a.uniform(0, TOUR)
    for i, (m, nb, l, w, leve, creux, retombe) in enumerate(couronnes):
        for j in range(nb):
            petale(g, m, c, n, tour0 + TOUR * (j + .5 * i) / nb + g.a.uniform(-.06, .06), r * l * g.a.uniform(.93, 1.05), r * w, leve + g.a.uniform(-.08, .08), creux, retombe)
    coeur(g, mat, tuple(p + .04 * r * q for p, q in zip(c, n)), n, r * rc, r * h)


def epi(g, bas, haut, rangs=5):
    """Un épi de lavande, de `bas` à `haut` : ses verticilles de boutons."""
    d = [q - p for p, q in zip(bas, haut)]; l = math.sqrt(sum(q * q for q in d)); n = dirige(d)
    for k in range(rangs):
        c = tuple(p + q * k / (rangs - .4) for p, q in zip(bas, d)); r = l / rangs
        for j in range(4):
            petale(g, "violet", c, n, TOUR * (j + .5 * (k % 2)) / 4, r * 1.15, r * .34, .75, -.6)
    petale(g, "violet", tuple(p + q * .9 for p, q in zip(bas, d)), n, 0, l / rangs, l / rangs * .3, 1.3, -.6)


def feuille(g, c, n, a, l, w, leve, mat="vegetal"):
    petale(g, mat, c, n, a, l, w, leve, .35, .45, 2)


def bouquet(g, x, f, z, h, r, espece, n=5):
    """Une touffe d'une espèce : tiges qui s'écartent, feuilles lancéolées, fleurs tournées vers la lumière."""
    for k in range(n):
        a = k * 2.4 + g.a.uniform(-.25, .25); d = r * math.sqrt((k + .35) / n); y = z + h * (1 - .42 * (d / r) ** 2 + g.a.uniform(-.05, .05)); u, v = math.cos(a), math.sin(a)
        b = (x + d * u, f + d * v, y); m = (x + d * .45 * u, f + d * .45 * v, z + (y - z) * .55)
        g.fil("vegetal", (x + d * .15 * u, f + d * .15 * v, z), m, .0028, 4); g.fil("vegetal", m, b, .0024, 4)
        if espece == "lavande":
            epi(g, b, (b[0] + .02 * u, b[1] + .02 * v, y + h * .28))
        else:
            fleur(g, espece, b, (u * d / r * .9, v * d / r * .9 + .18, 1), g.a.uniform(.95, 1.2))
        feuille(g, m, (0, 0, 1), a + 1.2, h * .4, h * .07, .6)
        for s in (-.8, .5):
            feuille(g, (x + r * .35 * math.cos(a + s), f + r * .35 * math.sin(a + s), z), (0, 0, 1), a + s, h * .62, h * .1, .75 + .2 * (k % 3))


def pot(g, mat, x, f, z, r, h, n=10):
    g.t(mat, x, f, z, [(0, r * .62), (h * .3, r * .92), (h * .62, r), (h * .84, r * .72), (h * .92, r * .7), (h, r * .82)], n)


def panier(g, x, f, z, r, h, mat="ble", n=11):
    """Un panier tressé : sa corbeille et ses brins en cerceaux."""
    g.t(mat, x, f, z, [(0, r * .76), (h * .96, r * .97)], n)
    for k in range(4):
        g.tore(mat, "z", x, f, z + h * (.08 + .29 * k), r * (.775 + .063 * k), .012, (n, 3))


def rouleau(g, a, b, r=.028, cachet="laque"):
    """Un parchemin roulé de `a` à `b`, son ruban au milieu."""
    g.fil("papier", a, b, r, 8); m, d = [(p + q) / 2 for p, q in zip(a, b)], [(q - p) * .04 for p, q in zip(a, b)]
    g.fil(cachet, tuple(p - q for p, q in zip(m, d)), tuple(p + q for p, q in zip(m, d)), r * 1.12, 8)


def globe(g, x, f, z, r):
    """Un globe sur son pied tourné, ceint de son méridien."""
    g.t("brun", x, f, z, [(0, r * .85), (.014, r * .9), (.024, r * .35), (r * .7, r * .2), (r * .8, r * .32)], 10)
    c = z + r * 1.95; g.t("canard", x, f, c, [(r * math.sin(a), max(.004, r * math.cos(a))) for a in (math.pi * (k / 8 - .5) for k in range(9))], 12)
    g.tore("laiton", "f", x, f, c, r * 1.12, r * .06, (18, 4)); g.tore("laiton", "z", x, f, c, r * 1.12, r * .05, (18, 4)); g.fil("laiton", (x, f, z + r * .7), (x, f, z + r * .9), r * .12, 6)
    for a, b, k in ((.3, .5, .34), (-.5, .2, .28), (.1, -.35, .3)):
        g.t("sable", x + r * a, f + r * .82, c + r * b, [(-.02, r * k), (r * .08, r * k * .6)], 7, "f")


def sablier(g, x, f, z, h=.24):
    for t in (0, h - .02):
        g.t("brun", x, f, z + t, [(0, .058), (.006, .064), (.014, .064), (.02, .058)], 10)
    for k in range(3):
        a = TOUR * k / 3 + .5
        g.fil("laiton", (x + .05 * math.cos(a), f + .05 * math.sin(a), z + .018), (x + .05 * math.cos(a), f + .05 * math.sin(a), z + h - .018), .005, 5)
    g.t("sable", x, f, z + .02, [(0, .036), (.03, .034), (.055, .008)], 9); g.t("verre", x, f, z + .021, [(0, .041), (h * .2, .042), (h * .41, .007), (h * .62, .042), (h - .042, .041)], 10)


def cristaux(g, x, f, z, k=1, mats=("jade", "pourpre", "verre")):
    """Une grappe de pointes à six pans sur une coupe de laiton."""
    g.t("laiton", x, f, z, [(0, .05 * k), (.012, .05 * k), (.03 * k, .02 * k), (.05 * k, .075 * k), (.066 * k, .09 * k)], 10)
    for i, (u, v, h, r) in enumerate(((0, 0, .2, .026), (.045, .015, .13, .02), (-.042, .02, .15, .021), (.01, -.04, .11, .019), (.02, .045, .09, .017))):
        b = (x + u * k, f + v * k, z + .05 * k); d = (u * .9 * k, v * .9 * k, h * k)
        q = lambda t: tuple(p + t * w for p, w in zip(b, d))
        g.fus(mats[i % len(mats)], [q(0), q(.72), q(1)], [(r * k,) * 2, (r * k * .92,) * 2, (.002,) * 2], 6)


def coffret(g, x, f, z, l=.24):
    g.b("brun", x, f, z, l, l * .66, l * .4, .004); g.b("brun", x, f, z + l * .4, l * 1.05, l * .72, l * .14, .012)
    for s in (-1, 1):
        g.b("laiton", x + s * l * .32, f, z, l * .08, l * .69, l * .55)
    g.b("laiton", x, f + l * .36, z + l * .3, l * .16, .01, l * .18, .003)


def armille_de_table(g, x, f, z, r):
    g.t("laiton", x, f, z, [(0, r * .6), (.01, r * .62), (.02, r * .15), (r * .6, r * .1), (r * .7, r * .22)], 9); c = z + r * 1.85
    for axe, k in (("z", 1), ("f", 1.08), ("x", .94)):
        g.tore("or", axe, x, f, c, r * k, r * .05, (18, 4))
    g.t("canard", x, f, c, [(-r * .34, r * .06), (-r * .2, r * .28), (0, r * .36), (r * .2, r * .28), (r * .34, r * .06)], 9); g.fil("laiton", (x, f, c - r), (x, f, c + r), r * .05, 5)


def rayonnage(g, mat, l, p, etages, dos=None):
    """Le bâti d'un rayonnage : son dos, ses montants moulurés, ses étagères aux hauteurs `etages`, sa corniche à la dernière."""
    h = etages[-1]
    planches(g, dos or mat, -l / 2 + .03, l / 2 - .03, -p / 2 + .012, .04, h, 7, .02, 0, .004)
    for s in (-1, 1):
        g.b(mat, s * (l / 2 - .025), 0, 0, .05, p, h, .006)
    for z in etages[:-1]:
        g.b(mat, 0, .01, z, l - .1, p - .03, .03, .004)
    g.b(mat, 0, .005, h, l + .03, p + .04, .035, .008); g.b(mat, 0, .012, h + .035, l + .07, p + .07, .03, .01)


# le bouquiniste
def rayonnage_a_echelle(g):
    """Cinq rayons pleins jusqu'au plafond, leur tringle, et l'échelle qui y roule."""
    etages = (.1, .52, .94, 1.36, 1.78, 2.2)
    rayonnage(g, "bois", 1.86, .34, etages)
    for k, z in enumerate(etages[:-1]):
        for a, b in ((-.875, -.015), (.015, .875)):
            rang_de_livres(g, a, b, .0, z + .03, .37)
        g.b("bois", 0, .01, z + .03, .025, .29, .39)
    g.fil("laiton", (-.86, .225, 2.12), (.86, .225, 2.12), .012, 7)
    for x in (-.8, 0, .8):
        g.fil("laiton", (x, .165, 2.12), (x, .225, 2.12), .009, 5)
    for s in (-1, 1):
        g.fil("bois", (.42 + s * .19, .56, .02), (.42 + s * .19, .25, 2.2), .024, 6)
        g.t("laiton", .42 + s * .19 - .02, .238, 2.12, [(0, .03), (.04, .03)], 9, "x")
    for k in range(7):
        t = (k + 1) / 8
        g.b("bois", .42, .56 - .31 * t, .02 + 2.18 * t, .37, .075, .022, .004)


def comptoir_du_bouquiniste(g):
    """Un comptoir lambrissé de rouge : le registre ouvert, deux piles et un chandelier."""
    g.b("bois", 0, 0, 0, 1.56, .6, .09, .008); g.b("bois", 0, 0, .09, 1.46, .5, .84); g.b("bois", 0, 0, .93, 1.64, .68, .05, .012)
    for x in (-.48, 0, .48):
        g.b("rouge", x, .245, .2, .38, .03, .6, .01); g.b("bois", x, .252, .28, .24, .034, .44, .012)
    for x in (-.71, -.24, .24, .71):
        g.b("bois", x, .262, .1, .06, .03, .82, .006)
    livre_ouvert(g, -.06, .02, .98); pile(g, .52, -.02, .98, 4); pile(g, .5, .02, 1.17, 2, .22, .17)
    for x, h in ((-.62, .1), (-.54, .15), (-.46, .08)):
        g.bougie(x, -.04 + .1 * (x + .54), .98, h, .014)


def table_de_livres(g):
    """Une table basse où les livres s'empilent faute de rayons."""
    g.table("bois", 0, 0, .96, .6, .58, .045, .07)
    for x, f, n in ((-.3, -.1, 5), (-.02, .06, 3), (.3, -.08, 6), (.27, .17, 2)):
        pile(g, x, f, .58, n, g.a.uniform(.22, .27))
    pile(g, -.25, .1, .0, 4, .3, .22); pile(g, .16, -.02, .0, 3, .3, .22)


# les herbes
def botte(g, x, f, z, h, c, k=0):
    """Une botte pendue tête en bas à son lien : tiges, feuillage qui s'évase, fleurs séchées au bout."""
    g.fil("corde", (x, f, z), (x, f, z - .07), .006, 4); g.t("corde", x, f, z - .1, [(0, .022), (.02, .026), (.035, .018)], 7)
    for j in range(8):
        a, d = j * 2.4 + k, .055 + .03 * math.sin(j * 1.7 + k); y = h * (.78 + .22 * math.cos(j * 2.9 + k)); u, v = math.cos(a), math.sin(a)
        b = (x + d * u, f + d * v, z - .1 - y)
        m = "ble" if j % 4 == 3 else "vegetal"; q = lambda t: (x + (.008 + (d - .008) * t) * u, f + (.008 + (d - .008) * t) * v, z - .09 - (y + .01) * t)
        g.fil(m, q(0), q(1), .003, 4)
        for i in range(5):
            feuille(g, q(.3 + .15 * i), (0, 0, -1), a + 2.4 * i, .085, .016, .75, m)
        if c and j % 2:
            epi(g, b, tuple(p + q for p, q in zip(b, (.02 * u, .02 * v, -.085))))


def sechoir_a_simples(g):
    """Deux perches pendues aux solives, douze bottes à sécher."""
    for f in (-.28, .28):
        g.fil("bois", (-.93, f, 2.76), (.93, f, 2.76), .022, 7)
        for x in (-.8, .8):
            g.fil("fer", (x, f, 2.76), (x, f, 3.0), .008, 5); g.tore("fer", "x", x, f, 2.76, .028, .006, (10, 4))
        for k in range(6):
            x = -.75 + .3 * k + (.08 if f > 0 else 0)
            g.tore("corde", "x", x, f, 2.76, .026, .007, (8, 3)); botte(g, x, f, 2.736, .3 + .06 * math.cos(k * 2.2 + f), (k + (f > 0)) % 2, k * 1.3 + f)


def rayonnage_de_simples(g):
    """Quatre rayons de pots vernissés et de paniers où l'on coupe les tiges à la demande."""
    etages = (.12, .66, 1.2, 1.74)
    rayonnage(g, "bois", 1.82, .42, etages, "clair")
    for k, z in enumerate(etages[:-1]):
        for j in range(6):
            x = -.72 + .288 * j
            if (j + 2 * k) % 3 == 0:
                pot(g, "canard" if j % 2 else "terre", x, 0, z + .03, .115, .3); g.t("clair", x, 0, z + .325, [(0, .088), (.02, .094), (.03, .03), (.05, .024)], 9)
            else:
                panier(g, x, 0, z + .03, .12, .15); bouquet(g, x, 0, z + .16, .21, .105, ("lavande", "souci", "bleuet", "marguerite", "coquelicot")[(j + 2 * k) % 5], 5)


def claies_a_simples(g):
    """Un établi, trois claies de jute où sèchent feuilles et têtes."""
    g.table("bois", 0, 0, 1.76, .7, .84, .05, .08)
    for k, c in enumerate(("souci", "marguerite", None)):
        x = -.57 + .57 * k; z = .845
        for s in (-1, 1):
            g.b("clair", x + s * .25, 0, z, .025, .58, .075, .003); g.b("clair", x, s * .277, z, .475, .025, .075, .003)
        g.b("jute", x, 0, z + .02, .475, .53, .008)
        for j in range(30):
            u, v, t = g.a.uniform(-.2, .2), g.a.uniform(-.23, .23), g.a.uniform(0, TOUR)
            if c and j % 2:
                fleur(g, c, (x + u, v, z + .03), (.3 * math.cos(t), .3 * math.sin(t), 1), .9)
            else:
                feuille(g, (x + u, v, z + .032), (0, 0, 1), t, .085, .016, .12, "ble" if j % 5 == 0 else "vegetal")
    plateau(g, "bois", 0, 0, .2, 1.56, .5, 3)
    for x, r in ((-.5, .19), (0, .17), (.48, .19)):
        panier(g, x, 0, .23, r, .24); bouquet(g, x, 0, .42, .2, r * .95, "souci" if x else "lavande", 11)


# le faiseur de sphères
def rose_des_vents(g):
    """Une rose des vents incrustée au sol : seize pointes mi-parties, son cercle."""
    n = 48
    for a, b, m, z in ((1.17, 1.23, "laiton", 0), (.0, 1.18, "brun", 0)):
        if a:
            for k in range(n):
                t, u = TOUR * k / n, TOUR * (k + 1) / n
                g.plaque(m, [(a * math.cos(t), a * math.sin(t), z), (b * math.cos(t), b * math.sin(t), z), (b * math.cos(u), b * math.sin(u), z), (a * math.cos(u), a * math.sin(u), z)], (0, 0, 1), .012, 0)
        else:
            g.t(m, 0, 0, z, [(0, b), (.008, b)], n)
    for i in range(16):
        t = TOUR * i / 16; r = 1.13 if i % 4 == 0 else .87 if i % 2 == 0 else .61
        for s in (-1, 1):
            p = [(0, 0), (.25 * math.sin(t + s * TOUR / 32), .25 * math.cos(t + s * TOUR / 32)), (r * math.sin(t), r * math.cos(t))]
            g.plaque("laiton" if s > 0 else "nuit", [(u, v, .008 + .0012 * (i % 4 == 0) + .0006 * (i % 2 == 0)) for u, v in (p if s < 0 else p[::-1])], (0, 0, 1), .004, 0)


def grande_armille(g):
    """La sphère armillaire à hauteur d'homme : pied tourné, quatre bras courbes, cercles gradués, la terre au milieu."""
    g.t("brun", 0, 0, 0, [(0, .42), (.03, .45), (.07, .45), (.1, .38), (.13, .36)], 20); g.t("nuit", 0, 0, .13, [(0, .3), (.06, .26), (.2, .13), (.42, .09), (.52, .15), (.58, .17)], 16)
    g.t("laiton", 0, 0, .7, [(0, .18), (.02, .2), (.05, .2), (.07, .15)], 16); c, r = 1.44, .6
    g.tore("canard", "z", 0, 0, .33, .175, .022, (18, 6))
    for k in range(4):
        a = TOUR * k / 4 + TOUR / 8; q = lambda d, z: (d * math.cos(a), d * math.sin(a), z)
        g.tube("laiton", [q(.13, .76), q(.36, .84), q(.56, 1.04), q(.66, 1.28), q(r + .045, c)], .02, 6); g.t("or", *q(r + .045, c), [(-.035, .01), (0, .034), (.035, .01)], 8)
    g.tore("laiton", "z", 0, 0, c, r + .045, .03, (40, 6))
    for k in range(24):
        a = TOUR * k / 24
        g.b("or", (r + .045) * math.cos(a), (r + .045) * math.sin(a), c + .024, .014, .014, .014)
    g.tore("laiton", "x", 0, 0, c, r - .02, .022, (40, 5)); g.t("or", 0, 0, c + r - .02, [(0, .03), (.03, .04), (.06, .015), (.1, .004)], 9)
    g = Gestes(g.D, {m: g.m["tourne"] for m in ("laiton", "or", "canard")}, g.a)
    g.tore("or", "f", 0, 0, c, r - .07, .018, (36, 5))
    for d, m, e, i in ((r - .13, "or", .02, .41), (r - .21, "laiton", .014, -.7)):  # l'écliptique et l'orbite, penchées
        pts = [(d * math.cos(t), d * math.sin(t) * math.cos(i), c + d * math.sin(t) * math.sin(i)) for t in (TOUR * k / 32 for k in range(33))]
        for a, b in zip(pts, pts[1:]):
            g.fil(m, a, b, e, 5)
    g.t("canard", 0, 0, c, [(.2 * math.sin(a), max(.004, .2 * math.cos(a))) for a in (math.pi * (k / 10 - .5) for k in range(11))], 18); g.fil("laiton", (0, 0, c - r + .02), (0, 0, c + r - .02), .013, 7)
    for a, b, k in ((.4, .3, .07), (2.1, -.2, .08), (3.6, .5, .06), (5.2, 0, .075)):
        g.t("or", .198 * math.cos(b) * math.cos(a), .198 * math.cos(b) * math.sin(a), c + .198 * math.sin(b), [(-.012, k * .5), (0, k * .7), (.012, k * .5)], 7)


def ciel_etoile_au_mur(g):
    """La carte du ciel : fond bleu nuit clouté d'étoiles, trois cercles, le soleil et la lune, dans son cadre."""
    l, h, z, f = 1.86, 1.5, .85, -.22
    g.b("nuit", 0, f, z + .04, l - .08, .03, h - .08)
    for s in (-1, 1):
        g.b("brun", s * (l / 2 - .03), f + .01, z, .06, .06, h, .008); g.b("brun", 0, f + .01, z + (h - .06) * (s + 1) / 2, l - .12, .06, .06)
    c = z + h / 2; F = f + .018
    for r in (.2, .42, .64):
        g.tore("laiton", "f", 0, F, c, r, .008, (36, 4))
    for k in range(12):
        a = TOUR * k / 12
        g.fil("laiton", (.42 * math.cos(a), F, c + .42 * math.sin(a)), (.64 * math.cos(a), F, c + .64 * math.sin(a)), .005, 4)
    for k in range(44):
        x, y = .85 * math.sin(k * 42.361), .66 * math.cos(k * 27.173); r = .026 if k % 3 == 0 else .013
        n = 5 if k % 3 == 0 else 4
        g.plaque("or" if k % 4 else "ivoire", [(x + r * (1 if j % 2 == 0 else .42) * math.sin(math.pi * j / n), F - .004, c + y + r * (1 if j % 2 == 0 else .42) * math.cos(math.pi * j / n)) for j in range(2 * n)], FACE, .008, .001)
    for k in range(12):
        a = TOUR * k / 12
        g.plaque("or", [(.07 * math.cos(a - .2), F, c + .07 * math.sin(a - .2)), (.07 * math.cos(a + .2), F, c + .07 * math.sin(a + .2)), ((.17 if k % 2 else .13) * math.cos(a), F, c + (.17 if k % 2 else .13) * math.sin(a))], FACE, .009, .001)
    g.t("or", 0, F, c, [(0, .085), (.014, .075), (.022, .03)], 16, "f")
    for a, k, m in ((.7, .42, "ivoire"), (2.6, .64, "or"), (4.1, .42, "ivoire"), (5.4, .64, "ivoire")):
        g.t(m, k * math.cos(a), F, c + k * math.sin(a), [(0, .034), (.012, .03), (.018, .01)], 10, "f")
    g.plaque("ivoire", [(-.66 + .1 * math.cos(t), F, c + .5 + .1 * math.sin(t)) for t in (math.pi * (.35 + 1.3 * k / 8) for k in range(9))] + [(-.63 + .085 * math.cos(t), F, c + .5 + .085 * math.sin(t)) for t in (math.pi * (.35 + 1.3 * k / 8) for k in range(8, -1, -1))], FACE, .012, .001)


def rayonnage_de_globes(g):
    """Globes, sabliers, armilles et cristaux, rangés sur quatre rayons bleu nuit."""
    etages = (.1, .62, 1.14, 1.62, 2.06)
    rayonnage(g, "brun", 1.82, .44, etages, "nuit")
    rangs = (("globe", "coffret", "armille", "globe"), ("armille", "globe", "cristaux", "sablier"), ("sablier", "armille", "globe", "cristaux"), ("cristaux", "coffret", "sablier", "armille"))
    for z, rang in zip(etages, rangs):
        for k, quoi in enumerate(rang):
            x = -.65 + .433 * k; p = (x, .02, z + .03)
            if quoi == "globe": globe(g, *p, .118 if z < 1 else .1)
            elif quoi == "armille": armille_de_table(g, *p, .125 if z < 1 else .11)
            elif quoi == "sablier": sablier(g, *p, .28)
            elif quoi == "coffret": coffret(g, *p, .28)
            else: cristaux(g, *p, 1.25, ("jade", "pourpre", "ivoire"))


# le copiste
def casier_a_plis(g):
    """Trente cases de plis cachetés, en attente du porteur."""
    l, h, z0 = 1.84, 1.9, .25; g.b("bois", 0, 0, 0, l, .4, z0, .01); planches(g, "bois", -l / 2 + .02, l / 2 - .02, -.17, z0, z0 + h, 7, .02, .004, .003)
    for k in range(7):
        g.b("clair", -l / 2 + .02 + (l - .04) * k / 6, .0, z0, .028, .36, h)
    for i in range(6):
        g.b("clair", 0, .002, z0 + (h - .025) * i / 5, l - .04, .365, .025)
    g.b("bois", 0, .01, z0 + h, l + .06, .44, .05, .012); lc, hc = (l - .04) / 6, (h - .025) / 5
    for i in range(5):
        for j in range(6):
            if (i * 3 + j) % 4 == 0:
                continue
            x, z = -l / 2 + .02 + lc * (j + .5), z0 + hc * i + .025
            for k in range(1 + (2 * j + i) % 5):
                d = g.a.uniform(-.012, .012); g.b("papier" if k % 2 else "ecru", x + d, .02, z + .036 * k, .21, .27, .033, .003)
                g.t("laque", x + d, .154, z + .036 * k + .017, [(0, .013), (.006, .011)], 7, "f")


def plume_a_l_encrier(g, x, f, z):
    g.t("noir", x, f, z, [(0, .04), (.03, .045), (.05, .03), (.06, .024)], 9); a, b = (x, f, z + .05), (x + .11, f - .04, z + .33)
    g.fil("papier", a, b, .004, 4); q = lambda t, d: (x + .11 * t + d, f - .04 * t, z + .05 + .28 * t)
    g.plaque("plume", [q(.3, .012), q(.55, .035), q(.85, .04), q(1.05, .01), q(.95, -.012), q(.6, -.02), q(.32, -.004)], FACE, .003, .0005)


def table_de_copiste(g):
    """L'écritoire du copiste : une lettre en cours, l'encrier, la cire à cacheter, la pile des plis faits."""
    g.table("bois", 0, 0, 1.6, .7, .77, .05, .08, True); g.b("nuit", 0, 0, .768, 1.2, .56, .006, .004)
    g.b("papier", -.04, .06, .775, .3, .22, .004)
    for k in range(6):
        g.b("noir", -.05 + .01 * (k % 2), -.02 + .03 * k, .779, .22 - .03 * (k == 5), .006, .002)
    plume_a_l_encrier(g, .2, -.06, .775)
    for k in range(3):
        rouleau(g, (.36 + .07 * k, -.2, .8), (.4 + .07 * k, .16, .8), .026, "laque" if k % 2 else "or")
    for k in range(4):
        g.b("papier", -.48 + .008 * (k % 2), .02, .775 + .017 * k, .24, .17, .015, .002)
    g.t("laque", -.48, .02, .842, [(0, .022), (.007, .018)], 9); g.t("laiton", -.3, -.16, .775, [(0, .03), (.02, .026), (.03, .012), (.07, .016), (.09, .008)], 9); g.fil("laque", (-.25, -.12, .785), (-.14, -.17, .785), .008, 6)
    for x, h in ((-.68, .13), (.68, .1)):
        g.bougie(x, -.2, .77, h, .015)


def panier_de_parchemins(g):
    """Un grand panier d'où dépassent les parchemins roulés."""
    panier(g, 0, 0, 0, .27, .42, n=14); g.tore("ble", "z", 0, 0, .42, .262, .02, (16, 5))
    for k in range(13):
        a = k * 2.4; d = .2 * math.sqrt(k / 13); i = .05 + .06 * (k % 3)
        rouleau(g, (d * math.cos(a), d * math.sin(a), .36), (d * math.cos(a) + i * math.cos(a), d * math.sin(a) + i * math.sin(a), .68 + .16 * math.sin(k * 2.7)), .032, ("laque", "nuit")[k % 2])


def modeles_d_ecriture(g):
    """Quatre feuillets d'exemples cloués sur une planche : lettrine, lignes, cachet."""
    g.b("clair", 0, -.23, 1.05, 1.0, .025, 1.1, .006)
    for s in (-1, 1):
        for t in (0, 1):
            x, z = s * .24, 1.1 + .52 * t
            g.b("papier", x, -.212, z, .4, .008, .47, .003); g.b("laque", x - .13, -.207, z + .36, .07, .004, .07)
            for k in range(9):
                l = .2 if k < 2 else .31 - .06 * ((k * 5 + t) % 3); g.b("noir", x - .16 + l / 2 + (.1 if k < 2 else 0), -.207, z + .41 - .034 * k, l, .003, .009)
            g.t("laque", x + .1, -.208, z + .06, [(0, .028), (.008, .024)], 10, "f"); clous(g, "noir", [(x, -.208, z + .455)], .008)


# le peseur de simples
def meuble_a_tiroirs(g):
    """Quarante tiroirs étiquetés, une rangée de bocaux sur la corniche."""
    l, h = 1.84, 1.5; g.b("bois", 0, 0, 0, l, .42, .08, .008); g.b("bois", 0, -.02, .08, l - .02, .38, h); g.b("bois", 0, 0, h + .08, l + .06, .46, .045, .012)
    for i in range(8):
        for j in range(5):
            x, z = -.785 + .2243 * i, .1 + .296 * j
            g.b("clair" if (i * 3 + j) % 4 == 0 else "bois", x, .165, z, .21, .035, .28, .008); g.b("papier", x, .184, z + .15, .11, .006, .055, .002); g.t("laiton", x, .184, z + .09, [(0, .01), (.012, .016), (.024, .012)], 7, "f")
    for k in range(9):
        x = -.78 + .195 * k; m = ("terre", "vert", "canard", "ambre")[k % 4]; q = .22 + .05 * math.cos(k * 2.3)
        g.t(m, x, 0, h + .125, [(0, .05), (.01, .068), (q * .66, .068), (q * .82, .038), (q, .04)], 10); g.t("clair", x, 0, h + .125 + q, [(0, .034), (.025, .036)], 8); g.b("papier", x, .067, h + .125 + q * .25, .06, .004, .06)


def poids(g, x, f, z, r):
    g.t("laiton", x, f, z, [(0, r), (r * 1.5, r * .85), (r * 1.8, r * .35), (r * 2.4, r * .5)], 8)


def balance(g, x, f, z, h, bras, r, simples):
    """Une balance de laiton, haute de `h` : sa colonne, son fléau et ses deux plateaux, l'un chargé par `simples(u, f, y)`, l'autre de poids."""
    g.t("bois", x, f, z, [(0, r * 1.3), (.02, r * 1.4), (.035, r * 1.1)], 14); tourne(g, "laiton", x, f, z + .035, h - .06, .021, 3, 9); g.t("laiton", x, f, z + h - .03, [(0, .018), (.03, .028), (.055, .012), (.07, .004)], 8)
    g.fus("laiton", [(x - bras, f, z + h - .025), (x, f, z + h), (x + bras, f, z + h - .045)], [(.006, .009), (.01, .02), (.006, .009)], 6)
    for s in (-1, 1):
        u, haut = x + s * bras, z + h - (.045 if s > 0 else .025); y = haut - h * .62
        for k in range(3):
            a = TOUR * k / 3 + .5; g.fil("laiton", (u, f, haut), (u + r * .93 * math.cos(a), f + r * .93 * math.sin(a), y + .032), .0032, 4)
        g.t("laiton", u, f, y, [(0, r * .3), (.01, r * .74), (.034, r)], 16)
        if s < 0:
            simples(u, f, y + r * .3)
        else:
            for k, (p, q) in enumerate(((-.03, 0), (.026, .02), (.018, -.03))):
                poids(g, u + p, f + q, y + .012, .024 - .004 * k)


def comptoir_a_balance(g):
    """Un comptoir bas, à la taille d'un halfling : la balance aux deux plateaux, les poids, un pot et la pelle."""
    g.b("bois", 0, 0, 0, 1.6, .58, .08, .008); g.b("canard", 0, 0, .08, 1.5, .5, .56)
    for x in (-.76, -.38, 0, .38, .76):
        g.b("bois", x, .255, .08, .06, .03, .56, .006)
    g.b("bois", 0, 0, .64, 1.7, .68, .05, .012); z = .69
    balance(g, .22, 0, z, .53, .26, .105, lambda u, f, y: g.t("vegetal", u, f, y, [(0, .092), (.02, .06), (.036, .02)], 9))
    for k in range(5):
        poids(g, -.14 - .075 * k, .2, z, .034 - .005 * k)
    pot(g, "rouge", -.6, -.06, z, .12, .22, 12); g.t("bois", -.6, -.06, z + .215, [(0, .1), (.02, .104), (.03, .03), (.055, .026)], 10)
    for k in range(3):
        g.b("papier", -.3 + .01 * k, -.12, z + .006 * k, .2, .16, .005)


# la marchande de charmes
def mur_de_charmes(g):
    """Un panneau de velours, dix colliers en feston et leurs breloques."""
    l, h, z, f = 1.8, 1.4, .85, -.22; g.b("velours", 0, f, z + .03, l - .06, .03, h - .06)
    for s in (-1, 1):
        g.b("brun", s * (l / 2 - .025), f + .008, z, .05, .05, h, .008); g.b("brun", 0, f + .008, z + (h - .05) * (s + 1) / 2, l - .1, .05, .05)
    F = f + .022; pierres = ("canard", "rouge", "jade", "nuit", "ivoire")
    for k in range(5):
        for j in range(2):
            x, y, m = -.68 + .34 * k, z + 1.24 - .62 * j, ("or", "laiton")[(j + k) % 2]
            p = lambda t: (x + .115 * t, F, y - .3 * (1 - t * t)); c = pierres[(k + 2 * j) % 5]
            for i in range(-5, 6):
                g.t(m if i % 2 else c, *p(i / 5), [(-.008, .005), (.002, .0125), (.01, .005)], 6, "f")
            for i in range(-5, 5):
                g.fil(m, p(i / 5), p((i + 1) / 5), .0035, 3)
            for s in (-1, 1):
                g.t("laiton", x + s * .115, f + .014, y, [(0, .012), (.026, .012), (.032, .006)], 7, "f")
            if (k + j) % 3 == 0:
                g.plaque(c, [(x, F, y - .32), (x + .036, F, y - .37), (x, F, y - .45), (x - .036, F, y - .37)], FACE, .014, .005)
            elif (k + j) % 3 == 1:
                g.tore(m, "f", x, F + .004, y - .36, .036, .006, (14, 4)); g.t(c, x, F, y - .36, [(0, .02), (.01, .016), (.014, .006)], 9, "f")
            else:
                g.plaque(m, [(x + (.045 if i % 2 == 0 else .02) * math.sin(math.pi * i / 5), F, y - .365 + (.045 if i % 2 == 0 else .02) * math.cos(math.pi * i / 5)) for i in range(10)], FACE, .008, .001); g.t(c, x, F + .008, y - .365, [(0, .014), (.006, .008)], 8, "f")


def table_de_cristaux(g):
    """Une table nappée de velours : trois grappes de cristaux, un coffret, un sablier, une boule sur son trépied."""
    g.table("brun", 0, 0, 1.5, .62, .76, .045, .07, True); g.nappe("velours", [[(-.45 + .9 * i / 8, f, z + .004 * math.sin(i * 1.9)) for i in range(9)] for f, z in ((-.314, .55), (-.318, .764), (0, .766), (.318, .764), (.326, .62), (.32, .5))][::-1], (0, -.003, .004))
    z = .772; cristaux(g, -.27, -.03, z, 1.35); cristaux(g, .3, .1, z, .95, ("pourpre", "ivoire", "verre")); cristaux(g, .02, .16, z, .75, ("verre", "jade", "ivoire")); coffret(g, .6, -.06, .76, .24); sablier(g, -.6, -.04, .76, .25)
    for k in range(3):
        a = TOUR * k / 3 + .5; g.tube("laiton", [(.08 + .07 * math.cos(a), -.12 + .07 * math.sin(a), z), (.08 + .05 * math.cos(a), -.12 + .05 * math.sin(a), z + .05), (.08 + .06 * math.cos(a), -.12 + .06 * math.sin(a), z + .08)], .007, 5)
    g.t("verre", .08, -.12, z + .13, [(.085 * math.sin(a), max(.004, .085 * math.cos(a))) for a in (math.pi * (k / 8 - .5) for k in range(9))], 14); g.tore("or", "z", .08, -.12, z + .075, .062, .007, (14, 4))


# le relieur
def presse_a_relier(g):
    """La presse à vis : deux montants, la traverse, la vis et son bras, trois livres serrés entre deux ais."""
    g.b("bois", 0, 0, 0, 1.24, .74, .1, .01); g.b("bois", 0, 0, .1, 1.1, .6, .5); g.b("clair", 0, 0, .6, 1.3, .78, .07, .012)
    for s in (-1, 1):
        g.b("clair", s * .47, 0, .67, .12, .2, 1.02, .01); g.b("bois", s * .27, .302, .16, .42, .03, .38, .01); g.t("fer", s * .27, .316, .35, [(0, .02), (.02, .016)], 8, "f")
    g.b("bois", 0, 0, 1.69, 1.14, .26, .16, .014); g.t("clair", 0, 0, 1.03, [(0, .05), (.98, .05)], 10)
    for k in range(9):
        g.tore("clair", "z", 0, 0, 1.12 + .062 * k, .05, .012, (10, 4))
    g.fil("bois", (-.36, 0, 1.96), (.36, 0, 1.96), .024, 7); g.t("clair", 0, 0, 1.92, [(0, .06), (.08, .06), (.1, .03)], 10); g.b("bois", 0, 0, .94, .76, .46, .07, .01); g.t("fer", 0, 0, 1.01, [(0, .08), (.03, .06)], 10)
    g.b("clair", 0, 0, .67, .7, .42, .04, .006); pz = .71
    for m, e in (("rouge", .07), ("cuir", .085), ("nuit", .07)):
        for t in (0, e - .01):
            g.b(m, 0, 0, pz + t, .38, .28, .01, .003)
        g.b(m, -.182, 0, pz + .01, .016, .28, e - .02); g.b("papier", .01, 0, pz + .01, .34, .26, e - .02); pz += e + .0017


def cousoir(g):
    """L'établi de couture : le cadre et ses trois nerfs, les cahiers en cours, l'aiguille, les couteaux."""
    g.table("bois", 0, 0, 1.5, .66, .82, .055, .08); x = -.2
    g.b("clair", x, 0, .82, .76, .42, .04, .006)
    for s in (-1, 1):
        tourne(g, "clair", x + s * .33, .1, .86, .46, .024, 3, 8)
    g.b("clair", x, .1, 1.27, .78, .05, .045, .008)
    for k in range(3):
        g.fil("ecru", (x - .12 + .12 * k, .1, .86), (x - .12 + .12 * k, .1, 1.28), .006, 5); g.tore("ecru", "x", x - .12 + .12 * k, .1, 1.292, .034, .006, (10, 4))
    for k in range(6):
        g.b("papier", x + .004 * (k % 2), -.03, .862 + .0135 * k, .42, .25, .012, .002)
    g.b("papier", .42, -.1, .82, .24, .3, .07, .003); g.b("rouge", .42, .16, .82, .26, .16, .008); g.b("cuir", .44, .14, .829, .2, .14, .007)
    for k in range(2):
        g.fil("bois", (.6, .06 + .09 * k, .835), (.68, .1 + .09 * k, .835), .011, 6); g.plaque("fer", [(.6, .055 + .09 * k, .832), (.52, .0 + .09 * k, .832), (.5, .02 + .09 * k, .832), (.595, .068 + .09 * k, .832)], (0, 0, 1), .004, .001)
    g.t("ecru", .1, .22, .82, [(0, .035), (.012, .035), (.014, .022), (.06, .022), (.062, .035), (.074, .035)], 9)


PEAU = ((0, .055), (.05, .075), (.11, .1), (.16, .2), (.2, .215), (.25, .15), (.4, .135), (.56, .14), (.7, .16), (.78, .21), (.84, .225), (.88, .15), (.93, .06), (.97, .02), (1, .012))
"""La demi-largeur (m) d'une peau pendue par le cou, du cou à la queue."""


def cuirs_pendus(g):
    """Cinq peaux entières pendues par le cou à une barre, leurs pattes et leur queue : trois tannées, une crue, une dans son poil."""
    g.fil("bois", (-.9, -.16, 2.0), (.9, -.16, 2.0), .024, 7)
    for x in (-.8, 0, .8):
        g.b("bois", x, -.225, 1.95, .05, .03, .14, .005); g.fil("fer", (x, -.235, 2.0), (x, -.16, 2.0), .01, 5)
    for k, m in enumerate(("cuir", "chair", "cuir", "poil", "cuir")):
        x = -.68 + .34 * k; h = 1.14 + .14 * math.sin(k * 1.6); o = k * 2.1
        def point(t, w, u): return x + w * .82 * u * (1 + .08 * math.sin(9 * t + o + u)) + .012 * math.sin(4 * t + o), -.128 + (.008 + .016 * t) * math.sin(4.2 * u + 5 * t + o) + .03 * u * u * (w - .1), 2.02 - h * t - (.03 * abs(u) if w > .18 else 0) + .02 * math.sin(6 * u + o) * t * (w > .1)
        us = [j / 4 - 1 for j in range(9)]
        g.nappe(m, [[(x + .05 * u, -.19, 1.88) for u in us], [(x + .052 * u, -.186, 1.98) for u in us], [(x + .054 * u, -.16, 2.028) for u in us]] + [[point(t, w, u) for u in us] for t, w in PEAU], (0, -.007, 0))


# la tresseuse de fleurs
def mur_de_couronnes(g):
    """Trois couronnes tressées à leur ruban, sur une perche."""
    g.fil("bois", (-.92, -.17, 2.08), (.92, -.17, 2.08), .026, 7)
    for x in (-.86, .86):
        g.b("bois", x, -.225, 2.02, .06, .06, .14, .006)
    bouquets = (("rose", "marguerite", "bleuet"), ("marguerite", "coquelicot", "souci"), ("bleuet", "souci", "rose"))
    for j, c in enumerate(("rouge", "ivoire", "ocre")):
        x, z, r = -.61 + .61 * j, 1.52 + .07 * math.cos(3 * j), .235; F = -.17
        for s in (-1, 1):
            g.fil(c if c != "ivoire" else "rouge", (x + s * .02, F, z + r), (x, F, 2.08), .008, 4)
        g.tore("ble", "f", x, F, z, r, .032, (24, 6))
        for k in range(66):
            a = TOUR * k / 66; u, v = math.cos(a), math.sin(a); d = (k % 3 - 1) * .024
            feuille(g, (x + (r + d) * u, F + .02 if k % 3 != 1 else F + .032, z + (r + d) * v), (0, 1, 0), -a - 1.2 + .8 * (k % 3 - 1), .1, .02, .4)
        for k in range(21):
            a = TOUR * (k + .5) / 21; u, v = math.cos(a), math.sin(a); d = .012 * (-1) ** k
            fleur(g, bouquets[j][k % 3], (x + (r + d) * u, F + .042, z + (r + d) * v), (.35 * u, 1, .35 * v), 1.3 if k % 3 == 0 else 1)
        ruban = c if c != "ivoire" else "rouge"
        for s in (-1, 1):
            g.nappe(ruban, [[(x + s * (.0 + .03 * t) + w * .018, F + .06 + .008 * math.sin(5 * t), z - r - .3 * t) for w in (-1, 1)] for t in (0, .35, .7, 1)], (0, -.003, 0))
            g.fus(ruban, [(x, F + .062, z - r), (x + s * .05, F + .07, z - r + .035), (x + s * .09, F + .062, z - r + .004), (x, F + .058, z - r - .004)], [(.006, .01), (.012, .016), (.012, .012), (.005, .008)], 5)


def gradins_de_bouquets(g):
    """Trois gradins de pots, douze bouquets."""
    for k in range(3):
        h, f = .82 - .27 * k, -.3 + .3 * k
        g.b("bois", 0, f, h - .035, 1.76, .3, .035, .005); g.b("bois", 0, f + .135, h - .11, 1.7, .02, .075)
        for s in (-1, 1):
            g.b("bois", s * .82, f, 0, .06, .26, h - .035, .006)
        for j in range(4):
            x = -.63 + .42 * j + .02 * math.sin(3 * k + j); pot(g, ("canard", "terre")[(j + k) % 2], x, f, h, .092, .17); bouquet(g, x, f, h + .15, .2, .14, (*FLEURS, "lavande")[(j + 4 * k) % 6], 10)


def etabli_de_tresseuse(g):
    """La table où l'on tresse : une couronne commencée, les bobines de ruban, un panier de fleurs coupées."""
    g.table("bois", 0, 0, 1.5, .66, .8, .05, .08); z = .8; x, r = -.12, .19
    g.tore("ble", "z", x, .05, z + .03, r, .026, (20, 5))
    for k in range(11):
        a = TOUR * .62 * k / 11; u, v = math.cos(a), math.sin(a)
        for s in (-1, 1):
            feuille(g, (x + r * u, .05 + r * v, z + .045), (0, 0, 1), a + 1.57 + .7 * s, .09, .018, .35)
        if k % 2: fleur(g, ("rose", "marguerite", "souci")[k // 2 % 3], (x + r * u, .05 + r * v, z + .06), (.3 * u, .3 * v, 1))
    panier(g, .48, -.04, z, .17, .16, n=12); bouquet(g, .46, -.05, z + .13, .23, .15, "marguerite", 6); bouquet(g, .5, .0, z + .13, .2, .14, "rose", 5)
    for k, m in enumerate(("rouge", "canard", "ocre", "pourpre")):
        u = -.6 + .13 * k; f = -.2
        for t in (0, .1):
            g.t("bois", u, f, z + t, [(0, .046), (.01, .046)], 10)
        g.t(m, u, f, z + .01, [(0, .036), (.045, .042), (.09, .036)], 10); g.nappe(m, [[(u - .02, f + .04, z + .06), (u + .02, f + .04, z + .06)], [(u - .02, f + .07, z + .008), (u + .02, f + .07, z + .008)], [(u - .01, f + .26, z + .006), (u + .03, f + .26, z + .006)]], (0, 0, .003))
    for k in range(6):
        g.fil("vegetal", (-.62 + .03 * k, .1, z + .006), (-.5 + .025 * k, .28, z + .008), .005, 4); fleur(g, "marguerite", (-.62 + .03 * k, .1, z + .018 + .012 * (k % 2)), (-.4, -.6, .8), .8)


# l'apothicaire
def albarelle(g, x, f, z, r, h, motif=0):
    """Un pot de pharmacie de faïence : sa taille creusée, ses filets et son rinceau bleus, son couvercle à bouton."""
    p = lambda t: r * (1 if t < .1 or t > .84 else .84 + .16 * abs(2 * (t - .47) / .74) ** 2.4)
    g.t("faience", x, f, z, [(0, r * .74), (h * .03, r * .95)] + [(h * t, p(t)) for t in (.1, .2, .34, .47, .6, .74, .84)] + [(h * .9, r * .78), (h * .96, r * .82)], 14)
    g.t("faience", x, f, z + h * .96, [(0, r * .86), (h * .03, r * .88), (h * .09, r * .5), (h * .12, r * .16), (h * .16, r * .2), (h * .19, r * .08)], 14)
    for t in (.12, .24, .72, .83):
        g.tore("azur", "z", x, f, z + h * t, p(t) + .0005, r * .035, (14, 3))
    for k in range(7):
        a = TOUR * k / 7 + motif; q = lambda d, t: (x + (p(t) + .001) * math.cos(a + d), f + (p(t) + .001) * math.sin(a + d), z + h * t)
        g.tube("azur", [q(-.3, .32), q(-.08, .4), q(.08, .56), q(.3, .64)], r * .03, 3); petale(g, "azur", q(0, .48), (math.cos(a), math.sin(a), 0), .8 + motif, r * .34, r * .1, .15, 0)


def bocal(g, mat, x, f, z, r, h):
    """Une fiole de verre bouchée de liège, son étiquette au col."""
    g.t(mat, x, f, z, [(0, r * .8), (h * .04, r), (h * .55, r), (h * .7, r * .42), (h * .88, r * .36), (h * .92, r * .46)], 10); g.t("clair", x, f, z + h * .92, [(0, r * .32), (h * .1, r * .36)], 7)
    g.b("papier", x, f + r * .98, z + h * .16, r * 1.1, .004, h * .26, .001)


def sachet(g, x, f, z, r, h):
    g.sac("jute", x, f, z, r, h); g.tore("corde", "z", x, f, z + h * .8, r * .3, .005, (8, 3))


def mortier(g, x, f, z, r, h, mat="bois", pilon="clair"):
    """Un mortier creux et son pilon appuyé au bord."""
    g.t(mat, x, f, z, [(0, r * .62), (h * .08, r * .66), (h * .16, r * .5), (h * .3, r * .62), (h * .8, r * .96), (h, r), (h * 1.001, r * .84), (h * .62, r * .7)], 14)
    a, b = (x - r * .1, f, z + h * .66), (x + r * 1.0, f + r * .15, z + h * 1.75); m = lambda t: tuple(p + t * (q - p) for p, q in zip(a, b))
    g.fus(pilon, [m(0), m(.12), m(.4), m(.86), m(.94), m(1)], [(r * .2,) * 2, (r * .22,) * 2, (r * .1,) * 2, (r * .1,) * 2, (r * .17,) * 2, (r * .09,) * 2], 8)


def grille_de_tiroirs(g, x0, x1, f, z0, z1, n, rangs):
    """Des tiroirs d'apothicaire serrés : la façade biseautée, l'étiquette d'émail au cadre de laiton, l'anneau pendu."""
    l, h = (x1 - x0) / n, (z1 - z0) / rangs
    for i in range(n):
        for j in range(rangs):
            x, z = x0 + l * (i + .5), z0 + h * j; tire = .05 if (i * 5 + j * 3) % 17 == 4 else 0
            g.b("clair" if (i * 3 + j) % 5 == 0 else "bois", x, f + tire / 2, z + .006, l - .012, .03 + tire, h - .012, .006)
            F = f + .016 + tire
            g.b("laiton", x, F, z + h * .56, l * .56, .006, h * .28, .001); g.b("faience", x, F + .003, z + h * .59, l * .48, .006, h * .22, .001); g.b("azur", x, F + .0065, z + h * .675, l * .3, .002, h * .04)
            g.t("laiton", x, F - .002, z + h * .36, [(0, .013), (.008, .009), (.016, .006)], 7, "f"); g.tore("laiton", "f", x, F + .012, z + h * .27, h * .09, .0035, (10, 3))


def mur_de_tiroirs_d_apothicaire(g):
    """Le mur de l'apothicaire : quarante tiroirs sous une tablette, trois rayons de faïences, de fioles, de boîtes et de sachets, et la corniche au mortier."""
    l, p, bas, h = 1.86, .44, 1.08, 2.42
    g.b("brun", 0, 0, 0, l, p, .09, .008); g.b("brun", 0, -.02, .09, l - .03, p - .06, bas - .09); grille_de_tiroirs(g, -l / 2 + .05, l / 2 - .05, p / 2 - .045, .11, bas - .01, 8, 5)
    for s in (-1, 1):
        g.b("brun", s * (l / 2 - .02), p / 2 - .04, .09, .045, .05, bas - .09, .006)
    g.b("brun", 0, .01, bas, l + .03, p + .02, .04, .012); planches(g, "brun", -l / 2 + .03, l / 2 - .03, -p / 2 + .012, bas + .04, h, 8, .02, 0, .004)
    etages = (bas + .04, 1.55, 1.97)
    for s in (-1, 0, 1):
        g.b("brun", s * (l / 2 - .025), -.07, bas + .04, .045, .28, h - bas - .04, .006)
    for z in etages[1:]:
        g.b("brun", 0, -.07, z - .03, l - .06, .29, .03, .004); g.b("laiton", 0, .066, z + .045, l - .08, .006, .008)
    for k, z in enumerate(etages):
        n = 14
        for j in range(n):
            x = -l / 2 + .11 + (l - .22) * j / (n - 1)
            if abs(x) < .045:
                continue
            f, t = -.07 + .02 * math.sin(j * 2.1 + k), (j * 5 + k * 3) % 8
            if t < 4 if k == 1 else t < 2:
                albarelle(g, x, f, z, .056, .27 + .03 * math.sin(j + k), j * .7)
            elif t < 6:
                bocal(g, ("vert", "ambre", "verre")[(j + k) % 3], x, f, z, .046 + .008 * math.sin(j * 1.7), .24 + .05 * math.cos(j * 1.3 + k))
            elif t == 6:
                sachet(g, x, f, z, .056, .2)
            else:
                g.b("clair", x, f, z, .1, .16, .09, .004); g.b("brun", x, f, z + .09, .108, .168, .02, .004); g.b("papier", x, f + .083, z + .02, .06, .004, .045); g.b("jade", x, f, z + .11, .094, .15, .075, .004)
    g.b("brun", 0, -.06, h, l + .02, p - .08, .05, .01); g.b("brun", 0, -.05, h + .05, l + .06, p - .05, .04, .014); g.t("jade", 0, .152, h + .012, [(0, .2), (.02, .19)], 18, "f")
    g.plaque("or", [(u, .174, h - .06 + v) for u, v in ((-.045, 0), (.045, 0), (.03, .025), (.055, .05), (.08, .13), (-.08, .13), (-.055, .05), (-.03, .025))], FACE, .012); g.fil("or", (0, .18, h + .06), (.09, .18, h + .15), .011, 6)


def comptoir_d_apothicaire(g):
    """Le comptoir : panneaux de vert, plateau usé ; la balance, le mortier de buis, la jatte de trèfle, les faïences, le torchon rayé, le registre des crédits."""
    l, p, h = 2.2, .56, .9; g.b("bois", 0, 0, 0, l, p, .08, .008); g.b("bois", 0, 0, .08, l - .08, p - .07, h - .08); plateau(g, "bois", 0, 0, h, l + .1, p + .08, 3, .05, .004, .01)
    for k in range(5):
        x = -.84 + .42 * k
        g.b("jade", x, p / 2 - .03, .15, .34, .025, h - .24, .012); g.b("bois", x, p / 2 - .022, .24, .22, .025, h - .42, .012); g.plaque("or", [(x + u, p / 2 - .008, .5 + v) for u, v in ((0, -.07), (.03, 0), (0, .07), (-.03, 0))], FACE, .004, .001)
    for k in range(6):
        g.b("bois", -1.05 + .42 * k, p / 2 - .022, .08, .055, .035, h - .08, .006)
    z = h + .052
    def bleuets(u, f, y):
        for k in range(9):
            a, d = k * 2.4, .065 * math.sqrt(k / 9); fleur(g, "bleuet", (u + d * math.cos(a), f + d * math.sin(a), y + .013 + .02 * (1 - k / 9)), (.5 * math.cos(a), .5 * math.sin(a), 1), .72)
    balance(g, -.28, -.06, z, .5, .2, .09, bleuets); mortier(g, .3, .1, z, .105, .15)
    g.t("faience", .02, .16, z, [(0, .05), (.012, .055), (.02, .05), (.06, .115), (.075, .13)], 16); g.tore("azur", "z", .02, .16, z + .068, .125, .003, (16, 3))
    for k in range(16):
        a, d = k * 2.4, .1 * math.sqrt(k / 16); fleur(g, "rose" if k % 3 else "marguerite", (.02 + d * math.cos(a), .16 + d * math.sin(a), z + .085 + .025 * (1 - k / 16)), (.5 * math.cos(a), .5 * math.sin(a), 1), .75)
    for x, f, r, k in ((-.95, -.08, .095, .34), (-.8, .1, .075, .25), (-.98, .15, .062, .2)):
        albarelle(g, x, f, z, r, k, x)
    bocal(g, "ambre", -.68, -.15, z, .05, .24); bocal(g, "vert", -.62, .14, z, .04, .17)
    for k in range(4):
        g.b("papier", .66 + .006 * (k % 2), -.08, z + .012 * k, .3, .2, .01, .002)
    g.b("rouge", .66, -.08, z + .05, .32, .22, .035, .006); g.b("or", .66, -.08, z + .0851, .1, .07, .002); g.t("noir", .9, -.12, z, [(0, .035), (.03, .04), (.045, .026), (.055, .02)], 9); g.fil("papier", (.9, -.12, z + .04), (.98, -.17, z + .26), .004, 4)
    x0, x1 = .56, .86; e = lambda f, y: [(x0 + (x1 - x0) * j / 8, f + .006 * math.sin(j * 1.9), y + .004 * math.sin(j * 2.6)) for j in range(9)]
    g.nappe("ecru", [e(.12, z + .004), e(.27, z + .006), e(.335, z - .005), e(.34, .72), e(.336, .56)], (0, .006, .006))
    for u in (.1, .2, .8, .9):
        g.nappe("rouge", [[(x0 + (x1 - x0) * (u + w), f, y) for w in (-.022, .022)] for f, y in ((.13, z + .014), (.27, z + .016), (.345, z + .002), (.35, .72), (.346, .57))], (0, .003, .003))
    for k in range(5):
        a = (.38 + .035 * k, .24, z + .012); feuille(g, a, (0, 0, 1), 1.2 + .3 * k, .13, .022, .1)


def couronne_de_simples(g):
    """Un cercle de bois pendu aux solives par trois fers, ses quinze bottes et sa tresse d'ail."""
    r, z = .5, 2.72
    g.tore("bois", "z", 0, 0, z, r, .02, (32, 6))
    for k in range(3):
        a = TOUR * k / 3 + .3; g.fil("fer", (r * math.cos(a), r * math.sin(a), z), (0, 0, z + .28), .007, 5)
    g.tore("fer", "f", 0, 0, z + .3, .022, .006, (10, 4)); g.fil("fer", (0, 0, z + .3), (0, 0, 3.05), .008, 5)
    for k in range(14):
        a = TOUR * k / 14; x, f = r * math.cos(a), r * math.sin(a)
        g.tore("corde", "x", x, f, z, .024, .006, (8, 3))
        if k % 7 == 3:
            for j in range(7):
                b = j * 2.4; g.t("ivoire", x + .034 * math.cos(b), f + .034 * math.sin(b), z - .14 - .045 * j, [(-.03, .008), (-.018, .028), (0, .034), (.018, .022), (.036, .006)], 8)
            g.fil("corde", (x, f, z), (x, f, z - .42), .007, 4)
        else:
            botte(g, x, f, z - .02, .28 + .07 * math.cos(k * 2.2), k % 3 == 0, k * 1.3)


def gerbe(g, x, f, z, h, r, espece, k=0):
    """Une grosse gerbe séchée, pendue tête en bas par son lien au point haut (`x`, `f`, `z`) : ses queues au-dessus du lien, son feuillage serré qui
    s'évase sur `r`, ses têtes au bout, à `h` sous lui."""
    noeud = z - .13; g.fil("corde", (x, f, z), (x, f, noeud), .007, 4)
    for j in range(3):
        g.tore("corde", "z", x, f, noeud - .012 * j, r * .3, .008, (9, 3))
    n = 15
    for j in range(n):
        a, d = j * 2.4 + k, r * math.sqrt((j + .5) / n) * g.a.uniform(.88, 1.1); u, v = math.cos(a), math.sin(a); y = h * (1 - .3 * (d / r) ** 2) * g.a.uniform(.84, 1) - .13
        q = lambda t: (x + (r * .22 * math.sqrt((j + .5) / n) * (1 - t) + d * t ** .8) * u, f + (r * .22 * math.sqrt((j + .5) / n) * (1 - t) + d * t ** .8) * v, noeud - y * t)
        tige = "ble" if espece in ("ble", "pavot") or j % 4 == 0 else "vegetal"
        g.fil(tige, q(0), q(.55), .0034, 3); g.fil(tige, q(.55), q(1), .0028, 3)
        if j % 2:
            g.fil(tige, q(0), (x + r * .42 * u, f + r * .42 * v, noeud + .09 * g.a.uniform(.7, 1.1)), .0034, 3)
        for i in range(2 if espece in ("ble", "pavot") else 4):
            m = ("vegetal", "vegetal", "vegetal", "ble")[(i + j) % 4]
            feuille(g, q(.28 + .17 * i), (.3 * u, .3 * v, -1), a + 2.1 * i, h * .2, h * .036, .85 + .1 * (i % 2), m)
        b = q(1); bas = lambda l, e=.25: (b[0] + l * e * u, b[1] + l * e * v, b[2] - l)
        if espece == "lavande":
            epi(g, b, bas(.09), 4)
        elif espece == "ble":
            for i in range(5):
                petale(g, "ble", tuple(p + (q_ - p) * i / 5 for p, q_ in zip(b, bas(.085))), (.2 * u, .2 * v, -1), 2.4 * i, .034, .008, .95, .5)
        elif espece == "pavot":
            g.t("clair", *bas(.04)[:2], b[2] - .034, [(0, .006), (.008, .017), (.022, .02), (.034, .009)], 6)
        elif espece == "achillee":
            for i in range(5):
                c = (b[0] + .02 * math.cos(1.26 * i), b[1] + .02 * math.sin(1.26 * i), b[2] - .012)
                g.fil("vegetal", (b[0], b[1], b[2] + .02), c, .0018, 3); g.t("jaune", c[0], c[1], c[2] - .008, [(0, .007), (.006, .013), (.013, .006)], 5)
        elif espece == "rose":
            for i in range(5):
                petale(g, "rougevif", b, (.2 * u, .2 * v, -1), 1.26 * i, .036, .017, 1.0, .7, 0)
        elif espece == "sauge":
            for i in range(3):
                feuille(g, b, (.2 * u, .2 * v, -1), a + 2.1 * i, h * .17, h * .042, 1.0, ("vegetal", "ble", "vegetal")[i])


def tresse(g, x, f, z, n, k=0):
    """Une tresse d'ail pendue au point haut (`x`, `f`, `z`), ses `n` rangs de têtes et ses fanes."""
    g.fil("corde", (x, f, z), (x, f, z - .1 - .055 * n), .009, 5)
    for j in range(2 * n):
        a = j * 2.4 + k; c = (x + .042 * math.cos(a), f + .042 * math.sin(a), z - .16 - .055 * (j // 2) - .025 * (j % 2))
        g.t("ivoire", *c, [(-.032, .008), (-.02, .03), (0, .037), (.02, .024), (.042, .006)], 7)


def perche_aux_simples(g):
    """Une perche pendue aux solives par deux chaînes, chargée de grosses gerbes d'inégale longueur et d'une tresse d'ail."""
    z = 2.86; g.fus("bois", [(-1.12, .012, z - .008), (-.4, -.008, z + .008), (.35, .01, z), (1.12, -.012, z + .01)], [(.026, .026), (.031, .029), (.029, .03), (.024, .024)], 7)
    for x in (-.86, .86):
        g.tore("fer", "x", x, 0, z, .037, .007, (10, 4)); g.fil("fer", (x, 0, z + .035), (x, 0, 3.06), .008, 5)
    gerbes = (("sauge", .62, .13), ("lavande", .5, .115), ("rose", .44, .11), ("ble", .66, .12), ("achillee", .52, .125), ("ail", 0, 0), ("sauge", .7, .14), ("pavot", .5, .1), ("lavande", .58, .12), ("achillee", .44, .11))
    for k, (espece, h, r) in enumerate(gerbes):
        x, f = -1.0 + .222 * k, .05 * (-1) ** k; g.tore("corde", "x", x, 0, z - .002, .036, .007, (9, 3))
        if espece == "ail":
            tresse(g, x, 0, z - .03, 7, k)
        else:
            gerbe(g, x, f, z - .03, h, r, espece, k * 1.3)


def bouquets_au_clou(g):
    """Trois gerbes liées à une planchette de patères, contre le mur."""
    z, f = 2.12, -.13; g.b("bois", 0, f, z - .045, .92, .035, .09, .008)
    for k, (espece, h, r) in enumerate((("lavande", .5, .11), ("sauge", .66, .13), ("rose", .46, .11))):
        x = -.31 + .31 * k; g.fil("fer", (x, f, z), (x, f + .1, z + .012), .008, 5); g.fil("fer", (x, f + .1, z + .012), (x, f + .1, z + .04), .007, 5)
        gerbe(g, x, f + .1 + .025, z + .01, h, r, espece, k * 1.9)


def racines_pendues(g):
    """Des racines liées en paquets à un crochet du plafond d'une cave, tordues, leurs radicelles vers le sol."""
    haut = 2.42; g.fus("bois", [(-.55, 0, haut - .06), (.0, .01, haut - .05), (.55, 0, haut - .06)], [(.022, .022), (.026, .026), (.02, .02)], 6)
    for x in (-.4, .4):
        g.fil("fer", (x, 0, haut - .06), (x, 0, haut), .009, 5)
    def racine(p, d, l, r, rang, k):
        pts, q, u = [p], p, d
        for i in range(5):
            u = dirige([a + b for a, b in zip(u, (.34 * math.sin(2.1 * i + k), .34 * math.cos(1.7 * i + 1.3 * k), -.32))]); q = tuple(a + b * l / 5 for a, b in zip(q, u)); pts.append(q)
        g.fus("brun" if rang else ("brun", "bois", "clair")[int(k * 10) % 3], pts, [(r * (1 - .17 * i), r * (1 - .17 * i)) for i in range(6)], 5)
        if rang < 2:
            for i in range(1, 5):
                a = 2.4 * i + k; racine(pts[i], (math.cos(a), .5 * math.sin(a), -.9), l * (.44 if rang == 0 else .4), r * .42, rang + 1, k + 1.1 * i)
    for k in range(5):
        x = -.38 + .19 * k; g.tore("corde", "x", x, 0, haut - .055, .034, .008, (9, 3)); g.tore("corde", "z", x, 0, haut - .14, .034, .009, (9, 3))
        for j in range(2):
            a = 2.6 * k + 3.1 * j; racine((x + .02 * math.cos(a), .02 * math.sin(a), haut - .09), dirige((.2 * math.cos(a), .2 * math.sin(a), -1)), .46 + .1 * math.sin(3.1 * k + j), .021 + .006 * math.cos(2 * k + j), 0, a)


def rideau_d_arriere_boutique(g):
    """Un rideau rouge sur sa tringle, tiré à demi devant la porte."""
    g.fil("bois", (-.68, .02, 2.2), (.68, .02, 2.2), .018, 7)
    for s in (-1, 1):
        g.t("bois", s * .66 - .02, .02, 2.2, [(0, .03), (.02, .036), (.04, .02)], 9, "x"); g.b("bois", s * .6, -.045, 2.16, .05, .09, .08, .006)
    def rang(z, droite, large, creux):
        return [(droite - large * (1 - j / 48), .02 + creux * math.cos(j * .86 + .9 * math.sin(j * .31)) * (.75 + .25 * math.sin(j * .47)), z + (.012 * math.sin(j * .4) if z < .1 else 0)) for j in range(49)]
    g.nappe("rouge", [rang(*q) for q in ((2.24, .6, .63, .012), (2.17, .6, .63, .016), (1.7, .6, .6, .034), (1.25, .61, .4, .042), (1.06, .62, .24, .032), (.98, .62, .23, .03), (.8, .62, .33, .04), (.4, .61, .42, .046), (.04, .6, .45, .05))], (0, -.008, 0))
    g.tore("laiton", "z", .505, .02, 1.02, .125, .012, (16, 4)); g.fil("laiton", (.62, .0, 1.02), (.66, -.06, 1.04), .01, 5); g.b("bois", .66, -.075, .98, .06, .03, .12, .006)
    for k in range(9):
        g.tore("laiton", "x", -.03 + .63 * k / 8, .02, 2.2, .026, .0045, (10, 3))


def enseigne_au_mortier(g):
    """L'enseigne en relief : la potence de fer à volute, ses deux chaînes, le grand mortier de bois peint et son pilon."""
    g.b("fer", 0, .01, 0, .07, .02, 1.12, .004); clous(g, "fer", [(0, .02, z) for z in (.06, .5, 1.06)], .016); c, z, r = .62, .14, .25
    g.fil("fer", (0, .02, 1.0), (0, .95, 1.0), .017, 7); g.tube("fer", [(0, .02 + .4 * math.sin(k * math.pi / 20), .99 - .47 * math.cos(k * math.pi / 20)) for k in range(11)], .012, 6)
    volute = lambda y, z, r, s: [(0, y + s * r * (1 - k / 22) * math.sin(k * .42), z + r * .5 + (r * (1 - k / 22)) * -math.cos(k * .42)) for k in range(17)]
    g.tube("fer", volute(.915, .955, .075, 1), .012, 6); g.tube("fer", volute(.24, 1.045, .06, 1), .009, 5)
    for s in (-1, 1):
        a, b = (0, c + s * .26, 1.0), (0, c + s * (r + .02), z + .42)
        for k in range(8):
            g.tore("fer", "x" if k % 2 else "f", *[p + (q - p) * (k + .5) / 8 for p, q in zip(a, b)], .024, .0055, (8, 3))
        g.b("laiton", 0, b[1] - s * .012, z + .37, .05, .02, .07, .004)
    g.t("jade", 0, c, z, [(0, .15), (.03, .17), (.05, .165), (.075, .11), (.11, .12), (.17, .185), (.3, .236), (.36, r - .006)], 20); g.t("rouge", 0, c, z + .36, [(0, r), (.02, r + .016), (.05, r + .014), (.06, r - .002), (.0601, r - .04), (-.08, r - .07), (-.17, .1)], 20)
    for y, q, m in ((.035, .172, "or"), (.092, .117, "rouge"), (.345, .247, "or")):
        g.tore(m, "z", 0, c, z + y, q, .008, (20, 4))
    for k in range(9):
        a = TOUR * k / 9; q = .216; n = (math.cos(a), math.sin(a), -.35); p = (q * n[0], c + q * n[1], z + .238)
        fleur(g, ("marguerite", "coquelicot", "souci")[k % 3], tuple(o + .004 * m for o, m in zip(p, dirige(n))), n, 1.5)
        for s in (-1, 1):
            b = a + s * .2; feuille(g, (q * .99 * math.cos(b), c + q * .99 * math.sin(b), z + .22), (math.cos(b), math.sin(b), -.35), 1.57 + s * 1.1, .07, .017, .12)
    a, b = (0, c - .06, z + .3), (.12, c + .22, z + .68); m = lambda t: tuple(p + t * (q - p) for p, q in zip(a, b))
    g.fus("ocre", [m(0), m(.1), m(.45), m(.82), m(.9), m(1)], [(.05, .05), (.055, .055), (.026, .026), (.027, .027), (.046, .046), (.02, .02)], 10)


def guirlande_de_simples(g):
    """La guirlande au-dessus de la porte : une corde en feston, des bottes d'herbes et de fleurs qui tombent plus bas aux deux bouts."""
    l, z = 1.9, 1.02; q = lambda t: (l / 2 * t, .05, z - .07 * (1 - t * t))
    for s in (-1, 0, 1):
        g.t("fer", s * l / 2, 0, z + (.0 if s else -.07), [(0, .014), (.05, .01), (.055, .016)], 7, "f")
    for k in range(12):
        g.fil("corde", q(-1 + k / 6), q(-1 + (k + 1) / 6), .009, 5)
    for k in range(84):  # le feuillage lié à la corde
        a = k * 2.4; feuille(g, q(-1 + 2 * k / 83), (.5 * math.cos(k * 1.7), .9, .8 * math.sin(k * 2.9)), a, .11 + .03 * math.sin(k * 1.3), .026, .4)
    for k in range(13):
        t = -1 + k / 6; x, f, y = q(t); bas = .2 + .5 * abs(t) ** 2.2
        botte(g, x, f + .02 * (k % 2), y, bas, k % 2, k * 1.3)
        for j in range(7):
            a = j * 2.4 + k; d = .03 + .055 * math.sqrt(j / 7); c = (x + d * math.cos(a), f + .05 + .03 * abs(math.sin(a)), y - .1 - bas * (.45 + .5 * j / 7))
            fleur(g, ("souci", "rose", "marguerite", "coquelicot", "bleuet")[(k + j // 3) % 5], c, (.4 * math.cos(a), 1, -.4), 1.05)
    for s in (-1, 1):  # les baies aux bouts
        for j in range(16):
            a = j * 2.4; g.t("rougevif", s * l / 2 + .045 * math.cos(a), .06 + .03 * math.sin(a), z - .02 - .012 * j, [(-.014, .005), (0, .015), (.014, .005)], 6)


def jardiniere_de_simples(g):
    """Une caisse de planches où poussent lavande, soucis et marguerites, sur deux tasseaux."""
    for s in (-1, 1):
        g.b("bois", s * .42, 0, 0, .07, .3, .05); planches(g, "bois", -.58, .58, s * .15, .05, .36, 6, .022); g.b("bois", s * .575, 0, .05, .024, .28, .3); g.b("fer", s * .5, .164, .06, .03, .006, .28)
    g.b("noir", 0, 0, .05, 1.12, .27, .25)
    for k, e in enumerate(("lavande", "souci", "marguerite", "lavande", "bleuet")):
        bouquet(g, -.46 + .23 * k, .02 * (-1) ** k, .3, .26 + .04 * math.sin(k * 2.1), .105, e, 9)


def dames_jeannes(g):
    """Trois dames-jeannes d'élixir dans leur osier, et l'entonnoir de cuivre."""
    for x, f, k, m in ((-.36, -.02, 1.0, "vert"), (.08, -.06, .86, "ambre"), (.42, .02, .72, "vert")):
        g.t(m, x, f, .02, [(0, .16 * k), (.05 * k, .2 * k), (.26 * k, .21 * k), (.38 * k, .13 * k), (.44 * k, .045 * k), (.54 * k, .04 * k), (.55 * k, .052 * k)], 14); g.t("clair", x, f, .02 + .55 * k, [(0, .036 * k), (.05 * k, .042 * k)], 8)
        g.t("ble", x, f, 0, [(0, .2 * k), (.02, .215 * k), (.17 * k, .226 * k)], 16)
        for j in range(5):
            g.tore("ble", "z", x, f, (.03 + .036 * j) * k, .226 * k, .011, (16, 3))
        for j in range(8):
            a = TOUR * j / 8; g.fil("ble", (x + .226 * k * math.cos(a), f + .226 * k * math.sin(a), .17 * k), (x + .216 * k * math.cos(a), f + .216 * k * math.sin(a), .29 * k), .008, 4)
        g.tore("ble", "z", x, f, .29 * k, .22 * k, .009, (16, 3)); g.b("papier", x, f + .21 * k, .2 * k, .1 * k, .006, .07 * k, .001)
    g.t("cuivre", .1, .19, 0, [(0, .09), (.02, .092), (.09, .02), (.17, .014)], 12)


def table_a_remedes(g):
    """La paillasse de l'arrière-boutique : le réchaud et sa cornue, le ballon qui reçoit, le mortier de pierre, le pilulier et ses rangs, le couteau à racines."""
    g.table("bois", 0, 0, 1.56, .62, .84, .055, .085); plateau(g, "bois", 0, 0, .2, 1.4, .46, 3, .025); z = .84
    x = -.48; g.t("terre", x, -.02, z, [(0, .12), (.02, .13), (.13, .115), (.15, .125), (.1501, .095), (.09, .09)], 14); g.t("braises", x, -.02, z + .09, [(0, .088), (.02, .05)], 9)
    g.t("cuivre", x, -.02, z + .152, [(0, .06), (.03, .105), (.09, .125), (.15, .1), (.19, .05), (.23, .046)], 14); g.fus("cuivre", [(x, -.02, z + .37), (x + .06, -.02, z + .45), (x + .2, -.01, z + .42), (x + .37, 0, z + .24)], [(.046, .046), (.042, .042), (.024, .024), (.014, .014)], 9)
    g.t("verre", x + .4, 0, z, [(0, .04), (.02, .075), (.08, .085), (.14, .04), (.23, .022), (.24, .028)], 12); g.t("ambre", x + .4, 0, z + .006, [(0, .034), (.02, .066), (.05, .07)], 12)
    mortier(g, .18, -.08, z, .1, .14, "granit", "granit"); g.b("clair", .5, .1, z, .34, .22, .018, .004)
    for k in range(9):
        g.b("laiton", .38 + .03 * k, .1, z + .018, .006, .2, .006)
    for k in range(14):
        g.t("jade", .42 + .026 * (k % 7), .06 + .07 * (k // 7), z + .025, [(-.007, .004), (0, .009), (.007, .004)], 6)
    g.plaque("acier", [(.02, .2, z + .004), (.2, .17, z + .004), (.2, .2, z + .004), (.02, .222, z + .004)], (0, 0, 1), .004, .001); g.fil("bois", (.2, .186, z + .01), (.3, .17, z + .01), .013, 7)
    for k in range(4):
        g.fus("ocre", [(-.12 + .04 * k, .14, z + .014), (-.1 + .04 * k, .2, z + .016), (-.07 + .05 * k, .27, z + .01)], [(.014, .014), (.011, .011), (.004, .004)], 6)
    for k, (m, q) in enumerate((("vert", .2), ("ambre", .25), ("verre", .18), ("vert", .23))):
        bocal(g, m, .42 + .095 * k, -.2, z, .038, q)
    for x, m in ((-.5, 0), (-.18, 1), (.16, 2)):
        albarelle(g, x, 0, .225, .085, .28, m)
    panier(g, .5, 0, .225, .16, .2); botte(g, .5, .0, .62, .1, 1)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    noeuds = geometrie.par_materiau(D["MATERIAUX"][id_], "flamme")
    if id_ in D["TOURNANTS"]:
        noeuds["tourne"] = D["TOURNANTS"][id_]
    return geometrie.par_noeuds(D, id_, noeuds, batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
