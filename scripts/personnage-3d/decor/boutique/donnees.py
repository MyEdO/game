"""Données des boutiques (#7260) : un GLB par décor de `MATERIAUX`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère (x à l'est, le front de la recette vers -y, z vers le haut).

- `alambic` : un fourneau de brique, une cucurbite de cuivre et son chapiteau, un col vers un matras posé sur un établi garni ;
- `etagere-a-fioles`, `etagere-a-tissus` : un meuble à tablettes, ses rangs de fioles et de pots, ou de rouleaux et de piles ;
- `mur-de-masques` : un panneau à moulure, neuf masques peints ;
- `presentoir-d-expedition` : un râtelier de piolets et de cordes lovées, sur une tablette à lanternes et sacs roulés ;
- `poteau-de-halle` : un dé de pierre, un poteau, deux chapeaux croisés et leurs quatre aisseliers ;
- `pile-de-sacs` : des sacs couchés en lits croisés."""

BOIS = {"bois": ("bois", "bois-chene")}
CORDE = {"corde": ("cuir", "corde")}
MATERIAUX = {
    "alambic": {**BOIS, "brique": ("corps", "brique"), "cuivre": ("metal2", "cuivre"), "vert": ("vet1", "verre-bouteille-vert"),
                "ambre": ("vet2", "verre-bouteille-ambre"), "gres": ("accent", "terre-cuite"), "braise": ("corne", "braises")},
    "etagere-a-fioles": {**BOIS, "vert": ("vet1", "verre-bouteille-vert"), "ambre": ("vet2", "verre-bouteille-ambre"),
                         "gres": ("accent", "terre-cuite"), "emaille": ("corps", "emaille"), "liege": ("cuir", "croute")},
    "etagere-a-tissus": {**BOIS, "rouge": ("accent", "toile-rouge"), "bleu": ("vet1", "toile-bleu-vert"), "ecru": ("vet2", "toile-ecrue"),
                         "ocre": ("cuir", "toile-orange"), "sombre": ("vegetal", "drap-terne"), "laine": ("corps", "laine")},
    "mur-de-masques": {**BOIS, "velours": ("vet1", "velours"), "ivoire": ("corps", "albatre"), "or": ("metal2", "or-fin"),
                       "rouge": ("accent", "toile-rouge"), "bleu": ("vet2", "toile-bleu-vert"), "nuit": ("corne", "encre-noire")},
    "presentoir-d-expedition": {**BOIS, **CORDE, "fer": ("metal", "fer-noirci"), "laiton": ("metal2", "laiton-dore"),
                                "toile": ("vet1", "toile-ecrue"), "cuir": ("corps", "cuir-tanne"), "laine": ("vet2", "laine")},
    "poteau-de-halle": {**BOIS, "pierre": ("corps", "pierre-atre")},
    "pile-de-sacs": {**CORDE, "toile": ("vet1", "toile-de-jute")},
}

BUDGET_TRIANGLES = {"alambic": 5200, "etagere-a-fioles": 7800, "etagere-a-tissus": 4800, "mur-de-masques": 4200, "presentoir-d-expedition": 9000, "poteau-de-halle": 700, "pile-de-sacs": 6400}

ANGLE_LISSE = {"bois": 30, "brique": 30, "pierre": 30, "cuivre": 50, "vert": 50, "ambre": 50, "gres": 50, "emaille": 50, "liege": 50, "rouge": 55, "bleu": 55,
               "ecru": 55, "ocre": 55, "sombre": 55, "laine": 55, "velours": 30, "ivoire": 60, "or": 50, "nuit": 40, "corde": 60, "fer": 35,
               "laiton": 50, "toile": 70, "cuir": 50, "braise": 60}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.006

# Profils tournés (part de la hauteur, part du rayon), du pied au col.
FIOLES = {
    "matras": ((0.0, 0.55), (0.08, 0.86), (0.28, 1.0), (0.46, 0.8), (0.58, 0.32), (0.92, 0.24), (0.95, 0.34), (1.0, 0.34)),
    "flacon": ((0.0, 0.9), (0.04, 1.0), (0.6, 1.0), (0.74, 0.62), (0.8, 0.36), (0.94, 0.34), (0.95, 0.46), (1.0, 0.46)),
    "pot": ((0.0, 0.76), (0.06, 0.9), (0.4, 1.0), (0.76, 0.9), (0.84, 0.72), (0.88, 0.82), (1.0, 0.8)),
}
BOUCHON = ((0.0, 0.8), (1.0, 1.0))

# Alambic : fourneau (rayon, haut), sa gueule ; cucurbite et chapiteau en parts de leur hauteur ; col (points x, z depuis l'axe).
ALAMBIC = {"plateau": 0, "caisson": 1, "fourneau": 2, "cucurbite": 3, "chapiteau": 4, "matras": 5,
           "fourneau_profil": ((0.0, 1.0), (0.1, 1.0), (0.14, 0.93), (0.86, 0.9), (0.9, 1.0), (1.0, 0.96)),
           "cucurbite_profil": ((0.0, 0.6), (0.12, 0.9), (0.35, 1.0), (0.6, 0.9), (0.82, 0.6), (0.9, 0.52), (0.92, 0.62), (1.0, 0.62)),
           "chapiteau_profil": ((0.0, 0.8), (0.1, 0.95), (0.4, 1.0), (0.72, 0.74), (0.92, 0.3), (1.0, 0.12)),
           "col": 0.026,
           "poses": (("flacon", "vert", 0.56, -0.12, 0.034, 0.13), ("pot", "gres", 0.64, 0.12, 0.05, 0.09), ("flacon", "ambre", 0.06, -0.2, 0.035, 0.15), ("pot", "gres", -0.72, -0.2, 0.07, 0.13),
                     ("flacon", "vert", -0.7, 0.2, 0.045, 0.22))}

# Étagères : rangs des montants, du dos et des tablettes, de bas en haut.
RAYONS = {
    "etagere-a-fioles": {"montants": (0, 1), "dos": 2, "tablettes": (3, 4, 5, 6, 7), "corniche": 8},
    "etagere-a-tissus": {"montants": (0, 1), "dos": 2, "tablettes": (3, 4, 5, 6), "corniche": 7, "refend": 8},
}
# Par tablette : (forme, matériau, rayon, hauteur, nombre) ; les verres se posent en façade.
FLACONNAGE = ((("pot", "gres", 0.105, 0.27, 7),), (("flacon", "vert", 0.05, 0.25, 6), ("pot", "emaille", 0.07, 0.19, 5)),
              (("matras", "ambre", 0.07, 0.25, 5), ("flacon", "vert", 0.042, 0.2, 7)), (("flacon", "ambre", 0.036, 0.17, 9), ("matras", "vert", 0.055, 0.2, 5)))
ETOFFES = ("rouge", "ecru", "bleu", "ocre", "laine", "sombre")
ROULEAU = ((0.0, 0.86), (0.03, 1.0), (0.97, 1.0), (1.0, 0.86))

# Masques : (x, z, demi-largeur, demi-hauteur, matériau, coiffe) sur le panneau ; coiffe : rayons, bec, cornes ou aucune.
MASQUES = ((-0.52, 1.6, 0.13, 0.17, "ivoire", "rayons"), (0.0, 1.66, 0.14, 0.18, "or", "rayons"), (0.52, 1.6, 0.13, 0.17, "nuit", "bec"),
           (-0.56, 1.12, 0.13, 0.17, "rouge", "cornes"), (-0.18, 1.14, 0.12, 0.16, "ivoire", None), (0.2, 1.14, 0.12, 0.16, "bleu", None), (0.57, 1.12, 0.13, 0.17, "ivoire", "bec"),
           (-0.36, 0.68, 0.12, 0.16, "bleu", "rayons"), (0.36, 0.68, 0.12, 0.16, "rouge", None))
PANNEAU = {"panneau": 0, "cadre": (1, 2, 3, 4)}

# Présentoir : piolets (x) et cordes lovées (x, rayon) à la barre ; sacs roulés et lanternes (x) sur les tablettes.
EXPEDITION = {"montants": (0, 1), "barres": (2, 3), "tablettes": (4, 5), "piolets": (-0.72, -0.5, -0.28), "cordes": ((0.02, 0.15), (0.38, 0.17), (0.7, 0.14)),
              "lanternes": (-0.68, -0.42), "bobines": (-0.05, 0.2), "sacs": (0.6,), "rouleaux": (-0.6, 0.0, 0.6)}

# Poteau : rangs ; aisselier : pied et tête (m depuis l'axe, sous le chapeau), demi-côtés ; arête (m).
POTEAU = {"de": 0, "fut": 1, "chapeaux": (2, 3), "aisselier": ((0.11, 0.78), (0.6, 0.0), (0.05, 0.06)), "arete": 0.012}

# Sacs : lits (nombre, axe, z) ; profil d'un sac couché du fond au col (part de la longueur, part du rayon).
SACS = {"profil": ((0.0, 0.42), (0.04, 0.78), (0.18, 0.98), (0.5, 1.04), (0.76, 0.96), (0.87, 0.6), (0.905, 0.3), (0.925, 0.3), (0.96, 0.52), (1.0, 0.46)),
        "aplati": 0.78, "lien": (0.915, 0.33), "cotes": 14}
