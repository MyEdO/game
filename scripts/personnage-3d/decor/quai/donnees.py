"""Données du quai (#6477) : un GLB par décor `bitte-d-amarrage`, `grue-de-quai`, `pilotis`, `pieux-d-amarrage`,
`epave-engloutie` et `garde-corps-a-chaines` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa
recette (`gabarit.py`). Aucune illustration au corpus ne montre ces pièces de près : proportions d'adaptation, chacune en
fraction de la primitive qui la porte (son rang dans la recette), dans le repère de `gabarit.py` (x à l'est, le front de
la recette vers -y, z vers le haut) ; le sol de la recette est celui du quai, les deux pièces du fleuve descendent sous lui.

- `bitte-d-amarrage` : un pieu tourné, sa tête en champignon ; la traverse de la recette, à chanfreins arrêtés ; une
  glène d'amarre serrée à son pied.
- `grue-de-quai` : deux semelles en croix ; un mât à chanfreins arrêtés, une jambe de force de chaque bout de semelle
  au mât ; la flèche de la recette, un aisselier de chaque côté du mât ; un treuil à joues entre deux flasques
  plantés, des tours de corde sur son tambour ; une poulie sous le bout de la flèche, la corde du treuil à la poulie
  et de la poulie à la charge ; la charge, un ballot de toile noué en tête.
- `pilotis` : trois pieux battus de hauteurs inégales, la tête abattue ; une moise à chanfreins arrêtés en travers ;
  une glène d'amarre sur le plus court ; une frette de fer sous la tête du plus haut.
- `pieux-d-amarrage` : trois pieux battus dans le lit, penchés l'un vers l'autre, sous une glène ;
- `epave-engloutie` : le mât penché d'une barge coulée, sa vergue et un lambeau de voile, ses membrures et une lisse hors
  de l'eau ;
- `garde-corps-a-chaines` : deux poteaux de fer à pommeau et la chaîne qui pend de l'un à l'autre.

Matières : celles des recettes. Aucun emplacement de palette ne nomme la corde : elle prend `accent`."""

REFERENCES = ("aucune illustration au corpus",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
BOIS = {"bois": ("bois", "bois-chene")}
CORDE = {"corde": ("accent", "corde")}
MATERIAUX = {
    "bitte-d-amarrage": {**BOIS, **CORDE},
    "grue-de-quai": {**BOIS, **CORDE, "toile": ("vet1", "toile-de-jute")},
    "pilotis": {**BOIS, **CORDE, "fer": ("metal", "fer-noirci")},
    "pieux-d-amarrage": {**BOIS, **CORDE},
    "epave-engloutie": {"bois": ("bois", "bois-mort"), "toile": ("vet1", "toile-ecrue"), **CORDE},
    "garde-corps-a-chaines": {"fer": ("metal", "fer-noirci")},
}

BUDGET_TRIANGLES = {"bitte-d-amarrage": 4200, "grue-de-quai": 10500, "pilotis": 4000, "pieux-d-amarrage": 5000,
                    "epave-engloutie": 1700, "garde-corps-a-chaines": 4200}

ANGLE_LISSE = {"bois": 40, "corde": 60, "toile": 60, "fer": 40}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud : un chanfrein garde ses
arêtes, un cordage et un ballot sont ronds."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.08
"""Chanfrein d'une arête de bois adoucie, en fraction du côté du mât."""

# Bitte d'amarrage : rangs du pieu, de sa tête, de la traverse et de la glène dans la recette. `pieu` et `chapeau` :
# leurs profils (`geometrie.tourne`) ; `ancrage` : ce dont la tête descend dans le pieu (part de sa hauteur) ;
# `barre` : le profil de la traverse (`geometrie.profile`) ; `brin` : le rayon de son cordage (m).
BITTE = {
    "pieu": 0, "tete": 1, "traverse": 2, "glene": 3, "cotes": 24,
    "fut": ((0.0, 1.0), (0.90, 0.96), (1.0, 0.90)),
    "chapeau": ((0.0, 0.72), (0.25, 1.0), (0.70, 1.0), (1.0, 0.76)), "ancrage": 0.3,
    "barre": ((0.0, 0.70, 0.70, 0.25), (0.04, 1.0, 1.0, 0.30), (0.96, 1.0, 1.0, 0.30), (1.0, 0.70, 0.70, 0.25)),
    "brin": 0.027,
}

# Grue de quai : rangs des semelles et leur axe, du mât, de la flèche, du treuil, de la charge et de la corde dans la
# recette.
GRUE = {
    "semelles": ((0, "x"), (1, "y")), "mat": 2, "fleche": 3, "treuil": 4, "charge": 5, "corde": 6,
    # Jambe de force : son pied (part de la demi-longueur de sa semelle), sa tête (part de la hauteur du mât), sa
    # demi-largeur et sa demi-épaisseur (fractions du côté du mât). Aisselier : son pied (part de la hauteur du mât),
    # sa tête (part de la portée de la flèche de ce côté), sa section.
    "jambes": (0.86, 0.36, (0.30, 0.22)), "aisseliers": (0.86, 0.55, (0.26, 0.20)),
    # Treuil : côtés et profil de son tambour à joues (`geometrie.tourne`) ; `flasques` : leur place le long de son axe
    # (part de sa demi-longueur), leur tête au-dessus de l'axe (en rayons), leur section (fractions du côté du mât) ;
    # `spires` : demi-largeur de la corde enroulée (part de la demi-longueur du tambour), rayon (fraction du sien).
    "tambour": (10, ((0.0, 0.55), (0.06, 0.55), (0.08, 1.0), (0.13, 1.0), (0.15, 0.66), (0.85, 0.66), (0.87, 1.0),
                     (0.92, 1.0), (0.94, 0.55), (1.0, 0.55))),
    "flasques": (0.78, 1.35, (0.34, 0.20)), "spires": (0.40, 0.80),
    # Poulie : son rayon (fraction du côté de la flèche), sa demi-épaisseur (fraction de son rayon), ses côtés ; `troncons` d'une corde tendue.
    "poulie": (0.45, 0.35, 8), "troncons": 60,
    # Ballot (`geometrie.bossue`) : ses côtés, la part du rayon que garde chacun (tirée), son profil.
    # Ses liens : la hauteur de chacun (part de la sienne), leur rayon (part du sien) et leur demi-épaisseur (m).
    "ballot": {"cotes": 22, "bosse": (0.95, 1.0),
               "profil": ((0.0, 0.5), (0.03, 0.78), (0.1, 0.95), (0.25, 1.0), (0.45, 0.95), (0.62, 0.85), (0.76, 0.66),
                          (0.84, 0.32), (0.87, 0.24), (0.92, 0.42), (0.97, 0.34)),
               "liens": ((0.35, 1.0), (0.87, 0.27)), "lien_m": 0.012},
}

# Pilotis : rangs des pieux, de la moise, de la glène et de la frette dans la recette. `fut` : profil d'un pieu
# (`geometrie.tourne`) ; `brin` : le rayon du cordage de la glène (m) ; `cercle` : profil de la frette.
PILOTIS = {
    "pieux": (0, 1, 2), "moise": 3, "glene": 4, "frette": 5, "cotes": 18,
    "fut": ((0.0, 1.0), (0.90, 0.95), (0.97, 0.86), (1.0, 0.62)),
    "brin": 0.03, "cercle": ((0.0, 0.96), (0.12, 1.0), (0.88, 1.0), (1.0, 0.96)),
}

# Pieux d'amarrage, en mètres : `pieux` (x, y au pied, x, y en tête, hauteur), leur `rayon` ; `glene` : sa hauteur, sa
# longueur, son rayon, celui de son cordage ; `fond` : celui du lit.
PIEUX = {"fond": -4.0, "pieux": ((-0.62, -0.34, -0.2, -0.1, 0.95), (0.6, -0.3, 0.19, -0.1, 0.62), (0.02, 0.62, 0.0, 0.2, 0.36)), "rayon": 0.17,
         "fut": ((0.0, 1.0), (0.93, 0.9), (0.97, 0.84), (1.0, 0.6)), "cotes": 18, "glene": (-0.42, 0.42, 0.46, 0.045)}

# Épave, en mètres : `mat` : pied, tête, rayon ; `vergue` : ses deux bouts, son rayon ; `lambeau` : ses points sous la
# vergue (part de sa longueur, chute) ; `etai` : la corde qui en pend ; `membrures` : leurs places sur x et leur sortie ;
# `lisse` : ses points ; `demi` : la demi-largeur de la coque.
EPAVE = {"fond": -4.0, "mat": ((-0.5, 0.2, -4.0), (0.75, -0.25, 3.3), 0.13), "vergue": ((-0.55, 0.55, 2.15), (1.95, -0.95, 1.45), 0.07),
         "lambeau": ((0.02, 0.5), (0.14, 1.25), (0.28, 0.8), (0.4, 1.7), (0.55, 1.05), (0.7, 0.45)), "epais": 0.012,
         "etai": ((0.7, -0.23, 3.0), (2.9, 0.5, -2.7), 0.018),
         "membrures": ((-2.9, -2.05), (-2.1, -1.55), (-1.3, -1.2), (1.2, -1.45), (2.0, -1.85), (2.8, -2.2)), "demi": 1.05, "bois": (0.07, 0.09),
         "lisse": ((-3.2, -2.3), (-2.1, -1.75), (-1.0, -1.45), (0.0, -1.62))}

# Garde-corps : `poteau` : son profil tourné sur la hauteur et le rayon de la recette ; `chaine` : hauteur de ses
# attaches et sa flèche (m), nombre de maillons, leur rayon et celui de leur fer, segments du tour et de la section.
GARDE = {"poteaux": (0, 1), "cotes": 8, "chaine": (0.84, 0.3, 28, 0.085, 0.017, (12, 5)),
         "poteau": ((0.0, 1.0), (0.06, 1.0), (0.09, 0.55), (0.84, 0.45), (0.86, 0.7), (0.89, 0.7), (0.91, 0.42), (0.95, 0.72), (0.985, 0.6), (1.0, 0.2))}
