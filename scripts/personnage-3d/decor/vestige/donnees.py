"""Données des vestiges (#7460) : un GLB par décor `stele-glyphee`, `pilier-glyphe`, `serpent-de-pierre`,
`pierre-runique` et `tour-en-ruine` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dont
chaque pièce reprend le milieu et les cotes. Aucune illustration au corpus, la tour exceptée : proportions d'adaptation, en fractions
de la primitive de la recette que nomme le rang.

- `stele-glyphee` : un emmarchement à deux degrés, une dalle dressée, coiffée d'un couronnement à redans ; à son front,
  sous le panneau du disque solaire, un damier de glyphes en relief, chacun dans son cadre.
- `pilier-glyphe` : une base à deux degrés, un fût carré aux arêtes abattues, ses quatre faces couvertes de glyphes, sa
  tête cassée en biais.
- `serpent-de-pierre` : une tête de serpent à plumes au bout de son cou, la gueule ouverte sur l'ombre : la mâchoire et sa
  rangée de dents, deux crocs, le mufle relevé, les arcades, l'œil d'or, l'éventail de plumes d'écaille.
- `pierre-runique` : une pierre levée au contour brut, son serpent de runes en ruban le long du bord, une croix de
  bateliers au milieu, des pierres de calage au pied.
- `tour-en-ruine` : la tour ronde éventrée du fleuve d'Ubersreik, d'après l'illustration du pont vu des quais : un mur rond
  en talus, sa crête rompue en deux cornes, des pierres en saillie, des meurtrières, un éboulis au pied, sous l'eau.

Matières : celles des recettes. Aucun emplacement de palette ne nomme la pierre ni l'écaille : elles prennent `corps`, la
rune et l'ombre `accent`, l'or `metal2`."""

REFERENCES = ("aucune illustration au corpus",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
PIERRE = {"pierre": ("corps", "pierre-atre")}
MATERIAUX = {
    "stele-glyphee": {**PIERRE, "glyphe": ("corps", "pierre-chaos")},
    "pilier-glyphe": PIERRE,
    "serpent-de-pierre": {**PIERRE, "ombre": ("accent", "ombre"), "or": ("metal2", "or-fin"), "plume": ("corps", "ecaille")},
    "pierre-runique": {**PIERRE, "rune": ("accent", "rune-chaos")},
    "tour-en-ruine": {**PIERRE, "ombre": ("accent", "ombre")},
}

BUDGET_TRIANGLES = {"stele-glyphee": 3400, "pilier-glyphe": 4000, "serpent-de-pierre": 2400, "pierre-runique": 1800, "tour-en-ruine": 10500}

ANGLE_LISSE = {"pierre": 25, "glyphe": 25, "ombre": 30, "or": 40, "plume": 30, "rune": 30}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`) : une pierre taillée garde ses arêtes."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

# Glyphes (`modele.glyphes`) : chacun la liste de ses reliefs, des pavés (milieu en x et y, demi-côtés, en demi-côtés de
# sa case ; part de la saillie) : un œil, un compte de points et de barres, une grecque, une main, une gueule. `cadre` :
# demi-largeur du listel et retrait de la case (en demi-côtés de la case) ; `chanfrein` d'un relief (part de son plus
# petit demi-côté).
GLYPHES = (
    ((0.0, 0.0, 0.62, 0.62, 0.45), (0.0, 0.0, 0.30, 0.30, 1.0), (0.0, 0.52, 0.62, 0.10, 0.9)),
    ((-0.45, 0.42, 0.15, 0.15, 1.0), (0.0, 0.42, 0.15, 0.15, 1.0), (0.45, 0.42, 0.15, 0.15, 1.0), (0.0, 0.0, 0.62, 0.12, 0.9), (0.0, -0.42, 0.62, 0.12, 0.9)),
    ((0.0, 0.55, 0.62, 0.11, 0.9), (0.51, 0.05, 0.11, 0.42, 0.9), (0.05, -0.45, 0.56, 0.11, 0.9), (-0.40, -0.12, 0.11, 0.26, 0.9), (-0.08, 0.10, 0.34, 0.11, 0.9)),
    ((0.0, -0.25, 0.42, 0.36, 0.8), (-0.33, 0.38, 0.09, 0.28, 1.0), (-0.11, 0.44, 0.09, 0.30, 1.0), (0.11, 0.44, 0.09, 0.30, 1.0), (0.33, 0.38, 0.09, 0.28, 1.0)),
    ((-0.10, 0.30, 0.52, 0.24, 0.8), (-0.10, -0.42, 0.52, 0.16, 0.8), (0.30, -0.10, 0.12, 0.16, 1.0), (-0.05, -0.08, 0.10, 0.14, 1.0), (0.50, 0.10, 0.12, 0.60, 0.7)),
)
CADRE = (0.10, 0.92)
CHANFREIN = 0.35

# Stèle : rangs de l'emmarchement, de la dalle et du panneau ; `degres` : son profil (`geometrie.profile`) ; `dalle` :
# ses niveaux (part de la hauteur, part du demi-côté sur x, sur y, chanfrein), couronnement à redans compris ; `front` :
# la part de sa demi-épaisseur où affleure son front sous les glyphes ; `damier` : colonnes, rangées, hauteurs où il
# commence et finit (parts de la dalle), sa largeur (part de la dalle) ; `saillie` des glyphes (m). `disque` : son rayon
# (part de la demi-hauteur du panneau), ses côtés, ses rayons, leur demi-largeur et leur portée (parts du rayon).
STELE = {
    "marches": 0, "dalle": 1, "panneau": 2,
    "degres": ((0.0, 1.0, 1.0, 0.03), (0.52, 1.0, 1.0, 0.03), (0.54, 0.90, 0.86, 0.03), (1.0, 0.90, 0.86, 0.05)),
    "corps": ((0.0, 0.94, 0.94, 0.05), (0.78, 0.94, 0.94, 0.05), (0.79, 1.0, 1.0, 0.06), (0.90, 1.0, 1.0, 0.06), (0.91, 0.80, 0.86, 0.06),
              (0.955, 0.80, 0.86, 0.06), (0.96, 0.56, 0.70, 0.06), (1.0, 0.54, 0.68, 0.10)),
    "front": 0.94, "damier": (3, 4, 0.05, 0.62, 0.86), "saillie": 0.030,
    "plaque": 0.92, "disque": (0.60, 16, 8, 0.09, 1.45),
}

# Pilier : rangs de la base, du fût et de la cassure ; `degres` ; `cote` : son demi-côté (part de celui du fût),
# `chanfrein` ; `damier` par face, comme `STELE` ; `eclat` : ce dont chaque sommet de la cassure s'écarte de son plan
# (part de la hauteur du prisme, tiré).
PILIER = {
    "base": 0, "fut": 1, "tete": 2,
    "degres": ((0.0, 1.0, 1.0, 0.03), (0.50, 1.0, 1.0, 0.03), (0.52, 0.84, 0.84, 0.03), (1.0, 0.84, 0.84, 0.05)),
    "cote": 0.92, "chanfrein": 0.08, "damier": (2, 4, 0.05, 0.97, 0.88), "saillie": 0.034, "eclat": (-0.40, 0.0),
}

# Serpent : rangs du socle, du cou, de la mâchoire, du crâne, de l'ombre, de l'œil et de la crête. `socle` : son profil ;
# `cou` : ses sections (part de la hauteur, écart vers le front, demi-côtés x et y, chanfrein, en parts des demi-côtés du
# cou) ; `machoire`, `crane` : sections de l'arrière vers le front (place en demi-longueurs, demi-largeur en part de
# celle de la boîte, dessous et dessus en demi-hauteurs, chanfrein en part de la demi-hauteur) ; `dents` : leur nombre
# par côté, leur demi-côté et leur hauteur (parts de la demi-largeur de la mâchoire), leurs places (demi-longueurs, de la
# première à la dernière), leur écart de l'axe ; `crocs` : place, écart de l'axe, demi-côté, longueur ; `oeil` : place
# (y, z en demi-côtés du crâne), rayon (part de la demi-hauteur), arcade ; `narine` ; `plumes` : nombre, ouverture
# (degrés), longueurs (au milieu, au bord), demi-largeur et demi-épaisseur (parts de la hauteur de la crête), `penche` :
# leur inclinaison vers l'arrière ; `lame` (`geometrie.feuille`).
SERPENT = {
    "socle": 0, "cou": 1, "machoire": 2, "crane": 3, "gueule": 4, "crete": 6,
    "degres": ((0.0, 1.0, 1.0, 0.03), (0.48, 1.0, 1.0, 0.03), (0.50, 0.88, 0.88, 0.03), (1.0, 0.88, 0.88, 0.05)),
    "cou_forme": ((-0.02, 0.05, 1.0, 1.0, 0.20), (0.22, 0.0, 0.90, 0.92, 0.24), (0.24, 0.0, 0.96, 0.98, 0.24), (0.46, -0.05, 0.86, 0.86, 0.24),
                  (0.48, -0.05, 0.92, 0.92, 0.24), (0.72, 0.0, 0.86, 0.88, 0.24), (0.74, 0.0, 0.94, 0.96, 0.24), (1.10, 0.10, 0.90, 1.0, 0.20)),
    "machoire_forme": ((-0.95, 0.86, -0.90, 0.95, 0.30), (-0.40, 0.98, -1.0, 0.70, 0.30), (0.30, 0.90, -0.95, 0.70, 0.30), (0.75, 0.74, -0.70, 1.10, 0.35),
                       (0.98, 0.52, -0.10, 1.50, 0.35)),
    "crane_forme": ((-0.98, 0.70, -0.90, 0.40, 0.25), (-0.70, 0.94, -1.0, 0.80, 0.25), (-0.10, 1.0, -0.95, 0.98, 0.25), (0.15, 0.94, -0.90, 0.92, 0.22),
                    (0.22, 0.84, -0.88, 0.55, 0.22), (0.62, 0.74, -0.80, 0.42, 0.25), (0.80, 0.70, -0.85, 0.80, 0.30), (1.0, 0.50, -0.55, 0.85, 0.35)),
    "dents": (6, 0.075, 0.24, (-0.25, 0.82), 0.72), "crocs": (0.78, 0.46, 0.11, 0.62),
    "oeil": (0.02, 0.22, 0.42, 12), "arcade": ((-0.40, 0.62), (0.34, 0.80), 0.12, 0.16), "narine": (0.92, 0.24, 0.10),
    "plumes": (9, 150, (0.98, 0.62), 0.15, 0.022), "penche": 0.30,
    "lame": {"nervure": ((0.0, 0.0), (0.5, 0.05), (1.0, -0.06)), "pas": 3, "biseau": 0.8,
             "limbe": ((0.0, 0.45), (0.40, 0.90), (0.75, 1.0), (0.92, 0.70), (1.0, 0.12))},
}

# Pierre runique : rangs de la pierre, de sa tête et de la gravure. `contour` : son profil dressé, du pied droit au pied
# gauche (x en demi-largeurs de la pierre, z en parts de la hauteur totale) ; `grain` : ce dont chaque point rentre (part,
# tirée) ; `arete` (m). `ruban` : le chemin du serpent (x, z comme `contour`), demi-largeur, demi-épaisseur, `pas` ;
# `tete_du_ruban` : sa longueur et sa demi-largeur (fois celle du ruban). `runes` : leur nombre, leur demi-hauteur (part
# de la largeur du ruban), leur trait (part) ; `signes` : par rune, ses traits (x0, z0, x1, z1 en demi-hauteurs).
# `croix` : milieu (x, z), branche, demi-largeur (parts de la demi-largeur de la pierre), son moyeu à `pans` côtés ; `calage` : pierres de pied
# (x, y en demi-côtés de la pierre, demi-axe en demi-largeurs).
RUNIQUE = {
    "pierre": 0, "tete": 1, "gravure": 2,
    "contour": ((0.90, 0.0), (0.97, 0.18), (0.95, 0.42), (0.98, 0.62), (0.90, 0.80), (0.66, 0.93), (0.28, 1.0), (-0.18, 0.99), (-0.60, 0.94),
                (-0.88, 0.82), (-0.97, 0.63), (-0.93, 0.40), (-0.98, 0.20), (-0.92, 0.0)),
    "grain": (0.0, 0.03), "arete": 0.07, "front": 0.92,
    "ruban": (((0.66, 0.14), (0.72, 0.34), (0.70, 0.56), (0.60, 0.74), (0.32, 0.86), (-0.10, 0.88), (-0.48, 0.80), (-0.70, 0.62), (-0.72, 0.38),
               (-0.62, 0.20), (-0.28, 0.12), (0.10, 0.16)), 0.150, 0.016, 3), "tete_du_ruban": (2.2, 1.35),
    "runes": (15, 0.68, 0.17),
    "signes": (((0, -1, 0, 1), (0, 1, 0.6, 0.4)), ((-0.4, -1, -0.4, 1), (-0.4, 0.2, 0.5, 0.8)), ((0, -1, 0, 1), (-0.5, 0.3, 0.5, -0.3)),
               ((-0.4, -1, -0.4, 1), (0.4, -1, 0.4, 1), (-0.4, 0.3, 0.4, -0.3)), ((0, -1, 0, 1), (0, 0.3, 0.6, 1), (0, 0.3, -0.6, 1))),
    "croix": (0.0, 0.50, 0.36, 0.085), "pans": 10, "calage": ((0.62, 0.80, 0.26), (-0.70, 0.74, 0.22), (0.05, 0.90, 0.17), (0.85, -0.70, 0.22), (-0.50, -0.85, 0.24)),
    "caillou": {"cotes": 7, "bosse": (0.72, 1.0), "profil": ((0.0, 0.92), (0.45, 1.0), (0.85, 0.62))},
}

# Tour, en mètres : `fond` ; `dehors` : le rayon de son parement (hauteur, rayon) ; `mur` : son épaisseur ; `pans` ;
# `crete` : sa hauteur par azimut (degrés) ; `assise` : la hauteur d'une assise ; `pierres` : leur nombre par tour, la part de
# celles qui saillent, leur saillie ; `couronne` : leur nombre sur la crête, demi-côtés, demi-hauteur ; `taille` d'une pierre
# (`geometrie.moellon`) ; `fentes` : azimut, hauteur, demi-largeur, demi-hauteur ; `eboulis` : azimut, rayon, taille.
RUINE = {
    "fond": -4.0, "dehors": ((-4.0, 4.05), (-1.6, 3.85), (0.6, 3.6), (9.0, 3.42)), "mur": 0.95, "pans": 32,
    "crete": ((0, 8.3), (22, 7.9), (40, 6.4), (62, 6.0), (85, 4.3), (120, 3.4), (150, 3.9), (172, 5.6), (195, 5.9), (210, 7.6), (236, 7.9), (255, 6.7),
              (285, 5.3), (315, 5.9), (338, 7.8), (360, 8.3)),
    "assise": 0.48, "pierres": (17, 0.5, (0.03, 0.11)), "couronne": (30, (0.28, 0.4), 0.2),
    "taille": {"joint": 0.05, "arete": 0.14, "parement": (0.0, 0.05)},
    "fentes": ((25, 3.1, 0.11, 0.62), (250, 4.0, 0.11, 0.62), (190, 1.6, 0.11, 0.55)),
    "eboulis": ((95, 4.3, 0.9), (118, 4.9, 0.7), (140, 4.2, 0.85), (160, 4.8, 0.5), (75, 4.7, 0.5), (300, 4.2, 0.6), (320, 4.6, 0.45)),
    "caillou": {"cotes": 7, "bosse": (0.7, 1.0), "profil": ((0.0, 0.9), (0.4, 1.0), (0.8, 0.6))},
}
