"""La barque (fiche `barque-fluviale` de `src/data/vehicles.json`, #7142) : un seul nœud `coque`, sans skin ni armature,
d'après `donnees.py`. Son pont ouvert suit sa source unique (`ponts` de la fiche, `plan_de_jeu.py`) ; l'origine est le
centre du plan, z = 0 la flottaison. Ses rames sont celles de la fiche, sans pièce montée."""
import habillage
import navire as N
import plan_de_jeu
from maille import Maille, boite, lineaire, objet, poutre, tore, tour

BORDS = (1, -1)


def couple(D, s):
    """Le couple de la coque à l'abscisse `s` : (demi-largeur, z) du bouchain et de la lisse, z de la quille."""
    fond, z_fond, lisse, z_lisse, quille = (lineaire([(c[0], c[k]) for c in D["COUPLES"]], s) for k in range(1, 6))
    return fond, z_fond, lisse, z_lisse, quille


def muraille(D, s, t):
    """La face intérieure du bordé à l'abscisse `s`, de `t` = 0 au bouchain à 1 à la lisse : (demi-largeur, z)."""
    fond, z_fond, lisse, z_lisse, _ = couple(D, s)
    return fond + (lisse - fond) * (t + D["GALBE"] * t * (1 - t)), z_fond + (z_lisse - z_fond) * t


def demi_largeur(D, s, z):
    """La demi-largeur intérieure du bordé à l'abscisse `s` et à la hauteur `z`."""
    _, z_fond, _, z_lisse, _ = couple(D, s)
    return muraille(D, s, (z - z_fond) / (z_lisse - z_fond))[0]


def coque(maille, D):
    """Le fond, les clins, les plats-bords et leurs tolets, le tableau, son couronnement et l'étrave."""
    F, K, B, T, E = D["FOND"], D["CLINS"], D["PLAT_BORD"], D["TABLEAU"], D["ETRAVE"]
    stations = [c[0] for c in D["COUPLES"]]
    monte, part = F["retour"]
    fonds = []
    for s in stations:
        w, zb, _, _, quille = couple(D, s)
        bord = [(F["quille"] * w, quille), (part * w, min(quille + monte, zb - 0.01)), (w, zb)]
        fonds.append((-s, bord + [(-x, z) for x, z in reversed(bord)]))
    N.loft(maille, fonds, "bois")
    e = K["epaisseur"]
    for signe in BORDS:
        for rang, (bas, haut) in enumerate(K["virures"]):
            virure = []
            for s in stations:
                (xb, zb), (xh, zh) = muraille(D, s, bas), muraille(D, s, haut)
                recouvre = e if rang else 0.0
                virure.append((-s, [(signe * x, z) for x, z in ((xb + recouvre, zb), (xb + recouvre + e, zb), (xh + e, zh), (xh, zh))]))
            N.loft(maille, virure, "bois")
        lisses = []
        for s in stations:
            x, z = muraille(D, s, 1.0)
            a, b, z0, z1 = x - B["dedans"], x + B["dehors"], z - B["bas"], z + B["haut"]
            lisses.append((-s, [(signe * a, z0), (signe * b, z0), (signe * b, z1), (signe * a, z1)]))
        N.loft(maille, lisses, "bois")
        for s in D["TOLETS"]["s"]:
            x, z = muraille(D, s, 1.0)
            tour(maille, D["TOLETS"]["profil"], "z", (signe * (x + (B["dehors"] - B["dedans"]) / 2), -s, z + B["haut"]),
                 D["TOLETS"]["cotes"], "bois")
    (x, z), *montants = [muraille(D, T["s"][0], t) for t in T["hauteurs"]]
    bord = [(x, z - T["encastre"]), *((x + e, z) for x, z in montants)]
    contour = bord + [(-x, z) for x, z in reversed(bord)]
    N.loft(maille, [(-s, contour) for s in T["s"]], "bois")
    x, z = montants[-1]
    x -= B["dedans"]
    boite(maille, (-x, -T["s"][1] - B["dedans"], z - B["bas"]), (x, -D["COUPLES"][0][0], z + B["haut"]), "bois")
    (s0, s1), (z0, z1) = E["s"], E["z"]
    boite(maille, (-E["demi"], -s1, z0), (E["demi"], -s0, z1), "bois")


def amenagement(maille, D):
    """Les membrures, le plancher, les bancs, l'aviron et la glène."""
    M, P, A, G = D["MEMBRURES"], D["PLANCHER"], D["AVIRON"], D["GLENE"]
    large, epais = M["section"]
    demi, haut = M["varangue"]
    for s in M["s"]:
        x0, z0 = muraille(D, s, 0.0)
        x1, z1 = muraille(D, s, M["tete"])
        for signe in BORDS:
            poutre(maille, (signe * (x0 - epais / 2), -s, z0 - 0.01), (signe * (x1 - epais / 2), -s, z1), large, epais, (signe, 0, 0), "bois")
        boite(maille, (-x0, -s - demi, z0 - 0.01), (x0, -s + demi, haut), "bois")
    for x0, x1, avant in zip(P["x"], P["x"][1:], P["avant"]):
        boite(maille, (x0 + P["jeu"] / 2, -avant, P["z"][0]), (x1 - P["jeu"] / 2, -P["arriere"], P["z"][1]), "vieux")
    bas, dessus = D["BANCS"]["z"]
    for bouts in D["BANCS"]["s"]:
        N.loft(maille, [(-s, [(-demi_largeur(D, s, bas), bas), (demi_largeur(D, s, bas), bas),
                              (demi_largeur(D, s, dessus), dessus), (-demi_largeur(D, s, dessus), dessus)]) for s in bouts], "vieux")
    manche = [(-s, r) for s, r in reversed(A["manche"])]
    tour(maille, [(manche[0][0], 0), *manche, (manche[-1][0], 0)], "y", (A["x"], 0, A["z"]), A["cotes"], "bois")
    N.loft(maille, [(-s, [(A["x"] + i * w, A["z"] + j * h) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]) for s, w, h in A["pale"]], "bois")
    (x, s), (rayon, pans, cotes) = G["centre"], G["cordage"]
    for grand, z in G["tours"]:
        tore(maille, "z", (x, -s, z), grand, rayon, pans, cotes, "corde")


def construire(D, P):
    """Bâtit la barque sur son pont `P` (`plan_de_jeu.py`) ; rend les `cases` de son manifeste."""
    maille = Maille(list(habillage.materiaux(D["MATERIAUX"]).values()))
    coque(maille, D)
    amenagement(maille, D)
    objet("coque", maille, (0, 0, 0), D["ANGLE_LISSE"])
    return {"cases": N.emprises(D, P, N.Coque(D, P))}


def elements(D):
    """La barque."""
    P = plan_de_jeu.lire("barque-fluviale")
    yield {"glb": "barque-fluviale", "cles": [("vehicule", {"definition": "barque-fluviale"})], "materiaux": D["MATERIAUX"],
           "blasons": (), "construire": lambda: construire(D, P)}
