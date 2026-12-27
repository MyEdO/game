"""Données des roches (#4335) : un GLB par décor `rocher`, `menhir`, `stalagmite`, `gravats`, `trilithe`, `cairn`,
`bouche-de-grotte`, `blocs-moussus`, `chaines-au-roc`, `recif-de-corail` et `recif-d-ossements` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`). Aucune illustration au
corpus : proportions d'adaptation, chacune en fraction de la primitive qui la porte (son rang dans la recette), dans le
repère de `gabarit.py` (x à l'est, le front de la recette vers -y, z vers le haut) ; un azimut est un angle en degrés
dans le plan du sol, de +x vers +y.

- `rocher` : un affleurement en trois masses soudées, à pans coupés et bancs en retrait : la masse basse et large, la
  tête qui la dépasse à l'est, l'épaule en dalle inclinée à l'ouest ; un bloc détaché à son pied, et des pierres.
- `menhir` : un monolithe dressé, à pans presque verticaux qui se resserrent vers la tête, taillée de biais en trois
  pans ; ses arêtes éclatées, ses pierres de calage au pied.
- `stalagmite` : une concrétion en bourrelets empilés, chacun sa lèvre en surplomb du précédent, cannelée de coulures,
  qui s'effile en pointe ; sa petite voisine, et des bosses naissantes à leur pied.
- `gravats` : un tas de démolition : un monticule et trois bosses de moellons équarris jetés de travers, mêlés de
  pierres anguleuses et de cailloux, et des moellons tombés à l'écart.
- `trilithe` : deux monolithes dressés, à pans presque verticaux, qui entrent dans un linteau en dalle posé en
  travers, à lits plats et bouts taillés de biais.
- `cairn` : trois tas de pierres empilés, chacun un cœur couvert des pierres de sa pente, de plus en plus grosses
  vers la tête, sous deux pierres de faîte posées l'une sur l'autre, deux autres à leur pied ; la perche de bois mort de la recette, plantée dans le tas.
- `bouche-de-grotte` : un affleurement en bancs : deux parois inégales aux faces du dedans dressées, un fond, un toit
  en dalle qui les coiffe et avance en auvent, une tête à l'ouest et une épaule en dévers à l'est ; l'ombre de la
  recette, une nappe au sol sous le toit.
- `blocs-moussus` : les blocs d'un mur écroulé, l'un sur l'autre, sous des coussins de mousse.
- `chaines-au-roc` : un piton en trois masses ; trois chaînes scellées à une plaque de fer pendent à son front et
  finissent au sol par un fer de cheville.
- `recif-de-corail` : une base de roche ; quatre touffes de corail, chacune de sa couleur, leurs branches en éventail.
- `recif-d-ossements` : la même base, une cage thoracique dressée, deux crânes, une touffe de corail.

Matière : `pierre-atre`, que nomme chaque recette ; `bois-mort` pour la perche du cairn et `ombre` pour la nappe de la
grotte, que nomment les leurs. Le catalogue n'a ni calcite humide de grotte pour la stalagmite, ni
mousse ou lichen pour le rocher et le menhir, ni mortier pour les gravats. Aucun emplacement de palette ne nomme la
pierre : elle prend `corps` ; l'ombre, `accent`."""

REFERENCES = ("aucune illustration au corpus",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
ROCHE = {"pierre": ("corps", "pierre-atre")}
MATERIAUX = {"rocher": ROCHE, "menhir": ROCHE, "stalagmite": ROCHE, "gravats": ROCHE, "trilithe": ROCHE,
             "cairn": {**ROCHE, "bois": ("bois", "bois-mort")},
             "bouche-de-grotte": {**ROCHE, "ombre": ("accent", "ombre")},
             "blocs-moussus": {**ROCHE, "mousse": ("vegetal", "feuillage")},
             "chaines-au-roc": {**ROCHE, "fer": ("metal", "fer-noirci")},
             "recif-de-corail": {**ROCHE, "orange": ("cuir", "cuir-tanne"), "rouge": ("vet1", "toile-rouge"), "rose": ("accent", "petale")},
             "recif-d-ossements": {**ROCHE, "os": ("vet2", "os"), "ombre": ("accent", "ombre"), "rouge": ("vet1", "toile-rouge")}}

BUDGET_TRIANGLES = {"rocher": 1000, "menhir": 500, "stalagmite": 3000, "gravats": 4000, "trilithe": 600, "cairn": 3600,
                    "bouche-de-grotte": 2600, "blocs-moussus": 1500, "chaines-au-roc": 5000, "recif-de-corail": 5000, "recif-d-ossements": 4000}

ANGLE_LISSE = {"rocher": 12, "menhir": 12, "stalagmite": 50, "gravats": 12, "trilithe": 12, "cairn": 12,
               "bouche-de-grotte": 12, "blocs-moussus": 25, "chaines-au-roc": 25, "recif-de-corail": 35, "recif-d-ossements": 35}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`) : la roche cassée reste à facettes, la
concrétion est polie par l'eau."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle une pièce s'arrête (`eclat`, `Gabarit.rentrer`)."""

# Taille d'un éclat, dans l'espace où son ellipsoïde est la sphère unité : `jeu`, écart de la normale de chacun de ses
# douze pans à sa direction ; `coupe` : distance du pan au centre, tirée entre ces bornes ; `aplomb` : facteur de la
# composante verticale des normales (petit, des pans dressés), `fruit` : ce qui s'y ajoute (positif, des pans qui se
# resserrent vers le haut) ; `arrondi` : demi-côté du cube qui borne ce qu'aucun pan ne coupe ; `ecailles` : nombre de
# coins enlevés et profondeur de chacun (fraction de l'appui de l'éclat dans sa direction, tirée) ; `strates` : épaisseur
# d'un banc, retrait de chaque banc (tiré jusqu'à cette borne), pendage du lit, part de son épaisseur dont un banc
# s'enfonce dans celui qui le porte, part de cette épaisseur sous laquelle un banc ne se bâtit pas ; `ancrage` : part
# de son plus petit demi-côté dont le centre reste sous l'enveloppe.
TAILLES = {
    "masse": {"jeu": 0.35, "coupe": (0.55, 0.95), "aplomb": 1.0, "fruit": 0.10, "arrondi": 1.4, "ecailles": (7, (0.06, 0.20)),
              "strates": (0.27, 0.18, 0.20, 0.15, 0.5), "ancrage": 0.3},
    "bloc": {"jeu": 0.40, "coupe": (0.55, 0.95), "aplomb": 1.0, "fruit": 0.05, "arrondi": 1.4, "ecailles": (5, (0.06, 0.22)),
             "strates": (0.55, 0.10, 0.28, 0.15, 0.5), "ancrage": 0.3},
    "pierre": {"jeu": 0.45, "coupe": (0.55, 0.95), "aplomb": 1.0, "fruit": 0.0, "arrondi": 1.4, "ecailles": (2, (0.10, 0.30)),
               "strates": None, "ancrage": 0.5},
    "caillou": {"jeu": 0.50, "coupe": (0.50, 0.95), "aplomb": 1.0, "fruit": 0.0, "arrondi": 1.4, "ecailles": (0, (0.0, 0.0)),
                "strates": None, "ancrage": 0.5},
    "monolithe": {"jeu": 0.45, "coupe": (0.72, 1.0), "aplomb": 0.30, "fruit": 0.22, "arrondi": 1.4, "ecailles": (14, (0.03, 0.12)),
                  "strates": None, "ancrage": 0.3},
    "monticule": {"jeu": 0.35, "coupe": (0.80, 1.0), "aplomb": 1.0, "fruit": 0.10, "arrondi": 1.4, "ecailles": (4, (0.05, 0.15)),
                  "strates": None, "ancrage": 0.0},
    "paroi": {"jeu": 0.35, "coupe": (0.82, 1.0), "aplomb": 0.6, "fruit": 0.08, "arrondi": 1.4, "ecailles": (8, (0.04, 0.14)),
              "strates": (0.30, 0.12, 0.15, 0.15, 0.5), "ancrage": 0.3},
    "dalle": {"jeu": 0.30, "coupe": (0.85, 1.0), "aplomb": 1.0, "fruit": 0.0, "arrondi": 1.4, "ecailles": (8, (0.03, 0.10)),
              "strates": None, "ancrage": 0.3},
}

# Éclats nommés d'un décor : la primitive qui le porte, son centre et ses demi-côtés en fractions des demi-côtés de
# cette primitive, sa taille (`TAILLES`), ses plans nommés (normale dans le repère du décor, distance au centre
# dans l'espace où l'ellipsoïde est la sphère unité).
BLOCS = {
    "rocher": [
        {"porte": 0, "centre": (0.08, 0.06, -0.50), "demi": (0.86, 0.84, 2.35), "taille": "masse"},
        {"porte": 1, "centre": (0.10, 0.0, -1.90), "demi": (1.10, 1.05, 2.90), "taille": "bloc"},
        {"porte": 2, "centre": (0.10, 0.10, -3.50), "demi": (1.00, 1.00, 3.90), "taille": "bloc",
         "plans": [((-0.45, 0.10, 1.0), 0.72)]},
        {"porte": 3, "centre": (0.0, 0.0, -0.45), "demi": (0.90, 0.88, 1.30), "taille": "bloc"},
        {"porte": 0, "centre": (0.60, -0.82, -0.93), "demi": (0.16, 0.18, 0.20), "taille": "pierre"},
        {"porte": 0, "centre": (0.86, 0.35, -0.95), "demi": (0.12, 0.20, 0.16), "taille": "pierre"},
        {"porte": 0, "centre": (-0.10, -0.86, -0.96), "demi": (0.13, 0.12, 0.13), "taille": "pierre"},
        {"porte": 0, "centre": (-0.55, 0.84, -0.95), "demi": (0.20, 0.14, 0.17), "taille": "pierre"},
    ],
    "menhir": [
        {"porte": 0, "centre": (0.04, 0.0, 0.22), "demi": (0.86, 0.84, 1.36), "taille": "monolithe",
         "plans": [((0.50, 0.08, 1.0), 0.88), ((-0.75, 0.25, 1.0), 0.97), ((0.10, -0.60, 1.0), 0.93), ((0.15, 0.70, 1.0), 0.95)]},
        {"porte": 0, "centre": (0.74, -0.60, -0.96), "demi": (0.26, 0.36, 0.11), "taille": "pierre"},
        {"porte": 0, "centre": (-0.72, 0.55, -0.97), "demi": (0.28, 0.40, 0.09), "taille": "pierre"},
        {"porte": 0, "centre": (-0.30, -0.80, -0.97), "demi": (0.30, 0.18, 0.05), "taille": "pierre"},
        {"porte": 0, "centre": (0.35, 0.82, -0.975), "demi": (0.26, 0.16, 0.045), "taille": "pierre"},
    ],
    "trilithe": [
        {"porte": 0, "centre": (0.04, 0.0, 0.0), "demi": (1.16, 1.14, 1.10), "taille": "monolithe",
         "plans": [((0.10, 0.05, 1.0), 0.94), ((1.0, 0.0, 0.12), 0.80), ((-1.0, 0.0, 0.10), 0.84)]},
        {"porte": 1, "centre": (-0.04, 0.0, 0.0), "demi": (1.16, 1.14, 1.10), "taille": "monolithe",
         "plans": [((-0.08, -0.06, 1.0), 0.94), ((1.0, 0.0, 0.10), 0.84), ((-1.0, 0.0, 0.12), 0.80)]},
        {"porte": 2, "centre": (0.0, 0.0, 0.0), "demi": (1.30, 1.25, 1.30), "taille": "dalle",
         "plans": [((0.04, 0.0, 1.0), 0.72), ((-0.03, 0.02, -1.0), 0.72), ((1.0, 0.0, 0.25), 0.74),
                   ((-1.0, 0.0, -0.20), 0.75), ((0.0, 1.0, 0.10), 0.76), ((0.0, -1.0, 0.08), 0.76)]},
        {"porte": 0, "centre": (-0.95, -0.85, -0.97), "demi": (0.30, 0.34, 0.06), "taille": "pierre"},
        {"porte": 1, "centre": (0.90, 0.80, -0.97), "demi": (0.32, 0.30, 0.07), "taille": "pierre"},
    ],
    "cairn": [
        {"porte": 2, "centre": (0.0, 0.0, -0.60), "demi": (0.95, 0.95, 1.60), "taille": "pierre"},
        {"porte": 3, "centre": (0.0, 0.0, -0.60), "demi": (1.30, 1.30, 1.60), "taille": "pierre"},
        {"porte": 1, "centre": (0.45, 0.30, 0.55), "demi": (0.50, 0.45, 0.60), "taille": "pierre"},
        {"porte": 1, "centre": (-0.40, -0.35, 0.50), "demi": (0.48, 0.50, 0.60), "taille": "pierre"},
    ],
    "bouche-de-grotte": [
        {"porte": 0, "centre": (0.15, 0.0, -0.20), "demi": (1.55, 1.10, 1.40), "taille": "paroi",
         "plans": [((1.0, 0.0, 0.15), 0.70)]},
        {"porte": 1, "centre": (-0.15, 0.0, -0.25), "demi": (1.55, 1.10, 1.50), "taille": "paroi",
         "plans": [((-1.0, 0.0, 0.20), 0.70)]},
        {"porte": 2, "centre": (0.0, 0.0, -0.15), "demi": (1.45, 1.60, 1.25), "taille": "paroi",
         "plans": [((0.0, -1.0, 0.10), 0.60)]},
        {"porte": 3, "centre": (0.0, 0.0, 0.0), "demi": (1.16, 1.16, 1.45), "taille": "dalle",
         "plans": [((0.03, 0.02, -1.0), 0.62), ((0.0, -1.0, 0.35), 0.80)]},
        {"porte": 4, "centre": (-0.10, 0.0, -0.60), "demi": (1.10, 1.05, 2.20), "taille": "bloc",
         "plans": [((0.40, 0.0, 1.0), 0.70)]},
        {"porte": 5, "centre": (0.0, 0.0, -0.50), "demi": (1.10, 1.05, 2.00), "taille": "bloc"},
        {"porte": 0, "centre": (1.30, -0.85, -0.93), "demi": (0.40, 0.16, 0.10), "taille": "pierre"},
        {"porte": 1, "centre": (-1.25, -0.80, -0.92), "demi": (0.36, 0.18, 0.12), "taille": "pierre"},
    ],
    "blocs-moussus": [
        {"porte": 0, "centre": (0.0, 0.0, 0.0), "demi": (1.25, 1.25, 1.30), "taille": "paroi", "plans": [((0.05, -0.03, 1.0), 0.62)]},
        {"porte": 1, "centre": (0.0, 0.0, 0.0), "demi": (1.25, 1.25, 1.30), "taille": "paroi", "plans": [((-0.10, 0.06, 1.0), 0.62)]},
        {"porte": 2, "centre": (0.0, 0.0, 0.0), "demi": (1.25, 1.25, 1.30), "taille": "paroi", "plans": [((0.08, 0.10, 1.0), 0.61)]},
        {"porte": 3, "centre": (0.0, 0.0, 0.0), "demi": (1.25, 1.25, 1.35), "taille": "paroi", "plans": [((-0.04, 0.05, 1.0), 0.60)]},
    ],
    "chaines-au-roc": [
        {"porte": 0, "centre": (0.0, 0.0, -0.40), "demi": (1.10, 1.10, 1.70), "taille": "masse"},
        {"porte": 1, "centre": (0.0, 0.0, -0.60), "demi": (1.15, 1.15, 1.90), "taille": "masse"},
        {"porte": 2, "centre": (0.0, 0.0, -0.40), "demi": (1.15, 1.15, 1.80), "taille": "bloc"},
        {"porte": 0, "centre": (0.72, -0.80, -0.85), "demi": (0.22, 0.20, 0.28), "taille": "pierre"},
        {"porte": 0, "centre": (-0.80, 0.70, -0.88), "demi": (0.20, 0.22, 0.24), "taille": "pierre"},
    ],
    "recif-de-corail": [
        {"porte": 0, "centre": (0.0, 0.0, 0.0), "demi": (1.25, 1.25, 1.30), "taille": "paroi", "plans": [((0.03, -0.02, 1.0), 0.80)]},
        {"porte": 0, "centre": (0.62, 0.45, -0.40), "demi": (0.42, 0.45, 0.80), "taille": "pierre"},
        {"porte": 0, "centre": (-0.60, -0.55, -0.50), "demi": (0.40, 0.42, 0.70), "taille": "pierre"},
    ],
    "recif-d-ossements": [
        {"porte": 0, "centre": (0.0, 0.0, 0.0), "demi": (1.25, 1.25, 1.30), "taille": "paroi", "plans": [((-0.02, 0.03, 1.0), 0.76)]},
        {"porte": 0, "centre": (0.66, 0.40, -0.45), "demi": (0.38, 0.45, 0.80), "taille": "pierre"},
    ],
}

# Concrétions d'un décor : les primitives empilées qui portent la colonne, la part de leur rayon qu'elle prend ; ses
# bosses (azimut, distance, rayon, hauteur, en fractions du rayon de sa première primitive) et la part de son rayon
# qu'une bosse garde à mi-hauteur.
CONCRETIONS = {
    "stalagmite": [
        {"primitives": (0, 1, 2, 3), "part": 0.62, "taille_de_bosse": 0.70,
         "bosses": [(150, 0.62, 0.20, 0.70), (255, 0.66, 0.16, 0.44), (40, 0.60, 0.17, 0.52)]},
        {"primitives": (4, 5), "part": 0.62, "taille_de_bosse": 0.70,
         "bosses": [(170, 1.25, 0.50, 1.50)]},
    ],
}

# Colonne de concrétion : côtés ; écart de rayon de chaque côté sur toute la colonne (cannelures), la part `propre` qui
# s'y ajoute à chaque bourrelet, et celui de chaque sommet (grain) ; hauteur d'un bourrelet (fraction du rayon au pied
# de la colonne, tirée entre ces bornes) ; sa saillie (tirée) et son galbe, (part de sa hauteur, part de sa saillie) de
# chacun de ses anneaux ; `pente` : dévers du joint de deux bourrelets (m par m, tiré) ; `desaxe` : écart de son axe (fraction du
# rayon) ; `evasement` du pied : saillie, hauteur de décroissance (fraction du rayon du pied) ; `pointe` : part de la
# hauteur de la colonne que prend son cône final.
CONCRETION = {"cotes": 10, "cannelures": 0.10, "propre": 0.35, "grain": 0.015, "bourrelet": (0.60, 1.20),
              "saillie": (0.04, 0.13), "galbe": ((0.0, 0.15), (0.35, 1.0), (0.75, 0.55), (1.0, -0.10)), "pente": 0.12,
              "desaxe": 0.07, "evasement": (0.10, 0.35), "pointe": 0.03}

# Tas que porte une primitive : `etale`, élargissement de son emprise ; `coeur` : part de l'emprise et de la hauteur que
# prend son cœur, et sa taille (`TAILLES`) ; ses pierres, par classe : nombre, taille (fraction du plus petit demi-côté
# de la primitive, tirée) et taille d'éclat ; nombre de moellons et leur taille ; `niveau` : part de la hauteur de la
# pente où une pièce se pose.
TAS = {
    "gravats": [
        {"porte": 0, "etale": 1.0, "coeur": (0.84, 0.60), "taille_du_coeur": "monticule", "niveau": (0.60, 1.10),
         "pierres": [(8, (0.14, 0.26), "pierre"), (20, (0.06, 0.12), "caillou")], "moellons": 22, "tailles_des_moellons": (0.15, 0.26)},
        {"porte": 1, "etale": 1.4, "coeur": (0.80, 0.66), "taille_du_coeur": "monticule", "niveau": (0.75, 1.25),
         "pierres": [(3, (0.28, 0.46), "pierre"), (6, (0.12, 0.22), "caillou")], "moellons": 12, "tailles_des_moellons": (0.32, 0.50)},
        {"porte": 2, "etale": 1.5, "coeur": (0.80, 0.66), "taille_du_coeur": "monticule", "niveau": (0.75, 1.25),
         "pierres": [(2, (0.35, 0.60), "pierre"), (5, (0.15, 0.30), "caillou")], "moellons": 8, "tailles_des_moellons": (0.42, 0.64)},
        {"porte": 5, "etale": 1.4, "coeur": (0.80, 0.66), "taille_du_coeur": "monticule", "niveau": (0.75, 1.25),
         "pierres": [(2, (0.32, 0.55), "pierre"), (5, (0.15, 0.30), "caillou")], "moellons": 8, "tailles_des_moellons": (0.40, 0.60)},
        {"porte": 3, "etale": 1.0, "coeur": (0.55, 0.60), "taille_du_coeur": "pierre", "niveau": (0.5, 1.0),
         "pierres": [(1, (0.30, 0.50), "pierre"), (3, (0.15, 0.28), "caillou")], "moellons": 2, "tailles_des_moellons": (0.50, 0.70)},
        {"porte": 4, "etale": 1.0, "coeur": (0.55, 0.60), "taille_du_coeur": "pierre", "niveau": (0.5, 1.0),
         "pierres": [(1, (0.30, 0.50), "pierre"), (3, (0.15, 0.28), "caillou")], "moellons": 2, "tailles_des_moellons": (0.50, 0.70)},
    ],
    "cairn": [
        {"porte": 0, "etale": 0.90, "coeur": (0.80, 0.90), "taille_du_coeur": "pierre", "niveau": (0.80, 1.0),
         "pierres": [(22, (0.20, 0.32), "pierre"), (8, (0.08, 0.14), "caillou")], "moellons": 0, "tailles_des_moellons": (0.0, 0.0)},
        {"porte": 1, "etale": 0.90, "coeur": (0.80, 0.85), "taille_du_coeur": "pierre", "niveau": (0.80, 1.0),
         "pierres": [(16, (0.26, 0.40), "pierre")], "moellons": 0, "tailles_des_moellons": (0.0, 0.0)},
        {"porte": 2, "etale": 0.90, "coeur": (0.80, 0.80), "taille_du_coeur": "pierre", "niveau": (0.85, 1.0),
         "pierres": [(11, (0.36, 0.55), "pierre")], "moellons": 0, "tailles_des_moellons": (0.0, 0.0)},
    ],
}

# Pièces rapportées d'un décor, d'un autre matériau que la pierre : son matériau ; la boîte de la recette qui la porte ;
# `ancrage`, ce dont elle descend sous cette boîte (fraction de sa hauteur) ; son profil (`geometrie.profilee`).
RAPPORTS = {
    "cairn": [{"materiau": "bois", "porte": 4, "ancrage": 0.9,
               "profil": ((0.0, 1.0, 1.0, 0.3), (0.90, 0.85, 0.85, 0.3), (1.0, 0.55, 0.55, 0.3))}],
    "bouche-de-grotte": [{"materiau": "ombre", "porte": 6, "ancrage": 0.0,
                          "profil": ((0.0, 1.0, 1.0, 0.45), (1.0, 0.98, 0.98, 0.45))}],
}

PIERRE = ((0.8, 1.3), (0.8, 1.3), (0.5, 0.9))
"""Les demi-côtés (x, y, z) d'une pierre de tas, en fractions de sa taille, chacun tiré entre ses bornes."""

MOELLON = (0.30, 0.10, ((1.0, 1.5), (0.6, 0.85), (0.4, 0.6)))
"""Un moellon de tas : dévers de son lit, jeu de chaque coin (fraction du demi-côté), et ses demi-côtés (longueur,
largeur, hauteur) en fractions de sa taille, chacun tiré entre ses bornes."""

# Mousse d'un décor (`modele.coussin`) : par coussin, la primitive de pierre dont il couvre le dessus, son milieu (en
# demi-côtés), son rayon (fraction du plus petit demi-côté), son épaisseur (fraction de la hauteur de la primitive) ;
# `COUSSIN` : ses côtés, sa bosse (tirée), son profil.
MOUSSES = {"blocs-moussus": ((3, (0.0, 0.0), 0.95, 0.42), (0, (0.58, 0.30), 0.55, 0.28), (0, (-0.60, 0.55), 0.50, 0.24), (1, (0.10, -0.10), 0.85, 0.40), (2, (-0.10, -0.05), 0.85, 0.45))}
COUSSIN = {"cotes": 13, "bosse": (0.62, 1.0), "profil": ((0.0, 1.0), (0.55, 0.94), (0.90, 0.62))}

# Chaînes au roc : rang de la plaque ; par chaîne, le rang de son cylindre ; `coude` : le point où elle quitte la roche
# (parts de l'écart de la plaque au cylindre, part de la hauteur de la plaque) ; un maillon : rayon, fer (m), segments du
# tour et de la section, son pas (en rayons) ; `cheville` : rayon et fer du fer qui la finit (m) ; `recul` : ce dont elle pend en
# retrait de l'axe du cylindre, vers la roche (m) ; `boulons` : leur
# place (demi-côtés de la plaque), leur rayon et leur saillie (m).
CHAINES = {"plaque": 4, "chaines": (5, 6, 7), "coude": (0.82, 0.68), "maillon": (0.085, 0.021, (8, 4), 1.45), "cheville": (0.12, 0.028, (12, 5)), "recul": 0.06,
           "boulons": (0.72, 0.045, 0.035), "chanfrein": 0.02}

# Coraux (`modele.corail`) : par décor, (rang du cylindre, matériau, tiges, ouverture de l'éventail en parts de la hauteur).
# `CORAIL` : `bord` : la part de sa portée jusqu'à l'enveloppe où s'arrête une tige ; hauteur d'une tige (part de celle du cylindre, tirée) ; son arc (part de l'ouverture, part de la hauteur) ;
# ses rayons au pied et au bout (parts de l'apothème) ; ses rameaux : places sur la tige, écart d'azimut (degrés),
# portée et montée (parts de la hauteur) ; `cotes` ; `pas`.
CORAUX = {
    "recif-de-corail": ((1, "orange", 7, 0.32), (2, "rouge", 8, 0.30), (3, "rose", 7, 0.36), (4, "rose", 5, 0.34)),
    "recif-d-ossements": ((7, "rouge", 7, 0.26),),
}
CORAIL = {"haut": (0.60, 0.90), "bord": 0.72, "arc": ((0.0, 0.0), (0.55, 0.50), (1.0, 1.0)), "rayons": (0.26, 0.10), "pas": 2, "cotes": 4,
          "rameaux": ((0.45, 55, 0.18, 0.26), (0.68, -60, 0.14, 0.22)), "boule": 1.9}

# Ossements du récif : rang de l'échine et des trois côtes de la recette, qui donnent leur hauteur et leur portée ; `vertebres` :
# leur nombre, leur rayon (en apothèmes), leur hauteur (part de leur pas) ; `cotes_du_thorax` : leur courbe (part de
# la portée sur x, écart en demi-largeur, montée en parts de la portée), leurs rayons (m), entre deux rangs de la
# recette une côte de plus ; `cranes` : rangs de leurs boîtes ; `crane` : profil de la voûte (hauteur et part des
# demi-côtés), orbites (azimut, hauteur, rayon en parts du demi-côté), nez, mâchoire (bas et haut, part), `pans`.
CAGE = {
    "echine": 1, "cotes_de_la_recette": (2, 3, 4), "vertebres": (9, 1.0, 0.72), "arc": ((0.0, 0.0, 0.0), (0.22, 0.85, 0.10), (0.62, 1.0, 0.06), (0.95, 0.55, -0.10), (1.02, 0.12, -0.16)),
    "rayons": (0.036, 0.018), "pans": 5, "pas": 2, "cranes": (5, 6),
    "crane": {"profil": ((-0.30, 0.55), (-0.10, 0.88), (0.25, 1.0), (0.62, 0.90), (0.88, 0.55)), "cotes": 14, "orbites": (30, 0.02, 0.24), "nez": (0, -0.24, 0.11),
              "machoire": (-1.0, -0.28, 0.58, 0.45), "dents": 5},
}
