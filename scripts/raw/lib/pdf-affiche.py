# Ce que des pages d'un PDF AFFICHENT (#5330), deux mesures, filtrées par `dans_la_page` :
# - CARACTÈRES affichés : les `LTChar` de `lire_pages` dans la page. `pdf-extract.py` (pypdf) lit
#   aussi le texte dessiné hors de la page. Sortie { "K": n }.
# - LIGNES affichées (`--lignes`) : le texte des `LTTextLineHorizontal` de `pages_en_lignes` dans la
#   page, dans l'ordre de l'analyse de mise en page. Sortie { "K": ["ligne", …] }.
# Index 0-based ; un index hors du PDF vaut `null`.
# Écrit en UTF-8 dans un FICHIER (jamais stdout : la console Windows est cp1252).
# Usage : python scripts/raw/lib/pdf-affiche.py <pdf> <K1,K2,...> <sortie.json> [--lignes]
import json
import os
import sys

from pdfminer.layout import LTTextLineHorizontal

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pdf_geometrie import dans_la_page, lire_pages, pages_en_lignes, walk  # noqa: E402


def affiches(pdf_path, dans):
    for page in lire_pages(pdf_path, dans):
        yield page.numero - 1, sum(len(c.get_text()) for c in page.chars if dans_la_page(c, page.largeur, page.hauteur))


def lignes(pdf_path, dans):
    for k, page in zip(dans, pages_en_lignes(pdf_path, dans)):
        yield k, [
            t
            for o in walk(page)
            if isinstance(o, LTTextLineHorizontal) and dans_la_page(o, page.width, page.height)
            for t in [o.get_text().strip()]
            if t
        ]


def main():
    pdf_path, indices, sortie = sys.argv[1], [int(x) for x in sys.argv[2].split(",") if x], sys.argv[3]
    mesure = lignes if "--lignes" in sys.argv[4:] else affiches
    dans = sorted({k for k in indices if k >= 0})
    out = {str(k): None for k in indices}
    for k, v in mesure(pdf_path, dans) if dans else []:
        out[str(k)] = v
    with open(sortie, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False)


if __name__ == "__main__":
    main()
