"""Données de l'horlogerie (#5215) : un GLB par décor `cadran-d-horloge` et `engrenage-geant` de `src/data/props.json`,
bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`). Illustration directrice : le dessin `svg` de
chaque décor dans `props.json`. Un angle est en degrés depuis midi, dans le sens des aiguilles ; sauf mention, une cote
est en fraction du rayon de la roue ou du cadran.

- `cadran-d-horloge` : un disque de bronze couché contre ses gravats, un quartier rompu entre quatre et cinq heures,
  tombé à plat devant ; l'anneau clair des heures, ses chiffres romains et ses minutes, un filet d'or au bord, le
  soleil gravé, la fente de bord à bord, deux aiguilles de fer tordues qui décollent, la poutre du beffroi.
- `engrenage-geant` : une roue de seize dents enfoncée dans le pavé, sa jante à listel riveté, cinq rais devant un
  voile sombre, le moyeu, l'arbre de fer rompu, les pierres soulevées.

Écarts au dessin, tenus par l'enveloppe : les aiguilles se relèvent moins ; les veines vertes et le vert-de-gris, qui
sont une teinte du dessin, ne sont pas modelés.

Matières : celles des recettes ; le corps du cadran prend `bronze-patine`, pour que ses rais et son filet de
`laiton-dore` s'en détachent ; `cire` pour l'anneau des heures, `ombre` pour ses chiffres et la fente."""

REFERENCES = ("dessin `svg` de la fiche dans `src/data/props.json`",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
COMMUNS = {"pierre": ("corps", "pierre-atre"), "bronze": ("metal2", "bronze-patine"), "fer": ("metal", "fer-noirci")}
MATERIAUX = {
    "cadran-d-horloge": {**COMMUNS, "or": ("metal2", "laiton-dore"), "email": ("corps", "cire"), "encre": ("accent", "ombre"),
                         "bois": ("bois", "bois-chene")},
    "engrenage-geant": COMMUNS,
}

BUDGET_TRIANGLES = {"cadran-d-horloge": 3600, "engrenage-geant": 2000}

ANGLE_LISSE = {"pierre": 25, "bronze": 30, "fer": 35, "or": 30, "email": 30, "encre": 30, "bois": 40}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

PIERRE = {"pans": 6, "jeu": (0.85, 1.1), "lits": ((0.0, 1.0), (0.82, 0.92), (0.97, 0.75)), "penche": 0.28}
"""Pierre ébranlée (`modele.pierre`)."""

CADRAN = {
    "tranches": (0, 1, 2, 3, 4, 5, 6, 7), "pierres": (11, 12, 14, 16), "poutre": 13, "quartier": 15,
    "rayon": 0.97,
    # Disque : `rayon` (part de la demi-longueur de la plus longue tranche) ; angles de la brèche, bord cassé (part de l'angle depuis son début, part du rayon), côtés, demi-épaisseur.
    "breche": (128, 160), "cassure": ((0.22, 0.82), (0.02, 0.66), (0.35, 0.52), (0.6, 0.43), (0.88, 0.58), (1.12, 0.73), (0.9, 0.86)),
    "cotes": 60, "epais": 0.035,
    # Anneaux : rayons, saillie, matériau, le premier celui des heures ; `marge`, ce qu'ils laissent à la brèche.
    "anneaux": ((0.63, 0.92, 0.01, "email"), (0.935, 0.985, 0.018, "or"), (0.59, 0.62, 0.014, "or")), "marge": 5,
    "soleil": {"rais": 12, "moyeu": 0.16, "bout": 0.5, "ouvre": 14, "haut": 0.012},
    "heures": ("XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"),
    "chiffres": {"bornes": (0.665, 0.855), "chasse": {"I": 0.04, "V": 0.115, "X": 0.12}, "jour": 0.02, "graisse": 0.028, "epais": 0.006},
    "minutes": 60, "graduation": (0.875, 0.915),
    "fente": {"ligne": ((0.985, 322), (0.86, 317), (0.75, 325), (0.59, 318), (0.45, 330), (0.2, 325), (0.12, 60), (0.31, 128), (0.45, 146)),
              "large": 0.022, "haut": 0.007},
    # Aiguilles : points (rayon, angle, levée, part de leur largeur), largeur ; `lame`, leur épaisseur.
    "aiguilles": ((((0.17, 238, 0.03, 0.7), (0.17, 60, 0.035, 1.0), (0.4, 57, 0.045, 0.8), (0.55, 48, 0.06, 0.6), (0.62, 38, 0.075, 0.5), (0.63, 34, 0.08, 1.7),
                    (0.8, 22, 0.1, 0.05)), 0.09),
                  (((0.14, 82, 0.05, 0.7), (0.15, 262, 0.05, 1.0), (0.32, 266, 0.055, 0.8), (0.43, 277, 0.07, 0.6), (0.45, 283, 0.075, 1.6), (0.6, 298, 0.1, 0.05)), 0.12)),
    "lame": 0.014, "axe": ((0.095, 0.07, "bronze"), (0.06, 0.085, "or")),
    # Quartier tombé : son contour (parts des demi-côtés de sa boîte), épaisseur (part de sa hauteur), part qu'en garde
    # l'émail, son chiffre et l'angle de celui-ci.
    "tombe": {"contour": ((-1.0, 0.55), (-0.85, -0.6), (-0.35, -0.95), (0.3, -0.9), (0.85, -0.45), (1.0, 0.35), (0.55, 0.3), (0.35, 0.95), (-0.1, 0.6),
                          (-0.5, 0.9)),
              "epais": 0.55, "email": 0.72, "mot": "V", "tourne": 150},
}

ENGRENAGE = {
    "moyeu": 9, "arbre": 10, "dents": (11, 12, 13, 14, 15, 16, 17, 18, 19, 20), "pierres": (21, 22, 23, 24),
    # Roue : dents, angle de la première ; contour d'une dent (part de son pas, part du rayon) ; `jante`, son rayon du
    # dedans ; `listel` : ses rayons, sa saillie (part de la demi-épaisseur) ; `voile`, sa demi-épaisseur (part de même).
    "nombre": 16, "tour": 4, "dent": ((0.0, 0.85), (0.22, 0.85), (0.32, 1.0), (0.68, 1.0), (0.78, 0.85)), "jante": 0.68,
    "listel": (0.7, 0.8, 0.16), "voile": 0.18, "rais": 5, "rai": (0.13, 0.09), "rivets": 14, "rivet": 0.022,
    "profil": ((0.0, 0.9), (0.06, 1.0), (0.3, 1.0), (0.7, 1.0), (0.94, 1.0), (1.0, 0.9)), "fusee": ((0.0, 1.0), (0.85, 1.0), (1.0, 0.8)),
}
