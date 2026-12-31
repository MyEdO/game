"""Données des jardins à la française (#7264) : un GLB par décor `haie-de-buis`, `if-taille`, `buis-en-pot` et `massif-de-fleurs`
de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère (x à
l'est, le front de la recette vers -y, z vers le haut).

- `haie-de-buis` : un pied de pierre, une charmille taillée au cordeau, d'un seul tenant ; bouts à plat, elle s'aboute ;
- `if-taille` : une motte de terre, un cône serré, une boule à sa pointe ;
- `buis-en-pot` : un pot de terre cuite tourné, un tronc, trois boules de buis étagées ;
- `massif-de-fleurs` : une bordure de pierres, la terre, des touffes de feuilles et leurs fleurs à pétales, de trois couleurs."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

PIERRE = {"pierre": ("corps", "pierre-atre")}
TERRE = {"terre": ("cuir", "terre-battue")}
FEUILLAGE = {"feuillage": ("vegetal", "feuillage")}
MATERIAUX = {
    "haie-de-buis": {**PIERRE, **FEUILLAGE},
    "if-taille": {**TERRE, "aiguilles": ("vegetal", "ramure-d-if")},
    "buis-en-pot": {**TERRE, "pot": ("corps", "terre-cuite"), "tronc": ("bois", "ecorce"), "feuillage": ("vegetal", "feuillage")},
    "massif-de-fleurs": {**PIERRE, **TERRE, "feuilles": ("vegetal", "feuillage"), "rouge": ("accent", "chapeau-rouge"), "blanche": ("vet1", "petale"),
                         "orange": ("vet2", "toile-orange")},
}

BUDGET_TRIANGLES = {"haie-de-buis": 1200, "if-taille": 900, "buis-en-pot": 1600, "massif-de-fleurs": 16000}

ANGLE_LISSE = {"feuilles": 60, "pot": 40, "tronc": 40, "pierre": 25, "terre": 40, "feuillage": 5, "aiguilles": 5, "rouge": 40, "blanche": 40, "orange": 40}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`) : le feuillage reste facetté."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

# Haie : rangs du pied et de la masse dans la recette ; pierres du pied, leur joint (m) ; tronçons le long de la masse,
# points d'un flanc et du dessus, retrait maximal d'un point sous la taille (m).
HAIE = {"pied": 0, "masse": 1, "pierres": 3, "joint": 0.008, "troncons": 18, "flanc": 5, "dessus": 4, "grain": 0.035}

# If : côtés ; profil (part de la hauteur, rayon en m) ; ce que le ciseau laisse d'un rayon (tiré).
IF = {"motte": 0, "haut": 2.42, "cotes": 18, "taille": (0.90, 1.0),
      "profil": ((0.05, 0.40), (0.08, 0.52), (0.16, 0.55), (0.25, 0.51), (0.34, 0.46), (0.43, 0.405), (0.52, 0.35), (0.61, 0.295), (0.70, 0.235),
                 (0.79, 0.175), (0.86, 0.11), (0.885, 0.055), (0.90, 0.055), (0.925, 0.10), (0.955, 0.115), (0.985, 0.08))}

# Buis en pot : le pot, le tronc et les boules dans la recette ; profil du pot (part de la hauteur, du rayon), la terre
# sous son bord (m) ; côtés d'une boule, ses anneaux, et ce que le ciseau laisse d'un rayon (tiré).
BUIS = {"pot": 0, "tronc": 1, "boules": (2, 3, 4), "creux": 0.05, "cotes": 16, "anneaux": 9, "taille": (0.91, 1.0),
        "profil": ((0.0, 0.62), (0.06, 0.66), (0.10, 0.60), (0.40, 0.80), (0.72, 0.90), (0.80, 0.86), (0.84, 1.0), (0.97, 1.0), (1.0, 0.94), (1.0, 0.82), (0.86, 0.80))}

# Massif : rangs de la bordure et de la terre ; pierres par long et par petit côté, leur largeur (m) ; touffes et fleurs
# en quinconce (rangs, files) ; une feuille : sa longueur tirée, sa hauteur, sa largeur et son épaisseur (m), sa nervure (part de
# la longueur, de la hauteur, de la largeur) ; une fleur : ses pétales, en rayons de fleur, et la hauteur où elle s'ouvre (tirée).
MASSIF = {"bordure": 0, "terre": 1, "pierres": (5, 2), "large": 0.09, "joint": 0.01, "rangs": 4, "files": 9,
          "touffe": {"feuilles": 9, "long": (0.11, 0.17), "haut": 0.17, "large": 0.030, "fine": 0.004,
                     "nervure": ((0.0, 0.0, 0.3), (0.35, 0.62, 1.0), (0.75, 0.9, 0.75), (1.0, 0.82, 0.08))},
          "fleur": {"rayon": (0.042, 0.058), "haut": (0.30, 0.46), "petales": 6, "epais": 0.003, "tige": 0.004,
                    "petale": ((0.1, 0.0, 0.16), (0.6, 0.22, 0.42), (1.0, 0.3, 0.2))}}
