"""Données du culte de Sigmar (#7260) : un GLB par décor `autel-de-sigmar`, `pilier-de-nef` et `banc-d-eglise` de
`src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère (x à
l'est, le front de la recette vers -y, z vers le haut).

- `autel-de-sigmar` : deux degrés, un massif à colonnettes d'angle et trois niches, une comète à deux queues entre deux
  marteaux, une table de marbre ; un calice, quatre cierges ; derrière, le marteau dressé sur son socle ;
- `pilier-de-nef` : un socle, une base, un noyau et ses colonnettes baguées, un chapiteau à crochets ;
- `banc-d-eglise` : deux joues découpées, une assise, un dossier."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

PIERRE = {"pierre": ("corps", "pierre-atre")}
MARBRE = {"marbre": ("vet1", "albatre")}
MATERIAUX = {
    "autel-de-sigmar": {**PIERRE, **MARBRE, "tenture": ("vet2", "toile-rouge"), "or": ("metal", "or-fin"), "laiton": ("metal2", "laiton-dore"),
                        "cire": ("corne", "cire"), "flamme": ("accent", "braises")},
    "pilier-de-nef": {**PIERRE, **MARBRE},
    "banc-d-eglise": {"bois": ("bois", "bois-chene")},
}

BUDGET_TRIANGLES = {"autel-de-sigmar": 5200, "pilier-de-nef": 3200, "banc-d-eglise": 500}

ANGLE_LISSE = {"pierre": 32, "marbre": 32, "tenture": 30, "or": 35, "laiton": 45, "cire": 50, "emet": 50, "bois": 30}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

# Autel : rangs dans la recette ; arêtes (m) ; colonnette d'angle (rayon, profil) ; niches (demi-largeur, bas et naissance
# en parts du massif, profondeur du cadre) ; emblèmes en or ; calice et marteau tournés ; cierges (`geometrie.bougie`).
AUTEL = {"degres": (0, 1), "massif": 2, "table": 3, "socle": 4, "manche": 5, "tete": 6, "calice": 7, "cierges": (8, 10, 12, 14), "arete": 0.018,
         "colonnette": (0.062, ((0.0, 1.25), (0.05, 1.25), (0.08, 0.85), (0.86, 0.8), (0.9, 1.0), (0.96, 1.35), (1.0, 1.35)), 12),
         "niche": (0.24, 0.16, 0.6, 0.05), "entraxe": 0.63,
         "calice_profil": ((0.0, 0.8), (0.05, 0.78), (0.1, 0.25), (0.42, 0.2), (0.48, 0.38), (0.54, 0.2), (0.62, 0.55), (0.78, 0.95), (1.0, 1.0)),
         "manche_profil": ((0.0, 1.5), (0.03, 1.5), (0.05, 0.85), (0.3, 0.8), (0.32, 1.15), (0.35, 1.15), (0.37, 0.8), (0.62, 0.8), (0.64, 1.15), (0.67, 1.15),
                           (0.69, 0.8), (0.95, 0.85), (1.0, 1.3)),
         # La tête : abscisse en part de sa demi-longueur, demi-côtés en parts des siens.
         "tete_profil": ((-1.0, 0.86), (-0.92, 1.0), (-0.66, 1.0), (-0.58, 0.72), (-0.3, 0.66), (-0.24, 0.86), (0.24, 0.86), (0.3, 0.66), (0.58, 0.72), (0.66, 1.0),
                         (0.92, 1.0), (1.0, 0.86)),
         "bougie": {"bobeche": ((0.0, 0.0), (0.0, 1.0), (0.6, 1.0), (1.0, 0.8), (1.0, 0.0)), "cire": 0.72,
                    "flamme": (0.9, ((0.0, 0.0), (0.04, 0.12), (0.3, 0.26), (0.6, 0.18), (1.0, 0.0))), "segments": (12, 6)}}

# Pilier : rangs ; noyau et colonnettes (rayon, écart à l'axe) ; bagues (part du fût) ; chapiteau : crochets et leur saillie (m).
PILIER = {"socle": 0, "base": 1, "fut": 2, "corbeille": 3, "tailloir": 4, "noyau": 0.34, "colonnettes": (8, 0.085, 0.36), "bagues": (0.3, 0.64), "bague": (0.05, 0.455),
          "base_profil": ((0.0, 1.0), (0.25, 1.0), (0.38, 0.84), (0.62, 0.8), (0.75, 0.9), (1.0, 0.86)),
          "corbeille_profil": ((0.0, 0.62), (0.1, 0.7), (0.18, 0.62), (0.6, 0.72), (1.0, 0.98)), "crochets": (8, 0.075), "cotes": 24}

# Banc : rangs ; contour d'une joue (parts de sa profondeur, du front, et de sa hauteur) ; arête (m).
BANC = {"assise": 0, "dossier": 1, "joues": (2, 3), "arete": 0.008,
        "joue": ((0.0, 0.0), (0.12, 0.05), (0.08, 0.4), (0.0, 0.47), (0.1, 0.55), (0.45, 0.6), (0.6, 0.72), (0.6, 0.93), (0.72, 1.0), (0.94, 1.0), (1.0, 0.92), (1.0, 0.0))}
