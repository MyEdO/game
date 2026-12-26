"""Données des boutiques (#7260) : un GLB par décor de `MATERIAUX`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère (x à l'est, le front de la recette vers -y, z vers le haut).

- `alambic` : un fourneau de brique, une cucurbite de cuivre et son chapiteau, un col vers un matras posé sur un établi garni ;
- `etagere-a-fioles`, `etagere-a-tissus` : un meuble à tablettes, ses rangs de fioles et de pots, ou de rouleaux et de piles ;
- `mur-de-masques` : un panneau à moulure, neuf masques peints ;
- `presentoir-d-expedition` : un râtelier de piolets et de cordes lovées, sur une tablette à lanternes et sacs roulés ;
- `poteau-de-halle` : un dé de pierre, un poteau, deux chapeaux croisés et leurs quatre aisseliers ;
- `pile-de-sacs` : des sacs couchés en lits croisés ;
- `chevalet-de-menu` : deux panneaux adossés, une volaille et ses légumes peints en relief sur chaque face, d'après
  l'illustration de Morgenseite ;
- `eventaire-de-livres`, `eventaire-d-herbes`, `eventaire-de-curiosites` : la table d'une petite échoppe du Chemin du
  Magicien, un gradin et une perche au fond, un drap devant ; ses livres, ses herbes ou ses amulettes (`EVENTAIRES`)."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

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
    "chevalet-de-menu": {**BOIS, "nuit": ("corne", "encre-noire"), "ecru": ("vet2", "toile-ecrue"), "croute": ("cuir", "croute"),
                         "vert": ("vegetal", "feuillage"), "rouge": ("accent", "chapeau-rouge")},
    "pile-de-sacs": {**CORDE, "toile": ("vet1", "toile-de-jute")},
    "eventaire-de-livres": {**BOIS, "drap": ("vet1", "toile-rouge"), "brun": ("cuir", "cuir-tanne"), "vert": ("vegetal", "drap-terne"),
                            "bleu": ("vet2", "toile-bleu-vert"), "papier": ("corps", "papier"), "gres": ("accent", "terre-cuite"), "plume": ("corne", "plume")},
    "eventaire-d-herbes": {**BOIS, **CORDE, "drap": ("vet1", "toile-ecrue"), "vert": ("vegetal", "feuillage"), "sec": ("vet2", "paille"),
                           "fleur": ("corps", "petale"), "gres": ("accent", "terre-cuite")},
    "eventaire-de-curiosites": {**BOIS, **CORDE, "drap": ("vet1", "velours"), "or": ("metal2", "or-fin"), "ivoire": ("corps", "albatre"),
                                "vert": ("vet2", "verre-bouteille-vert"), "ambre": ("accent", "verre-bouteille-ambre"), "cire": ("corne", "cire")},
}

BUDGET_TRIANGLES = {"alambic": 5200, "etagere-a-fioles": 7800, "etagere-a-tissus": 4800, "mur-de-masques": 4200, "presentoir-d-expedition": 9000, "poteau-de-halle": 700, "chevalet-de-menu": 3200, "pile-de-sacs": 6400,
                    "eventaire-de-livres": 4200, "eventaire-d-herbes": 5600, "eventaire-de-curiosites": 5200}

ANGLE_LISSE = {"bois": 30, "brique": 30, "pierre": 30, "cuivre": 50, "vert": 50, "ambre": 50, "gres": 50, "emaille": 50, "liege": 50, "rouge": 55, "bleu": 55,
               "ecru": 55, "ocre": 55, "sombre": 55, "laine": 55, "velours": 30, "ivoire": 60, "or": 50, "nuit": 40, "corde": 60, "fer": 35,
               "laiton": 50, "toile": 70, "cuir": 50, "croute": 70, "braise": 60, "drap": 60, "brun": 30, "papier": 30,
               "plume": 60, "sec": 60, "fleur": 60, "cire": 50}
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

# Chevalet : `pied`, `tete` d'un panneau (écart du milieu, hauteur) ; sur sa face, en mètres et en part de sa hauteur, les
# lignes de craie (x, part, demi-longueur), le plat et ce qu'il porte (x, part, rayon).
CHEVALET = {"pied": (0.3, 0.0), "tete": (0.03, 1.1), "demi": 0.31, "montant": (0.028, 0.016), "traverses": (0.12, 0.97), "fond": 0.006,
            "craie": ((0.0, 0.88, 0.17), (0.0, 0.81, 0.11), (-0.05, 0.27, 0.14), (0.02, 0.21, 0.16)),
            "plat": (0.0, 0.54, 0.2), "volaille": (0.0, 0.56, 0.07, 0.13), "pilons": ((-0.12, 0.62), (0.12, 0.62)),
            "choux": ((-0.13, 0.47, 0.04), (0.13, 0.47, 0.045), (0.05, 0.445, 0.032)), "pommes": ((-0.05, 0.445, 0.034), (0.0, 0.43, 0.03))}
VOLAILLE = ((0.0, 0.3), (0.15, 0.8), (0.45, 1.0), (0.8, 0.75), (1.0, 0.25))
FRUIT = ((0.0, 0.4), (0.3, 0.95), (0.7, 0.95), (1.0, 0.4))

# Éventaires : rangs de la table ; `drap`, ses plis, leur creux (m) ; `botte`, les brins d'une botte pendue, leur longueur (m) ;
# `feuillet`, sa demi-largeur, sa hauteur, sa courbure (m).
EVENTAIRE = {"plateau": 0, "pied": 1, "drap": 2, "montants": (3, 4), "perche": 5, "gradin": 6, "plis": 6, "creux": 0.018,
             "botte": {"brins": 8, "long": (0.2, 0.3), "ouvert": 0.32, "large": 0.021, "corde": 0.06}, "amulette": {"corde": (0.1, 0.24), "rayon": 0.036},
             "feuillet": (0.085, 0.27, 0.004)}
# Sur le gradin (`haut`) et la table (`bas`) : un `rayon` de livres debout (x, x), une `pile` à plat (x, y, nombre), un livre
# `ouvert` (x, y), des `rouleaux` dans leur pot (x), des `fioles` (forme, matériau, x, y, rayon, hauteur), des `cierges`
# (x, y, rayon, hauteur), des `boules` (x, y, rayon) ; à la perche, des `bottes` ou des `amulettes` (x, matériau), des `feuillets` (x). En mètres, y vers le front.
EVENTAIRES = {
    "eventaire-de-livres": {"rayons": ((-0.64, 0.05), (0.2, 0.64)), "piles": ((-0.52, 0.12, 5), (-0.2, 0.15, 3), (0.56, 0.12, 4)),
                            "ouverts": ((0.2, 0.13),), "plumes": ((0.4, 0.05),), "feuillets": (-0.52, -0.27, -0.02, 0.24, 0.5), "couvertures": ("brun", "vert", "brun", "drap", "bleu")},
    "eventaire-d-herbes": {"bottes": tuple((-0.62 + 0.155 * k, mat) for k, mat in enumerate(("vert", "sec", "fleur", "vert", "sec", "vert", "fleur", "sec", "vert"))),
                           "fioles_hautes": tuple(("pot", "gres", -0.58 + 0.166 * k, 0.0, 0.066, 0.13) for k in range(8)),
                           "touffes": ((-0.55, 0.13, "vert"), (-0.3, 0.15, "fleur"), (-0.05, 0.13, "sec"), (0.2, 0.15, "vert")),
                           "fioles": (("pot", "gres", 0.44, 0.1, 0.09, 0.13), ("pot", "gres", 0.62, 0.17, 0.07, 0.1))},
    "eventaire-de-curiosites": {"amulettes": tuple((-0.6 + 0.12 * k, mat) for k, mat in enumerate(("or", "ivoire", "or", "vert", "ivoire", "or", "ambre", "or", "ivoire", "vert", "or"))),
                                "fioles_hautes": (("matras", "ambre", -0.56, 0.0, 0.06, 0.2), ("flacon", "vert", -0.42, 0.0, 0.04, 0.18), ("matras", "vert", -0.27, 0.0, 0.065, 0.22),
                                                  ("flacon", "ambre", 0.3, 0.0, 0.045, 0.17), ("flacon", "vert", 0.42, 0.0, 0.035, 0.2), ("matras", "ambre", 0.57, 0.0, 0.06, 0.19)),
                                "cierges": ((-0.1, -0.16, 0.028, 0.2), (0.0, -0.17, 0.034, 0.13), (0.1, -0.16, 0.026, 0.24), (0.56, 0.16, 0.03, 0.12), (0.64, 0.12, 0.026, 0.18)),
                                "boules": ((0.0, 0.12, 0.085),), "fioles": (("pot", "ivoire", -0.55, 0.12, 0.07, 0.1), ("pot", "or", -0.34, 0.15, 0.05, 0.08), ("pot", "ivoire", 0.32, 0.14, 0.06, 0.07))},
}
