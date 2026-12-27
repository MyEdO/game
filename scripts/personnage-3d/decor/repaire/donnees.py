"""Données des repaires (#7875) : un GLB par décor `hutte-de-peaux`, `cercueil-ouvert` et `nid-de-chiffons` de
`src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`). Illustration directrice :
le dessin `svg` de chaque décor dans `props.json`. Cotes en mètres, dans le repère de `gabarit.py` (x à l'est, le front de
la recette vers -y, z vers le haut), sauf là où la table dit une part ; un azimut est un angle en degrés dans le plan du
sol, de +x vers +y, le front à 270.

- `hutte-de-peaux` : un dôme de peaux cousues sur un faisceau de perches, chaque lé sa peau, qui se creuse entre deux
  perches ; les points de couture sur ses joints ; une porte d'ombre en ogive entre deux défenses, un crâne à cornes
  au-dessus ; des pierres sur le pied des peaux ; une corde autour du faisceau.
- `cercueil-ouvert` : une caisse à six pans pleine de terre retournée ; un avant-bras d'os en sort, la main ouverte ; le
  couvercle à six pans, sa croix et ses clous, appuyé contre le flanc du front.
- `nid-de-chiffons` : un bourrelet de paille en couronne, hérissé de brins, autour d'un fond sombre ; trois chiffons
  jetés sur le bourrelet, leurs bouts déchirés, deux points de couture en croix ; deux os croisés au fond ; un crâne posé
  sur le bourrelet, à la place de sa boîte.

Écarts aux recettes, tenus dans leur enveloppe : la hutte est un dôme et non trois tambours ; le nid est creux.

Matières : celles des recettes, plus la `corde` et la `pierre-atre` de la hutte, sa `corne` ; le `noyer` du couvercle, plus
clair que la caisse et la croix, l'`acier-battu` des clous. Aucun emplacement de palette ne nomme la pierre, la terre ni l'os :
ils prennent `corps` ; l'ombre, la corde et la corne, `accent` ; la fourrure et le cuir usé, `cuir`."""

REFERENCES = ("dessin `svg` de chaque fiche dans `src/data/props.json`",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
OS = {"os": ("corps", "os")}
OMBRE = {"ombre": ("accent", "ombre")}
MATERIAUX = {
    "hutte-de-peaux": {"tanne": ("cuir", "cuir-tanne"), "fourrure": ("cuir", "fourrure"), "use": ("cuir", "cuir-use"),
                       "bois": ("bois", "bois-chene"), **OS, **OMBRE, "corne": ("accent", "corne"),
                       "corde": ("accent", "corde"), "pierre": ("corps", "pierre-atre")},
    "cercueil-ouvert": {"bois": ("bois", "noyer"), "caisse": ("bois", "bois-chene"), "terre": ("corps", "terre-battue"),
                        **OS, "clou": ("metal", "acier-battu")},
    "nid-de-chiffons": {"paille": ("vegetal", "paille"), **OMBRE, **OS, "velours": ("vet1", "velours"),
                        "bleu": ("vet2", "toile-bleue"), "drap": ("vet2", "drap-terne")},
}

BUDGET_TRIANGLES = {"hutte-de-peaux": 4600, "cercueil-ouvert": 1500, "nid-de-chiffons": 4200}

ANGLE_LISSE = {"tanne": 40, "fourrure": 40, "use": 40, "bois": 40, "caisse": 30, "os": 50, "ombre": 40, "corne": 50,
               "corde": 50, "pierre": 25, "terre": 35, "clou": 20, "paille": 40, "velours": 55, "bleu": 55, "drap": 55}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.08
"""Chanfrein d'une arête de bois adoucie, en fraction de l'épaisseur de la pièce."""

# Crâne (`crane.crane`) : profil de sa voûte (hauteur et part des demi-côtés), côtés, orbites et nez (azimut depuis le
# front, hauteur, rayon en parts du demi-côté), mâchoire (bas, haut, largeur, fond, en parts), dents.
CRANE = {"profil": ((-0.42, 0.42), (-0.15, 0.80), (0.20, 1.0), (0.60, 0.92), (0.88, 0.58)), "cotes": 12,
         "orbites": (33, 0.12, 0.30), "nez": (0, -0.22, 0.12), "machoire": (-1.0, -0.20, 0.52, 0.42), "dents": 4}

# Hutte. `profil` d'une peau, du sol au faisceau : (hauteur, rayon) ; `epais` d'une peau ; `creux` : ce dont elle rentre
# entre deux perches, en part du rayon ; `pas` : ses tronçons au tour.
# `lés` : (azimuts de ses deux joints, matière, écart de son rayon) ; le front, de 252 à 288, s'ouvre sous `linteau`.
# `couture` : hauteurs du premier et du dernier point d'un joint, leur nombre, demi-longueur et rayon d'un point.
# `porte` : demi-largeur, naissance de l'ogive, sommet, y de sa face et de son fond, côtés de l'ogive ; `porche` : la peau
# tendue autour d'elle, son épaisseur, y de sa face et de son fond, matière.
# `defenses` : leur fil (x du côté droit, y, z), rayons au pied et au bout ; `cornes` : la même chose.
# `pierres` : (azimut, rayon de sa place, son rayon, sa hauteur) ; `pierre` : sa section et son profil (`bossue`).
# `perches` : (azimut du pied, rayon du pied, hauteur du pied ; azimut du bout, son rayon, sa hauteur), `perche` : rayon ;
# `lien` : hauteurs de ses tours, rayon du tour, rayon de la corde.
HUTTE = {
    "profil": ((0.0, 1.36), (0.30, 1.36), (0.62, 1.29), (0.92, 1.17), (1.20, 0.98), (1.45, 0.72), (1.65, 0.42), (1.80, 0.15)),
    "epais": 0.05, "creux": 0.055, "pas": 4,
    "les": ((288, 331, "use", 0.012), (331, 378, "fourrure", 0.03), (378, 427, "tanne", 0.0), (427, 474, "use", 0.02),
            (474, 522, "fourrure", 0.03), (522, 566, "tanne", 0.0), (566, 612, "fourrure", 0.03)),
    "front": ("tanne", 252, 288, 1.10, 0.015),
    "couture": (0.25, 1.42, 6, 0.075, 0.013),
    "porte": (0.33, 0.55, 1.10, -1.37, -1.10, 6), "porche": (0.055, -1.41, -0.90, "use"),
    "defenses": (((0.45, -1.43, 0.0), (0.47, -1.44, 0.35), (0.41, -1.42, 0.75), (0.27, -1.38, 1.05), (0.12, -1.33, 1.18)), (0.075, 0.022)),
    "cornes": (((0.12, -1.38, 1.36), (0.25, -1.36, 1.33), (0.36, -1.30, 1.36), (0.41, -1.22, 1.48)), (0.045, 0.010)),
    "membre": (8, 3),
    "pierres": ((302, 1.36, 0.12, 0.17), (318, 1.37, 0.11, 0.15), (345, 1.38, 0.10, 0.13), (12, 1.37, 0.12, 0.17), (45, 1.37, 0.11, 0.15),
                (80, 1.38, 0.12, 0.16), (110, 1.37, 0.10, 0.14), (145, 1.37, 0.12, 0.17), (172, 1.38, 0.10, 0.14), (200, 1.37, 0.12, 0.17),
                (222, 1.36, 0.11, 0.15), (237, 1.37, 0.12, 0.16)),
    "pierre": {"cotes": 7, "bosse": (0.82, 1.0), "profil": ((0.0, 0.92), (0.45, 1.0), (0.85, 0.62))},
    "perches": ((20, 0.26, 1.55, 205, 0.15, 2.24), (110, 0.26, 1.55, 285, 0.14, 2.27), (200, 0.26, 1.55, 30, 0.15, 2.23),
                (290, 0.26, 1.55, 120, 0.13, 2.27)), "perche": 0.032,
    "lien": ((1.80, 1.84, 1.88), 0.115, 0.024),
}

# Cercueil. `pans` : le contour de la caisse (x, y depuis son axe) ; `paroi` : son épaisseur ; `haut` : la hauteur de la
# caisse ; `fond` : l'épaisseur du fond ; `rive` : la hauteur de la terre à la paroi, `butte` : la hauteur de son milieu, sa
# part au tour intérieur et son écart tiré. `mottes` : (x, y depuis l'axe, rayon, hauteur).
# `couvercle` : son contour dans son plan (x, abscisse le long du rampant depuis son milieu, vers le haut), son centre en
# x, sa demi-épaisseur, son enfoncement sous le rampant, ses planches (abscisses de leurs joints), le jour entre elles.
# `croix` : ses deux bras (du point au point, dans le plan du couvercle, demi-largeur), sa saillie ; `clous` : leur retrait
# du contour, leur demi-côté, leur taille.
# `main`, en mètres depuis l'axe de son cylindre : `os` : les deux os de l'avant-bras (x au pied, x au poignet, hauteurs),
# leur rayon ; `paume` : (hauteur, demi-largeur, demi-épaisseur) ; `doigts` : leurs trois points (x, z), `doigt` : rayon.
CERCUEIL = {
    "pans": ((-0.945, 0.20), (-0.50, 0.345), (0.945, 0.18), (0.945, -0.18), (-0.50, -0.345), (-0.945, -0.20)),
    "paroi": 0.045, "haut": 0.42, "fond": 0.05, "terre": {"rive": 0.27, "butte": 0.35, "part": 0.55, "tire": 0.02},
    "mottes": ((-0.62, 0.10, 0.06, 0.07), (-0.05, -0.10, 0.05, 0.06), (0.22, 0.06, 0.065, 0.07), (0.52, -0.03, 0.05, 0.05),
               (-0.38, 0.17, 0.045, 0.06), (0.02, 0.15, 0.04, 0.05), (0.75, 0.05, 0.045, 0.05), (-0.48, -0.14, 0.05, 0.06)),
    "motte": {"cotes": 6, "bosse": (0.75, 1.0), "profil": ((-0.6, 0.8), (0.1, 1.0), (0.65, 0.6))},
    "couvercle": {"pans": ((-0.86, 0.17), (-0.45, 0.295), (0.86, 0.15), (0.86, -0.15), (-0.45, -0.295), (-0.86, -0.17)),
                  "centre": 0.1, "demi": 0.018, "sous": 0.036, "joints": (-0.295, -0.10, 0.10, 0.295), "jour": 0.004},
    "croix": (((-0.62, 0.0), (0.42, 0.0), 0.04), ((-0.33, -0.17), (-0.33, 0.17), 0.04)), "saillie": 0.007,
    "clous": (0.045, 0.017, (1.0, 0.7)),
    "main": {"os": ((-0.022, -0.016, 0.24, 0.475), (0.022, 0.016, 0.24, 0.475)), "rayon": 0.012,
             "paume": ((0.465, 0.020, 0.012), (0.50, 0.036, 0.014), (0.525, 0.038, 0.012)),
             "doigts": (((-0.030, 0.50), (-0.075, 0.535), (-0.105, 0.565)), ((-0.026, 0.52), (-0.050, 0.575), (-0.060, 0.615)),
                        ((-0.008, 0.525), (-0.014, 0.59), (-0.010, 0.640)), ((0.012, 0.525), (0.026, 0.585), (0.038, 0.625)),
                        ((0.030, 0.52), (0.058, 0.565), (0.080, 0.595))),
             "doigt": 0.010},
}

# Nid. `bourrelet` : sa section (rayon, hauteur), en boucle ; `tour` : ses côtés ; `bosse` : l'écart tiré de son rayon ;
# `fond` : hauteur et rayon du fond d'ombre ; `lit` : (nombre, rayon, hauteurs, demi-longueurs, largeur, épaisseur) des brins
# du fond ; `brins` : la même chose de ceux du bourrelet, leur écart de la tangente (degrés).
# `chiffons` : (matière, azimuts des bouts, tronçons, soulèvement, phase des plis) ; `drape` : les abscisses de la section
# couverte, `epais`, `plis` : (nombre par tronçon, creux), `dechire` : l'écart tiré de ses bouts et de ses bords.
# `points` : (azimut, rang dans `drape`) des croix de couture ; `point` : demi-longueur, rayon.
# `ossements` : (milieu, azimut, demi-longueur, pente), `ossement` : rayon du fût, de ses têtes ; `crane` : rang de sa boîte.
NID = {
    "bourrelet": ((0.60, 0.02), (0.645, 0.15), (0.71, 0.24), (0.785, 0.272), (0.86, 0.235), (0.915, 0.13), (0.93, 0.0), (0.76, 0.0)),
    "tour": 40, "bosse": (0.965, 1.0), "fond": (0.05, 0.70),
    "lit": (34, 0.50, (0.055, 0.10), (0.08, 0.16), 0.016, 0.010),
    "brins": (120, (0.13, 0.22), 0.016, 0.010, 26),
    "chiffons": (("velours", 8, 78, 9, 0.030, 0.4), ("bleu", 152, 214, 8, 0.026, 1.7), ("drap", 250, 288, 6, 0.030, 2.6)),
    "drape": ((0.625, 0.09), (0.66, 0.19), (0.72, 0.27), (0.79, 0.30), (0.865, 0.262), (0.922, 0.16), (0.938, 0.05)),
    "epais": 0.016, "plis": 0.012, "dechire": (3.5, 0.035),
    "points": ((43, 3), (268, 4)), "point": (0.045, 0.008),
    "ossements": (((-0.12, -0.02, 0.13), 20, 0.21, 0.10), ((0.10, 0.06, 0.15), 145, 0.20, -0.12)), "ossement": (0.020, 0.034),
    "crane": 7,
}
