"""Données des tavernes et des auberges d'Ubersreik (#7260) : un GLB par décor `lustre-a-bougies`, `grande-tablee`,
`vaisselier`, `table-de-cuisine`, `diable-de-debardeur`, `crochets-de-debardeur`, `tableau-des-equipes`,
`casiers-a-lettres`, `guichet-de-poste`, `harnais-au-mur` et `table-de-jeu` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`),
dans son repère (x à l'est, le front de la recette vers -y, z vers le haut). Proportions d'adaptation, chacune en
fraction de la primitive qui la porte (son rang dans la recette).

- `lustre-a-bougies` : une couronne de fer plat et ses deux traverses, six bobèches et leurs bougies, trois tirants
  jusqu'à l'anneau de la chaîne.
- `grande-tablee` : un plateau de madriers sur deux tréteaux, son entretoise ; deux bancs ; quatre chopes, un pichet, un
  plat.
- `vaisselier` : un bas à deux tiroirs et deux portes, un haut à deux tablettes, leurs assiettes d'étain dressées ; un
  pichet et une jatte.
- `table-de-cuisine` : un plateau, quatre pieds, une tablette ; un billot et son hachoir, une jatte, deux choux ; dessous
  un panier et une marmite.
- `diable-de-debardeur` : deux brancards, trois traverses, une bavette et deux roues de bois ; un ballot de jute sanglé.
- `crochets-de-debardeur` : un râtelier au mur, trois crochets à poignée de bois, une glène de cordage, un sac-capuchon.
- `tableau-des-equipes` : une ardoise dans son cadre, ses lignes et ses bâtons de craie, trois plaques de bois
  chevillées, une tablette et sa craie.
- `casiers-a-lettres` : un bas à trois portes, un haut de vingt cases, ses liasses de lettres.
- `guichet-de-poste` : un comptoir à trois panneaux, sa grille de fer entre quatre montants et sa passe ouverte ; un timbre
  de laiton, un registre, une lettre.
- `harnais-au-mur` : un râtelier, un collier d'attelage et ses attelles, une bride et son mors, une glène de traits.
- `table-de-jeu` : un plateau rond et son tapis sur un fût à deux patins ; cinq mains de cartes, un cornet, deux dés, trois
  piles de pièces ; une chandelle dans une bouteille.

Matières ajoutées à celles des recettes : `fer-noirci` pour les boutons des casiers et les attelles du collier, `cire` pour la craie du tableau, `cire-a-cacheter` pour le sceau des
lettres, `braises` pour les flammes des bougies."""

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
BOIS = {"bois": ("bois", "bois-chene")}
FER = {"fer": ("metal", "fer-noirci")}
GRES = {"gres": ("corps", "terre-cuite")}
ETAIN = {"etain": ("metal2", "acier-battu")}
JUTE = {"jute": ("vet1", "toile-de-jute"), "corde": ("accent", "corde")}
MATERIAUX = {
    "lustre-a-bougies": {**FER, "cire": ("corps", "cire"), "flamme": ("accent", "braises")},
    "grande-tablee": {**BOIS, **FER, **GRES},
    "vaisselier": {**BOIS, **ETAIN, **GRES},
    "table-de-cuisine": {**BOIS, **ETAIN, **GRES, **FER, "osier": ("bois", "osier"), "chou": ("accent", "feuillage")},
    "diable-de-debardeur": {**BOIS, **FER, **JUTE},
    "crochets-de-debardeur": {**BOIS, **FER, **JUTE},
    "tableau-des-equipes": {**BOIS, "ardoise": ("corps", "prop-ardoise"), "craie": ("accent", "cire")},
    "guichet-de-poste": {**BOIS, **FER, "papier": ("vet1", "papier"), "cuir": ("cuir", "cuir-tanne"), "laiton": ("metal2", "laiton-dore")},
    "harnais-au-mur": {**BOIS, **FER, "cuir": ("cuir", "cuir-tanne"), "corde": ("accent", "corde")},
    "table-de-jeu": {**BOIS, "tapis": ("vet1", "velours"), "verre": ("vitre", "verre-bouteille-vert"), "cire": ("corps", "cire"),
                     "flamme": ("accent", "braises"), "papier": ("vet2", "papier"), "cuir": ("cuir", "cuir-tanne"), "os": ("corne", "os"),
                     "laiton": ("metal2", "laiton-dore")},
    "casiers-a-lettres": {**BOIS, **FER, "papier": ("vet1", "papier"), "sceau": ("accent", "cire-a-cacheter")},
}

BUDGET_TRIANGLES = {"lustre-a-bougies": 3600, "grande-tablee": 3600, "vaisselier": 6000, "table-de-cuisine": 4200,
                    "diable-de-debardeur": 3000, "crochets-de-debardeur": 3600, "tableau-des-equipes": 2200,
                    "casiers-a-lettres": 6600, "guichet-de-poste": 4600, "harnais-au-mur": 4600, "table-de-jeu": 3600}

ANGLE_LISSE = {"bois": 30, "fer": 40, "gres": 50, "etain": 40, "osier": 40, "chou": 60, "jute": 70, "corde": 60, "cire": 50,
               "emet": 50, "ardoise": 30, "craie": 30, "papier": 30, "sceau": 40,
               "cuir": 50, "laiton": 40, "tapis": 40, "verre": 60, "os": 30}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.006
"""Le chanfrein (m) d'une arête de bois."""

# Lustre : `couronne`, retrait de son fil moyen sous sa primitive (m), son épaisseur (m) ; `traverse`, ses demi-côtés
# (m) ; `tirant`, rayon (m) et nombre ; `chaine` : maillons, rayons (m) ;
# `bougie` (`geometrie.bougie`).
LUSTRE = {"couronne": 0, "chaine": 1, "bougies": (2, 3, 4, 5, 6, 7), "moyeu": 8, "retrait": 0.1, "epais": 0.014,
          "traverse": (0.016, 0.007), "tirant": (0.007, 3), "maillons": (7, 0.032, 0.008, (8, 4)),
          "meche": 0.86,
          "bougie": {"bobeche": ((-2.3, 0.0), (-2.3, 0.22), (0.0, 0.4), (0.1, 1.7), (0.35, 1.75), (0.25, 0.75), (1.0, 0.75), (1.0, 0.0)),
                     "cire": 0.62, "flamme": (1.0, ((0.0, 0.0), (0.04, 0.16), (0.3, 0.34), (0.6, 0.22), (1.0, 0.0))),
                     "segments": (10, 6)}}

# Une pièce tournée : son profil (part de la hauteur, part du rayon), du dehors au dedans.
CHOPE = ((0.0, 0.0), (0.0, 0.92), (0.06, 1.0), (0.94, 0.86), (1.0, 0.86), (1.0, 0.72), (0.86, 0.7), (0.86, 0.0))
PICHET = ((0.0, 0.0), (0.0, 0.62), (0.12, 0.84), (0.38, 0.98), (0.6, 0.86), (0.78, 0.6), (0.92, 0.62), (1.0, 0.72), (1.0, 0.6),
          (0.9, 0.5), (0.8, 0.0))
JATTE = ((0.0, 0.0), (0.0, 0.5), (0.1, 0.55), (0.5, 0.84), (0.9, 0.98), (1.0, 1.0), (1.0, 0.9), (0.5, 0.74), (0.3, 0.0))
PLAT = ((0.0, 0.0), (0.0, 0.62), (0.7, 0.96), (1.0, 1.0), (1.0, 0.92), (0.5, 0.6), (0.5, 0.0))
MARMITE = ((0.0, 0.0), (0.0, 0.6), (0.12, 0.86), (0.4, 1.0), (0.75, 0.94), (0.88, 0.84), (1.0, 0.92), (1.0, 0.82), (0.88, 0.74),
           (0.6, 0.0))
PANIER = ((0.0, 0.0), (0.0, 0.76), (0.8, 0.96), (0.8, 1.0), (1.0, 1.0), (1.0, 0.86), (0.8, 0.84), (0.7, 0.0))
CHOU = ((0.0, 0.0), (0.0, 0.4), (0.15, 0.76), (0.42, 1.0), (0.7, 0.86), (0.9, 0.5), (1.0, 0.0))

# Tablée : rangs ; `madriers` (`geometrie.bordage`) ; `treteau`, demi-épaisseur et demi-largeur d'un pied, son dévers
# (parts de la primitive) ; `anse`, rayon (m).
TABLEE = {"plateau": 0, "treteaux": (1, 2), "entretoise": 3, "bancs": (4, 5), "pieds": (6, 7, 8, 9), "chopes": (10, 11, 12, 13),
          "pichet": 14, "plat": 15, "madriers": {"planches": 3, "ecart": 0.08, "jour": 0.003, "bout": (0.0, 0.012)},
          "treteau": (0.4, 0.13, 0.1), "anse": 0.008, "cercles": (0.2, 0.78)}

# Vaisselier et casiers : `rainures` d'un fond ; `porte` : largeur de son cadre, saillies de son cadre et de son panneau (m).
PORTE = {"cadre": 0.05, "saillie": 0.022, "panneau": 0.006, "bouton": 0.019}
VAISSELIER = {"bas": 0, "dessus": 1, "joues": (2, 3), "fond": 4, "tablettes": (5, 6), "corniche": 7,
              "assiettes": tuple(range(8, 16)), "pichet": 16, "jatte": 17, "tiroir": 0.24, "plinthe": 0.07, "lisse": 0.3,
              "assiette": ((0.0, 0.0), (0.0, 0.6), (0.55, 0.72), (0.9, 1.0), (1.0, 1.0), (0.8, 0.68), (0.35, 0.58), (0.35, 0.0)),
              "devers": 0.22, "planches": 6}
CASIERS = {"bas": 0, "dessus": 1, "fond": 2, "corniche": 3, "montants": (4, 5, 6, 7, 8, 9), "tablettes": (10, 11, 12),
           "liasses": tuple(range(13, 20)), "portes": 3, "plinthe": 0.08, "feuilles": 7, "sceau": 0.02}

# Table de cuisine.
CUISINE = {"plateau": 0, "pieds": (1, 2, 3, 4), "tablette": 5, "billot": 6, "hachoir": 7, "jatte": 8, "choux": (9, 10), "panier": 11,
           "marmite": 12, "madriers": {"planches": 4, "ecart": 0.08, "jour": 0.002, "bout": (0.0, 0.01)}, "lame": 0.62}

# Diable : `sangles`, hauteurs (parts du ballot), demi-largeur et épaisseur (m) ; `ballot`, son profil (part de la hauteur,
# part de la demi-largeur, part du coin).
DIABLE = {"brancards": (0, 1), "traverses": (2, 3, 4), "bavette": 5, "roues": (6, 7), "essieu": 8, "roue": ((0.0, 0.3), (0.12, 0.34), (0.2, 0.93), (0.8, 0.93), (0.88, 0.34), (1.0, 0.3)), "ballot": 9,
          "poignee": ((0.0, 1.0, 1.0, 0.2), (0.84, 1.0, 1.0, 0.2), (0.88, 0.6, 0.6, 0.4), (1.0, 0.7, 0.7, 0.4)),
          "tour": ((0.0, 0.8, 0.5), (0.06, 0.94, 0.4), (0.3, 0.98, 0.3), (0.7, 0.97, 0.3), (0.94, 0.9, 0.4), (1.0, 0.7, 0.5)),
          "sangles": (0.3, 0.7), "sangle": 0.017, "par_coin": 4, "retrait": 0.955}

# Crochets : `poignee`, son rayon (m) et son profil ; `fer`, son rayon (m) ; `croc`, son fil (part de la demi-largeur, part de
# la hauteur) ; `glene`, ses tours : grand rayon (part), petit rayon (m).
CROCHETS = {"planche": 0, "crochets": (1, 2, 3), "glene": 4, "sac": 5, "poignee": 0.017, "fer": 0.011,
            "croc": ((0.0, 0.94), (0.0, 0.4), (0.12, 0.16), (0.5, 0.04), (0.86, 0.2), (0.92, 0.42)),
            "tours": ((0.88, 0.0), (0.8, 0.5), (0.72, -0.5), (0.9, 1.0)), "brin": 0.014, "cheville": (0.012, 0.06),
            "sac_profil": ((1.0, 0.12, 0.3), (0.93, 0.4, 0.4), (0.75, 0.7, 0.3), (0.4, 0.9, 0.25), (0.08, 0.98, 0.2), (0.0, 0.92, 0.2)),
            "plis": (5, 5)}

# Tableau : `lignes`, hauteurs (parts de l'ardoise) ; `batons`, par ligne, leurs comptes de cinq ; `trait`, demi-largeur
# et épaisseur (m).
TABLEAU = {"cadre": 0, "ardoise": 1, "tablette": 2, "plaques": (3, 4, 5), "craie": 6, "bord": 0.06, "lignes": (0.33, 0.66),
           "batons": ((5, 5, 3), (5, 2), (5, 5, 1)), "baton": (0.12, 0.034), "trait": (0.004, 0.003), "groupe": 0.23}

# Guichet : `barreaux` d'une grille, leur nombre, leur rayon (m), ses `lisses` (parts de la hauteur) ; `volutes`, rayon (m).
GUICHET = {"bas": 0, "dessus": 1, "montants": (2, 3, 5, 6), "linteau": 4, "traverse": 7, "grilles": (8, 9), "haute": 10, "timbre": 11,
           "registre": 12, "lettre": 13, "panneaux": 3, "plinthe": 0.08, "barreaux": 6, "barreau": 0.007, "lisses": (0.06, 0.5, 0.94),
           "pommeau": 0.013,
           "cloche": ((0.0, 0.0), (0.0, 1.0), (0.12, 1.0), (0.2, 0.86), (0.55, 0.72), (0.8, 0.4), (0.82, 0.14), (1.0, 0.14), (1.0, 0.0))}

# Harnais : `bourrelet`, rayon du collier (part) et son épaisseur (m) ; `ovale`, sa largeur et son resserrement au sommet (parts) ; `attelle`, son rayon (m) et son arc (degrés) ; `lanieres` de
# la bride : écart (part de la demi-largeur), bas (part de la hauteur) ; `laniere`, ses demi-côtés (m) ; `mors`, rayon et fer (m) ;
# `traits`, tours de la glène (`CROCHETS`).
HARNAIS = {"planche": 0, "collier": 1, "bride": 2, "glene": 3, "mors": 4, "bourrelet": (0.74, 0.062), "ovale": (0.8, 0.16), "attelle": (0.011, 62),
           "boule": 0.02, "lanieres": ((0.5, 0.12), (0.96, 0.0)), "laniere": (0.005, 0.018), "anneau": (0.05, 0.006),
           "frontal": (0.78, 0.5), "tours": CROCHETS["tours"], "brin": 0.016, "cheville": CROCHETS["cheville"]}

# Table de jeu.
JEU = {"plateau": 0, "tapis": 1, "fut": 2, "patins": (3, 4), "bouteille": 5, "bougie": 6, "flamme": 7, "mains": (8, 9, 10, 11, 12),
       "cornet": 13, "des": 14, "piles": (15, 16, 17),
       "bord": ((0.0, 0.94), (0.2, 1.0), (0.8, 1.0), (1.0, 0.97)), "tourne": ((0.0, 0.9), (0.1, 1.0), (0.2, 0.6), (0.45, 0.72), (0.6, 0.5), (0.85, 0.62), (0.9, 1.0), (1.0, 1.0)),
       "patin": ((0.0, 0.5, 1.0, 0.2), (0.15, 0.9, 1.0, 0.2), (0.4, 1.0, 1.0, 0.2), (0.6, 1.0, 1.0, 0.2), (0.85, 0.9, 1.0, 0.2), (1.0, 0.5, 1.0, 0.2)),
       "verre": ((0.0, 0.0), (0.0, 0.9), (0.06, 1.0), (0.55, 1.0), (0.75, 0.5), (0.8, 0.4), (1.0, 0.42), (1.0, 0.0)),
       "cire": ((0.0, 0.0), (0.0, 0.9), (0.1, 0.7), (0.9, 0.62), (1.0, 0.5), (1.0, 0.0)),
       "feu": ((0.0, 0.0), (0.12, 0.6), (0.4, 0.9), (0.7, 0.5), (1.0, 0.0)),
       "cornet_profil": ((0.0, 0.0), (0.0, 0.8), (0.9, 1.0), (1.0, 1.0), (1.0, 0.86), (0.2, 0.7), (0.2, 0.0)),
       "carte": (0.032, 0.046, 0.0016), "cartes": 3, "eventail": 0.32, "de": 0.0095}
