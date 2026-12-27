"""Données des demeures (#7260) : un GLB par décor de `MATERIAUX`, de `src/data/props.json`, bâti dans l'enveloppe convexe des
primitives de sa recette (`gabarit.py`), dans son repère (x à l'est, le front de la recette vers -y, z vers le haut).

- `comptoir-de-marchand` : un comptoir à panneaux, son registre ouvert, sa balance, son coffret ferré et son encrier ;
- `tapis` : un champ, deux bordures, un médaillon et ses écoinçons, des franges aux deux bouts ;
- `portrait-au-mur` : un cadre doré à moulure, un buste coiffé sur un fond sombre."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

BOIS = {"bois": ("bois", "bois-chene")}
MATERIAUX = {
    "comptoir-de-marchand": {**BOIS, "laiton": ("metal2", "laiton-dore"), "papier": ("vet1", "papier"), "cuir": ("cuir", "cuir-tanne"),
                             "fer": ("metal", "fer-noirci"), "nuit": ("corne", "encre-noire")},
    "tapis": {"rouge": ("accent", "toile-rouge"), "bleu": ("vet1", "toile-bleu-vert"), "ecru": ("vet2", "toile-ecrue"),
              "ocre": ("cuir", "toile-orange")},
    "portrait-au-mur": {"or": ("metal2", "or-fin"), "fond": ("vegetal", "drap-terne"), "peau": ("corps", "albatre"), "habit": ("accent", "velours"),
                        "nuit": ("corne", "encre-noire"), "ecru": ("vet2", "toile-ecrue"), "poil": ("cuir", "cuir-tanne")},
}

BUDGET_TRIANGLES = {"comptoir-de-marchand": 4200, "tapis": 4000, "portrait-au-mur": 1800}

ANGLE_LISSE = {"bois": 30, "laiton": 50, "papier": 40, "cuir": 40, "fer": 35, "nuit": 45, "rouge": 30, "bleu": 30, "ecru": 40, "ocre": 30,
               "or": 40, "fond": 30, "peau": 60, "habit": 50, "poil": 55}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.006

# Comptoir, en rangs de la recette ; `cadre`, largeur du cadre d'un panneau (m) ; `lignes` du registre ; `balance` :
# demi-fléau, hauteur du mât, rayon d'un plateau et sa hauteur (m) ; `piles` de monnaie : (x, y, pièces).
COMPTOIR = {"plinthe": 0, "corps": 1, "panneaux": (2, 3, 4), "plateau": 5, "livre": 6, "coffret": 7, "balance": 8, "encrier": 9,
            "planches": 6, "cadre": 0.06, "lignes": 8, "fleau": (0.2, 0.28, 0.07, 0.05),
            "piles": ((0.33, 0.16, 5), (0.385, 0.13, 8), (0.36, 0.2, 3))}

# Tapis : bordures (retrait au bord de x et de y, haut, matériau) du dessous au dessus ; losange du médaillon et des écoinçons
# (demi-côtés, haut, matériau) ; `franges` : nombre, longueur (m).
TAPIS = {"champ": 0,
         "bandes": ((0.1, 0.0, 0.008, "rouge"), (0.17, 0.07, 0.0095, "ocre"), (0.2, 0.1, 0.0105, "bleu"), (0.36, 0.26, 0.0115, "ecru"), (0.385, 0.285, 0.0125, "rouge")),
         "medaillon": ((0.46, 0.34, 0.0135, "ocre"), (0.42, 0.3, 0.0142, "bleu"), (0.2, 0.14, 0.0149, "ecru"), (0.13, 0.09, 0.0155, "rouge")),
         "fleurs": (0.055, 0.0128, "ocre"), "pas": 0.24, "franges": (38, 0.1)}

# Portrait : cadre en rangs ; silhouettes en parts de la demi-toile (x, z), du fond au front : haut du relief (m), matériau, contour.
OVALE = 14
PORTRAIT = {"toile": 0, "cadre": (1, 2, 3, 4),
            "habit": ((-0.92, -1.0), (0.92, -1.0), (0.8, -0.52), (0.46, -0.32), (0.2, -0.22), (-0.2, -0.22), (-0.46, -0.32), (-0.8, -0.52)),
            "fraise": (0.0, -0.19, 0.36, 0.1), "visage": (0.0, 0.14, 0.27, 0.3), "barbe": (0.0, -0.05, 0.19, 0.16),
            "cheveux": (0.0, 0.2, 0.34, 0.3), "toque": ((-0.44, 0.36), (0.44, 0.36), (0.5, 0.52), (0.3, 0.7), (-0.24, 0.72), (-0.5, 0.56)),
            "plume": ((0.2, 0.5), (0.4, 0.56), (0.62, 0.82), (0.5, 0.86), (0.28, 0.7)),
            "yeux": (0.1, 0.17, 0.035, 0.022), "chaine": ((-0.42, -0.4), (-0.24, -0.66), (0.0, -0.76), (0.24, -0.66), (0.42, -0.4))}
