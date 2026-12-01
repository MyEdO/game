# LECTEUR GÉOMÉTRIQUE de page de livre (#1739) : ce que la page IMPRIME et OÙ — caractères avec police,
# taille et bbox, aplats (`LTRect`), formes vectorielles (`LTCurve`), spans, folio imprimé. pdfminer.six, mesuré en 20251107.
# `scripts/raw/lib/pdf-extract.py` ne rend que du texte (pypdf) : toute lecture qui a besoin de la
# police, de la taille ou de la position passe ICI.
# Le chemin du PDF ne se construit pas ici : `pdfs_de` le demande à la CLI de la couture `pdfDe`
# (`scripts/raw/pdf-de.mjs`).
# Import depuis un script du dépôt : `sys.path` posé depuis `__file__` sur `scripts/raw/lib/`, puis
# `import pdf_geometrie`.
import logging
import os
import subprocess
from collections import namedtuple

from pdfminer.high_level import extract_pages
from pdfminer.layout import LAParams, LTChar, LTCurve, LTRect

PDF_DE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pdf-de.mjs")

# Analyse de mise en page des lectures de LIGNES (`pages_en_lignes`) : les réglages par défaut de
# pdfminer (ceux de `lire_pages`), plus l'analyse du texte posé dans des figures — les encadrés du CRB
# en sont (sans lui, leurs caractères restent hors de toute boîte).
LAPARAMS_LIGNES = LAParams(all_texts=True)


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
