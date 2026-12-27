"""Données des constructions nordiques (#7460) : un GLB par décor `maison-longue-sur-pilotis`, `cabane-sur-pilotis`,
`masure-de-bois-flotte`, `drakkar`, `pirogue`, `poteau-sculpte`, `sechoir-a-poisson` et `torche-plantee` de
`src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dont chaque pièce reprend
le milieu et les cotes. Aucune illustration au corpus : proportions d'adaptation, en fractions de la primitive de la
recette que nomme le rang.

- `maison-longue-sur-pilotis` et `cabane-sur-pilotis` : des pieux et leurs moises, un plancher de planches, des murs de
  planches dressées entre poteaux corniers et lisses, montées en pignon jusque sous le chaume, un toit de chaume à deux
  versants en rangs de bottes, sa panne faîtière et ses planches de rive, une porte à cadre, une échelle ; la cabane a
  deux étages, le second débordant sur sa sablière.
- `masure-de-bois-flotte` : des planches de rebut inégales, un toit de chaume à un versant, l'auvent sur ses deux perches.
- `drakkar` : une coque à clins relevée aux deux bouts, l'étrave en tête de dragon à crête, l'étambot recourbé, bancs,
  boucliers au plat-bord, mât haubané, vergue et voile ferlée sous ses rabans.
- `pirogue` : un tronc creusé aux bouts relevés, ses bancs, sa pagaie couchée.
- `poteau-sculpte` : un fût à bagues cerclé de deux entrelacs, ses bandes peintes, la tête de bête et sa crête.
- `sechoir-a-poisson` : deux chevalets, deux perches, des poissons fendus pendus par la queue.
- `torche-plantee` : une hampe, sa corbeille de fer, sa flamme.

Matières : celles des recettes. Les deux maisons prennent `ombre`, que la recette de la cabane ne nomme pas, pour leurs
ouvertures ; le drakkar `toile-rouge` et `fer-noirci` pour ses boucliers et `corde` pour ses manœuvres ; le
poisson séché, `peau-morte`, là où sa recette nomme `ecaille`."""

REFERENCES = ("aucune illustration au corpus",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
BOIS, VIEUX = {"bois": ("bois", "bois-chene")}, {"vieux": ("bois", "bois-mort")}
TOIT, OMBRE = {"chaume": ("corps", "paille")}, {"ombre": ("accent", "ombre")}
MATERIAUX = {
    "maison-longue-sur-pilotis": {**BOIS, **VIEUX, **TOIT, **OMBRE},
    "cabane-sur-pilotis": {**BOIS, **VIEUX, **TOIT, **OMBRE},
    "masure-de-bois-flotte": {**VIEUX, **TOIT, **OMBRE},
    "drakkar": {**BOIS, "toile": ("vet1", "toile-ecrue"), "peint": ("vet2", "toile-rouge"), "fer": ("metal", "fer-noirci"), "corde": ("accent", "corde")},
    "pirogue": {**VIEUX, **BOIS},
    "poteau-sculpte": {**BOIS, "peint": ("vet1", "toile-rouge")},
    "sechoir-a-poisson": {**VIEUX, "poisson": ("corps", "peau-morte")},
    "torche-plantee": {**VIEUX, "fer": ("metal", "fer-noirci"), "braises": ("accent", "braises")},
}

BUDGET_TRIANGLES = {"maison-longue-sur-pilotis": 6500, "cabane-sur-pilotis": 6500, "masure-de-bois-flotte": 2500, "drakkar": 5500,
                    "pirogue": 1000, "poteau-sculpte": 2200, "sechoir-a-poisson": 3800, "torche-plantee": 900}

ANGLE_LISSE = {"bois": 35, "vieux": 35, "chaume": 25, "ombre": 30, "toile": 50, "peint": 30, "fer": 40, "corde": 60, "poisson": 25, "emet": 30}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

# Pilotis d'une maison : `pieu` : profil (`geometrie.tourne`), `cotes` ; `moise` : demi-côtés (m) des deux longues poutres
# qui coiffent les pieux.
PIEU, COTES_DU_PIEU, MOISE = ((0.0, 1.0), (0.55, 0.92), (1.0, 0.86)), 7, (0.085, 0.10)

# Plancher : nombre de planches, jour entre deux (part de leur largeur), jeu de leur longueur (part, tiré).
PLANCHER = {"jour": 0.05, "bout": (0.0, 0.035), "large": 0.30}

# Mur de planches dressées (`modele.murs`) : `large` : largeur visée d'une planche (m) ; `epais` ; `croise` : ce dont une
# planche passe sous sa voisine (part) ; `jeu` : ce dont sa tête s'arrête plus bas (m, tiré) ; `cornier` et `lisse` :
# demi-côtés des poteaux d'angle et des lisses (m).
MUR = {"large": 0.29, "epais": 0.045, "croise": 1.10, "jeu": (0.0, 0.0), "cornier": 0.075, "lisse": (0.045, 0.035)}
REBUT = {"large": 0.24, "epais": 0.05, "croise": 1.12, "jeu": (0.0, 0.05), "cornier": 0.06, "lisse": (0.040, 0.035)}

# Chaume d'un versant (`modele.chaume`) : `rangs` ; `recouvrement` (part d'un rang) ; `botte` : largeur visée d'une botte
# (m) ; `ecart` de leurs joints (`geometrie.partage`) ; `epais` (m) ; `frange` : ce dont une botte s'arrête avant son
# égout (part d'un rang, tiré) ; `sous` : épaisseur du voligeage (m). `faite` : rayon du boudin de faîte (m), ses liens
# (distance visée, m) ; `rive` : demi-côtés de la planche de rive (m).
CHAUME = {"rangs": 6, "recouvrement": 0.55, "botte": 0.42, "ecart": 0.18, "epais": 0.085, "frange": (0.0, 0.22), "sous": 0.05}
FAITE, RIVE = (0.13, 0.80), (0.035, 0.095)

# Porte (`modele.porte`) : demi-largeur du cadre et sa saillie (m). Échelle : demi-écart des montants, rayon, barreaux.
CADRE_DE_PORTE, ECHELLE = (0.06, 0.05), (0.24, 0.035, 6)

# Maisons : rangs des pieux, du plancher, des étages [(corps, matériau de ses murs)], des versants. `porte` : (étage,
# milieu en demi-côtés de sa façade, demi-largeur et hauteur en m) ; `fenetres` [(étage, face, milieu en demi-côtés,
# demi-largeur, hauteur du bas et haut en m)] ; `sabliere` : rang de la ceinture entre deux étages, s'il en est une ;
# `echelle` : son milieu (x, m).
MAISONS = {
    "maison-longue-sur-pilotis": {
        "pieux": (0, 1, 2, 3, 4, 5, 6, 7), "plancher": 8, "etages": ((9, "bois"),), "sablieres": (), "versants": (10, 11),
        "porte": (0, -0.12, 0.40, 1.40), "echelle": -0.4,
        "fenetres": ((0, 1, 0.60, 0.26, 0.80, 1.25), (0, 1, -0.72, 0.26, 0.80, 1.25)),
    },
    "cabane-sur-pilotis": {
        "pieux": (0, 1, 2, 3), "plancher": 4, "etages": ((5, "vieux"), (7, "bois")), "sablieres": (6,), "versants": (8, 9),
        "porte": (0, 0.30, 0.38, 1.30), "echelle": 0.35,
        "fenetres": ((1, 1, -0.45, 0.24, 0.45, 0.90), (1, 1, 0.45, 0.24, 0.45, 0.90), (0, 1, -0.55, 0.22, 0.65, 1.05)),
    },
}

# Masure : rangs du corps, du versant, de la porte et des perches ; `fut` : profil d'une
# perche, `monte` : ce dont elle dépasse son cylindre (part de sa longueur) ; `sous` : ce dont un mur s'arrête sous le
# versant (en épaisseurs du chaume et de sa volige) ; `chaume` comme `CHAUME`.
MASURE = {"corps": 0, "versant": 1, "porte": 2, "perches": (3, 4), "fut": ((0.0, 1.0), (0.5, 0.85), (1.0, 0.75)), "monte": 0.68, "sous": 0.95,
          "chaume": {"rangs": 4, "recouvrement": 0.6, "botte": 0.40, "ecart": 0.22, "epais": 0.075, "frange": (0.0, 0.30), "sous": 0.05}}

# Drakkar, en mètres dans le repère de la recette (x vers l'étrave, h vers le haut). `rangs` : étrave, étambot, mât, vergue.
# `maitre` : demi-largeur au plat-bord et demi-longueur de la coque, exposant de sa finesse ; `tonture` : hauteur du
# plat-bord au milieu, ce dont il monte au bout, exposant ; `quille` : hauteur du fond, ce dont il monte au bout, exposant ;
# `galbe` : la section, du fond au plat-bord (part de la demi-largeur, part de la hauteur) ; un clin par tronçon, épais de
# `clin`, `stations` ; `etrave`, `etambot` : (x, h) de leur courbe, `membrure` : rayons au pied et au bout, côtés ;
# `tete` : sections de la tête de bête (x, h, demi-largeur, demi-hauteur) ; `machoire` ; `ovale` : leur contour ; `cornes` ; `crete` : nombre de
# dents, leur demi-côté et leur longueur ; `bancs` : leurs x, demi-largeur, épaisseur ; `boucliers` : leurs x, hauteur,
# rayon, épaisseur, côtés, umbo (rayon, saillie) ; `voile` : ses sections (part de la demi-longueur, rayon), côtés ;
# `rabans` : leur nombre ; `haubans` : points d'attache (x, y, h) et hauteur sur le mât (part) ; `filin` : rayon, côtés.
DRAKKAR = {
    "mat": 8, "vergue": 9,
    "maitre": (0.570, 2.62, 2.8), "tonture": (0.82, 0.62, 3.0), "quille": (0.02, 0.62, 6.0),
    "galbe": ((0.03, 0.0), (0.50, 0.08), (0.80, 0.30), (0.93, 0.62), (1.0, 1.0)), "clin": 0.028, "stations": 13,
    "etrave": ((1.98, 0.13), (2.38, 0.37), (2.60, 0.78), (2.68, 1.45), (2.68, 2.20), (2.73, 2.95)),
    "etambot": ((-1.98, 0.13), (-2.38, 0.37), (-2.61, 0.78), (-2.72, 1.40), (-2.74, 1.98), (-2.62, 2.32), (-2.42, 2.34), (-2.38, 2.16), (-2.50, 2.08)),
    "membrure": ((0.085, 0.055), (0.085, 0.035), 6),
    "tete": ((2.64, 3.02, 0.075, 0.13), (2.72, 3.08, 0.095, 0.14), (2.80, 3.10, 0.080, 0.10), (2.90, 3.08, 0.055, 0.065), (2.97, 3.08, 0.040, 0.050)),
    "machoire": ((2.70, 2.96, 0.060, 0.040), (2.82, 2.93, 0.050, 0.028), (2.93, 2.95, 0.030, 0.020)),
    "ovale": ((0.0, -1.0), (-0.8, -0.7), (-1.0, 0.0), (-0.75, 0.75), (0.0, 1.0), (0.75, 0.75), (1.0, 0.0), (0.8, -0.7)),
    "cornes": ((2.70, 3.16), (2.52, 3.26), 0.055, 0.026), "yeux": (2.775, 3.14, 0.024), "crete": (7, 0.028, 0.10),
    "bancs": ((-1.55, -0.95, -0.35, 0.65, 1.25, 1.75), 0.10, 0.035), "plancher": (0.20, 0.72),
    "boucliers": ((-1.50, -0.98, -0.46, 0.06, 0.58, 1.10, 1.62), 0.72, 0.205, 0.030, 12, (0.055, 0.030)),
    "fut": ((0.0, 1.0), (0.12, 1.0), (0.80, 0.70), (0.97, 0.55), (1.0, 0.75)), "cotes": 8,
    "voile": (((-0.96, 0.05), (-0.88, 0.115), (-0.62, 0.09), (-0.45, 0.14), (-0.22, 0.095), (0.0, 0.145), (0.22, 0.095), (0.45, 0.14), (0.62, 0.09), (0.88, 0.115), (0.96, 0.05)), 9),
    "rabans": (-0.75, -0.62, -0.22, 0.22, 0.62, 0.75), "espar": 0.045,
    "haubans": ((-0.75, 0.55, 0.84), (-0.75, -0.55, 0.84), (0.85, 0.55, 0.84), (0.85, -0.55, 0.84), (2.72, 0.0, 2.55), (-2.72, 0.0, 2.05)), "capelage": 0.93,
    "filin": (0.012, 4),
}

# Pirogue, en mètres : `maitre`, `tonture`, `quille` comme `DRAKKAR` ; `section` :
# le dehors puis le dedans, du plat-bord droit au gauche (part de la demi-largeur, part de la hauteur) ; `stations` ;
# `bancs` : leur x, demi-largeur ; `pagaie` : son manche (bouts x, y, h), rayon, sa pelle (longueur, demi-largeur, épaisseur).
PIROGUE = {
    "maitre": (0.31, 1.83, 3.2), "tonture": (0.38, 0.12, 3.0), "quille": (0.0, 0.30, 5.0), "stations": 15,
    "section": ((1.0, 1.0), (0.97, 0.55), (0.72, 0.10), (0.0, 0.0), (-0.72, 0.10), (-0.97, 0.55), (-1.0, 1.0),
                (-0.82, 1.0), (-0.74, 0.50), (0.0, 0.26), (0.74, 0.50), (0.82, 1.0)),
    "bancs": ((-0.85, -0.05, 0.80), 0.085, 0.030), "pagaie": ((-0.75, -0.13, 0.355), (0.62, 0.16, 0.375), 0.018, (0.42, 0.075, 0.012)),
}

# Poteau sculpté : rangs du fût, des bandes, de la tête et de la crête. `fut` : profil à bagues ; `entrelacs` : tours,
# rayon de l'hélice et du cordon (parts de l'apothème), hauteurs (parts), points par tour, côtés ; `tete` : sections le
# long de x (part de la demi-longueur, demi-largeur, bas et haut en demi-côtés, chanfrein) ; `machoire` de même ; `oeil` :
# place (x, z), rayon ; `crocs` : place (x, y), longueur ; `crete` : nombre de lames, leur demi-largeur et leur longueur.
POTEAU_SCULPTE = {
    "fut": 0, "bandes": (1, 2), "tete": 3, "crete": 4, "cotes": 10,
    "profil": ((0.0, 0.98), (0.05, 0.98), (0.06, 0.80), (0.25, 0.80), (0.26, 0.96), (0.38, 0.96), (0.39, 0.80), (0.60, 0.80), (0.61, 0.96), (0.72, 0.96),
               (0.73, 0.78), (0.93, 0.76), (0.94, 0.94), (1.0, 0.90)),
    "bande": ((0.0, 0.96), (0.15, 1.0), (0.85, 1.0), (1.0, 0.96)),
    "entrelacs": (0.80, 0.115, ((0.07, 0.245, 1.0), (0.40, 0.59, 1.5), (0.74, 0.925, 1.5)), 9, 4),
    "tete_forme": ((-1.0, 0.55, -0.70, 0.55, 0.20), (-0.72, 0.85, -1.0, 0.95, 0.22), (-0.20, 0.95, -0.35, 1.0, 0.22), (0.10, 0.80, -0.10, 0.86, 0.20), (0.60, 0.60, 0.0, 0.52, 0.18), (1.0, 0.42, 0.10, 0.40, 0.14)),
    "machoire": ((-0.60, 0.70, -1.0, -0.45, 0.16), (0.20, 0.55, -0.75, -0.40, 0.12), (0.80, 0.34, -0.50, -0.22, 0.10)),
    "oeil": (-0.02, 0.52, 0.17), "crocs": ((0.62, 0.40), (0.35, 0.50)), "croc": (0.07, 0.42),
    "lames": (5, 0.22, 0.95),
}

# Séchoir : rangs des poteaux, des perches, et des rangs de poissons ; `fut` : profil d'un poteau ; `croise` : l'écart de
# sa tête à l'axe (part de celui de son pied) ; `perche` : profil, côtés ; `poissons` : largeur visée de chacun (m) ;
# `contour` d'un poisson fendu pendu par la queue (x en demi-largeurs, z en hauteurs, du bas vers le haut puis retour) ;
# `epais`, `arete` (m) ; `tourne` : ce dont il se balance (degrés, tiré).
SECHOIR = {
    "poteaux": (0, 1, 2, 3), "perches": (4, 5), "poissons": ((6, 0.15), (7, 0.15), (8, 0.16)),
    "fut": ((0.0, 1.0), (0.5, 0.88), (1.0, 0.72)), "cotes": 7, "croise": -0.12, "perche": 0.036,
    "contour": ((0.0, 0.0), (0.45, 0.06), (0.92, 0.22), (1.0, 0.42), (0.62, 0.70), (0.22, 0.86), (0.62, 1.0), (-0.62, 1.0), (-0.22, 0.86), (-0.62, 0.70), (-1.0, 0.42), (-0.92, 0.22), (-0.45, 0.06)),
    "large": 0.40, "epais": 0.016, "arete": 0.008, "tourne": (-24, 24),
}

# Torche : rangs de la hampe, de la corbeille et de la flamme. `hampe` : profil ; `corbeille` : fers, leur courbe (part de
# la hauteur, part du rayon), section (m) ; `cercles` (part de la hauteur, part du rayon), `fer` (m) ; `flammes` : (azimut,
# écart de l'axe, rayon, hauteur, en parts du cylindre) ; `flamme` : profil (part de la hauteur, part du rayon), `cotes`.
TORCHE = {
    "hampe": 0, "corbeille": 1, "feu": 2, "cotes": 8, "hampe_profil": ((0.0, 0.70), (0.04, 0.95), (0.60, 0.85), (1.0, 0.95)),
    "fers": (6, ((0.0, 0.45), (0.25, 0.66), (0.60, 0.88), (1.0, 0.92)), 0.010), "cercles": ((0.12, 0.60), (0.55, 0.86), (0.96, 0.92)), "fer": 0.011,
    "etoupe": ((0.0, 0.40), (0.3, 0.74), (0.8, 0.78), (1.0, 0.55)),
    "flammes": ((0, 0.0, 0.82, 1.0), (40, 0.42, 0.46, 0.62), (160, 0.40, 0.50, 0.72), (280, 0.42, 0.44, 0.55)),
    "flamme": ((-0.10, 0.45), (0.12, 0.92), (0.30, 1.0), (0.55, 0.66), (0.78, 0.30)), "bosse": (0.80, 1.0),
}
