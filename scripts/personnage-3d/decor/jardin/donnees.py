"""Données des jardins à la française (#7264) : un GLB par décor `haie-de-buis`, `if-taille` et `massif-de-fleurs` de
`src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère (x à
l'est, le front de la recette vers -y, z vers le haut).

- `haie-de-buis` : un pied de pierre, une charmille taillée au cordeau, d'un seul tenant ; bouts à plat, elle s'aboute ;
- `if-taille` : une motte de terre, un cône serré, une boule à sa pointe ;
- `massif-de-fleurs` : une bordure de pierres, la terre, des touffes et leurs fleurs de trois couleurs."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

PIERRE = {"pierre": ("corps", "pierre-atre")}
TERRE = {"terre": ("cuir", "terre-battue")}
FEUILLAGE = {"feuillage": ("vegetal", "feuillage")}
MATERIAUX = {
    "haie-de-buis": {**PIERRE, **FEUILLAGE},
    "if-taille": {**TERRE, "aiguilles": ("vegetal", "ramure-d-if")},
    "massif-de-fleurs": {**PIERRE, **TERRE, **FEUILLAGE, "rouge": ("accent", "chapeau-rouge"), "blanche": ("vet1", "petale"),
                         "orange": ("vet2", "toile-orange")},
}

BUDGET_TRIANGLES = {"haie-de-buis": 1200, "if-taille": 900, "massif-de-fleurs": 3400}

ANGLE_LISSE = {"pierre": 25, "terre": 40, "feuillage": 5, "aiguilles": 5, "rouge": 40, "blanche": 40, "orange": 40}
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

# Massif : rangs de la bordure et de la terre ; pierres par long et par petit côté, leur largeur (m) ; touffes et fleurs
# en quinconce (rangs, files) ; une fleur : ses pétales, leur rayon et leur bombé (m), la hauteur où elle s'ouvre (tirée).
MASSIF = {"bordure": 0, "terre": 1, "pierres": (5, 2), "large": 0.09, "joint": 0.01, "rangs": 4, "files": 9,
          "touffe": {"cotes": 6, "bosse": (0.7, 1.0), "rayon": (0.075, 0.105), "haut": (0.16, 0.26), "profil": ((0.0, 0.7), (0.45, 1.0), (0.8, 0.6))},
          "fleur": {"rayon": (0.050, 0.072), "haut": (0.34, 0.48), "profil": ((0.0, 0.3), (1.0, 1.0)), "cotes": 6, "epais": 0.035, "tige": 0.006}}
