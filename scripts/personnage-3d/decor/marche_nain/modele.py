"""Le marché de Dawihafen (#7949) : un GLB par décor de `DECORS`, chaque matériau un nœud à son nom, chaque pièce une coque close
(`geometrie.par_noeuds`), par les gestes de `gestes.py`, la taille de `nain.py` et l'ancêtre de `logis_nain`."""
import math

import geometrie
from gestes import Gestes, plateau, planches
from logis_nain.modele import ancetre, frise, montant
from nain import BRASSEUR, CIME, CRANE, VIEILLE, bloc, chope, losange, rune

TOUR = 2 * math.pi
FER_DE_HACHE = ((.02, .07), (.1, .1), (.2, .19), (.235, .08), (.24, -.02), (.225, -.12), (.18, -.2), (.09, -.08), (.02, -.05))


def octogone(g, mat, z, r, h, arete=.03):
    """Un degré à huit pans, son arête haute abattue."""
    g.t(mat, 0, 0, z, [(0, r), (h - arete, r), (h, r - arete)], 8)


def ancetre_colossal(g):
    """L'ancêtre au cœur de la place : trois degrés à huit pans, son dé à losanges et à runes, l'aïeul et sa hache plantée devant lui."""
    r = 1.75
    for i, h in enumerate((.17, .17, .17)): octogone(g, "granit", .17 * i, r - .27 * i, h)
    for a in range(4):
        s, c = math.sin(TOUR * a / 4), math.cos(TOUR * a / 4)
        g.b("granit", .69 * s, .69 * c, .51, .5 if s else .4, .4 if s else .5, .95, .03)
    g.b("granit", 0, 0, .51, 1.5, 1.32, .95, .06); g.b("granit", 0, 0, 1.46, 1.74, 1.54, .1, .03); g.b("granit", 0, 0, 1.56, 1.56, 1.38, .1, .04); g.b("granit", 0, 0, .51, 1.66, 1.46, .12, .03)
    for x, forme in ((-.5, BRASSEUR), (0, VIEILLE), (.5, CIME)):
        g.b("granit", x, .66, .72, .42, .06, .62, .02); losange(g, "granit", x, .69, 1.03, .19, .27, .035, .025); rune(g, "or", x, .69, 1.03, .09, forme, .02)
    g.b("bronze", 0, -.02, 1.66, 1.36, 1.0, .18, .05)
    k = 2.35; ancetre(g, 0, -.08, 1.78, k, "bronze")
    # ses épaulières cerclées, le cimier de son casque et sa ceinture à boucle de clan
    for s in (-1, 1):
        for e, r in ((0, .2), (.035, .165), (.07, .125)):
            g.t("bronze", s * .34 * k, -.05, 1.78 + (.44 + e) * k, [(0, r * k), (.012 * k, (r + .012) * k), (.05 * k, (r - .03) * k), (.07 * k, .02 * k)], 22); g.tore("or", "z", s * .34 * k, -.05, 1.78 + (.45 + e) * k, (r + .012) * k, .006 * k, (26, 5))
    g.fus("or", [(0, -.08 + u * k, 1.78 + v * k) for u, v in ((.225, .9), (.17, 1.0), (.07, 1.05), (-.07, 1.05), (-.17, 1.0), (-.225, .9))], [(.018 * k, .03 * k)] + [(.02 * k, .055 * k)] * 4 + [(.018 * k, .03 * k)], 8)
    # la hache plantée : son manche cerclé, ses deux fers, les poings qui la tiennent
    f = .86; g.b("bronze", 0, f - .14, 1.66, .5, .3, .12, .04)
    g.fus("bronze", [(0, f, 1.7), (0, f, 2.3), (0, f, 2.95)], [(.06, .06), (.05, .05), (.055, .055)], 12)
    for z in (1.86, 2.06, 2.5): g.tore("or", "z", 0, f, z, .056, .014, (18, 6))
    for s in (-1, 1):
        g.plaque("bronze", [(s * u * 2.1, f - .05, 2.86 + v * 1.7) for u, v in FER_DE_HACHE][::s], (0, 1, 0), .1, .012)
        g.plaque("or", [(s * u * 2.1, f + .052, 2.86 + v * 1.7) for u, v in ((.05, .03), (.14, .07), (.14, -.05), (.05, -.02))][::s], (0, 1, 0), .012, .002)
        g.fus("bronze", [(s * .84, .2, 2.12), (s * .66, .56, 2.12), (s * .34, .8, 2.24), (s * .1, .86, 2.3 + .08 * s)], [(.22, .2), (.18, .17), (.13, .13), (.11, .11)], 12)
        g.tore("or", "x", s * .42, .77, 2.2, .15, .022, (20, 6))
        for k in range(4): g.fus("bronze", [(s * .1, f + .02, 2.23 + .055 * k + .08 * s), (0, f + .1, 2.23 + .055 * k + .08 * s), (-s * .07, f + .04, 2.23 + .055 * k + .08 * s)], [(.03, .03), (.034, .034), (.026, .026)], 7)
    g.t("or", 0, f, 2.95, [(0, .07), (.04, .085), (.09, .05), (.14, .006)], 8)


def echoppe(g, forme):
    """Une échoppe de pierre : son soubassement à losanges, son comptoir, quatre montants ferrés, ses pignons et son toit d'ardoise à deux pans."""
    for k in range(4): bloc(g, "granit", -1.2 + .8 * k, .62, 0, .8, .5, .3); bloc(g, "granit", -1.2 + .8 * k, .62, .3, .78, .44, .4); losange(g, "granit", -1.2 + .8 * k, .84, .5, .27, .14, .03, .022)
    for s in (-1, 1): bloc(g, "granit", s * 1.42, .1, 0, .34, .62, .7)
    g.b("granit", 0, .6, .7, 3.34, .64, .09, .02); plateau(g, "bois", 0, .56, .79, 3.2, .52, 3, .035)
    for x in (-1.5, 1.5):
        for f in (-.8, .62): montant(g, x, f, 2.1, .15)
    planches(g, "bois", -1.44, 1.44, -.8, .12, 2.02, 13, .03)
    for z in (.3, 1.2, 1.94): g.b("brun", 0, -.76, z, 2.9, .05, .1, .006)
    for f in (-.8, .62): g.b("brun", 0, f, 2.02, 3.3, .14, .14, .012)
    frise(g, "or", -1.45, 1.45, .69, 2.09, .035, 20, .012)
    # le toit : ses pannes, ses rangs d'ardoises qui se couvrent, son faîte de pierre
    haut, creux, bord = 2.92, -.09, 1.12
    for s in (-1, 1):
        x = s * 1.5
        g.plaque("brun", [(x, creux - .95, 2.16), (x, creux + .95, 2.16), (x, creux, haut - .1)], (s, 0, 0), .05, .006)
        for c in (-1, 1): g.fil("brun", (x + s * .07, creux + c * (bord + .02), 2.05), (x + s * .07, creux, haut - .02), .05, 4)
        n = (0, s * (haut - 2.06), bord); l = math.hypot(*n); n = tuple(v / l for v in n)
        for r in range(6):
            t0, t1 = r / 6, (r + 1.18) / 6; k = 11; dec = .5 * (r % 2)
            for i in range(-1, k + 1):
                a, b = max(-1.66, -1.66 + 3.32 * (i + dec) / k + .006), min(1.66, -1.66 + 3.32 * (i + 1 + dec) / k - .006)
                if b - a < .06: continue
                t = min(1.02, t1 + g.a.uniform(-.012, .012)); q = lambda x, t, e: (x, creux + s * bord * t + n[1] * e, haut - (haut - 2.06) * t + n[2] * e)
                g.plaque("ardoise", [q(a, t0, .01), q(b, t0, .01), q(b, t, .034), q(a, t, .034)][::s], n, .016, .002)
    g.b("granit", 0, creux, haut - .02, 3.4, .2, .09, .03)
    # l'enseigne : un losange de pierre dressé au milieu de l'égout, sa rune dorée
    g.plaque("granit", [(.3, .9, 2.3), (0, .9, 2.62), (-.3, .9, 2.3), (0, .9, 1.98)], (0, 1, 0), .07, .01); losange(g, "or", 0, .97, 2.3, .25, .27, .03, .014); rune(g, "or", 0, .97, 2.3, .12, forme, .014)


def pendu(g, x, z, f=-.72):
    g.tube("fer", [(x, f, z), (x, f + .07, z - .01), (x, f + .08, z + .03)], .008, 5)


def hache(g, x, z, k=1.):
    """Une hache pendue tête en haut au fond de l'échoppe."""
    f = -.68; g.fus("brun", [(x, f, z - .62 * k), (x, f, z)], [(.016, .016), (.018, .018)], 8); g.b("fer", x, f, z - .1, .05, .045, .13, .005)
    for s in (-1, 1): g.plaque("acier", [(x + s * u * k, f - .01, z - .035 + v * k) for u, v in FER_DE_HACHE][::s], (0, 1, 0), .02, .005)
    pendu(g, x, z - .02)


def casque(g, x, f, z, k=1.):
    g.t("acier", x, f, z, [(0, .125 * k), (.09 * k, .13 * k), (.17 * k, .09 * k), (.21 * k, .02 * k), (.24 * k, .012 * k)], 18); g.tore("or", "z", x, f, z + .03 * k, .13 * k, .012 * k, (22, 5)); g.b("or", x, f + .125 * k, z - .06 * k, .03 * k, .016, .14 * k, .003)
    for s in (-1, 1): g.fus("laiton", [(x + s * .12 * k, f, z + .1 * k), (x + s * .19 * k, f, z + .15 * k), (x + s * .2 * k, f, z + .25 * k)], [(.025 * k,) * 2, (.02 * k,) * 2, (.004,) * 2], 8)


def echoppe_du_forgeron_nain(g):
    """Le forgeron : ses haches au fond, ses boucliers, ses casques et ses marteaux sur le comptoir."""
    echoppe(g, BRASSEUR)
    for x in (-1.05, -.35, .35): hache(g, x, 1.72)
    for x in (.95,):
        g.t("rouge", x, -.7, 1.5, [(0, .3), (.03, .28), (.05, .2)], 26, "f"); g.tore("fer", "f", x, -.69, 1.5, .3, .02, (34, 6)); g.t("or", x, -.66, 1.5, [(0, .1), (.04, .08), (.07, .03)], 16, "f")
        for k in range(8): g.t("or", x + .22 * math.cos(TOUR * k / 8), -.665, 1.5 + .22 * math.sin(TOUR * k / 8), [(0, .018), (.014, .008)], 7, "f")
    z = .826
    for x, k in ((-1.2, 1.), (-.82, .92), (-.44, 1.05)): casque(g, x, .5, z, k)
    for i, x in enumerate((.0, .2, .4)):
        g.fil("brun", (x, .36, z + .02), (x + .03, .74, z + .02), .015, 7); g.b("acier", x, .4, z, .15, .07, .07, .01)
    g.b("fer", .85, .55, z, .2, .16, .05, .01); g.b("fer", .85, .55, z + .05, .1, .1, .07, .008); g.b("acier", .85, .55, z + .12, .34, .13, .07, .014); g.t("acier", 1.02, .55, z + .158, [(0, .045), (.08, .03), (.16, .006)], 12, "x")
    for k in range(6): g.b("laiton", 1.3 + .05 * (k % 2), .42 + .06 * k, z, .12, .045, .03, .006)
    # derrière : la caisse ferrée et l'enclume sur son billot
    g.t("brun", -.7, -.2, 0, [(0, .24), (.02, .25), (.42, .23), (.44, .22)], 14); g.tore("fer", "z", -.7, -.2, .34, .235, .014, (22, 5)); g.b("fer", -.7, -.2, .44, .22, .18, .1, .015); g.b("acier", -.7, -.2, .54, .5, .17, .11, .02); g.t("acier", -.45, -.2, .6, [(0, .06), (.1, .04), (.22, .008)], 12, "x")
    g.coffre(.6, -.3, 0, .8, .5, .5)


def echoppe_du_brasseur_nain(g):
    """Le brasseur : ses fûts en chantier derrière lui, le foudre au robinet sur le comptoir, les chopes et les cruches."""
    echoppe(g, VIEILLE); z = .826
    for x in (-1.0, -.34, .32, .98):
        for h, r in ((.34, .29), (.94, .27)):
            pr = [(-.3, r * .84), (-.15, r * .97), (0, r), (.15, r * .97), (.3, r * .84)]; g.t("bois", x, -.4, h, pr, 18, "f")
            for t in (-.27, -.13, .13, .27): g.tore("laiton" if h > .5 else "fer", "f", x, -.4 + t, h, r * (.99 if abs(t) < .2 else .88), .013, (24, 5))
            g.t("or", x, -.1, h, [(0, .05), (.012, .045), (.02, .02)], 12, "f")
        for s in (-1, 1): g.plaque("brun", [(x + s * .3, -.62, 0), (x + s * .1, -.62, 0), (x + s * .24, -.62, .2)][::s], (0, 1, 0), .5, .006)
    # le fût en perce
    for s in (-1, 1): g.b("brun", s * .2 - .9, .52, z, .07, .34, .09, .008)
    g.t("bois", -.9, .52, z + .3, [(-.26, .2), (-.13, .235), (0, .245), (.13, .235), (.26, .2)], 20, "x")
    for t in (-.22, -.1, .1, .22): g.tore("fer", "x", -.9 + t, .52, z + .3, .235 if abs(t) < .15 else .212, .012, (24, 5))
    g.fil("laiton", (-.9, .74, z + .16), (-.9, .86, z + .15), .016, 8); g.fil("laiton", (-.9, .83, z + .15), (-.9, .83, z + .23), .01, 6); g.b("laiton", -.9, .83, z + .225, .08, .015, .02, .003)
    for i in range(8): chope(g, -.35 + .155 * (i % 4), .44 + .2 * (i // 4), z, 1.25, "argent" if i % 3 else "laiton")
    for x, k in ((.55, 1.), (.82, 1.15)):
        g.t("granit", x, .5, z, [(0, .07 * k), (.03, .1 * k), (.12, .11 * k), (.2 * k, .06 * k), (.26 * k, .05 * k), (.28 * k, .065 * k)], 16); g.tube("granit", [(x + .05 * k, .5, z + .25 * k), (x + .15 * k, .5, z + .22 * k), (x + .14 * k, .5, z + .1 * k), (x + .1 * k, .5, z + .08 * k)], .014, 6)
    g.b("bois", 1.22, .55, z, .42, .34, .04, .006)
    for i in range(6): g.t("rouge" if i % 4 == 0 else "laiton", 1.09 + .13 * (i % 3), .48 + .14 * (i // 3), z + .04, [(0, .045), (.03, .052), (.05, .02)], 12)
    for x in (-1.2, -.6, 0, .6, 1.2): chope(g, x, .62, 1.9, 1.1, "laiton"); g.fil("fer", (x, .62, 2.03), (x, .62, 2.0), .006, 4)


def echoppe_du_lapidaire_nain(g):
    """Le lapidaire : ses pierres taillées dans leurs écrins, sa balance, ses lampes de mineur et ses têtes d'ancêtres."""
    echoppe(g, CIME); z = .826
    for i, x in enumerate((-1.15, -.6, -.05)):
        g.b("brun", x, .54, z, .46, .38, .06, .008); g.b(("nuit", "rouge", "nuit")[i], x, .54, z + .055, .4, .32, .012, .004)
        for u in range(3):
            for v in range(2):
                m = ("ambre", "vert", "rouge" if i != 1 else "vert")[(u + v + i) % 3]; g.t(m, x - .12 + .12 * u, .47 + .14 * v, z + .067, [(0, .012), (.018, .036), (.03, .03), (.034, .018)], 8)
    # la balance
    g.t("laiton", .55, .5, z, [(0, .09), (.02, .085), (.03, .02), (.4, .014), (.42, .024), (.45, .006)], 14); g.fil("laiton", (.33, .5, z + .38), (.77, .5, z + .4), .009, 6)
    for s in (-1, 1):
        x = .55 + s * .22; h = z + .39 + s * .01
        for k in range(3): g.fil("laiton", (x, .5, h), (x + .07 * math.cos(TOUR * k / 3), .5 + .07 * math.sin(TOUR * k / 3), h - .24), .003, 4)
        g.t("laiton", x, .5, h - .26, [(0, .03), (.01, .065), (.024, .08), (.026, .072)], 16)
    for x, k in ((1.0, .2), (1.32, .26)): ancetre(g, x, .52, z, k * 1.5)
    # au fond : les coffrets, les géodes et les lampes pendues
    for h in (.62, 1.3): g.b("brun", 0, -.6, h, 2.86, .32, .045, .006)
    for i, x in enumerate((-1.2, -.72, -.24, .24, .72, 1.2)):
        if i % 2: g.b("bois", x, -.6, 1.345, .3, .22, .15, .01); g.b("or", x, -.485, 1.41, .05, .012, .06, .003)
        else: g.t("granit", x, -.6, 1.345, [(0, .1), (.06, .15), (.16, .13), (.24, .06)], 9); g.t("ambre" if i % 4 else "vert", x, -.5, 1.45, [(0, .085), (.03, .07), (.035, .03)], 9, "f")
        g.b("bois", x, -.6, .665, .38, .24, .2, .01); rune(g, "or", x, -.478, .765, .055, (CRANE, CIME, VIEILLE)[i % 3], .008)
    for x in (-1.1, 0, 1.1):
        g.fil("fer", (x, .3, 2.05), (x, .3, 1.94), .007, 5); g.t("laiton", x, .3, 1.66, [(0, .075), (.02, .08), (.03, .06)], 12); g.t("ambre", x, .3, 1.69, [(0, .055), (.1, .062), (.17, .05)], 12); g.t("laiton", x, .3, 1.86, [(0, .065), (.03, .07), (.07, .02), (.09, .012)], 12); g.flamme(x, .3, 1.72, .07)
        for k in range(4): a = TOUR * (k + .5) / 4; g.fil("laiton", (x + .068 * math.cos(a), .3 + .068 * math.sin(a), 1.68), (x + .062 * math.cos(a), .3 + .062 * math.sin(a), 1.87), .006, 5)


def construire(D, id_):
    def batir(D, G, pieces, a):
        globals()[id_.replace("-", "_")](Gestes(D, pieces, a))
    return geometrie.par_noeuds(D, id_, geometrie.par_materiau(D["MATERIAUX"][id_], "flamme"), batir)


def elements(D):
    return geometrie.elements(D, D["DECORS"], construire)
