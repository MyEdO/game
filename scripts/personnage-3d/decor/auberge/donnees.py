"""Données des tavernes et des auberges d'Ubersreik (#7260) : un GLB par décor `lustre-a-bougies`, `grande-tablee`,
`vaisselier`, `table-de-cuisine`, `diable-de-debardeur`, `crochets-de-debardeur`, `tableau-des-equipes`,
`casiers-a-lettres`, `guichet-de-poste`, `harnais-au-mur`, `table-de-jeu`, `alcove-a-banquettes`, `table-de-des`,
`oratoire-de-ranald`, `table-de-comptable`, `butin-recele`, `jambons-pendus`, `comptoir-de-soupe`,
`table-a-the`, `presentoir-a-gateaux`, `table-dressee`, `grande-table-dressee`, `buffet-de-mets-exotiques`,
`pupitre-de-maitre-d-hotel`, `box-de-chenil`, `autel-de-stromfels` et `attirail-de-ratier` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette (`gabarit.py`),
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
- `alcove-a-banquettes` : deux cloisons de planches, deux banquettes à caisson, une table sur son fût ; une tringle et ses
  deux rideaux tirés ; deux chopes, une chandelle.
- `table-de-des` : un plateau à rebords, son tapis, quatre pieds ; un jet de dés, un cornet, quatre piles de pièces.
- `oratoire-de-ranald` : un coffre à deux portes et son retable ; la croix du dieu, un chat assis sommairement sculpté, une
  pile de dés, une écuelle, des pièces, une chandelle.
- `table-de-comptable` : deux caissons à trois tiroirs, un voile ; un registre ouvert, un boulier, une balance à deux
  plateaux, quatre piles de pièces, trois registres clos, une chandelle.
- `butin-recele` : une caisse ouverte et son couvercle, sa paille ; une pendule, un broc et un plat d'étain, une toile
  roulée, un ballot, une bourse, trois bouteilles.
- `jambons-pendus` : une barre et cinq crochets ; trois jambons, un saucisson, une flèche de lard.
- `comptoir-de-soupe` : un plateau sur deux tréteaux ; une marmite et sa louche, cinq bols, un panier et ses trois miches.
- `table-a-the` : un guéridon sous sa nappe froncée ; une théière, trois tasses et leurs soucoupes, un gâteau entamé.
- `presentoir-a-gateaux` : un comptoir à trois panneaux ; deux gâteaux sur leurs compotiers, une plaque de neuf tartelettes,
  deux bouteilles de sirop et un pichet.
- `table-dressee`, `grande-table-dressee` : une nappe tombante, un ou deux flambeaux, les assiettes et les gobelets de deux ou
  huit convives ; des couverts et une carafe, ou une coupe de fruits.
- `buffet-de-mets-exotiques` : un bas à quatre portes ; un oiseau rôti remonté dans ses plumes, une cloche, un œuf géant.
- `pupitre-de-maitre-d-hotel` : un pied, un fût, une caisse ; le registre des réservations, une clochette, une chandelle.
- `box-de-chenil` : un plancher, sa paille, trois cloisons, une grille et sa porte ; un chien couché, sa gamelle.
- `autel-de-stromfels` : un bloc et sa dalle ; un rocher en aileron de requin, une mâchoire, un trident, une écuelle de sang,
  deux chandelles.
- `attirail-de-ratier` : un râtelier à deux tablettes ; deux pièges, des queues de rat clouées, deux nasses, deux pots de
  poison, un panier, une glène.

Matières ajoutées à celles des recettes : `fer-noirci` pour les boutons des casiers et les attelles du collier, `cire` pour la craie du tableau, `cire-a-cacheter` pour le sceau des
lettres, `braises` pour les flammes des bougies."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
BOIS = {"bois": ("bois", "bois-chene")}
FER = {"fer": ("metal", "fer-noirci")}
GRES = {"gres": ("corps", "terre-cuite")}
ETAIN = {"etain": ("metal2", "acier-battu")}
JUTE = {"jute": ("vet1", "toile-de-jute"), "corde": ("accent", "corde")}
CHANDELLE = {"laiton": ("metal2", "laiton-dore"), "cire": ("corps", "cire"), "flamme": ("accent", "braises")}
PATISSERIE = {"pate": ("accent", "croute"), "creme": ("corne", "cire"), "fruit": ("vet2", "chapeau-rouge")}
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
    "alcove-a-banquettes": {**BOIS, **FER, "rideau": ("vet1", "toile-rouge"), **CHANDELLE},
    "table-de-des": {**BOIS, "tapis": ("vet1", "velours"), "os": ("corne", "os"), "cuir": ("cuir", "cuir-tanne"), "laiton": ("metal2", "laiton-dore")},
    "oratoire-de-ranald": {**BOIS, **CHANDELLE, "gres": ("vet1", "terre-cuite"), "os": ("corne", "os")},
    "table-de-comptable": {**BOIS, **CHANDELLE, "papier": ("vet1", "papier"), "cuir": ("cuir", "cuir-tanne")},
    "butin-recele": {**BOIS, "etain": ("metal2", "acier-battu"), "laiton": ("metal", "laiton-dore"), "paille": ("vegetal", "paille"),
                     "toile": ("vet2", "toile-peinte"), "jute": ("vet1", "toile-de-jute"), "cuir": ("cuir", "cuir-tanne"),
                     "verre": ("vitre", "verre-bouteille-vert"), "os": ("corne", "os")},
    "jambons-pendus": {**BOIS, **FER, "jambon": ("corps", "peau-morte"), "saucisson": ("accent", "chapeau-rouge"), "corde": ("vet1", "corde")},
    "comptoir-de-soupe": {**BOIS, **FER, "gres": ("vet2", "terre-cuite"), "potage": ("accent", "croute"), "osier": ("vet1", "osier"), "pain": ("corps", "croute")},
    "table-a-the": {**BOIS, **GRES, **ETAIN, "nappe": ("vet1", "toile-ecrue"), **PATISSERIE},
    "presentoir-a-gateaux": {**BOIS, **GRES, **ETAIN, **PATISSERIE, "verre": ("vitre", "verre-bouteille-vert")},
    "table-dressee": {**CHANDELLE, "etain": ("metal", "acier-battu"), "nappe": ("vet1", "toile-ecrue"), "verre": ("vitre", "verre-bouteille-vert")},
    "grande-table-dressee": {**CHANDELLE, "etain": ("metal", "acier-battu"), "nappe": ("vet1", "toile-ecrue"), "fruit": ("vet2", "chapeau-rouge")},
    "buffet-de-mets-exotiques": {**BOIS, "laiton": ("metal2", "laiton-dore"), "etain": ("metal", "acier-battu"), "chair": ("corps", "peau-morte"),
                                 "plume": ("accent", "plume"), "os": ("corne", "os")},
    "pupitre-de-maitre-d-hotel": {**BOIS, **CHANDELLE, "papier": ("vet1", "papier"), "cuir": ("cuir", "cuir-tanne")},
    "box-de-chenil": {**BOIS, **FER, **ETAIN, "paille": ("vegetal", "paille"), "poil": ("cuir", "cuir-tanne")},
    "autel-de-stromfels": {**FER, **CHANDELLE, "pierre": ("vet1", "pierre-atre"), "roche": ("vet2", "prop-ardoise"), "os": ("corne", "os"),
                           "gres": ("cuir", "terre-cuite"), "sang": ("vegetal", "sang-repandu")},
    "attirail-de-ratier": {**BOIS, **FER, **GRES, "queue": ("cuir", "peau-morte"), "osier": ("vet1", "osier"), "corde": ("accent", "corde")},
    "casiers-a-lettres": {**BOIS, **FER, "papier": ("vet1", "papier"), "sceau": ("accent", "cire-a-cacheter")},
}

BUDGET_TRIANGLES = {"lustre-a-bougies": 3600, "grande-tablee": 3600, "vaisselier": 6000, "table-de-cuisine": 4200,
                    "diable-de-debardeur": 3000, "crochets-de-debardeur": 3600, "tableau-des-equipes": 2200,
                    "casiers-a-lettres": 6600, "guichet-de-poste": 4600, "harnais-au-mur": 4600, "table-de-jeu": 3600,
                    "alcove-a-banquettes": 4600, "table-de-des": 2600, "oratoire-de-ranald": 4200, "table-de-comptable": 7800,
                    "butin-recele": 5200, "jambons-pendus": 3000, "comptoir-de-soupe": 4200, "table-a-the": 3500, "presentoir-a-gateaux": 5100, "table-dressee": 3500,
                    "grande-table-dressee": 8300, "buffet-de-mets-exotiques": 7700, "pupitre-de-maitre-d-hotel": 2200, "box-de-chenil": 5300,
                    "autel-de-stromfels": 3500, "attirail-de-ratier": 8900}

ANGLE_LISSE = {"bois": 30, "fer": 40, "gres": 50, "etain": 40, "osier": 40, "chou": 60, "jute": 70, "corde": 60, "cire": 50,
               "emet": 50, "ardoise": 30, "craie": 30, "papier": 30, "sceau": 40,
               "cuir": 50, "laiton": 40, "tapis": 40, "verre": 60, "os": 30, "rideau": 70, "paille": 50, "toile": 50, "jambon": 70, "saucisson": 60, "potage": 40, "pain": 70,
               "nappe": 60, "pate": 50, "creme": 50, "fruit": 60, "chair": 60, "plume": 50, "poil": 70, "pierre": 40, "roche": 40, "sang": 40, "queue": 60}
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

# Alcôve : `planches` d'une cloison, ses `traverses` (parts de sa hauteur) ; `drape`, un rideau tiré, du bas en haut : hauteur,
# largeur et décalage vers sa cloison (parts), creux des plis ; `plis`, leur nombre et leurs pas.
ALCOVE = {"joues": (0, 1), "assises": (2, 3), "caissons": (4, 5), "table": 6, "fut": 7, "patin": 8, "tringle": 9, "rideaux": (10, 11), "chopes": (12, 13),
          "chandelle": (14, 15, 16), "planches": 6, "traverses": (-0.36, 0.02, 0.4), "plis": (7, 5),
          "drape": ((0.0, 0.86, 0.0, 0.3), (0.3, 0.74, -0.06, 0.4), (0.5, 0.66, -0.1, 0.4), (0.8, 0.9, 0.0, 0.3), (0.97, 0.98, 0.0, 0.24), (1.0, 0.96, 0.0, 0.24))}

# Table de dés : `jets`, la place des dés (parts de leur primitive).
DES = {"plateau": 0, "tapis": 1, "rebords": (2, 3, 4, 5), "pieds": (6, 7, 8, 9), "entretoise": 10, "des": 11, "cornet": 12, "piles": (13, 14, 15, 16),
       "jets": ((-0.36, -0.2), (-0.1, 0.3), (0.12, -0.26), (0.36, 0.16), (0.3, -0.3))}

# Oratoire de Ranald : `bras` et `bois`, demi-longueur (part de la diagonale) et demi-largeur (m) d'un bras de la croix ; `chat`,
# les rangs de son corps, de son poitrail et de sa tête, `corps`, ses anneaux du sol au cou : hauteur, largeur, longueur (parts) ;
# `pile`, la place des dés et leur étage.
ORATOIRE = {"coffre": 0, "dessus": 1, "retable": 2, "croix": 3, "offrandes": 4, "chat": (5, 6, 7), "des": 8, "ecuelle": 9, "chandelle": (10, 11, 12),
            "plinthe": 0.09, "bras": 0.47, "bois": 0.03, "pieces": 14,
            "corps": ((0.0, 0.86, 0.94), (0.08, 0.96, 1.0), (0.3, 0.9, 0.94), (0.55, 0.68, 0.8), (0.78, 0.46, 0.62), (1.0, 0.34, 0.46)),
            "pile": ((-0.26, 0.0, 0), (0.24, 0.05, 0), (-0.02, 0.0, 1))}

# Table de comptable : `tiroirs` d'un caisson ; `lignes` d'une page ; `fils` du boulier ; `balance`, son pied, sa tige, son fléau et
# ses plateaux ; `pile`, l'épaisseur (part) et le retrait (m) de chaque registre clos.
COMPTABLE = {"plateau": 0, "caissons": (1, 2), "voile": 3, "livre": 4, "boulier": 5, "balance": (6, 7, 8, 9, 10), "piles": (11, 12, 13, 14),
             "registres": 15, "chandelle": (16, 17, 18), "plinthe": 0.08, "tiroirs": 3, "lignes": 9, "fils": 5,
             "pile": ((0.4, 0.0), (0.32, 0.012), (0.28, 0.026))}

# Butin : `ais`, épaisseur d'une planche (m) ; `brins` (`geometrie.brins`) ; `cage`, profil de la pendule ; `bourse`, celui du sac.
BUTIN = {"caisse": 0, "paille": 1, "couvercle": 2, "pendule": 3, "argenterie": 4, "toile": 5, "ballot": 6, "sac": 7, "bouteilles": (8, 9, 10), "ais": 0.026,
         "brins": {"nombre": 46, "longueur": (0.16, 0.4), "largeur": 0.012, "epaisseur": 0.14, "pose": (0.5, 0.95)},
         "cage": ((0.0, 1.0, 1.0, 0.1), (0.1, 1.0, 1.0, 0.1), (0.14, 0.8, 0.78, 0.1), (0.76, 0.8, 0.78, 0.1), (0.8, 0.96, 0.96, 0.1), (0.86, 0.96, 0.96, 0.1),
                  (0.9, 0.5, 0.6, 0.2), (1.0, 0.22, 0.3, 0.2)),
         "bourse": ((0.0, 0.8, 0.1), (0.3, 1.0, 0.14), (0.62, 0.7, 0.24), (0.74, 0.34, 0.3), (0.86, 0.42, 0.36), (1.0, 0.56, 0.36))}

# Jambons : par rang, sa matière et son profil du bas à la tête ; un jambon et un saucisson : hauteur, largeur, décalage de leur
# axe (parts) ; le lard : `geometrie.profilee` ; `liens`, les tours de corde : hauteur et rayon (parts).
JAMBON = ((0.0, 0.22, 0.0), (0.05, 0.6, 0.0), (0.18, 0.9, 0.0), (0.36, 1.0, 0.0), (0.56, 0.8, 0.02), (0.72, 0.46, 0.06), (0.84, 0.26, 0.08), (0.94, 0.28, 0.06),
          (1.0, 0.18, 0.05))
SAUCISSON = ((0.0, 0.1, 0.0), (0.04, 0.46, 0.0), (0.12, 0.66, 0.0), (0.5, 0.72, 0.03), (0.86, 0.62, 0.0), (0.94, 0.36, 0.0), (1.0, 0.1, 0.0))
LARD = ((0.0, 0.92, 1.0, 0.2), (0.04, 1.0, 1.0, 0.2), (0.6, 0.94, 1.0, 0.2), (0.96, 0.9, 1.0, 0.2), (1.0, 0.8, 0.9, 0.2))
JAMBONS = {"barre": 0, "pendus": (1, 2, 3, 4, 5), "crochets": (6, 7, 8, 9, 10),
           "formes": {1: ("jambon", JAMBON), 2: ("jambon", JAMBON), 3: ("jambon", JAMBON), 4: ("saucisson", SAUCISSON), 5: ("lard", LARD)},
           "liens": {"jambon": ((0.82, 0.32), (0.86, 0.32)), "saucisson": ((0.14, 0.7), (0.36, 0.74), (0.58, 0.76), (0.8, 0.7))}}

# Comptoir de la soupe : `miche`, profil d'un pain.
SOUPE = {"plateau": 0, "pieds": (1, 2), "entretoise": 3, "marmite": 4, "soupe": 5, "louche": 6, "bols": (7, 8, 9, 10, 11), "panier": 12, "pains": (13, 14, 15),
         "miche": ((0.0, 0.0), (0.0, 0.7), (0.2, 0.96), (0.45, 1.0), (0.75, 0.78), (0.94, 0.4), (1.0, 0.0))}

# Table à thé : `drape`, sa nappe ronde (`geometrie.froncee`), du bas en haut : hauteur, rayon (parts), creux ; `panse` de la théière ;
# `soucoupe` et `tasse`, profils.
THE = {"nappe": 0, "fut": 1, "pied": 2, "theiere": 3, "bec": 4, "tasses": (5, 6, 7), "plat": 8, "gateau": 9, "plis": (14, 4),
       "drape": ((0.0, 0.98, 0.07), (0.4, 0.95, 0.06), (0.88, 0.92, 0.02), (0.97, 0.91, 0.0), (1.0, 0.89, 0.0)),
       "panse": ((0.0, 0.0), (0.0, 0.5), (0.08, 0.62), (0.3, 0.96), (0.5, 1.0), (0.68, 0.8), (0.76, 0.5), (0.8, 0.54), (0.88, 0.34), (0.92, 0.14), (0.97, 0.18), (1.0, 0.0)),
       "soucoupe": ((0.0, 0.0), (0.0, 0.6), (0.12, 1.0), (0.18, 1.0), (0.1, 0.5), (0.1, 0.0)),
       "tasse": ((0.12, 0.0), (0.12, 0.34), (0.4, 0.52), (1.0, 0.62), (1.0, 0.55), (0.5, 0.42), (0.4, 0.0))}

# Gâteau : `etages`, du bas en haut : bas et haut (parts), rayon (part), une crème ou une pâte ; `cerises`, leur nombre.
GATEAU = {"etages": ((0.0, 0.36, 0.95, False), (0.34, 0.46, 0.98, True), (0.44, 0.72, 0.95, False), (0.7, 0.84, 1.0, True)), "cerises": 8}

# Présentoir : `pied`, profil d'un compotier ; `rangs` de tartelettes ; `tartelette`, profil d'un fond de pâte.
PRESENTOIR = {"corps": 0, "dessus": 1, "gateaux": ((2, 3), (4, 5)), "entame": 4, "plaque": 6, "tartelettes": 7, "sirops": (8, 9), "pot": 10,
              "plinthe": 0.08, "panneaux": 3, "rangs": (3, 3),
              "pied": ((0.0, 0.0), (0.0, 0.62), (0.06, 0.62), (0.14, 0.16), (0.8, 0.13), (0.88, 0.4), (0.92, 0.98), (1.0, 1.0), (1.0, 0.0)),
              "tartelette": ((0.0, 0.0), (0.0, 0.7), (1.0, 1.0), (1.0, 0.86), (0.3, 0.6), (0.3, 0.0))}

# Nappe : `pli`, largeur d'un pli (m), `pas` points par pli, `creux` d'une onde (m).
NAPPE = {"pli": 0.17, "pas": 6, "creux": 0.013}

# Tables dressées : `flambeau`, `gobelet`, `coupe_` et `fruit`, profils ; `pyramide` d'une coupe : par rang, leur nombre, leur
# rayon et leur hauteur (parts).
DRESSEE = {"nappe": 0, "flambeaux": ((1, 2, 3),), "assiettes": (4, 5), "gobelets": (6, 7), "couverts": (8, 9, 10, 11), "carafe": 12,
           "flambeau": ((0.0, 0.0), (0.0, 0.95), (0.06, 1.0), (0.14, 0.4), (0.24, 0.26), (0.36, 0.46), (0.46, 0.24), (0.78, 0.2), (0.86, 0.5), (1.0, 0.56), (1.0, 0.0)),
           "gobelet": ((0.0, 0.0), (0.0, 0.8), (0.05, 0.86), (0.12, 0.26), (0.36, 0.22), (0.46, 0.62), (0.7, 0.98), (1.0, 0.88), (1.0, 0.8), (0.6, 0.7), (0.5, 0.0)),
           "coupe_": ((0.0, 0.0), (0.0, 0.52), (0.08, 0.56), (0.18, 0.2), (0.44, 0.18), (0.56, 0.5), (0.8, 0.9), (1.0, 1.0), (1.0, 0.92), (0.78, 0.76), (0.7, 0.0)),
           "fruit": ((0.0, 0.2), (0.12, 0.66), (0.42, 1.0), (0.7, 0.92), (0.92, 0.5), (1.0, 0.2))}
GRANDE_DRESSEE = {"nappe": 0, "flambeaux": ((1, 2, 3), (4, 5, 6)), "assiettes": tuple(range(7, 15)), "gobelets": tuple(range(15, 23)), "coupe": 23, "fruits": 24,
                  "pyramide": ((6, 0.62, 0.2), (3, 0.32, 0.56), (1, 0.0, 0.76))}

# Buffet : `poitrail`, profil de l'oiseau, du croupion au col ; `eventail`, rangs de plumes de sa queue : nombre, portée ; `plume`
# (`geometrie.feuille`) ; `dome`, profil de la cloche ; `coquille`, celui de l'œuf.
BUFFET = {"corps": 0, "dessus": 1, "plat": 2, "oiseau": 3, "queue": 4, "col": 5, "tete": 6, "assiette": 7, "cloche": 8, "coquetier": 9, "oeuf": 10,
          "poitrail": ((0.0, 0.2), (0.06, 0.55), (0.25, 0.9), (0.5, 1.0), (0.76, 0.86), (0.93, 0.5), (1.0, 0.24)), "eventail": ((13, 1.0), (10, 0.72)),
          "plume": {"nervure": ((0.0, 0.0), (0.5, 0.0), (1.0, 0.0)), "pas": 5, "limbe": ((0.0, 0.16), (0.4, 0.3), (0.72, 0.9), (0.88, 1.0), (1.0, 0.24)), "biseau": 0.4},
          "dome": ((0.0, 0.0), (0.0, 1.0), (0.06, 1.0), (0.1, 0.94), (0.4, 0.9), (0.64, 0.7), (0.78, 0.36), (0.82, 0.08), (0.88, 0.08), (0.92, 0.2), (0.97, 0.18), (1.0, 0.0)),
          "coquille": ((0.0, 0.1), (0.06, 0.5), (0.2, 0.84), (0.42, 1.0), (0.66, 0.88), (0.86, 0.56), (0.96, 0.28), (1.0, 0.06))}

# Pupitre : `lignes` d'une page ; `clochette`, son profil.
PUPITRE = {"pied": 0, "fut": 1, "caisse": 2, "registre": 3, "cloche": 4, "chandelle": (5, 6, 7), "lignes": 8,
           "clochette": ((0.0, 0.0), (0.0, 1.0), (0.08, 0.96), (0.3, 0.66), (0.5, 0.56), (0.58, 0.3), (0.6, 0.0))}

# Chenil : `ais` d'une cloison ; `barreaux` d'une grille ; `flancs`, profil du chien couché, de la croupe au poitrail.
CHENIL = {"plancher": 0, "paille": 1, "cloisons": (2, 3, 4), "grilles": (5, 6), "gamelle": 7, "corps": 8, "tete": 9, "pattes": 10, "queue": 11,
          "planches": {"planches": 9, "ecart": 0.08, "jour": 0.002, "bout": (0.0, 0.006)}, "ais": 6, "barreaux": 9,
          "brins": {"nombre": 90, "longueur": (0.1, 0.24), "largeur": 0.01, "epaisseur": 0.12, "pose": (0.5, 0.95)},
          "flancs": ((0.0, 0.3), (0.06, 0.66), (0.22, 0.94), (0.45, 0.86), (0.7, 0.96), (0.9, 0.8), (1.0, 0.5))}

# Autel de Stromfels : `parement` et `taille` (`geometrie.appareil`) ; `profil` de l'aileron, son contour (parts de la largeur, de la
# hauteur) ; `dents` d'un rang.
STROMFELS = {"bloc": 0, "dalle": 1, "aileron": 2, "machoire": 3, "hampe": 4, "fourche": 5, "ecuelle": 6, "sang": 7, "chandelles": ((8, 9, 10), (11, 12, 13)),
             "parement": {"assises": 3, "pierres": (2, 4), "queue": 0.4, "ecart": 0.25, "retrait": 0.02}, "taille": {"joint": 0.05, "arete": 0.12, "parement": (0.0, 0.12)},
             "profil": ((-0.48, 0.0), (-0.36, 0.34), (-0.12, 0.72), (0.2, 0.96), (0.36, 0.98), (0.27, 0.72), (0.24, 0.4), (0.36, 0.12), (0.48, 0.0)), "dents": 9}

# Attirail du ratier : `crocs` d'un piège ; `nombre` de queues par rang ; `fils` d'une nasse ; `pot`, profil ; `tresses` du panier ;
# `tours` de la glène.
RATIER = {"fond": 0, "montants": (1, 2), "tablettes": (3, 4), "pieges": (5, 6), "queues": 7, "nasses": (8, 9), "pots": (10, 11), "panier": 12, "glene": 13,
          "crocs": 14, "nombre": 11, "fils": 9, "tresses": 7, "tours": 7,
          "pot": ((0.0, 0.0), (0.0, 0.7), (0.1, 0.86), (0.45, 1.0), (0.7, 0.8), (0.78, 0.62), (0.84, 0.74), (0.96, 0.7), (1.0, 0.3), (1.0, 0.0))}
