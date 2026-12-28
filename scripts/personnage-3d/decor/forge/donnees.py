"""Données des forges d'Ubersreik (#7260) : un GLB par décor `bac-de-trempe`, `meule-de-remouleur`, `outils-muraux`,
`presentoir-de-lames` et `bas-fourneau` de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère (x à l'est, le front de la recette vers -y, z vers le haut).
Aucune illustration au corpus : proportions d'adaptation, chacune en fraction de la primitive qui la porte (son rang
dans la recette).

- `bac-de-trempe` : un baquet rond de douves, évasé, cerclé de fer ; l'eau ; une lame qui y trempe, son bas rougi.
- `meule-de-remouleur` : une meule de grès sur son axe, un bâti à quatre pieds, une auge dessous, une manivelle.
- `outils-muraux` : deux tasseaux au mur ; deux marteaux, deux pinces, une lime, un fer à cheval.
- `presentoir-de-lames` : un meuble à trois panneaux, un pupitre de drap, sept lames et leurs manches.
- `bas-fourneau` : une tour de pierres taillées à deux retraits, sa gueule sous un linteau, ses braises."""

REFERENCES = ("aucune illustration au corpus",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
BOIS = {"bois": ("bois", "bois-chene")}
FER = {"fer": ("metal", "fer-noirci")}
ACIER = {"acier": ("metal2", "acier-battu")}
PIERRE = {"pierre": ("corps", "pierre-atre")}
MATERIAUX = {
    "bac-de-trempe": {**BOIS, **FER, **ACIER, "eau": ("accent", "eau-dormante"), "rougi": ("accent", "braises"),
                      "laiton": ("metal", "laiton-dore"), "cuir": ("cuir", "cuir-tanne")},
    "meule-de-remouleur": {**PIERRE, **BOIS, **FER},
    "outils-muraux": {**BOIS, **FER, **ACIER},
    "presentoir-de-lames": {**BOIS, **ACIER, "drap": ("accent", "toile-rouge"), "laiton": ("metal", "laiton-dore")},
    "bas-fourneau": {**PIERRE, "braises": ("accent", "braises")},
}

BUDGET_TRIANGLES = {"bac-de-trempe": 1800, "meule-de-remouleur": 1600, "outils-muraux": 1400,
                    "presentoir-de-lames": 1900, "bas-fourneau": 6000}

ANGLE_LISSE = {"pierre": 30, "bois": 24, "fer": 35, "acier": 30, "laiton": 40, "drap": 30, "eau": 30, "rougi": 30,
               "cuir": 40, "emet": 40}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.006
"""Le chanfrein (m) d'une arête de bois ou de fer."""
TAILLE = {"joint": 0.03, "arete": 0.08, "parement": (0.0, 0.06)}
"""La taille des moellons du fourneau, en fractions de leur demi-hauteur (`geometrie.moellon`)."""

# Baquet : rangs des trois étages de la cuve (du pied au bord), des cercles, de l'eau, de la lame (bas rougi, haut), de
# sa garde, de sa poignée et de son pommeau ; `douves`, leur nombre ; `joint`, écart entre deux (part de leur pas) ;
# `paroi`, épaisseur d'une douve, et `cercle`, celle d'un cercle (m) ; `fond`, hauteur du fond (m).
BAQUET = {"cuve": (0, 1, 2), "cercles": (3, 4), "eau": 5, "rougi": 6, "lame": 7, "garde": 8, "poignee": 9, "pommeau": 10,
          "douves": 16, "joint": 0.004, "paroi": 0.035, "cercle": 0.012, "fond": 0.05}

# Meule : `profil` tourné (part de la largeur, part du rayon) ; `cotes` ; `auge`, épaisseur d'une planche (m).
MEULE = {"meule": 0, "axe": 1, "longerons": (2, 3), "pieds": (4, 5, 6, 7), "auge": 8, "bras": 9, "poignee": 10, "cotes": 24,
         "profil": ((0.0, 0.94), (0.12, 1.0), (0.88, 1.0), (1.0, 0.94)), "noix": (0.09, 0.075), "paroi": 0.03, "traverse": 0.3}

# Outils : rangs des tasseaux, des marteaux (manche, tête), des pinces, de la lime et du fer à cheval ; `chevilles`,
# rayon et longueur (m) ; `pince` : rayon d'une branche (m), hauteur du rivet (part) ; `fer` : son ouverture (degrés).
OUTILS = {"tasseaux": (0, 1), "marteaux": ((2, 3), (4, 5)), "pinces": (6, 7), "lime": 8, "fer_a_cheval": 9, "cheville": (0.012, 0.05),
          "manche": ((0.0, 0.9), (0.2, 1.0), (0.75, 0.75), (1.0, 0.8)), "pince": (0.012, 0.74), "soie": 0.26, "fer": (0.022, 50, 14)}

# Présentoir : `panneaux`, cadre (part de la hauteur) ; lames sur le drap, de gauche à droite : longueur et demi-largeur
# (m), leur fil (contour en parts), leur garde.
LAMES = {"meuble": 0, "pupitre": 1, "faite": 2, "panneaux": 3, "cadre": 0.09, "champ": 0.012, "bord": 0.03,
         "lames": ((0.2, 0.016), (0.24, 0.018), (0.29, 0.022), (0.33, 0.026), (0.28, 0.02), (0.23, 0.018), (0.18, 0.015)),
         "contour": ((0.0, -0.8), (0.55, -1.0), (0.85, -0.6), (1.0, 0.0), (0.85, 0.6), (0.55, 1.0), (0.0, 0.8)), "epais": 0.004,
         "manche": 0.1, "poignee": 0.013, "garde": (1.7, 0.007)}

# Fourneau : les trois corps de la recette, chacun son appareil (`geometrie.appareil`) ; la gueule : ses bornes (parts
# de la largeur du corps, parts de sa hauteur) ; `lit` : ses charbons (`geometrie.charbons`).
FOURNEAU = {
    "corps": ((0, {"assises": 5, "pierres": (3, 4), "queue": 0.3, "ecart": 0.14, "retrait": 0.05}),
              (1, {"assises": 3, "pierres": (3, 3), "queue": 0.34, "ecart": 0.14, "retrait": 0.05}),
              (2, {"assises": 2, "pierres": (2, 2), "queue": 0.45, "ecart": 0.12, "retrait": 0.05})),
    "gueule": (0.17, 0.2, 0.6), "braises": 3, "linteau": 4,
    "lit": {"charbons": 26, "grosseur": (0.12, 0.24), "enfonce": 0.4, "charbon": (0.75, 1.0)},
}
