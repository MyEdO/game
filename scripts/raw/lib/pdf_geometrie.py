# LECTEUR GÉOMÉTRIQUE de page de livre (#1739) : ce que la page IMPRIME et OÙ — caractères avec police,
# taille et bbox, aplats (`LTRect`), formes vectorielles (`LTCurve`), spans, folio imprimé. pdfminer.six, mesuré en 20251107.
# Le RENDU COMPOSITÉ de la page (`rendu_composite`, MuPDF par PyMuPDF, mesuré en 1.27.2) dit lequel de ces
# aplats l'impression montre, une fois peint ce qui le recouvre ; PyMuPDF ne se charge qu'à son appel.
# `scripts/raw/lib/pdf-extract.py` ne rend que du texte (pypdf) : toute lecture qui a besoin de la
# police, de la taille, de la position ou du rendu passe ICI.
# Le chemin du PDF ne se construit pas ici : `pdfs_de` le demande à la CLI de la couture `pdfDe`
# (`scripts/raw/pdf-de.mjs`).
# Lancé seul, il imprime en JSON les signets d'un PDF (`signets`), pour `scripts/raw/liste-des-signets.mjs` :
#   python scripts/raw/lib/pdf_geometrie.py <pdf>
# Import depuis un script du dépôt : `sys.path` posé depuis `__file__` sur `scripts/raw/lib/`, puis
# `import pdf_geometrie`.
import json
import logging
import os
import subprocess
import sys
from collections import namedtuple

from pdfminer.high_level import extract_pages
from pdfminer.layout import LAParams, LTChar, LTCurve, LTRect
from pdfminer.pdfdocument import PDFDestinationNotFound, PDFDocument
from pdfminer.pdfpage import PDFPage
from pdfminer.pdfparser import PDFParser
from pdfminer.pdftypes import resolve1
from pdfminer.psparser import PSLiteral
from pdfminer.utils import decode_text

PDF_DE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pdf-de.mjs")

# Analyse de mise en page des lectures de LIGNES (`pages_en_lignes`) : les réglages par défaut de
# pdfminer (ceux de `lire_pages`), plus l'analyse du texte posé dans des figures — les encadrés du CRB
# en sont (sans lui, leurs caractères restent hors de toute boîte), et l'ordre des boîtes par leur
# emprise (`boxes_flow=None`) : le regroupement par défaut départage deux distances égales par l'adresse
# mémoire des boîtes, donc change d'un lancement à l'autre (#5366).
LAPARAMS_LIGNES = LAParams(all_texts=True, boxes_flow=None)


class _SansAvisDExtraction(logging.Filter):
    """Tait l'avis de pdfminer sur un PDF dont les métadonnées refusent l'extraction (LDB, EDO…) : pdfminer
    l'ignore et lit quand même, l'avis ne dit rien au lecteur."""

    def filter(self, record):
        return "should not allow text extraction" not in record.getMessage()


logging.getLogger("pdfminer.pdfpage").addFilter(_SansAvisDExtraction())

# Police du folio imprimé, en minuscules et sans préfixe de sous-ensemble (LDB, CRB : `DwarvenAxeBB`).
POLICE_FOLIO = "dwarvenaxe"

Page = namedtuple("Page", "numero largeur hauteur chars rects courbes")
Span = namedtuple("Span", "texte police taille x0 y0 x1 y1")


def pdfs_de(ids):
    """Chemins absolus des PDF de `ids`, dans l'ordre ; lève avec le refus de la CLI."""
    vu = subprocess.run(["node", PDF_DE, *ids], capture_output=True, text=True, encoding="utf-8")
    if vu.returncode != 0:
        raise SystemExit(f"pdf-de : {vu.stderr.strip()}")
    return vu.stdout.splitlines()


def signets(pdf_path):
    """Les signets (plan embarqué) du PDF, dans l'ordre : `[(niveau, titre, page)]`, niveau et page PDF 1-based ;
    `page` vaut `None` quand aucune destination ne mène à une page du document. `[]` sans plan. Le plan se parcourt
    ici, pas par `PDFDocument.get_outlines`, qui tait un signet sans destination."""
    with open(pdf_path, "rb") as f:
        document = PDFDocument(PDFParser(f))
        numeros = {p.pageid: n for n, p in enumerate(PDFPage.create_pages(document), 1)}

        def page_de(signet):
            cible = resolve1(signet.get("Dest") or (resolve1(signet.get("A")) or {}).get("D"))
            if isinstance(cible, PSLiteral):
                cible = cible.name
            if isinstance(cible, (bytes, str)):
                try:
                    cible = resolve1(document.get_dest(cible))
                except PDFDestinationNotFound:
                    return None
            if isinstance(cible, dict):
                cible = resolve1(cible.get("D"))
            return numeros.get(getattr(cible[0], "objid", None)) if cible else None

        def parcourir(noeud, niveau):
            enfant = resolve1((resolve1(noeud) or {}).get("First"))
            while enfant:
                yield niveau, decode_text(resolve1(enfant["Title"])), page_de(enfant)
                yield from parcourir(enfant, niveau + 1)
                enfant = resolve1(enfant.get("Next"))

        return list(parcourir(document.catalog.get("Outlines"), 1))


def walk(o):
    yield o
    if hasattr(o, "_objs"):
        for c in o._objs:
            yield from walk(c)


def police_de(c):
    """Nom de police d'un `LTChar`, sans le préfixe de sous-ensemble (`ABCDEF+`)."""
    return (c.fontname or "").split("+")[-1]


def dans_la_page(o, largeur, hauteur):
    """Le centre de l'objet `o` tombe dans la page `largeur` × `hauteur` : hors d'elle, c'est la page en
    regard ou la couverture à plat (Rat Cornu p.1 pose la 4e de couverture à x < 0), qui n'est pas
    affichée."""
    return 0 <= (o.x0 + o.x1) / 2 <= largeur and 0 <= (o.y0 + o.y1) / 2 <= hauteur


def pages_en_lignes(pdf_path, pages=None):
    """Les `LTPage` du PDF analysées par `LAPARAMS_LIGNES`, dans l'ordre ; `pages` : index 0-based à lire
    (défaut : toutes)."""
    return extract_pages(pdf_path, page_numbers=pages, laparams=LAPARAMS_LIGNES)


def lire_pages(pdf_path, pages=None):
    """Les pages du PDF, dans l'ordre : `Page(numero, largeur, hauteur, chars, rects, courbes)`.

    `pages` : index PDF 0-based à lire (défaut : toutes). `numero` est l'index PDF 1-based.
    `chars` et `rects` sont TOUS les `LTChar` et `LTRect` de la page, dans l'ordre de l'analyse de mise
    en page (`LAParams()`), aplats vides compris : le filtre est au consommateur. `courbes` : les
    `LTCurve` propres de la page (ni `LTRect` ni `LTLine`, ses sous-classes), pleines ou non.
    """
    for i, page in enumerate(extract_pages(pdf_path, page_numbers=pages, laparams=LAParams())):
        objs = list(walk(page))
        yield Page(
            (pages[i] if pages else i) + 1,
            page.width,
            page.height,
            [o for o in objs if isinstance(o, LTChar)],
            [o for o in objs if isinstance(o, LTRect)],
            [o for o in objs if type(o) is LTCurve],
        )


def spans(chars):
    """Spans de la page : suites de caractères CONSÉCUTIFS de même police, même taille et même ligne.

    Un span se coupe au changement de police ou de taille, au saut de ligne (écart de `y0` > 1 pt) et
    à l'écart horizontal supérieur à la taille du corps. Un glyphe SURIMPRIMÉ (même texte à moins de
    0,5 pt d'un glyphe du span) n'est lu qu'une fois : CRB, page 339 imprime l'onglet `XII` deux fois au même
    endroit. Texte débarrassé de ses blancs de bord ; un span vide n'est pas rendu.
    """
    out, cur = [], []

    def clore():
        if cur:
            t = "".join(c.get_text() for c in cur).strip()
            if t:
                out.append(
                    Span(
                        t,
                        police_de(cur[0]),
                        round(cur[0].size, 1),
                        min(c.x0 for c in cur),
                        min(c.y0 for c in cur),
                        max(c.x1 for c in cur),
                        max(c.y1 for c in cur),
                    )
                )

    for c in chars:
        p = cur[-1] if cur else None
        if p is not None and not (
            police_de(c) == police_de(p)
            and abs(c.size - p.size) < 0.05
            and abs(c.y0 - p.y0) <= 1.0
            and -p.size <= c.x0 - p.x1 <= p.size
        ):
            clore()
            cur = []
        if any(d.get_text() == c.get_text() and abs(d.x0 - c.x0) < 0.5 and abs(d.y0 - c.y0) < 0.5 for d in cur):
            continue
        cur.append(c)
    clore()
    return out


def printed_folio(chars, police=POLICE_FOLIO):
    """Folio IMPRIMÉ en pied de page (police `police`) — l'ancre, jamais l'index PDF."""
    cand = [c for c in chars if c.y0 < 45 and police in (c.fontname or "").lower()]
    runs = {}
    for c in cand:
        runs.setdefault(round(c.y0, 0), []).append(c)
    for y in sorted(runs, reverse=True):
        s = "".join(x.get_text() for x in sorted(runs[y], key=lambda c: c.x0)).strip()
        if s.isdigit():
            return int(s)
    return None


# Rendu d'un aplat (`rendu_composite`) : résolution (dpi), retrait du cadre (pt) qui écarte le liseré d'un aplat
# voisin et l'anticrénelage. Un pixel montre la teinte de l'aplat à un facteur `k` près (`RENDU_K_MIN` à
# `RENDU_K_MAX`), à `RENDU_ECART` par canal (0-1) : le rendu est `k` fois la teinte du dessin, `k` médian par
# aplat imprimé mesuré de 0,78 (Aux Armes) à 1,00, 0,82 au CRB, 0,81 à VDM. L'aplat est imprimé si
# `RENDU_PART_MIN` de son cadre la montre. Mesuré sur les pages à bande de tous les livres relevés : part
# >= 0,61 imprimé (CRB, icône noire au centre) ; LDB folio 46 (image de pleine page peinte par-dessus)
# <= 0,06, Lustria folio 198 colonne I (argent sous cuivre) 0. Limite : un gris neutre de 0,7 à 1,05 fois un
# aplat argent passe pour sa teinte ; aucun aplat argent n'est caché ainsi dans les livres relevés. Un aplat
# de teinte NOIRE au rendu n'a aucun `k` mesurable et passe pour caché, ce qui ampute sa bande : la
# teinte de rendu la plus sombre des aplats relevés a une norme de 0,63 (CRB page PDF 43, vert).
RENDU_DPI = 144
RENDU_RETRAIT = 1.0
RENDU_K_MIN = 0.7
RENDU_K_MAX = 1.05
RENDU_ECART = 0.06
RENDU_PART_MIN = 0.3
# Écart (pt) entre le cadre pdfminer d'un aplat et son rectangle MuPDF : l'argent et le cuivre superposés de
# Lustria folio 198 diffèrent de 0,5 pt.
RENDU_CADRE = 0.25


def rendu_composite(pdf_path):
    """Le RENDU COMPOSITÉ du PDF (MuPDF) : la fonction `imprimes(numero, aplats)` de ses pages."""
    import fitz

    document = fitz.open(pdf_path)

    def imprimes(numero, aplats):
        """`(imprimés, cachés, sans dessin)` : les `aplats` (pdfminer) de la page d'index PDF 1-based `numero`
        que son rendu composité montre. Un aplat est imprimé si au moins `RENDU_PART_MIN` de son cadre montre
        sa teinte — celle du rectangle de MuPDF au cadre le plus proche, à `RENDU_CADRE` pt au plus, pas
        `non_stroking_color`, qui dit la teinte d'un espace de couleur (séparation) et non l'encre. L'ordre de
        peinture et les boîtes ne suffisent pas : une image peinte après la bande peut n'en rien couvrir,
        découpée par un chemin (ADE II folios 35-37, Ogres). Cachés mesurés : LDB folio 46 (un schéma entier
        sous l'image de pleine page peinte après lui) et Lustria folio 198, colonne I (argent sous cuivre,
        seul un liseré de 0,5 pt en dépasse)."""
        rendu = document[numero - 1]
        vers_rendu = rendu.transformation_matrix
        rects = [
            (fitz.Rect(item[1]), d["fill"])
            for d in rendu.get_drawings()
            if d.get("fill") is not None
            for item in d["items"]
            if item[0] == "re"
        ]
        oui, non, sans = [], [], []
        for a in aplats:
            cadre = fitz.Rect(a.x0, a.y0, a.x1, a.y1) * vers_rendu
            ecart, fill = min(
                ((max(abs(r.x0 - cadre.x0), abs(r.x1 - cadre.x1), abs(r.y0 - cadre.y0), abs(r.y1 - cadre.y1)), f) for r, f in rects),
                default=(None, None),
                key=lambda t: t[0],
            )
            if ecart is None or ecart > RENDU_CADRE:
                sans.append(a)
                continue
            cible = [255 * c for c in fill]
            norme = sum(c * c for c in cible)
            r = RENDU_RETRAIT
            pix = rendu.get_pixmap(dpi=RENDU_DPI, clip=fitz.Rect(cadre.x0 + r, cadre.y0 + r, cadre.x1 - r, cadre.y1 - r), colorspace=fitz.csRGB, alpha=False)
            px, n = pix.samples, pix.width * pix.height

            def montre(p):
                k = sum(p[j] * cible[j] for j in range(3)) / norme
                return RENDU_K_MIN <= k <= RENDU_K_MAX and all(abs(p[j] - k * cible[j]) <= 255 * RENDU_ECART for j in range(3))

            part = sum(1 for i in range(n) if montre(px[3 * i : 3 * i + 3])) / n if n and norme else 0
            (oui if part >= RENDU_PART_MIN else non).append(a)
        return oui, non, sans

    return imprimes


if __name__ == "__main__":
    # ASCII seul (échappements JSON) : la console Windows est cp1252.
    print(json.dumps(signets(sys.argv[1])))
