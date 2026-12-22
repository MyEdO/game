"""Données de la barque (#7142), en mètres : la coque `barque-fluviale` de `src/data/vehicles.json`, 5 m au fleuve
(`fluvialLengthM`), « un rameur est la norme » (LDB 70 l.29). Aucune illustration directrice : proportions d'adaptation d'une barque à clins.
Repère de `maille.py` : la proue vers -y ; z = 0 est la flottaison, l'origine le centre du plan de jeu.

Ses parties : le fond plein, trois clins par bord, le tableau et son couronnement, l'étrave, les plats-bords et leurs
tolets, les membrures et leurs varangues, le plancher, deux bancs, un aviron posé sur eux et une glène de cordage.

Abscisse `s` : mètres depuis le milieu, la proue positive."""

# Le plan de jeu (`navire.Coque`) : mètres par case (`sceneMetresPerTile`, LDB 15 l.12), f linéaire sur les trois cases
# du seul pont ouvert, `p`, la proue à f = 0.
CASE = 2.0
CALAGE = {"p": (0.0, 1.0)}
COPLE = {"f": (1 / 3, 2 / 3), "entree": 2.0, "sortie": 2.0}
PONT_PRINCIPAL = 1
# Emprise libre des cases (`navire.emprises`) : pas de la grille de sondes, hauteur d'où chacune descend, écart toléré.
EMPRISE = {"pas": 0.05, "stature": 1.0, "ecart": 0.10}

ANGLE_LISSE = 35                # degrés sous lesquels deux faces voisines se lissent (`maille.objet`)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
MATERIAUX = {"bois": ("bois", "bois-chene"), "vieux": ("bois", "bois-mort"), "corde": ("accent", "corde")}

# Couples de la coque, de la poupe à la proue : s, demi-largeur et z du bouchain, demi-largeur et z de la lisse, z de la
# quille.
COUPLES = [
    (-2.50, 0.583, 0.110, 0.757, 0.951, -0.241), (-2.32, 0.615, 0.110, 0.784, 0.947, -0.273),
    (-2.06, 0.660, 0.110, 0.822, 0.942, -0.302), (-1.77, 0.697, 0.110, 0.852, 0.936, -0.319),
    (-1.45, 0.720, 0.110, 0.868, 0.932, -0.327), (-1.11, 0.735, 0.110, 0.878, 0.927, -0.329),
    (-0.78, 0.744, 0.110, 0.881, 0.922, -0.330), (-0.44, 0.748, 0.110, 0.882, 0.918, -0.330),
    (-0.10, 0.745, 0.110, 0.880, 0.913, -0.330), (0.21, 0.735, 0.110, 0.872, 0.908, -0.330),
    (0.49, 0.717, 0.110, 0.859, 0.902, -0.330), (0.73, 0.692, 0.110, 0.841, 0.896, -0.330),
    (0.96, 0.659, 0.110, 0.814, 0.889, -0.330), (1.17, 0.617, 0.114, 0.780, 0.880, -0.321),
    (1.37, 0.566, 0.120, 0.736, 0.870, -0.305), (1.56, 0.506, 0.128, 0.679, 0.856, -0.282),
    (1.74, 0.435, 0.139, 0.605, 0.836, -0.252), (1.91, 0.356, 0.152, 0.518, 0.812, -0.214),
    (2.07, 0.277, 0.166, 0.416, 0.780, -0.168), (2.22, 0.194, 0.186, 0.281, 0.729, -0.106),
    (2.37, 0.114, 0.208, 0.134, 0.670, -0.034), (2.46, 0.057, 0.223, 0.045, 0.632, 0.020),
]
GALBE = 0.7                     # rondeur de la muraille entre le bouchain et la lisse (0 : droite)
# Le fond : au-dessus de la quille, sa part de la demi-largeur du bouchain ; au retour, sa hauteur et sa part.
FOND = {"quille": 0.68, "retour": (0.14, 0.88)}

# Les clins de chaque bord, du bouchain (0) à la lisse (1), chacun à recouvrement sur celui du dessous ; épaisseur.
CLINS = {"virures": ((-0.03, 0.335), (0.285, 0.67), (0.62, 1.0)), "epaisseur": 0.0285}
PLAT_BORD = {"dedans": 0.016, "dehors": 0.050, "bas": 0.017, "haut": 0.026}
TABLEAU = {"s": (-2.49, -2.42), "hauteurs": (0.0, 0.3, 0.6, 1.0), "encastre": 0.02}
ETRAVE = {"s": (2.39, 2.50), "demi": 0.055, "z": (0.0, 0.70)}

# Membrures : leurs s, la section de la branche (largeur, épaisseur), sa tête ; demi-largeur et z du haut de la varangue.
MEMBRURES = {"s": (-1.72, -1.36, -0.726, 0.10, 1.11, 2.05), "section": (0.066, 0.050), "tete": 0.97, "varangue": (0.033, 0.175)}
# Plancher : bords des lattes en x, jeu entre deux, z ; de l'abscisse arrière à l'avant de chaque latte.
PLANCHER = {"x": (-0.54, -0.319, -0.098, 0.10, 0.291, 0.54), "jeu": 0.012, "z": (0.172, 0.200), "arriere": -2.20,
            "avant": (1.04, 1.13, 0.99, 1.05, 1.06)}
BANCS = {"s": ((-1.08, -0.51), (0.63, 1.20)), "z": (0.762, 0.822)}

# Tolets : les s de chaque paire, leur profil (hauteur sur le plat-bord, rayon), côtés.
TOLETS = {"s": (-1.53, -1.36, 0.18, 0.35), "profil": ((-0.02, 0.0), (-0.02, 0.019), (0.055, 0.019), (0.068, 0.025), (0.080, 0.017), (0.080, 0.0)),
          "cotes": 6}
# Aviron posé sur les bancs : x, z de son axe ; manche (s, rayon) ; pale (s, demi-largeur, demi-épaisseur).
AVIRON = {"x": -0.475, "z": 0.862, "cotes": 6,
          "manche": ((-1.26, 0.034), (0.99, 0.038), (1.46, 0.034), (1.47, 0.046), (1.75, 0.046)),
          "pale": ((-1.93, 0.096, 0.010), (-1.86, 0.137, 0.016), (-1.26, 0.137, 0.016), (-0.98, 0.046, 0.025))}
# Glène de cordage : (x, s) de son centre ; tours (rayon, z) ; rayon du cordage, pans du tour, côtés.
GLENE = {"centre": (0.19, -0.22), "tours": ((0.171, 0.238), (0.112, 0.238), (0.130, 0.296), (0.071, 0.296), (0.171, 0.354), (0.112, 0.354)),
         "cordage": (0.0395, 12, 6)}
