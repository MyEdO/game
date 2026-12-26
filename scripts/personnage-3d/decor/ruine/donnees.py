"""Données des ruines (#5215) : un GLB par décor de `modele.DECORS` de `src/data/props.json`, bâti dans l'enveloppe
convexe des primitives de sa recette (`gabarit.py`). Illustration directrice : le dessin `svg` de chaque décor dans
`props.json`. Dans le repère de `gabarit.py` (x à l'est, le front de la recette vers -y, z vers le haut) ; sauf mention,
une abscisse est en fraction de la demi-longueur du mur, une hauteur en fraction de la sienne.

- `pan-de-mur-gothique` : un mur à crête ébréchée, ses deux bouts à fleur, sa baie en arc brisé, meneau, lancettes,
  oculus et ce qui reste du vitrail ; un bandeau, deux contreforts à glacis, un lierre, des pierres tombées.
- `pan-de-mur-gothique-brise` : le même, sa baie ouverte par le haut : un jambage garde le départ de l'arc, l'autre
  est rompu, le meneau aussi ; un seul contrefort.
- `pan-de-mur-a-etages` : deux fenêtres hautes à croisée rompue, une basse ; la trace du plancher, ses trous de solive
  et trois solives rompues ; la cheminée du bas, sa hotte.
- `pan-de-mur-ecroule` : un mur en escalier, sa fenêtre à linteau, son éboulis.
- `pan-de-bibliotheque` : une haute baie à vitrail entre deux corps de rayonnages, un corps bas de toute la longueur,
  la coursive rompue et sa rambarde, une échelle.
- `angle-de-mur` : deux murs d'équerre, rompus en marches ; `souche-de-mur` : un reste de mur, lierre et éboulis.
- `pilier-gothique` : un noyau et huit colonnettes sur un socle à pans, deux bagues, un chapiteau, un tailloir, le
  départ rompu des nervures ; `pilier-gothique-brise` : le même rompu, chaque colonnette à sa hauteur.
- `tambours-de-colonne` : un tambour debout, deux couchés, des éclats.
- `voute-tombee` : un quartier de voile appareillé posé sur ses rives, deux nervures, la clef dorée, un éboulis.
- `portail-gothique` : un mur à gâble rompu, trois voussures étagées, quatre colonnettes, linteau, tympan à la comète,
  rose aveugle, deux contreforts, un seuil.
- `maitre-autel-de-sigmar` : deux degrés, un retable au gâble ébréché tendu de rouge, la comète à deux queues, deux
  pinacles, l'autel et sa nappe, le marteau de fer cerclé d'or dressé sur son manche, des cierges.
- `charpente-tombee` : sept pièces de charpente rompues en travers, des ardoises semées.

Écarts au dessin, tenus par l'enveloppe : les crêtes s'arrêtent à la hauteur de la recette ; l'échelle de la
bibliothèque est droite contre les rayonnages, sans livres au sol ; les départs de nervure du pilier sont courts.

Matières : celles des recettes ; en plus, pour ce que montre le dessin : `emaille`, `cire-a-cacheter` et `laiton-dore`
pour les verres du vitrail et les livres, `velours` pour ses verres violets, `cuir-tanne` et `papier` pour les livres,
`feuillage` pour le lierre, `ombre` pour un trou de solive, le foyer et la rose, `cire` pour les cierges."""

REFERENCES = ("dessin `svg` de la fiche dans `src/data/props.json`",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
PIERRE = {"pierre": ("corps", "pierre-atre")}
BOIS = {"bois": ("bois", "bois-chene")}
FEUILLES = {"lierre": ("vegetal", "feuillage")}
OMBRE = {"ombre": ("accent", "ombre")}
OR = {"or": ("metal2", "laiton-dore")}
VERRES = {"bleu": ("vitre", "emaille"), "rouge": ("vet1", "cire-a-cacheter"), "or": ("metal2", "laiton-dore"),
          "violet": ("vet2", "velours")}
MATERIAUX = {
    "pan-de-mur-gothique": {**PIERRE, **VERRES, **FEUILLES},
    "pan-de-mur-gothique-brise": {**PIERRE, **FEUILLES, **{nom: VERRES[nom] for nom in ("bleu", "rouge", "or")}},
    "pan-de-mur-a-etages": {**PIERRE, **BOIS, **OMBRE, **FEUILLES},
    "pan-de-mur-ecroule": {**PIERRE, **FEUILLES},
    "pan-de-bibliotheque": {**PIERRE, **BOIS, **VERRES, "cuir": ("cuir", "cuir-tanne"), "papier": ("corps", "papier")},
    "angle-de-mur": PIERRE,
    "souche-de-mur": {**PIERRE, **FEUILLES},
    "pilier-gothique": PIERRE,
    "pilier-gothique-brise": PIERRE,
    "tambours-de-colonne": PIERRE,
    "voute-tombee": {**PIERRE, **OR},
    "portail-gothique": {**PIERRE, **OR, **OMBRE},
    "maitre-autel-de-sigmar": {**PIERRE, **OR, **BOIS, "fer": ("metal", "fer-noirci"), "toile": ("vet1", "toile-rouge"),
                               "cire": ("corps", "cire")},
    "charpente-tombee": {**BOIS, **PIERRE, "ardoise": ("corps", "prop-ardoise")},
}

BUDGET_TRIANGLES = {"pan-de-mur-gothique": 9000, "pan-de-mur-gothique-brise": 6000, "pan-de-mur-a-etages": 7500,
                    "pan-de-mur-ecroule": 4000, "pan-de-bibliotheque": 11000, "angle-de-mur": 3500, "souche-de-mur": 2000,
                    "pilier-gothique": 1800, "pilier-gothique-brise": 1200, "tambours-de-colonne": 1300, "voute-tombee": 1600,
                    "portail-gothique": 8000, "maitre-autel-de-sigmar": 2500, "charpente-tombee": 1500}

ANGLE_LISSE = {nom: 35 for table in MATERIAUX.values() for nom in table}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud : une pierre taillée garde ses
arêtes, un fût est rond."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.08
"""Chanfrein d'une arête de bois adoucie, en fraction du demi-côté de la pièce."""

# Mur (`modele.mur`) : `assise`, hauteur visée d'une assise (m) ; en fractions de cette hauteur, `pierre`, longueur
# visée d'une pierre, `joint`, demi-joint, `arete`, chanfrein, `mince`, longueur sous laquelle un reste d'assise ne se
# pose pas, `ebreche`, ce que perd une pierre de la crête ; `ecart` d'un joint montant (`geometrie.partage`) ; en fractions de la demi-épaisseur du mur, `parement`,
# recul tiré de chaque face, et `ame`, demi-épaisseur de l'âme.
MUR = {"assise": 0.5, "pierre": 1.7, "joint": 0.022, "arete": 0.05, "mince": 0.3, "ecart": 0.2, "parement": (0.02, 0.1),
       "ame": 0.86, "ebreche": (0.0, 0.55)}

# Encadrement d'une baie (`modele.encadrement`), en fractions de la demi-épaisseur du mur puis de sa largeur.
ENCADREMENT = {"large": 0.62, "recul": 0.32, "saillie": 0.22, "arete": 0.25, "pas": 6}
RESEAU = {"large": 0.10, "demi": 0.08, "arete": 0.25, "pas": 4, "oculus": (0.98, 0.34, (14, 5))}
VITRAIL = {"colonnes": 4, "rang": 1.05, "reste": (0.85, 0.55), "casse": (0.5, 0.75), "chute": 0.35, "epais": 0.06,
           "verres": ("bleu", "rouge", "or", "violet", "bleu", "or")}

# Contrefort (`modele.contrefort`) : `prise`, où commence son dos (part de la demi-épaisseur du mur) ; `noyau`, sa
# demi-largeur (part de la largeur de la boîte).
CONTREFORT = {"ressauts": ((0.55, 1.0), (0.98, 0.68), (1.28, 0.34)), "assise": 0.5, "joint": 0.022, "arete": 0.05,
              "parement": (0.0, 0.05), "glacis": 1.1, "prise": 0.8, "noyau": 0.46}

GRAVATS = {"pans": 5, "jeu": (0.8, 1.05), "haut": (0.6, 0.85), "tete": (0.62, 0.85), "deport": 0.12, "penche": 0.3,
           "arete": 0.12}
"""Pierres tombées (`modele.gravats`)."""

LIERRE = {"brins": 3, "ecart": 0.13, "monte": (0.65, 1.0), "noeuds": 5, "tige": (0.014, 4), "feuilles": 16, "semis": 0.13,
          "taille": (0.055, 0.10), "large": 0.7, "bombe": 0.35}
"""Lierre (`modele.lierre`)."""

ROMPU = {"jeu": 0.75, "coeur": 0.2}
"""Cassure d'un fût (`modele.rompu`)."""

DEGRE = ((0.0, 0.99, 0.99, 0.02), (0.12, 1.0, 1.0, 0.03), (0.85, 1.0, 1.0, 0.03), (1.0, 0.985, 0.985, 0.03))
"""Profil d'un degré, d'un seuil et d'une table (`geometrie.profile`)."""

# Comète à deux queues (`modele.comete`), en rayons de son astre : `queues`, leurs contours (x, z) ; `pointes` de
# l'astre et le rayon de leurs creux.
COMETE = {"saillie": 0.35, "plat": 0.5, "arete": 0.15, "pointes": (8, 0.5),
          "queues": (((-0.05, 0.35), (-1.35, -0.25), (-2.7, -1.2), (-1.9, -1.05), (-2.1, -1.45), (0.15, -0.35)),
                     ((0.15, 0.3), (-0.75, -1.05), (-1.6, -2.1), (-1.0, -1.65), (-0.95, -2.0), (0.4, -0.2)))}

# Fenêtre droite (`modele.fenetre`), en fractions de sa demi-largeur : débord, hauteur et saillie de ses deux pierres.
FENETRE = {"appui": (0.3, 0.38, 0.3), "linteau": (0.35, 0.55, 0.2)}

GOTHIQUE = {
    "mur": (0, 1, 2, 3), "contreforts": (4, 5),
    "crete": ((-1.0, 0.94), (-0.8, 0.94), (-0.7, 1.0), (-0.42, 1.0), (-0.38, 0.92), (-0.12, 0.9), (0.02, 0.86), (0.16, 0.92),
              (0.3, 1.0), (0.45, 1.0), (0.55, 0.93), (0.8, 0.88), (0.85, 0.95), (1.0, 0.95)),
    "baie": (0.0, 0.47, 0.25, 0.62, 2.0),
    "bandeaux": ((-1.0, 1.0, 0.165, 0.02, 0.012),),
    "lierre": ((0.62, 0.42),),
    "gravats": ((-0.5, 0.16, 0.2), (-0.25, 0.24, 0.14), (0.3, 0.18, 0.17)),
}

BRISE = {
    "mur": (0, 1, 2), "contreforts": (3,),
    "crete": ((-1.0, 1.0), (-0.75, 1.0), (-0.7, 0.92), (-0.56, 0.92), (-0.52, 0.84), (-0.47, 0.84), (-0.47, 0.32), (0.47, 0.32),
              (0.47, 0.44), (0.72, 0.42), (0.78, 0.38), (1.0, 0.34)),
    "baie": (0.0, 0.47, 0.3334, 0.72, 2.0),
    # Points de l'arc que garde le jambage de gauche ; part de sa hauteur que garde celui de droite ; part que garde le
    # meneau ; part des verres qui restent au bord et au milieu.
    "jambages": (3, 0.42), "meneau": 0.5, "reste": (1.0, 0.25),
    "bandeaux": ((-1.0, 1.0, 0.22, 0.026, 0.016),),
    "lierre": ((-0.6, 0.55),),
    "gravats": ((-0.2, 0.18, 0.21), (0.2, 0.16, 0.25), (0.55, 0.06, 0.2), (0.8, 0.05, 0.15), (0.0, 0.05, 0.14)),
}

ETAGES = {
    "mur": (0, 1),
    "crete": ((-1.0, 1.0), (-0.55, 1.0), (-0.4, 0.93), (-0.1, 0.9), (0.25, 0.94), (0.4, 0.92), (0.62, 0.85), (1.0, 0.92)),
    # Chaque fenêtre : sa baie, puis sa croisée (`modele.fenetre`) : fer, montant et traverse (parts de sa hauteur).
    "fenetres": (((-0.475, 0.21, 0.6, 0.8, 0), (0.12, 1.0, 0.5)), ((0.475, 0.21, 0.6, 0.8, 0), (0.12, 0.65, 0)),
                 ((-0.45, 0.175, 0.1334, 0.3333, 0), (0.12, 0, 0))),
    # Plancher : hauteur de l'axe des solives, leur demi-côté, saillie de leur trou, chaque solive (abscisse, portée
    # devant le mur, chute de son bout), sans portée un trou (parts de la demi-longueur).
    "plancher": {"hauteur": 0.46, "cote": 0.055, "trou": 0.004,
                 "solives": ((-0.88, 0, 0), (-0.55, 0.32, 0.02), (-0.25, 0, 0), (0.05, 0, 0), (0.35, 0.18, 0.0), (0.65, 0.33, 0.12),
                             (0.9, 0, 0))},
    "bandeaux": ((-1.0, 1.0, 0.415, 0.014, 0.006),),
    # Cheminée, en fractions de la boîte de la recette : saillie, demi-largeur d'un jambage (part de la demi-largeur),
    # bas et haut du linteau, dessus de la sole et ce dont elle déborde, saillie du fond noir, sections de la hotte (hauteur, demi-largeur,
    # saillie).
    "cheminee": {"corps": 2, "saillie": 0.95, "jambage": 0.14, "linteau": (0.68, 0.82), "sole": 0.07, "avant_sole": 1.03, "fond": 0.12,
                 "hotte": ((0.8, 0.86, 0.85), (1.7, 0.45, 0.2), (1.85, 0.42, 0.0))},
    "lierre": ((-0.86, 0.4),),
    "gravats": ((-0.62, 0.12, 0.19), (-0.32, 0.14, 0.14), (0.12, 0.1, 0.15)),
}

ECROULE = {
    "mur": (0, 1, 2),
    "crete": ((-1.0, 0.5), (-0.85, 0.62), (-0.75, 0.85), (-0.6, 1.0), (-0.2, 1.0), (-0.05, 0.9), (0.15, 0.72), (0.35, 0.62), (0.55, 0.5),
              (0.7, 0.4), (0.8, 0.26), (1.0, 0.2)),
    "fenetre": (-0.36, 0.2, 0.3334, 0.8, 0),
    "lierre": ((-0.76, 0.62),),
    "gravats": ((-0.1, 0.12, 0.2), (0.2, 0.16, 0.28), (0.45, 0.13, 0.26), (0.62, 0.05, 0.2), (0.33, 0.3, 0.15), (0.78, 0.04, 0.16)),
}

BIBLIOTHEQUE = {
    "mur": (0, 1), "corps": (2, 4, 5),
    "crete": ((-1.0, 0.92), (-0.75, 0.93), (-0.7, 1.0), (-0.25, 1.0), (-0.2, 0.93), (0.1, 0.92), (0.2, 0.87), (0.5, 0.88), (0.6, 0.95), (0.8, 0.94), (0.85, 0.87), (1.0, 0.87)),
    "baie": (0.0, 0.34, 0.4375, 0.72, 2.0),
    # Coursive : son rang, ses planches, part de sa longueur rompue à chacune, abscisse où reprend son autre bout,
    # nombre de planches qui y tiennent (`prises`) ;
    # rambarde : places de ses poteaux (parts de sa longueur), hauteur et demi-côté (m).
    "coursive": {"rang": 3, "planches": 4, "rompt": (0.0, 0.1), "reste": 0.8, "prises": 2,
                 "rambarde": {"poteaux": (0.02, 0.13, 0.24, 0.35, 0.46, 0.57, 0.68), "hauteur": 0.75, "rayon": 0.022}},
    # Échelle : abscisse, demi-largeur (parts de la demi-longueur), distance au mur et demi-côté de ses bois (m).
    "echelle": {"x": 0.55, "demi": 0.1, "devant": 0.31, "bois": 0.026, "barreaux": 9},
}
RAYONNAGE = {"travee": 0.95, "rang": 0.55, "planche": 0.03, "profondeur": 0.72, "corniche": 0.03, "fond": 0.12,
             "livre": ((0.08, 0.15), (0.58, 0.9)), "vides": 0.24, "cuirs": ("cuir", "rouge", "bleu", "papier", "cuir", "violet")}
"""Corps de rayonnages (`modele.rayonnage`)."""

ANGLE = {
    "long": (0, 1), "retour": (2,),
    "crete": ((-1.0, 1.0), (-0.1, 1.0), (-0.08, 0.93), (0.1, 0.92), (0.12, 0.86), (0.5, 0.82), (0.52, 0.77), (1.0, 0.74)),
    "crete_du_retour": ((-1.0, 1.0), (-0.3, 1.0), (-0.28, 0.95), (0.35, 0.92), (0.37, 0.88), (1.0, 0.88)),
    "gravats": ((0.45, 0.35, 0.4), (0.75, 0.15, 0.3)),
}

SOUCHE = {
    "mur": (0, 1), "taille": {"assise": 0.35, "pierre": 1.6},
    "crete": ((-1.0, 0.72), (-0.75, 0.76), (-0.7, 1.0), (0.0, 1.0), (0.02, 0.74), (0.3, 0.7), (0.32, 0.5), (0.65, 0.46), (0.7, 0.3), (1.0, 0.24)),
    "lierre": ((-0.6, 0.7),),
    "gravats": ((-0.35, 0.3, 0.36), (0.15, 0.32, 0.45), (0.6, 0.25, 0.42), (0.45, 0.5, 0.25)),
}

# Pilier fasciculé (`modele.faisceau`), en fractions de l'apothème de son fût : le noyau ; les colonnettes : leur
# nombre, leur place, leur rayon ; l'azimut de la première.
FAISCEAU = {
    "noyau": 0.72, "colonnettes": (8, 0.7, 0.29), "cap": 22.5, "cotes": 10, "fut": ((0.0, 1.25), (0.02, 1.0), (1.0, 1.0)),
    "socle": ((0.0, 1.0), (0.45, 1.0), (0.6, 0.93), (0.75, 0.93), (1.0, 0.76), (1.25, 0.7)),
    "bague": ((0.0, 0.9), (0.3, 1.0), (0.7, 1.0), (1.0, 0.9)), "cotes_bague": 20,
}
PILIER = {
    "socle": 0, "fut": 1, "bagues": (2, 3), "chapiteau": 4, "tailloir": 5, "sommier": 6,
    "corbeille": ((0.0, 0.8), (0.1, 0.86), (0.18, 0.76), (0.6, 0.84), (1.0, 1.0)), "cotes": 16,
    "abaque": ((0.0, 0.84), (0.25, 0.9), (0.4, 1.0), (1.0, 1.0)),
    # Sommier rompu : part de la hauteur de sa primitive, rayon, pans ; nervures : azimut et part de chacune, départ et
    # portée (parts du rayon du tailloir), montée (part de la hauteur du sommier), largeur, tronçons.
    "reste": 0.7, "coeur": 0.75, "pans": 7,
    "nervures": {"reste": ((45, 1.0), (135, 0.8), (225, 0.95), (315, 0.7)), "depart": 0.3, "portee": 0.3, "monte": 0.9, "large": 0.2,
                 "pas": 3},
}
PILIER_BRISE = {
    "socle": 0, "fut": 1, "colonnette": 2,
    # Parts de la hauteur du fût que gardent le noyau et chaque colonnette ; cosinus au-delà duquel une colonnette est
    # la haute, de la recette ; bague : hauteur de son milieu, demi-hauteur.
    "noyau": 1.0, "restes": (0.92, 0.7, 0.98, 0.85, 0.6, 0.95, 0.78, 0.9), "haute": 0.85, "bague": (0.55, 0.035),
    "gravats": ((0.7, 0.42, 0.38), (0.3, 0.6, 0.3), (0.62, 0.0, 0.26), (-0.3, 0.55, 0.24)),
}

# Tambours : rang du tambour debout ; les couchés : rang, azimut de leur axe ; en fractions de leur boîte, leur rayon et
# leur demi-longueur ; profil d'un tambour, ses lits creusés.
TAMBOURS = {
    "debout": 0, "couches": ((1, 28), (2, 118)), "rayon": 0.96, "long": 0.98, "cotes": 14,
    "lits": ((0.07, 0.42), (0.07, 0.6), (0.0, 0.66), (0.0, 0.93), (0.05, 1.0), (0.95, 1.0), (1.0, 0.93), (1.0, 0.66), (0.93, 0.6),
             (0.93, 0.42)),
    "gravats": ((0.1, 0.55, 0.24), (0.66, 0.6, 0.3), (-0.05, 0.2, 0.18), (0.1, -0.35, 0.2)),
}

VOUTE = {
    "blocs": (0, 1, 2, 3), "rangs": (9, 7), "portee": 0.95,
    # Voile : parts du demi-tour qu'il couvre en long ; hauteur de sa rive (part de la sienne) ; chute de ses rives en
    # large et leur galbe ; épaisseur (m) ; demi-joint (part d'une pierre) ; saillie tirée (part de l'épaisseur).
    "profil": (0.05, 0.86), "rive": 0.1, "chute": 0.92, "galbe": 2.2, "epais": 0.16, "joint": 0.03, "jeu": 0.35,
    "manque": ((8, 6), (8, 5), (7, 6), (8, 0), (0, 6), (6, 6), (7, 5), (8, 4), (0, 0)),
    "nervures": {"lignes": (((0.04, 0.08), (0.78, 0.68)), ((0.04, 0.92), (0.95, 0.12))), "pas": 8, "large": 0.15, "saillie": 0.03},
    "clef": (0.46, 0.5, 0.2, 0.2), "bouton": ((0.0, 0.8), (0.5, 0.8), (0.6, 1.0), (0.9, 1.0), (1.0, 0.7)),
    "gravats": ((0.72, -0.15, 0.3), (0.55, -0.3, 0.24), (0.86, -0.4, 0.22), (0.4, -0.12, 0.2), (0.9, -0.75, 0.22)),
}

PORTAIL = {
    "mur": (0, 1, 2, 3), "contreforts": (5, 6), "seuil": 4,
    "crete": ((-1.0, 0.657), (-0.7, 0.657), (-0.66, 0.74), (-0.62, 0.76), (-0.12, 0.99), (0.0, 1.0), (0.1, 0.99), (0.14, 0.93), (0.26, 0.92),
              (0.3, 0.86), (0.62, 0.75), (0.66, 0.65), (0.75, 0.6), (1.0, 0.57)),
    "baie": (0.0, 0.46, 0.0, 0.3572, 2.0), "pas": 7,
    # Voussures : écart à la baie et largeur (parts de la demi-longueur), demi-épaisseur (part de celle du mur).
    "voussures": ((0.03, 0.07, 1.0), (0.1, 0.07, 1.16), (0.17, 0.07, 1.32)),
    "linteau": (0.014, 0.75), "tympan": 0.4, "comete": (0.1, 0.105, 0.11),
    "colonnettes": {"places": (0.56, 0.66), "avance": 0.06, "rayon": 0.045, "tete": 1.02, "cotes": 8,
                    "profil": ((0.0, 1.5), (0.06, 1.5), (0.08, 1.0), (0.92, 1.0), (0.94, 1.45), (1.0, 1.6))},
    # Rose : abscisse, hauteur, rayon, fer (parts de la demi-longueur), nombre de rais.
    "rose": (-0.01, 0.775, 0.17, 0.03, 6),
    "rampants": (((-0.69, 0.72), (-0.08, 0.965)), ((0.3, 0.855), (0.66, 0.715))), "chaperon": (0.095, 1.1),
    "gravats": ((0.62, 0.17, 0.2), (0.78, 0.03, 0.14), (-0.62, 0.15, 0.13)),
}

AUTEL = {
    "degres": (0, 1), "retable": (2, 3), "massif": 5, "table": 6, "manche": 7, "tete": 8,
    # Retable (parts de sa demi-largeur et de sa hauteur) : son contour, celui de sa tenture, son rampant qui reste ;
    # `corps` et `toile`, parts de sa demi-épaisseur où s'arrêtent sa face et la tenture.
    "gable": ((-1.0, 0.0), (1.0, 0.0), (1.0, 0.72), (0.7, 0.76), (0.55, 0.86), (0.4, 0.87), (0.3, 0.93), (0.0, 1.0), (-0.68, 0.77), (-1.0, 0.72)),
    "tenture": ((0.0, 0.02), (-0.82, 0.02), (-0.82, 0.69), (0.0, 0.92), (0.4, 0.8), (0.82, 0.69), (0.82, 0.02)),
    "corps": 0.95, "toile": 1.1, "galon": 0.045, "rampant": ((-1.0, 0.715), (-0.68, 0.765), (0.0, 0.985), (0.28, 0.93)),
    "chaperon": 0.09, "comete": (0.16, 0.80, 0.22), "pinacle": (0.87, 0.7, 0.81, 0.075),
    "fleche": ((0.0, 0.8), (0.08, 1.0), (0.18, 0.7), (1.0, 0.05)),
    "pilier": ((0.0, 1.0, 1.0, 0.04), (0.1, 1.0, 1.0, 0.04), (0.16, 0.94, 0.9, 0.04), (0.88, 0.94, 0.9, 0.04), (1.0, 1.0, 1.0, 0.04)),
    # Nappe : demi-largeur (part de celle de la table), épaisseur et chute (m), contour de son bord (part de la
    # demi-largeur, part de la chute).
    "nappe": {"demi": 0.48, "epais": 0.03, "chute": 0.85,
              "bord": ((-1, 0), (1, 0), (1, 0.85), (0.5, 1.0), (0.0, 0.82), (-0.5, 1.0), (-1, 0.88))},
    "viroles": (0.25, 0.7),
    # Marteau : tronçons de sa tête, d'un bout à l'autre (parts de sa demi-longueur), part de sa section, matériau.
    "marteau": ((-1.0, -0.78, 1.0, "or"), (-0.8, -0.18, 0.9, "fer"), (-0.22, 0.22, 1.0, "or"), (0.18, 0.8, 0.9, "fer"), (0.78, 1.0, 1.0, "or")),
    "cierges": ((-0.82, 0.42), (-0.66, 0.3), (0.7, 0.36), (0.86, 0.24)), "cire": 0.045,
    "gravats": ((1.6, 0.68, 0.24), (-1.62, 0.66, 0.22)),
}

CHARPENTE = {
    "bois": (0, 1, 2, 3),
    # Pièces : pied et bout rompu (parts des demi-côtés de l'emprise des bois et de sa hauteur), demi-côté (part de cette
    # hauteur).
    "pieces": (((-1.0, -0.75, 0.08), (0.75, -0.35, 0.55), 0.075), ((-0.98, 0.6, 0.08), (0.9, 0.0, 0.62), 0.075),
               ((-0.15, -0.95, 0.08), (-0.5, 0.2, 1.0), 0.06), ((0.4, -0.9, 0.08), (0.12, 0.05, 0.92), 0.06),
               ((-0.65, -0.7, 0.08), (-0.3, 0.9, 0.7), 0.055), ((0.8, 0.95, 0.07), (0.55, -0.8, 0.55), 0.06),
               ((-0.1, 1.2, 0.07), (0.98, 0.75, 0.08), 0.065)),
    "ardoises": {"semis": ((-0.85, 0.85, 0.4, 1.5, 34), (-0.85, 0.7, -0.8, 0.3, 14)), "long": 0.34, "large": 0.22, "epais": 0.025, "tas": 0.05,
                 "leve": 0.07},
    "gravats": ((1.25, 0.6, 0.24), (-1.25, 0.6, 0.24)),
}
