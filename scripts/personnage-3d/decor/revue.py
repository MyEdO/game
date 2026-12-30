"""Revue de décors (#4335) : chaque GLB, habillé comme le jeu l'habille (`rendu.habiller_le_modele`, projeté : la texture
de chaque `matiere` que porte le catalogue `rendu.CATALOGUE`, la couleur de son matériau sinon), de face, de trois-quarts
et de dessus, dans le studio de `rendu.studio` au cadrage de son gabarit (`rendu.vues_de_revue`), sur la planche
`<sortie>/<prop>.png`.
Un GLB et son manifeste se cherchent par id dans chaque dossier de `--modeles` (`rendu.trouver`). `--saison` (une saison de
`src/data/weather.json`) montre le décor comme le jeu en cette saison : ses nœuds `sans-<saison>` cachés, ses nœuds `avec-<autre saison>` aussi, teint de
la palette que son `selon` donne à la saison ; sans elle, le décor tel que bâti, tout nœud `avec-<saison>` caché.

    node scripts/personnage-3d/environnement.mjs scripts/personnage-3d/decor/revue.py <prop>... --modeles <dossier> --sortie <dossier neuf> [--saison <saison>]
"""
import argparse
import json
import sys
import time
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path[:0] = [str(ICI), str(ICI.parent)]

import habillage  # noqa: E402
import rendu  # noqa: E402
from gabarit import Gabarit, vers_blender  # noqa: E402


def montrer(prop, modeles, saison, sortie):
    """Rend le décor `prop` dans `sortie / prop.png`, au cadrage de son gabarit."""
    import bpy
    from mathutils import Vector
    debut = time.monotonic()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    glb, manifeste = rendu.trouver(modeles, f"decor--{prop}")
    selon = manifeste.get("selon", {})
    caches = {f"sans-{saison}"} | {f"avec-{s}" for s in selon if s != saison}
    montres = []
    for o in rendu.importer(bpy, glb):
        if o.type == "MESH":
            o.hide_render = o.name in caches
            montres += [] if o.hide_render else [o]
    palette = {e: habillage.couleur_lineaire(c) for e, c in selon.get(saison, {}).get("palette", {}).items()}
    rendu.habiller_le_modele(bpy, montres, manifeste, None, False, palette)
    sommets = [vers_blender(*q) for faces in Gabarit(prop).polygones for f in faces for q in f]
    bas, hautes = (Vector([borne(s[i] for s in sommets) for i in range(3)]) for borne in (min, max))
    etendue = max(hautes - bas)
    vues = sortie / "vues"
    rendre = rendu.studio(bpy, bas, (bas + hautes) / 2, etendue, vues, debut)
    rendu.grille(bpy, [rendu.vues_de_revue(rendre, vues, prop, (bas + hautes) / 2, hautes - bas, etendue)], sortie / f"{prop}.png")
    print("PLANCHE", sortie / f"{prop}.png", flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("props", nargs="+")
    p.add_argument("--modeles", action="append", required=True, type=Path)
    p.add_argument("--sortie", required=True, type=Path)
    p.add_argument("--saison")
    args = p.parse_args()
    saisons = [s["id"] for s in json.loads((habillage.DEPOT / "src" / "data" / "weather.json").read_text(encoding="utf-8"))["seasons"]]
    if args.saison is not None and args.saison not in saisons:
        raise ValueError(f"--saison {args.saison} : {saisons} attendue")
    sortie = args.sortie.resolve()
    if sortie.exists() and any(sortie.iterdir()):
        raise ValueError(f"{sortie} : dossier de sortie neuf ou vide attendu")
    (sortie / "vues").mkdir(parents=True)
    for prop in args.props:
        montrer(prop, [d.resolve() for d in args.modeles], args.saison, sortie)


if __name__ == "__main__":
    main()
