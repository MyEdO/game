"""Données des plantes de la jungle (#7460) : un GLB par décor `fougere-arborescente`, `palmier`, `bananier`, `fougeres`
et `mais` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dont chaque
pièce reprend le milieu et les cotes. Aucune illustration au corpus : proportions d'adaptation, en fractions de la
primitive de la recette que nomme le rang.

- `palmier` : un stipe fléchi, cerclé des cicatrices de ses vieilles palmes, une gerbe de palmes à folioles couchées
  vers la pointe, qui retombent au bout ; sous elles, une grappe de noix.
- `fougere-arborescente` : le même port, plus trapu ; des frondes plus nombreuses, aux folioles courtes et serrées, et des
  crosses encore enroulées au cœur.
- `fougeres` : trois touffes au sol, chacune une gerbe de frondes.
- `bananier` : trois faux troncs gainés, chacun ses grandes feuilles d'une pièce, bombées puis retombantes.
- `mais` : neuf pieds en carré, chacun sa tige à nœuds, ses feuilles en arc, un épi à l'aisselle et sa panicule.

Matières : celles des recettes, `ecorce`, `feuillage` et `bois-chene` pour les noix ; les épis et les panicules du maïs
prennent `paille`, que sa recette ne nomme pas."""

REFERENCES = ("aucune illustration au corpus",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
MATERIAUX = {
    "fougere-arborescente": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "palmier": {"ecorce": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage"), "noix": ("bois", "bois-chene")},
    "bananier": {"feuillage": ("vegetal", "feuillage")},
    "fougeres": {"feuillage": ("vegetal", "feuillage")},
    "mais": {"feuillage": ("vegetal", "feuillage"), "paille": ("accent", "paille")},
}

BUDGET_TRIANGLES = {"fougere-arborescente": 4500, "palmier": 5200, "bananier": 4000, "fougeres": 6500, "mais": 7500}

ANGLE_LISSE = {"ecorce": 35, "feuillage": 25, "noix": 60, "paille": 40}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`)."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

BORD = 0.85
"""La part de sa portée jusqu'à l'enveloppe (`Gabarit.portee`) où s'arrête une fronde ou une grande feuille."""

# Fronde (`modele.fronde`), en fractions de sa portée : `arc` : son rachis (part de la portée, part de la montée), lissé,
# `pas` points par tronçon ; `rachis` : son rayon au départ et au bout, `cotes` de sa section ; `debut` : le rang du
# premier point du rachis qui porte une paire de folioles ; `foliole` : leur longueur le long du rachis ; `jeu` : part de
# cette longueur, tirée ; `couche` et `tombe` : ce dont elles penchent vers la pointe et vers le bas ; `retombe` : ce dont
# leur bout tombe encore (part de leur longueur) ; `limbe` : leurs sections (part de la longueur, part de la
# demi-largeur) avant la pointe ; `large`, `epais` : leur demi-largeur et leur demi-épaisseur.
PALME = {
    "arc": ((0.0, 0.0), (0.34, 0.85), (0.72, 0.80), (1.0, -0.35)), "pas": 4, "rachis": (0.026, 0.007), "cotes": 4, "debut": 2,
    "foliole": ((0.0, 0.10), (0.25, 0.34), (0.60, 0.36), (1.0, 0.16)), "jeu": (0.85, 1.10), "couche": 0.55, "tombe": 0.42,
    "retombe": 0.22, "limbe": ((0.0, 0.45), (0.45, 1.0)), "large": 0.030, "epais": 0.007,
}
FRONDE = {
    "arc": ((0.0, 0.0), (0.30, 0.80), (0.70, 1.00), (1.0, 0.25)), "pas": 4, "rachis": (0.020, 0.005), "cotes": 3, "debut": 2,
    "foliole": ((0.0, 0.12), (0.35, 0.30), (0.70, 0.22), (1.0, 0.06)), "jeu": (0.88, 1.08), "couche": 0.30, "tombe": 0.25,
    "retombe": 0.12, "limbe": ((0.0, 1.0),), "large": 0.034, "epais": 0.007,
}

# Gerbe (`modele.gerbe`) : par couronne, du bas vers le haut : nombre de frondes ; leur portée (part du rayon du cylindre
# de rang donné, tirée) ; leur montée (part de sa hauteur, tirée) ; leur départ (part de sa hauteur depuis son dessous).
# `coeur` : la distance de leur pied à l'axe (part du rayon) ; `ecart` : ce dont l'azimut de chacune s'écarte (part de
# leur pas, tiré).
GERBES = {
    "palmier": {"rang": 1, "coeur": 0.05, "ecart": 0.18, "fronde": PALME,
                "couronnes": ((6, (0.88, 1.00), (0.10, 0.40), 0.30), (5, (0.72, 0.86), (1.10, 1.40), 0.55))},
    "fougere-arborescente": {"rang": 1, "coeur": 0.06, "ecart": 0.15, "fronde": FRONDE,
                             "couronnes": ((9, (0.90, 1.00), (0.35, 0.60), 0.15), (6, (0.60, 0.74), (1.20, 1.60), 0.50))},
}

# Stipe (`modele.stipe`) : `fut` : le rang de son cylindre ; `fleche` : son axe (part de la hauteur, écart de l'axe sur x
# puis y, en rayons) ; `pas` ; `cernes` : anneaux de cicatrices ; `galbe` : son rayon (part de la hauteur, part du
# rayon) ; `levre` : ce dont chaque cerne ressort (part du rayon) ; `cotes`.
STIPES = {
    "palmier": {"fut": 0, "fleche": ((0.0, -0.35, 0.10), (0.35, 0.25, -0.10), (0.70, 0.20, 0.10), (1.0, 0.0, 0.0)), "cernes": 20,
                "galbe": ((0.0, 1.0), (0.08, 0.74), (0.9, 0.52), (1.0, 0.66)), "levre": 0.14, "cotes": 9},
    "fougere-arborescente": {"fut": 0, "fleche": ((0.0, 0.10, 0.0), (0.5, -0.12, 0.08), (1.0, 0.0, 0.0)), "cernes": 16,
                             "galbe": ((0.0, 1.0), (0.10, 0.78), (0.85, 0.60), (1.0, 0.85)), "levre": 0.22, "cotes": 9},
}

# Noix de palmier : le rang de leur cylindre ; chacune : sa place (en rayons sur x et y, en demi-hauteurs sur z) et son
# demi-axe (part du rayon) ; `forme` : ses sections (part de la longueur, part du demi-axe), `cotes`.
NOIX = {"rang": 3, "places": ((-0.35, 0.10, -0.25, 0.62), (0.40, 0.35, -0.10, 0.58), (0.15, -0.45, -0.35, 0.60)), "cotes": 8,
        "forme": ((0.04, 0.30), (0.20, 0.78), (0.50, 1.0), (0.80, 0.74)), "allonge": 1.25}

# Crosse de fougère au cœur de la gerbe : leur nombre ; leur hauteur (part de celle du cylindre de tête, tirée) ; leur
# spirale (part de la hauteur, écart à l'axe en part de la hauteur) ; `rayons` au départ et au bout (part de la hauteur).
CROSSES = {"rang": 2, "nombre": 4, "haut": (0.80, 1.00), "coeur": 0.16, "pas": 3, "cotes": 5, "rayons": (0.060, 0.028),
           "spirale": ((0.0, 0.0), (0.55, 0.06), (0.92, 0.20), (0.98, 0.42), (0.78, 0.50), (0.70, 0.34), (0.80, 0.30))}

# Touffes de fougères : par cylindre de la recette, la gerbe de ses frondes, comme `GERBES`.
TOUFFES = {"coeur": 0.10, "ecart": 0.20, "fronde": FRONDE,
           "couronnes": ((6, (0.90, 1.08), (0.40, 0.70), 0.05), (4, (0.55, 0.75), (0.80, 0.98), 0.05))}

# Bananier : rangs des faux troncs et du cylindre des feuilles ; `gaine` : profil d'un faux tronc (`geometrie.tournee`),
# `cotes`, `galbe` part de son rayon ; `feuilles` : leur nombre par pied, leur départ (part de la hauteur du pied), leur
# élévation (degrés, tirée), leur longueur (part du rayon du cylindre des feuilles, tirée), leur demi-largeur et leur
# demi-épaisseur (parts de leur longueur) ; `lame` : leur forme (`geometrie.feuille`).
BANANIER = {
    "pieds": (0, 1, 2), "couvert": 3, "cotes": 8,
    "gaine": ((0.0, 1.0), (0.12, 0.84), (0.13, 0.92), (0.45, 0.70), (0.46, 0.78), (0.80, 0.56), (0.81, 0.62), (1.0, 0.30)),
    "feuilles": (6, 0.86, (18, 52), (0.72, 0.98), 0.17, 0.010),
    "lame": {"nervure": ((0.0, 0.0), (0.30, 0.08), (0.65, 0.02), (1.0, -0.34)), "pas": 3, "biseau": 0.8,
             "limbe": ((0.0, 0.10), (0.18, 0.22), (0.32, 0.85), (0.55, 1.0), (0.80, 0.78), (0.94, 0.36), (1.0, 0.05))},
}

# Maïs, par cylindre de la recette, en fractions de sa hauteur : `tige` : son profil (`geometrie.tournee`), la part du
# rayon, `cotes` ; `feuilles` : hauteurs des départs, élévation (degrés, tirée), longueur (tirée), demi-largeur et
# demi-épaisseur (parts de la longueur) ; l'azimut d'une feuille tourne de `quart` degrés d'un nœud au suivant, à `ecart`
# près, ou de celui de `replis` en plus où l'enveloppe la laisse aller le plus loin ; `epi` : sa hauteur, sa longueur, son inclinaison (degrés), son demi-axe, son profil ; `panicule` : son
# départ (part de la hauteur), ses brins, leur portée et leur montée, leur rayon.
MAIS = {
    "tige": (((0.0, 1.0), (0.30, 0.86), (0.31, 1.0), (0.32, 0.84), (0.60, 0.72), (0.61, 0.86), (0.62, 0.70), (0.94, 0.40)), 0.17, 5),
    "feuilles": ((0.16, 0.30, 0.44, 0.58, 0.70, 0.80), (48, 66), (0.20, 0.27), 0.085, 0.008), "quart": 180, "ecart": 34, "replis": (0, 60, 120, 180, 240, 300),
    "lame": {"nervure": ((0.0, 0.0), (0.40, 0.06), (0.72, -0.08), (1.0, -0.52)), "pas": 2, "biseau": 0.8,
             "limbe": ((0.0, 0.55), (0.30, 1.0), (0.70, 0.72), (1.0, 0.04))},
    "epi": (0.52, 0.12, 62, 0.018, ((0.0, 0.45), (0.15, 0.95), (0.60, 1.0), (1.0, 0.35)), 6),
    "panicule": (0.90, 5, 0.035, 0.09, 0.0045),
}
