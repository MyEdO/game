"""Données des places de marché (#7264) : un GLB par étal d'`ETALS`, l'`etal-nappe`, l'`etal-pavillon`, la `souche-geante` et la `banniere-au-laurier` de
`src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère (x à
l'est, le front de la recette vers -y, z vers le haut).

- un étal : un comptoir de planches entre quatre poteaux, une faîtière et deux sablières, une toile à lés de deux couleurs
  sur deux versants, qui retombe en lambrequin à festons ; ses marchandises (`marchandises`) ;
- `etal-nappe` : une table sous une nappe qui tombe en plis, pains, fromages, cruches et pommes ;
- `etal-pavillon` : un comptoir sur quatre côtés sous une toile carrée en pointe, rouge et écrue, d'après l'illustration du
  Strohmann Markt ; un mât au centre, un poteau à chaque angle ;
- `souche-geante` : la souche d'un chêne abattu il y a des siècles, assez large pour porter un orateur ; contreforts,
  coupe usée à cernes, une marche taillée ;
- `banniere-au-laurier` : une perche, sa traverse, un drap noir à queue d'aronde, une couronne de laurier dorée."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

BOIS = {"bois": ("bois", "bois-chene")}
FER = {"fer": ("metal", "fer-noirci")}
OSIER = {"osier": ("bois", "osier")}
ORANGE = {"rayure": ("vet1", "toile-orange"), "fond": ("vet2", "toile-ecrue")}
BLEU = {"rayure": ("vet1", "toile-bleu-vert"), "fond": ("vet2", "toile-ecrue")}
MATERIAUX = {
    "etal-de-primeurs": {**BOIS, **ORANGE, **OSIER, "pomme": ("accent", "chapeau-rouge"), "chou": ("vegetal", "feuillage"), "chou-pale": ("vegetal", "roseau"),
                         "oignon": ("cuir", "croute"), "navet": ("corps", "petale")},
    "etal-de-drapier": {**BOIS, **BLEU, "rouge": ("accent", "toile-rouge"), "ocre": ("cuir", "toile-orange"),
                        "sombre": ("vegetal", "drap-terne"), "laine": ("corps", "laine")},
    "etal-de-charcutier": {**BOIS, **FER, "rayure": ("vet1", "toile-rouge"), "fond": ("vet2", "toile-ecrue"),
                           "jambon": ("cuir", "croute"), "lard": ("corps", "couenne"), "os": ("corps", "os"),
                           "saucisse": ("accent", "chapeau-rouge"), "corde": ("cuir", "corde")},
    "etal-de-potier": {**BOIS, **ORANGE, "gres": ("accent", "terre-cuite"), "emaille": ("corps", "emaille"), "paille": ("vegetal", "paille")},
    "grande-tente-de-marche": {**BOIS, **BLEU, **OSIER, "laiton": ("metal2", "laiton-dore"), "fromage": ("corps", "cire"),
                               "pain": ("cuir", "croute"), "pomme": ("accent", "chapeau-rouge")},
    "etal-nappe": {**BOIS, **OSIER, "nappe": ("vet1", "toile-ecrue"), "pain": ("cuir", "croute"), "fromage": ("corps", "cire"),
                   "gres": ("accent", "terre-cuite"), "pomme": ("vet2", "chapeau-rouge"), "paille": ("vegetal", "paille")},
    "etal-pavillon": {**BOIS, "rayure": ("vet1", "toile-rouge"), "fond": ("vet2", "toile-ecrue"), "pomme": ("accent", "chapeau-rouge"),
                      "chou": ("vegetal", "feuillage"), "chou-pale": ("vegetal", "roseau"), "pain": ("cuir", "croute"), "fromage": ("corps", "cire")},
    "souche-geante": {"ecorce": ("bois", "ecorce"), "coeur": ("bois", "bois-mort")},
    "banniere-au-laurier": {**BOIS, "drap": ("vet1", "encre-noire"), "or": ("metal2", "or-fin"), "pierre": ("corps", "pierre-atre")},
}

BUDGET_TRIANGLES = {"etal-de-primeurs": 52000, "etal-de-drapier": 9200, "etal-de-charcutier": 15000, "etal-de-potier": 10600,
                    "grande-tente-de-marche": 13700, "etal-nappe": 9000, "etal-pavillon": 40000, "souche-geante": 5200, "banniere-au-laurier": 3900}

ANGLE_LISSE = {"nappe": 60, "bois": 30, "fer": 40, "osier": 40, "rayure": 60, "fond": 60, "pomme": 70, "chou": 70, "chou-pale": 70, "oignon": 70, "navet": 70,
               "rouge": 60, "ocre": 60, "sombre": 60, "laine": 60, "jambon": 70, "lard": 40, "os": 60, "saucisse": 40, "corde": 60, "gres": 50,
               "emaille": 50, "paille": 50, "laiton": 60, "fromage": 40, "pain": 70, "ecorce": 45, "coeur": 30, "drap": 60, "or": 40,
               "pierre": 30}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.06
"""Le chanfrein d'une planche (part de son épaisseur)."""

BOULE = ((0.0, 0.45), (0.28, 0.95), (0.72, 0.95), (1.0, 0.4))
"""Le profil d'un fruit (`geometrie.tournee`)."""

# Toile : rangs de la pente (part) ; `fleche`, son creux au milieu (m) ; `bombe`, le bombé d'un lé (m) ; `epais` (m) ;
# `pas`, les points d'un lé ; `lambrequin`, ses rangs (part de la tombée) ; `feston`, ce qu'un bord de lé perd de la tombée.
TOILE = {"pente": (0.0, 0.2, 0.4, 0.6, 0.8, 1.0), "fleche": 0.07, "bombe": 0.02, "epais": 0.012, "pas": 4, "lambrequin": (0.12, 0.55, 1.0),
         "feston": 0.42, "sous": 0.03}
CHARPENTE = {"poteau": 0.045, "sabliere": (0.035, 0.045)}
COMPTOIR = {"madriers": {"planches": 4, "ecart": 0.12, "jour": 0.003, "bout": (0.0, 0.01)},
            "panneau": {"planches": 5, "ecart": 0.14, "jour": 0.004, "bout": (0.0, 0.0)}, "epais": 0.025}
CAGEOT = {"haut": 0.13, "ais": 0.012, "pente": 14}
PANIER = ((0.0, 0.0), (0.0, 0.72), (0.12, 0.8), (0.55, 0.94), (0.92, 1.0), (1.0, 1.05), (1.0, 0.9), (0.8, 0.86), (0.8, 0.0))
# Jambon : ses `cotes`, son `profil` du jarret à la coupe (part de la longueur, part du rayon, déport du ventre en rayons), son épaisseur (part
# de sa largeur), les disques de sa `coupe` (matière, part du bord, saillie en part de la longueur), le rayon de l'`os` (part du sien).
JAMBON = {"cotes": 20, "epais": 0.7, "os": 0.13, "coupe": (("lard", 0.93, 0.004), ("saucisse", 0.78, 0.01), ("os", 0.13, 0.016)),
          "profil": ((0.0, 0.24, 0.12), (0.1, 0.27, 0.12), (0.22, 0.36, 0.1), (0.36, 0.56, 0.04), (0.5, 0.79, 0.0), (0.66, 0.96, -0.04), (0.8, 1.0, -0.04), (0.92, 0.93, 0.0), (0.98, 0.8, 0.02), (1.0, 0.72, 0.02))}
PAIN = ((0.0, 0.3), (0.1, 0.72), (0.3, 0.98), (0.7, 0.98), (0.9, 0.72), (1.0, 0.3))
ROULEAU = ((0.0, 0.9), (0.01, 1.0), (0.99, 1.0), (1.0, 0.9))
POTS = {
    "jarre": ((0.0, 0.0), (0.0, 0.5), (0.1, 0.62), (0.45, 1.0), (0.7, 0.86), (0.86, 0.5), (0.93, 0.5), (1.0, 0.62), (1.0, 0.48), (0.9, 0.38), (0.6, 0.0)),
    "cruche": ((0.0, 0.0), (0.0, 0.6), (0.3, 1.0), (0.55, 0.9), (0.78, 0.5), (0.95, 0.58), (1.0, 0.62), (1.0, 0.5), (0.8, 0.38), (0.5, 0.0)),
    "bol": ((0.0, 0.0), (0.0, 0.4), (0.12, 0.42), (0.5, 0.82), (1.0, 1.0), (1.0, 0.9), (0.5, 0.7), (0.2, 0.0)),
}

COMMUN = {"plateau": 0, "coffre": 1, "poteaux": (2, 3, 4, 5), "versants": ((6, 8), (7, 9)), "les": 10}
# Un cageot : (x, y, côtés, matériau, rayon d'un fruit) ; un panier : (x, y, sol, rayon, hauteur, matériau, rayon d'un fruit) ;
# `sur` : la marchandise pose sur le comptoir ; en mètres, y vers le front.
ETALS = {
    "etal-de-primeurs": {**COMMUN,
        "cageots": ((-1.32, 0.3, 0.62, 0.78, "pomme", 0.054), (-0.66, 0.3, 0.6, 0.78, "chou", 0.095), (0.0, 0.3, 0.62, 0.78, "oignon", 0.052),
                    (0.66, 0.3, 0.6, 0.78, "navet", 0.06), (1.32, 0.3, 0.62, 0.78, "chou", 0.085)),
        "paniers": ((-1.2, 1.0, 0.0, 0.24, 0.3, "oignon", 0.045), (1.25, 0.98, 0.0, 0.26, 0.32, "pomme", 0.05))},
    "etal-de-drapier": {**COMMUN,
        "rouleaux": ((-1.25, ("rouge", "ocre", "fond", "sombre", "rayure", "laine")), (0.05, ("laine", "rayure", "rouge", "ocre", "sombre", "fond"))),
        "piles": ((0.78, 0.26, ("rouge", "fond", "sombre", "ocre", "rayure")), (1.32, 0.26, ("laine", "ocre", "rayure", "rouge"))),
        "tentures": ((-1.1, "rouge"), (-0.35, "ocre"), (0.4, "sombre"), (1.15, "laine"))},
    "etal-de-charcutier": {**COMMUN,
        "jambons": (-1.4, -1.0, -0.55, 0.55, 0.95, 1.4), "chapelets": ((-0.45, 0.45), (-1.62, -0.8), (0.8, 1.62)),
        "pieces": ((-1.1, 0.2, 0.17), (-0.55, 0.34, 0.14), (0.15, 0.22, 0.18), (1.25, 0.24, 0.16)), "billot": (0.72, 0.22, 0.24, 0.14)},
    "etal-de-potier": {**COMMUN,
        "pots": tuple((x, y, True, forme, r, h, mat) for x, y, forme, r, h, mat in (
            (-1.45, 0.45, "bol", 0.12, 0.09, "gres"), (-1.15, 0.5, "bol", 0.12, 0.09, "emaille"), (-0.85, 0.48, "cruche", 0.09, 0.2, "gres"),
            (-0.55, 0.5, "cruche", 0.09, 0.22, "emaille"), (-0.2, 0.46, "bol", 0.14, 0.1, "gres"), (0.15, 0.5, "cruche", 0.08, 0.19, "gres"),
            (0.45, 0.48, "bol", 0.12, 0.1, "emaille"), (0.8, 0.5, "cruche", 0.09, 0.22, "gres"), (1.15, 0.46, "bol", 0.13, 0.1, "gres"),
            (1.45, 0.48, "cruche", 0.09, 0.2, "emaille"), (-1.3, 0.08, "jarre", 0.14, 0.34, "gres"), (-0.9, 0.05, "jarre", 0.13, 0.3, "gres"),
            (-0.5, 0.08, "jarre", 0.15, 0.36, "emaille"), (-0.05, 0.05, "jarre", 0.13, 0.32, "gres"), (0.4, 0.08, "jarre", 0.15, 0.36, "gres"),
            (0.85, 0.05, "jarre", 0.13, 0.3, "emaille"), (1.3, 0.08, "jarre", 0.14, 0.34, "gres")))
            + ((-1.25, 0.98, False, "jarre", 0.22, 0.55, "gres"), (-0.75, 0.96, False, "jarre", 0.18, 0.42, "gres"), (1.2, 0.98, False, "jarre", 0.22, 0.52, "gres"))},
    "grande-tente-de-marche": {**COMMUN, "les": 14, "mats": (10, 11), "boule": 0.09,
        "cageots": ((-1.7, 0.85, 0.7, 0.62, "pomme", 0.05), (1.7, 0.85, 0.7, 0.62, "pain", 0.07)),
        "meules": ((-0.9, 0.85, 0.2, 0.13, 2), (-0.4, 0.88, 0.17, 0.11, 3), (0.1, 0.84, 0.22, 0.14, 1)),
        "pains": ((0.55, 0.85), (0.75, 0.85), (0.95, 0.85), (1.15, 0.85)),
        "paniers": ((-1.9, 1.62, 0.0, 0.26, 0.34, "pomme", 0.05), (1.9, 1.6, 0.0, 0.28, 0.36, "pain", 0.08), (-1.3, -0.6, 0.0, 0.32, 0.5, "pain", 0.09))},
}
# Nappe : ce qu'elle laisse voir du pied (m), son épaisseur, le creux d'un pli au bas (m), ses plis par face longue et courte.
NAPPE = {"table": 0, "plateau": 1, "pied": 0.32, "epais": 0.012, "creux": 0.055, "plis": (7, 3), "pas": 6, "cageot": (0.56, 0.02, 0.4, 0.42, "pomme", 0.042),
         "panier": (-0.55, 0.02, 0.21, 0.13, "pain", 0.042), "meules": ((0.2, 0.12, 0.15, 0.09, 2),),
         "pots": ((-0.18, -0.1, True, "cruche", 0.1, 0.3, "gres"), (0.02, -0.14, True, "cruche", 0.075, 0.22, "gres"), (-0.12, 0.2, True, "bol", 0.09, 0.07, "gres")), "pains": ()}
# Pavillon : `toile` (`geometrie.pointe`), `les` d'un côté ; `poteaux`, leur écart du mât ; `denrees`, celles du comptoir.
PAVILLON = {"plateaux": (0, 1, 2, 3), "coffre": 4, "les": 5, "poteaux": 1.5, "boule": 0.07,
            "toile": {"rayon": 1.78, "pointe": 0.07, "faite": 3.3, "egout": 2.28, "creux": 0.1, "epais": 0.014,
                      "rangs": (0.0, 0.3, 0.65, 1.0), "lambrequin": (0.17, 0.08), "festons": 4},
            "cageots": ((-1.05, 1.08, 0.62, 0.56, "pomme", 0.052), (-0.36, 1.08, 0.62, 0.56, "chou", 0.09),
                        (0.36, 1.08, 0.62, 0.56, "pomme", 0.05), (1.05, 1.08, 0.62, 0.56, "chou", 0.085)),
            "pains": ((-1.1, -0.45), (-1.1, 0.1), (-0.95, -0.42), (-0.95, 0.12), (0.7, -1.1), (0.88, -1.1), (1.06, -1.1)),
            "meules": ((1.1, 0.3, 0.2, 0.13, 2), (1.12, -0.2, 0.17, 0.11, 3), (-0.7, -1.1, 0.21, 0.13, 2), (-0.2, -1.12, 0.18, 0.12, 1))}
CHAPELET = {"rayon": 0.02, "maillon": 0.13, "creux": 0.16, "sous": 0.16}
TENTURE = {"large": 0.62, "haut": 0.95, "plis": 4}

# Souche : `profil` de son fût (part de la hauteur, part du rayon) ; `contreforts`, leur nombre, leur avancée au pied et à la
# coupe (part du rayon) ; `gercure`, le creux d'un sillon d'écorce (part du rayon) ; `cernes` de la coupe et leur relief (m) ; `marche` : angle (degrés), demi-côtés et hauteur (m).
SOUCHE = {"rayon": 1.34, "haut": 0.92, "cotes": 96, "profil": ((0.0, 1.2), (0.08, 1.13), (0.22, 1.06), (0.45, 1.01), (0.75, 0.98), (0.96, 0.99), (1.0, 0.95)),
          "contreforts": (9, 0.34, 0.07), "bosse": 0.016, "gercure": 0.035, "cernes": 9, "relief": 0.012, "marche": (0, 0.34, 0.2, 0.42)}

BANNIERE = {"drap": 3, "large": 1.24, "haut": 2.5, "queue": 0.45, "plis": 3, "creux": 0.035, "couronne": (0.36, 26), "feuille": (0.15, 0.036), "sous": 0.95}
