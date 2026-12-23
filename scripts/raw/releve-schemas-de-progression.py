# RELEVÉ des marqueurs du SCHÉMA DE PROGRESSION (#905, #5362) : ce que le PDF d'un livre IMPRIME comme
# marques de niveau de Carrière (LDB 07 l.41), par le lecteur géométrique `scripts/raw/lib/pdf_geometrie.py`.
# Il n'écrit aucune donnée : il rend, par livre,
#   - `bandes` : chaque rangée de valeurs d'un schéma (page PDF, folio imprimé, titre imprimé au-dessus,
#     `colonnes` = les 10 en-têtes `CC…Soc`, valeur = marqueur imprimé : `"h"`/`"H"` tel que le glyphe
#     `crossbatstfb` l'imprime, `"h"` pour l'icône vectorielle du Niveau 1, niveau 2/3/4/5, ou `null`) ;
#   - `titresDeNiveau` : chaque ligne de titre précédée d'une icône de niveau (1 à 5) ou d'un `h` (1),
#     avec `glyphe` = le `h`/`H` du Niveau 1 (`null` aux autres) ;
#   - `prose` : chaque icône de niveau et chaque `h`/`H` hors aplat, hors titre et hors bande, avec les
#     mots imprimés juste avant et juste après, sur toute page qui porte une bande ou une icône classée,
#     et `glyphe` comme aux titres ;
#   - `echecs` : toute lecture refusée, nommée (page, folio, y, motif, candidats) — jamais un saut ;
#     dont tout titre de niveau hors du CYCLE : une bande ramène l'attendu à son premier niveau (1, ou 3 :
#     `COMPOSITIONS`) et le borne à son dernier, une phrase de `RECHANGE` ouvre le cycle du seul niveau
#     qu'elle dit et le titre qui la suit ramène l'attendu à 1, sinon l'attendu est le successeur du titre précédent
#     (`scripts/raw/lib/titres-de-niveau.mjs#rupturesDeCycle`, la même règle au `.md`).
#
# Technique de lecture (mesurée, pas devinée) :
#   - le folio IMPRIMÉ se lit SUR la page (`printed_folio`, dans la police que la liste de découpe du livre
#     déclare, `policeFolio`, sinon `POLICE_FOLIO`) : jamais un offset folio<->page PDF, qui n'est pas constant ;
#   - le titre de Carrière est la ligne en `CaslonAntique` >= 17 pt la plus proche au-dessus de la bande ;
#   - niveau 1 = glyphe de la police `crossbatstfb`, ou forme vectorielle hors aplat ; une icône de titre peut
#     aussi être le caractère d'une police d'icônes (`ICONES_DE_POLICE`) ; niveaux 2 à 5 =
#     `LTRect` PLEINS classés par la forme vectorielle pleine qu'ils contiennent (`FORMES`) et, second témoin,
#     par leur fond (`SWATCHES`) quand sa teinte est connue ; hors aplat (titres, prose), la forme seule classe ;
#   - les 10 colonnes sont AUTO-CALIBRÉES sur la ligne d'en-tête trouvée au-dessus de chaque bande ;
#   - un aplat est imprimé si le RENDU COMPOSITÉ de la page (MuPDF) montre sa teinte sur son cadre
#     (`pdf_geometrie.rendu_composite`) : ce qu'un objet peint après lui recouvre ne l'est pas, quel que soit cet objet ;
#     une bande dont aucun aplat n'est imprimé n'imprime ni ses icônes ni ses `h` (`muets`).
#
# OUTILLAGE MESURÉ : pdfminer.six 20251107, PyMuPDF 1.27.2.
#
# Usage :
#   python scripts/raw/releve-schemas-de-progression.py <id>... [--pages <a-b>] [--sortie <fichier.json>]
# Sortie standard par défaut ; exit 1 si un échec est nommé (le relevé est rendu quand même).
import argparse
import io
import json
import os
import re
import sys

from pdfminer.layout import LTChar

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, "lib"))
from pdf_geometrie import POLICE_FOLIO, dans_la_page, lire_pages, pdfs_de, police_de, printed_folio, rendu_composite  # noqa: E402

# Ordre des colonnes du schéma imprimé == ordre de `CHAR_KEYS` (`src/engine/types.ts:41`).
COLS = ["CC", "CT", "F", "E", "I", "Ag", "Dex", "Int", "FM", "Soc"]

# En-têtes imprimés de la ligne des 10 colonnes, en CAPITALES et sans blanc, dans l'ordre de `COLS`.
EN_TETES = ("CCCTFEIAGDEXINTFMSOC", "WSBSSTIAGDEXINTWPFEL", "WSBSSTIAGIDEXINTWPFEL")


def police_folio_de(book_id):
    """Police du folio imprimé d'un livre : `policeFolio` de sa liste de découpe, sinon `POLICE_FOLIO`."""
    [chemin] = pdfs_de(["--decoupe", book_id])  # la CLI de la couture rend aussi le chemin de cette liste
    if not os.path.exists(chemin):
        return POLICE_FOLIO
    with io.open(chemin, "r", encoding="utf-8") as f:
        return json.load(f).get("policeFolio", POLICE_FOLIO)


# Nuanciers MESURÉS des marques de niveau, par livre — un `LTRect` est une marque s'il tombe à moins
# de `SWATCH_MAX` d'un de ces échantillons. Deux familles cohabitent : les livres qui impriment les
# marques en GRIS (LDB/VDM/ADE/Middenheim) et ceux qui les impriment en COULEUR (Aux Armes).
# Le seuil serré est ce qui écarte les fonds de rangée des tableaux (gris 0.917 LDB, page 121, 0.928 MDG,
# page 63) : une borne large les prenait pour de l'argent. Un fond gris du même ordre qui porte une icône
# (0.938, guide des Hauts Elfes folio 64, niveau 2) reste donc hors du nuancier : sa forme seule le classe.
SWATCHES = [
    (2, (0.357, 0.357, 0.357), "cuivre gris (LDB folio 76, VDM folio 38)"),
    (2, (0.346, 0.346, 0.346), "cuivre gris (ADE I folio 88)"),
    (2, (0.765, 0.515, 0.346), "cuivre couleur (Aux Armes folio 10)"),
    (3, (0.815, 0.815, 0.815), "argent gris (LDB folio 76)"),
    (3, (0.793, 0.793, 0.793), "argent gris (ADE I folio 88)"),
    (2, (0.452, 0.59, 0.283), "vert (CRB folio 45)"),
    (3, (0.779, 0.785, 0.793), "argent couleur (Aux Armes folio 10, CRB folio 45)"),
    (4, (0.0, 0.0, 0.0), "or noir (LDB folio 76)"),
    (4, (1.0, 0.889, 0.0), "or couleur (Aux Armes folio 10)"),
    (4, (0.964, 0.84, 0.216), "or (CRB folio 45)"),
    (2, (0.0, 0.681, 0.938), "bleu (guide des Hauts Elfes folio 90)"),
    (4, (1.0, 0.949, 0.0), "jaune (guide des Hauts Elfes folio 90)"),
    (5, (0.254, 0.679, 0.286), "vert (guide des Hauts Elfes folio 90)"),
]
SWATCH_MAX = 0.06

# Icônes de niveau MESURÉES (LDB folio 53, Aux Armes folio 11 ; guide des Hauts Elfes folios 64 à 108) :
# `LTCurve` pleine et noire, signée par son nombre de points, sa taille (pt) et la plus petite échelle où
# elle s'imprime, à proportions constantes : la seconde famille, à cinq niveaux, change de taille d'une page
# à l'autre et entre la bande et les titres. Le niveau 3 de la première porte en plus trois petits
# rectangles (< 3 pt),
# que la fenêtre `FORME_MIN`-`FORME_MAX` écarte. `FORME_ECART` couvre la variante 7,5×9,4 du niveau 3
# (CRB folios 43 et 191).
FORMES = [
    (2, 57, (9.1, 8.4), 1),
    (3, 29, (7.5, 8.9), 1),
    (4, 9, (8.6, 8.5), 1),
    (1, 40, (6.5, 9.0), 0.8),
    (2, 54, (9.7, 9.8), 0.8),
    (3, 46, (6.4, 10.2), 0.8),
    (4, 61, (9.4, 10.7), 0.8),
    (5, 78, (11.0, 10.2), 0.8),
]
FORME_ECART = 0.6
FORME_MIN, FORME_MAX = 6, 12
NOIR_MAX = 0.05
# Une forme à la signature d'une icône reste une icône imprimée en noir enrichi (0,126, Salzenmund folio 141).
NOIR_ICONE_MAX = 0.15
# Polices dont les CARACTÈRES sont les icônes de niveau, et le niveau de chacun : la légende de fabrication du
# guide des Hauts Elfes, hors du bord du folio 90, dit lequel (« number 1. » à « number 5 »).
ICONES_DE_POLICE = {"HighElf-SC700": {"E": 1, "A": 2, "C": 3, "D": 4, "B": 5}}

# Les marqueurs que porte une bande, par niveau croissant : quatre niveaux (LDB 07 l.41), cinq (guide des
# Hauts Elfes folio 90), ou une Carrière ouverte au niveau 3 (folio 100). La même règle au `.md` :
# `scripts/raw/lib/schema-de-progression.mjs#COMPOSITIONS`.
COMPOSITIONS = [
    [1, 1, 1, 2, 3, 4],
    [1, 1, 1, 2, 3, 4, 5],
    [3, 3, 3, 3, 3, 4, 5],
]

# La phrase qui annonce un niveau de rechange et dit lequel (guide des Nains folios 56 à 61). La même règle au
# `.md` : `scripts/raw/lib/titres-de-niveau.mjs#RECHANGE`.
RECHANGE = re.compile(r"\breplaces?\s+the\s+([1-5])(?:st|nd|rd|th)\s+level\b")

# Écart horizontal (pt) qui clôt la ligne de titre à droite de son icône ; un changement de police la clôt
# aussi (CRB folio 43 : le numéro d'appel `6` à 7,2 pt de « Brass 5 »).
TITRE_FIN = 20
# Gouttière entre colonnes : largeur minimale (pt) et demi-hauteur (pt) de la fenêtre où elle se mesure.
GOUTTIERE_MIN = 3
GOUTTIERE_HAUTEUR = 30


def _rgb(nsc):
    v = [float(nsc)] if isinstance(nsc, (int, float)) else [float(x) for x in nsc]
    return tuple(v) if len(v) == 3 else (v[0], v[0], v[0])


def teinte(nsc):
    r, g, b = _rgb(nsc)
    return [round(r, 3), round(g, 3), round(b, 3)]


def mark_level(nsc):
    """Niveau (2 à 5) d'un aplat, par sa couleur de remplissage ; None si sa teinte n'est pas au nuancier."""
    r, g, b = _rgb(nsc)
    best, level = SWATCH_MAX, None
    for lv, (sr, sg, sb), _ in SWATCHES:
        d = ((r - sr) ** 2 + (g - sg) ** 2 + (b - sb) ** 2) ** 0.5
        if d < best:
            best, level = d, lv
    return level


def est_forme(o):
    """Une forme vectorielle candidate au marqueur : pleine, noire, dans la fenêtre de taille des icônes ou
    à la signature de l'une d'elles (5,6 pt de large au plus petit, guide des Hauts Elfes folio 90)."""
    return (
        o.fill
        and o.non_stroking_color is not None
        and (
            (max(_rgb(o.non_stroking_color)) < NOIR_MAX and FORME_MIN < o.width < FORME_MAX and FORME_MIN < o.height < FORME_MAX)
            or (max(_rgb(o.non_stroking_color)) < NOIR_ICONE_MAX and forme_level(o) is not None)
        )
    )


def signature(o):
    if isinstance(o, LTChar):
        return f"« {o.get_text()} » {police_de(o)}"
    return f"{len(o.pts or [])} points {o.width:.1f}x{o.height:.1f}"


def forme_level(o):
    """Niveau (1 à 5) d'une forme candidate, par sa signature, ou d'un caractère de `ICONES_DE_POLICE` ; None
    si elle n'en a aucun."""
    if isinstance(o, LTChar):
        return ICONES_DE_POLICE[police_de(o)].get(o.get_text())
    n = len(o.pts or [])
    for lv, pts, (w, h), echelle_min in FORMES:
        k = min(1, max(echelle_min, o.width / w))
        if n == pts and abs(o.width - k * w) <= FORME_ECART and abs(o.height - k * h) <= FORME_ECART:
            return lv
    return None


def contient(r, o):
    cx, cy = (o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2
    return r.x0 <= cx <= r.x1 and r.y0 <= cy <= r.y1


def column_centers(chars, ymax):
    """Centres des 10 colonnes, depuis la ligne d'en-tête la plus proche au-dessus de `ymax`."""
    lines = {}
    for c in chars:
        if c.y0 <= ymax or c.y0 > ymax + 40:
            continue
        lines.setdefault(round(c.y0, 0), []).append(c)
    for y in sorted(lines):
        cs = [c for c in sorted(lines[y], key=lambda c: c.x0) if c.get_text().strip()]
        s = "".join(c.get_text() for c in cs).upper()
        # Comparaison en CAPITALES : Aux Armes compose l'en-tête en petites capitales, dont la couche
        # texte rend « ccctFeiagDexintFMSoc » (mesuré folio 78) — la casse n'y est pas une information.
        # L'en-tête se CHERCHE dans la ligne : une colonne de texte voisine peut la partager (CRB folios
        # 46 et 94, le texte de la colonne de gauche à 14 pt de « WS »).
        debut = min((i for i in (s.find(e) for e in EN_TETES) if i >= 0), default=-1)
        if debut < 0:
            continue
        cs = cs[debut:]
        groups, cur = [], [cs[0]]
        for a, b in zip(cs, cs[1:]):
            if b.x0 - a.x1 > 2.0:
                groups.append(cur)
                cur = []
            cur.append(b)
        groups.append(cur)
        groups = [g for g in groups if "".join(x.get_text() for x in g).strip()]
        if len(groups) >= 10:
            groups = groups[:10]
            return [(g[0].x0 + g[-1].x1) / 2 for g in groups]
    return None


TITLE_MIN_SIZE = 12
TITLE_HEAD_SIZE = 17


def page_titles(chars):
    """Titres imprimés de la page : (y0, texte), du plus haut au plus bas.

    Deux compositions cohabitent dans le corpus FR : capitales pleines en `CaslonAntique-Bold` 19 pt
    (LDB « TUEUR », Aux Armes « ARCHER », MDG « ARTILLEUR DE NAVIRE ») et petites capitales
    `CaslonAntique-Bold-SC700` où l'initiale 18 pt et la suite 12,6 pt sont deux runs distincts
    (VDM « Hiérophante », ADE I « Chevaucheur de blaireau », Middenheim « Frère Loup »). D'où le
    regroupement par bande de y (tolérance 3 pt) avec tri des glyphes par x : la seconde compose
    « frèreloup », que le rapprochement de la garde normalise (casse/accents/espaces).

    Deux mesures écartent le bruit : le plancher `TITLE_MIN_SIZE` (la légende « SCHÉMA DE PROGRESSION
    DU CHANSONNIER » à 10 pt partage la bande de y du titre 19 pt, MDG folio 66 ; idem une italique
    de citation, ADE II folio 36) et la reprise des lignes de CONTINUATION (Aux Armes folio 32 compose
    « CHEVALIER DU » / « LOUP BLANC » sur deux lignes de même corps, 18 pt d'écart).
    """
    lines = {}
    for c in chars:
        fn = police_de(c)
        if not fn.startswith("CaslonAntique") or c.size < TITLE_MIN_SIZE:
            continue
        for y in lines:
            if abs(y - c.y0) <= 3.0:
                lines[y].append(c)
                break
        else:
            lines[c.y0] = [c]
    rows = []
    for y, cs in lines.items():
        if max(c.size for c in cs) < TITLE_HEAD_SIZE:
            continue
        s = "".join(x.get_text() for x in sorted(cs, key=lambda c: c.x0)).strip()
        if s:
            rows.append((y, " ".join(s.split()), max(c.size for c in cs)))
    rows.sort(key=lambda t: -t[0])
    out = []
    for y, s, size in rows:
        if out and abs(out[-1][2] - size) <= 1 and 0 < out[-1][0] - y <= 25:
            out[-1] = (out[-1][0], f"{out[-1][1]} {s}", out[-1][2])
        else:
            out.append((y, s, size))
    return [(y, s) for y, s, _ in out]


def cluster_bands(rects):
    """Regroupe les aplats en BANDES par y (tolérance 2 pt — l'arrondi seul coupait 389,49/389,51).

    Une bande de schéma porte au moins deux marques (niveaux 2 à 5) : un aplat SEUL sur sa
    ligne n'est pas un schéma, c'est une puce (mesuré : 21 carrés noirs 17×17 en colonne sur la page
    de crédits de Middenheim). Ce filtre porte sur la GÉOMÉTRIE, pas sur le contenu : une bande à deux
    marques ou plus reste candidate, et son absence d'en-tête reste une ANOMALIE, jamais un saut.
    """
    bands = []
    for r in sorted(rects, key=lambda r: -r.y0):
        for b in bands:
            if abs(b[0] - r.y0) <= 2.0:
                b[1].append(r)
                break
        else:
            bands.append((r.y0, [r]))
    return [b for b in bands if len(b[1]) >= 2]


def colonne(page, o):
    """(rang, x min, x max) de la colonne de mise en page de `o` : rang 0 à gauche de la gouttière, 1 à droite.

    La gouttière se MESURE autour de l'objet (± `GOUTTIERE_HAUTEUR` pt) : la plus large bande verticale
    d'au moins `GOUTTIERE_MIN` pt qu'aucun glyphe de corps (< `TITLE_MIN_SIZE` pt) ne couvre, dans le tiers
    central de la page, la plus proche du milieu. Le milieu de page n'est pas une gouttière (LDB folio 47 : la
    colonne de droite commence à 282 pt, sur une page de 595 pt). Sans gouttière, la page est une colonne.
    """
    pas = 0.5
    a, b = page.largeur / 3, 2 * page.largeur / 3
    couvert = [False] * int((b - a) / pas)
    for c in page.chars:
        if c.size >= TITLE_MIN_SIZE or not c.get_text().strip():
            continue
        if c.y1 < o.y0 - GOUTTIERE_HAUTEUR or c.y0 > o.y1 + GOUTTIERE_HAUTEUR:
            continue
        for i in range(max(0, int((c.x0 - a) / pas)), min(len(couvert), int((c.x1 - a) / pas) + 1)):
            couvert[i] = True
    vides, debut = [], None
    for i, v in enumerate(couvert + [True]):
        if not v and debut is None:
            debut = i
        elif v and debut is not None:
            if (i - debut) * pas >= GOUTTIERE_MIN:
                vides.append(a + (debut + i) / 2 * pas)
            debut = None
    if not vides:
        return 0, float("-inf"), float("inf")
    milieu = min(vides, key=lambda x: abs(x - page.largeur / 2))
    return (0, float("-inf"), milieu) if (o.x0 + o.x1) / 2 < milieu else (1, milieu, float("inf"))


def lignes_de_colonne(page, lo, hi):
    """Lignes de texte de la colonne [lo, hi[ : [(y0, y1, [chars triés par x])], de haut en bas.

    Les glyphes `crossbatstfb` et ceux de `ICONES_DE_POLICE` sont exclus (des marqueurs, pas des mots). Un
    blanc rejoint la ligne de son ordonnée sans en ouvrir une (CRB folio 43 : une rangée de blancs entre deux lignes y formait une
    fausse ligne). Un glyphe hors de la page n'est pas imprimé (guide des Hauts Elfes folio 90 : une note de
    fabrication, à gauche du bord, recouvrait l'icône d'un titre).
    """
    lignes, blancs = [], []
    for c in sorted(page.chars, key=lambda c: -c.y0):
        if "crossbat" in (c.fontname or "").lower() or police_de(c) in ICONES_DE_POLICE or not lo <= (c.x0 + c.x1) / 2 < hi:
            continue
        if not dans_la_page(c, page.largeur, page.hauteur):
            continue
        if not c.get_text().strip():
            blancs.append(c)
        elif lignes and abs(lignes[-1][0] - c.y0) <= 2.0:
            lignes[-1][1].append(c)
        else:
            lignes.append((c.y0, [c]))
    for c in blancs:
        ligne = next((cs for y, cs in lignes if abs(y - c.y0) <= 2.0), None)
        if ligne is not None:
            ligne.append(c)
    return [
        (min(c.y0 for c in cs if c.get_text().strip()), max(c.y1 for c in cs if c.get_text().strip()), sorted(cs, key=lambda c: c.x0))
        for _, cs in lignes
    ]


def texte(cs):
    """Texte d'une suite de glyphes triés par x, un blanc là où l'écart dépasse le quart du corps."""
    out = ""
    for a, b in zip([None] + cs, cs):
        if a is not None and b.x0 - a.x1 > 0.25 * b.size:
            out += " "
        out += b.get_text()
    return out


def situer(page, o):
    """(lignes de sa colonne, index de sa ligne, glyphes à gauche, glyphes à droite) de la marque `o`.

    La ligne est celle dont l'étendue verticale recouvre le plus celle de la marque (une icône est
    imprimée plus haut que le corps : LDB folio 47, recouvrement 3,7 pt contre 2,1 pt avec la ligne du dessus).
    """
    _, lo, hi = colonne(page, o)
    col = lignes_de_colonne(page, lo, hi)
    best, idx = 0.0, None
    for i, (y0, y1, _) in enumerate(col):
        rec = min(y1, o.y1) - max(y0, o.y0)
        if rec > best:
            best, idx = rec, i
    if idx is None:
        return col, None, [], []
    cs = col[idx][2]
    return col, idx, [c for c in cs if c.x1 <= o.x0 + 0.5], [c for c in cs if c.x0 >= o.x1 - 0.5]


def titre_de_ligne(droite):
    """Le texte de titre à droite de son icône, jusqu'au premier écart de `TITRE_FIN` pt ou au premier
    changement de NOM de police (aucun titre relevé n'en porte deux ; la taille change dans un titre en
    petites capitales)."""
    cs = [c for c in droite if c.get_text().strip()]
    garde = cs[:1]
    for a, b in zip(cs, cs[1:]):
        if b.x0 - a.x1 > TITRE_FIN or police_de(b) != police_de(cs[0]):
            break
        garde.append(b)
    debut = droite.index(garde[0]) if garde else 0
    fin = droite.index(garde[-1]) + 1 if garde else 0
    return " ".join(texte(droite[debut:fin]).split())


def est_titre(droite):
    """Une marque ouvre un titre : le texte qui la suit est gras. Ce qui la précède sur sa ligne n'en
    décide pas (CRB folio 43 : le numéro d'appel `1` à sa gauche)."""
    premier = next((c for c in droite if c.get_text().strip()), None)
    return premier is not None and "Bold" in police_de(premier)


def mots_autour(col, idx, gauche, droite):
    """(mot imprimé juste avant, mot imprimé juste après) la marque, en passant à la ligne voisine si besoin."""
    avant = texte(gauche).split()
    apres = texte(droite).split()
    if not avant and idx > 0:
        avant = texte(col[idx - 1][2]).split()
    if not apres and idx + 1 < len(col):
        apres = texte(col[idx + 1][2]).split()
    return (avant[-1] if avant else None, apres[0] if apres else None)


def muets(bandes_cachees, formes, premiers):
    """Les `id` des icônes et des marques de Niveau 1 d'une bande dont aucun aplat n'est imprimé : peints avec
    elle, sous ce qui la recouvre (LDB folio 46)."""
    out = set()
    for y, rs in bandes_cachees:
        out.update(id(f) for f in formes if any(contient(r, f) for r in rs))
        out.update(id(g) for g, _ in premiers if abs(g.y0 - y) < 14)
    return out


def read_book(book_id, pdf_path, pages):
    bandes, titres, prose, echecs = [], [], [], []
    bornes = []  # (clé d'ordre, (premier, dernier niveau)) de chaque bande et de chaque phrase de rechange
    police_folio = police_folio_de(book_id)
    imprimes = rendu_composite(pdf_path)
    for page in lire_pages(pdf_path, pages):
        chars = page.chars
        formes = [o for o in page.courbes if est_forme(o)]
        formes += [
            c
            for c in chars
            if police_de(c) in ICONES_DE_POLICE and c.get_text().strip() and dans_la_page(c, page.largeur, page.hauteur)
        ]
        # Marques du Niveau 1, chacune avec son glyphe : le caractère imprimé, `h` pour l'icône vectorielle.
        premiers = [(o, o.get_text()) for o in chars if "crossbat" in (o.fontname or "").lower() and o.get_text().strip()]
        premiers += [(f, "h") for f in formes if forme_level(f) == 1]
        formes = [f for f in formes if forme_level(f) != 1]
        aplats = [
            o
            for o in page.rects
            if o.fill
            and 15 < o.width < 40
            and 6 < o.height < 30
            and (mark_level(o.non_stroking_color) or any(forme_level(f) and contient(o, f) for f in formes))
        ]
        vus, caches, sans_dessin = imprimes(page.numero, aplats) if aplats else ([], [], [])
        tus = muets(cluster_bands(caches), formes, premiers)
        formes = [f for f in formes if id(f) not in tus]
        # Une bande dont aucun aplat ne porte d'icône : ce sont les fonds de rangée d'un tableau, teints comme
        # l'argent (ADE III folios 14 et 37 ; guide des Nains p.51-52, sans folio imprimé), pas un schéma.
        bands = [(y, rs) for y, rs in cluster_bands(vus) if any(contient(r, f) for r in rs for f in formes)]
        premiers = [(g, glyphe) for g, glyphe in premiers if id(g) not in tus]
        # Page de marqueurs = page qui porte une bande ou une icône classée. Ailleurs, une forme pleine et
        # noire de la même taille est un ornement (pages de crédits et de sommaire : LDB folio 5, CRB
        # folios 5 et 376, Aux Armes et VDM folio 2), pas une marque.
        if not bands and not sans_dessin and not any(forme_level(f) for f in formes):
            continue
        folio = printed_folio(chars, police_folio)

        def echec(y, motif, candidats):
            echecs.append({"page": page.numero, "folio": folio, "y": round(y, 1), "motif": motif, "candidats": candidats})

        if folio is None:
            echec(0, "folio imprimé illisible (pied de page)", [])
        for a in sans_dessin:
            echec(a.y0, "aplat sans rectangle au rendu", [f"x={a.x0:.1f}", teinte(a.non_stroking_color)])
        titles = page_titles(chars)
        lues = set()
        for y, rs in bands:
            top = y + max(r.height for r in rs) - 2
            centers = column_centers(chars, top)
            dedans = [f for f in formes if any(contient(r, f) for r in rs)]
            lues.update(id(f) for f in dedans)
            if centers is None:
                echec(y, f"bande sans en-tête {' / '.join(EN_TETES)} calibrable", [teinte(r.non_stroking_color) for r in rs])
                continue
            # Le titre se dérive de la POSITION : le plus proche AU-DESSUS de la bande (VDM folio 188
            # imprime deux bandes sous deux titres). `None` = bande coiffée par AUCUN titre de sa page
            # (VDM folio 188, colonne de droite : bloc commencé à la page précédente).
            above = [t for t in titles if t[0] > y]
            if not titles:
                echec(y, "bande sans aucun titre imprimé sur la page", [])
            title = above[-1][1] if above else None

            def col_of(x):
                d = [abs(x - c) for c in centers]
                j = d.index(min(d))
                return COLS[j] if d[j] < 12 else None

            marques = {c: [] for c in COLS}
            for g, glyphe in premiers:
                if abs(g.y0 - y) >= 14:
                    continue
                lues.add(id(g))
                c = col_of((g.x0 + g.x1) / 2)
                if c is None:
                    echec(y, "marque de niveau 1 hors colonne", [f"x={g.x0:.1f}", glyphe])
                    continue
                marques[c].append(glyphe)
            for r in rs:
                fond = mark_level(r.non_stroking_color)
                incluses = [f for f in dedans if contient(r, f)]
                niveaux = [forme_level(f) for f in incluses]
                if len(incluses) != 1 or niveaux[0] is None:
                    echec(y, "forme non classée dans l'aplat", [f"x={r.x0:.1f}", f"fond {fond}", *map(signature, incluses)])
                elif fond is not None and niveaux[0] != fond:
                    echec(y, "désaccord fond/forme", [f"x={r.x0:.1f}", f"fond {fond}", f"forme {niveaux[0]}", teinte(r.non_stroking_color)])
                c = col_of((r.x0 + r.x1) / 2)
                if c is None:
                    echec(y, "aplat hors colonne", [f"x={r.x0:.1f}", teinte(r.non_stroking_color)])
                    continue
                marques[c].append(next((n for n in niveaux if n), fond))
            colonnes = {}
            for c in COLS:
                if len(marques[c]) > 1:
                    echec(y, "cellule à deux marqueurs", [c, *marques[c]])
                colonnes[c] = marques[c][0] if marques[c] else None
            niveaux_portes = sorted(1 if isinstance(v, str) else v for v in colonnes.values() if v is not None)
            admise = niveaux_portes in COMPOSITIONS
            if not admise:
                echec(y, "bande hors des compositions admises", [f"{c}={v}" for c, v in colonnes.items() if v is not None])
            cle = (page.numero, colonne(page, rs[0])[0], -y, min(r.x0 for r in rs))
            bornes.append((cle, (niveaux_portes[0], niveaux_portes[-1]) if admise else (1, 4)))
            bandes.append((cle, {"page": page.numero, "folio": folio, "titre": title, "colonnes": colonnes}))

        for o, glyphe in [(o, g) for o, g in [(f, None) for f in formes] + premiers if id(o) not in lues]:
            niveau = 1 if glyphe else forme_level(o)
            col, idx, gauche, droite = situer(page, o)
            # Ordre de lecture : page, colonne, ligne, abscisse (CRB folio 191 : deux icônes sur une ligne).
            cle = (page.numero, colonne(page, o)[0], -(col[idx][1] if idx is not None else o.y1), o.x0)
            if idx is not None and est_titre(droite):
                if niveau is None:
                    echec(o.y0, "forme non classée devant un titre", [signature(o), titre_de_ligne(droite)])
                    continue
                for (y0, _, cs), (_, _, suite) in zip(col[:idx], col[1:]):  # une phrase peut passer à la ligne
                    m = RECHANGE.search(f"{texte(cs)} {texte(suite)}")
                    if m and m.start() < len(texte(cs)):
                        bornes.append(((*cle[:2], -y0, cs[0].x0), (int(m[1]), int(m[1]))))
                titres.append((cle, {"page": page.numero, "folio": folio, "texte": titre_de_ligne(droite), "niveau": niveau, "glyphe": glyphe}))
            elif niveau is None:
                echec(o.y0, "forme non classée", [signature(o), f"x={o.x0:.1f}"])
            elif idx is None:
                echec(o.y0, "marque hors de toute ligne de texte", [glyphe or signature(o), f"x={o.x0:.1f}"])
            else:
                avant, apres = mots_autour(col, idx, gauche, droite)
                prose.append((cle, {"page": page.numero, "folio": folio, "niveau": niveau, "glyphe": glyphe, "avant": avant, "apres": apres}))

    ouvre, ferme = 1, 4
    attendu = ouvre
    for cle, t in sorted(bornes + titres, key=lambda x: x[0]):
        if isinstance(t, tuple):
            ouvre, ferme = t
            attendu = ouvre
            continue
        pdfpage, _, moins_y, _ = cle
        if t["niveau"] != attendu:
            echecs.append({
                "page": pdfpage,
                "folio": t["folio"],
                "y": round(-moins_y, 1),
                "motif": f"titre de niveau {t['niveau']} où le cycle attend le niveau {attendu}",
                "candidats": [t["texte"]],
            })
        if ouvre == ferme:
            ouvre, ferme = 1, 4
            attendu = ouvre
        else:
            attendu = ouvre if t["niveau"] >= ferme else t["niveau"] + 1

    def trie(entrees):
        return [e for _, e in sorted(entrees, key=lambda t: t[0])]

    return {"livre": book_id, "bandes": trie(bandes), "titresDeNiveau": trie(titres), "prose": trie(prose), "echecs": echecs}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="+", help="id(s) STABLE(s) de livre")
    ap.add_argument("--pages", help="fenêtre de pages PDF 1-based, ex. 55-120")
    ap.add_argument("--sortie", help="fichier JSON du relevé (défaut : sortie standard)")
    args = ap.parse_args()

    pages = None
    if args.pages:
        a, b = args.pages.split("-")
        pages = list(range(int(a) - 1, int(b)))

    sys.stderr.reconfigure(encoding="utf-8")
    releve = []
    for b, path in zip(args.ids, pdfs_de(args.ids)):
        livre = read_book(b, path, pages)
        par_niveau = [sum(t["niveau"] == n for t in livre["titresDeNiveau"]) for n in (1, 2, 3, 4, 5)]
        print(
            f"{b} : {len(livre['bandes'])} bandes, titres de niveau 1/2/3/4/5 = {'/'.join(map(str, par_niveau))}, "
            f"{len(livre['prose'])} prose, {len(livre['echecs'])} échec(s)",
            file=sys.stderr,
        )
        for e in livre["echecs"]:
            print(f"ÉCHEC: {b} page PDF {e['page']} folio {e['folio']} y={e['y']} : {e['motif']} {e['candidats']}", file=sys.stderr)
        releve.append(livre)

    texte_json = json.dumps(releve, ensure_ascii=False, indent=2) + "\n"
    if args.sortie:
        with io.open(args.sortie, "w", encoding="utf-8", newline="\n") as f:
            f.write(texte_json)
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stdout.write(texte_json)
    return 1 if any(livre["echecs"] for livre in releve) else 0


if __name__ == "__main__":
    sys.exit(main())
