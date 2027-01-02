# ÉCARTS de PONCTUATION d'un PDF de livre (#5526 #5557) : pour les pages demandées, chaque ligne de caractères
# telle que `lire_pages` (`pdf_geometrie.py`) la lit, et pour chaque signe de `SIGNES` qu'elle porte, son
# voisin GAUCHE et son voisin DROIT : glyphe espace entre eux ou non, écart en pt entre les glyphes non
# blancs, corps du signe. `scripts/raw/reparer-typographie.mjs` en tire le verdict d'espace.
# Une ligne = une suite de caractères consécutifs de l'analyse, coupée au saut de ligne (écart de `y0`
# > 1 pt ou retour en arrière de `x0`). Un caractère hors de la page (`dans_la_page`) n'est pas lu.
# Le filtre du mobilier et du pied de page est au consommateur (`anchor-fill.mjs#estMobilier`).
# Écrit en UTF-8 dans un FICHIER (jamais stdout : la console Windows est cp1252) :
#   [{ "page" (index PDF 1-based, `Page.numero`), "y0", "texte",
#      "signes": [{ "i", "signe", "gauche": { "voisin", "espace", "ecart" } | null, "droite": … | null, "corps" }] }]
# `i` : rang du signe dans `texte` ; `texte` : les glyphes de la ligne, glyphes blancs rendus `" "`.
# Usage : python scripts/raw/lib/pdf-ecarts.py <id du livre> <K1,K2,…> <sortie.json>   (K : index PDF 0-based)
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pdf_geometrie import dans_la_page, lire_pages, pdfs_de  # noqa: E402

SIGNES = set("?!;:«»(),.’'-‑‐")


def lignes_de(chars):
    """Les caractères en lignes : coupe au saut de `y0` (> 1 pt) ou au retour de `x0` (> 1 pt)."""
    out, cur = [], []
    for c in chars:
        p = cur[-1] if cur else None
        if p is not None and (abs(c.y0 - p.y0) > 1.0 or c.x0 < p.x0 - 1.0):
            out.append(cur)
            cur = []
        cur.append(c)
    if cur:
        out.append(cur)
    return out


def blanc(c):
    return not c.get_text().strip()


def voisin(ligne, i, pas):
    """Le premier glyphe non blanc à partir de `i + pas`, dans le sens `pas` : `{ voisin, espace, ecart }`
    ou None en bord de ligne."""
    j, espace = i + pas, False
    while 0 <= j < len(ligne) and blanc(ligne[j]):
        espace, j = True, j + pas
    if not 0 <= j < len(ligne):
        return None
    s, v = ligne[i], ligne[j]
    ecart = s.x0 - v.x1 if pas < 0 else v.x0 - s.x1
    return {"voisin": v.get_text(), "espace": espace, "ecart": round(ecart, 3)}


def main():
    id_, ks, sortie = sys.argv[1], sys.argv[2], sys.argv[3]
    pages = sorted({int(k) for k in ks.split(",") if k != ""})
    out = []
    for page in lire_pages(pdfs_de([id_])[0], pages):
        chars = [c for c in page.chars if dans_la_page(c, page.largeur, page.hauteur)]
        for ligne in lignes_de(chars):
            texte, signes = "", []
            for k, c in enumerate(ligne):
                if c.get_text() in SIGNES:
                    signes.append({"i": len(texte), "signe": c.get_text(), "gauche": voisin(ligne, k, -1), "droite": voisin(ligne, k, 1), "corps": round(c.size, 2)})
                texte += " " if blanc(c) else c.get_text()
            out.append({"page": page.numero, "y0": round(min(c.y0 for c in ligne), 2), "texte": texte, "signes": signes})
    with open(sortie, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
