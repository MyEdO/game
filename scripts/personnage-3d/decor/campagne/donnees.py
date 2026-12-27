"""Données de la campagne (#6477) : un GLB par décor `epouvantail`, `haie-vive`, `tronc-couche`, `tas-de-bois`,
`bruyere`, `oie`, `poule`, `meule-de-foin`, `tas-de-fumier`, `linge-tendu`, `filet`, `corbeaux`,
`tas-de-charbon`, `gibier-pendu`, `affut-de-chasse`, `carre-de-ble` et `rang-de-choux` de `src/data/props.json`, bâti dans
l'enveloppe convexe des primitives de sa recette (`gabarit.py`). Aucune illustration au corpus ne montre ces pièces de
près : proportions d'adaptation, chacune en fraction de la primitive qui la porte (son rang dans la recette), dans le
repère de `gabarit.py` (x à l'est, le front de la recette vers -y, z vers le haut).

- `epouvantail` : un pieu et sa traverse ; un manteau froncé, à l'ourlet déchiré, pendu à la traverse, une manche
  le long de chaque bras ; une tête en sac noué au cou ; un chapeau, son bord et sa calotte ; une pierre de calage.
- `haie-vive` : un talus de terre ; une masse de feuillage à facettes d'un seul tenant, bosselée, couchée le long du
  talus ; une touffe plus
  haute à la place de chaque boîte du dessus de la recette.
- `tronc-couche` : un fût d'écorce bosselé posé au sol, plus gros au pied, la coupe du bois à chaque bout ; un chicot
  de branche.
- `tas-de-bois` : six rangs de bûches rondes cordées en quinconce, leurs longueurs inégales, la coupe du bois à chaque
  bout ; les deux piquets de la recette ; une bûche tombée devant.
- `bruyere` : trois coussins bas à facettes ; des épis de fleurs dressés sur chacun, serrés sur le disque de fleurs de
  la recette.
- `oie`, `poule` : un oiseau immobile, sans rig ni clip : un corps fuselé relevé en queue, un cou, une tête, une aile
  repliée de chaque flanc ; le bec et les pattes, leurs trois doigts au sol, de corne. L'oie a le cou long et dressé,
  la poule le cou court et la queue haute.
- `corbeaux` : trois corbeaux du même moule, un aux aguets, un qui pique du bec au sol vers le centre de l'enveloppe, un
  qui croasse, le bec levé ; un œil d'os de chaque côté de la tête.
- `meule-de-foin` : une meule en ruche, trois jupes de foin dentelées en surplomb l'une de l'autre, autour de la
  perche de la recette.
- `tas-de-fumier` : deux mottes de terre bosselées l'une sur l'autre ; une litière de paille au sommet, ses brins
  couchés en tous sens.
- `linge-tendu` : deux poteaux ; une corde qui fléchit de l'un à l'autre ; trois linges pendus, qui ondulent de plus
  en plus vers le bas ; un panier d'osier, du linge dedans.
- `filet` : l'étendoir du linge tendu, une fourche en tête de chaque poteau ; une nappe de mailles en losange, de
  brins de corde croisés, entre une ralingue haute et une ralingue basse ; dans le panier, une brassée de filet.
- `tas-de-charbon` : trois mottes l'une sur l'autre ; des blocs taillés semés sur leurs pentes, plus menus vers le haut.
- `gibier-pendu` : deux perches et leur traverse ; un chevreuil, un lièvre et un faisan pendus la tête en bas, sans rig.
- `affut-de-chasse` : trois claies, une devant et une de chaque côté, des rameaux feuillus plantés entre des
  gaules ; les deux poteaux de la recette et sa lisse, au-dessus de la claie de devant ; un tronc pour siège.
- `carre-de-ble` (#7264) : une terre bosselée ; la masse serrée des tiges, à mi-hauteur ; des touffes en rangs, trois tiges
  chacune, l'épi en pointe penché.
- `rang-de-choux` (#7264) : une butte de terre ; sur chaque pied de la recette, une pomme et sa couronne de feuilles.

Écart aux recettes. Le cylindre du corps de l'oie et de la poule s'arrête à 2 cm et 1 cm du sol : l'enveloppe ne
touche pas le sol, et leurs pattes s'arrêtent à son point le plus bas.

L'enveloppe des corbeaux s'arrête à 39 cm du sol, à hauteur de tête : aucun n'ouvre les ailes, quand le dessin
en montre un qui s'envole.

Matières : celles des recettes, sauf la `corne` du bec et des pattes des oiseaux, que leurs recettes ne nomment pas ;
la plume des corbeaux est de `crin`, noir, la `plume` de leur recette se rendant blanche ;
les bûches du tas de bois prennent l'`ecorce` de sa bûche tombée, et le `bois-chene` de sa recette va à leurs coupes
et aux piquets ; le siège de l'affût a l'écorce de sa recette et la coupe de son `bois-mort` ; la coupe du tronc couché prend le `bois-mort` de son chicot. Le catalogue n'a ni foin, ni fumier
(`paille`, `terre-battue`, que nomment les recettes), ni ronce. Aucun décor n'a de `SELON` : la haie et la bruyère
gardent en toute saison le feuillage tel que bâti. Aucun emplacement de palette ne nomme la terre, la pierre, la
plume, l'osier ni la fleur : ils prennent `corps` ; la corde et la corne, `accent`."""

REFERENCES = ("aucune illustration au corpus",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
FEUILLAGE = {"feuillage": ("vegetal", "feuillage")}
TERRE = {"terre": ("corps", "terre-battue")}
PAILLE = {"paille": ("vegetal", "paille")}
CHENE = {"bois": ("bois", "bois-chene")}
OISEAU = {"plume": ("corps", "plume"), "corne": ("accent", "corne")}
MATERIAUX = {
    "epouvantail": {"bois": ("bois", "bois-mort"), "drap": ("vet1", "drap-terne"), "toile": ("vet2", "toile-ecrue"),
                    "pierre": ("corps", "pierre-atre")},
    "haie-vive": {**TERRE, **FEUILLAGE},
    "tronc-couche": {"ecorce": ("bois", "ecorce"), "bois": ("bois", "bois-mort")},
    "tas-de-bois": {"ecorce": ("bois", "ecorce"), **CHENE},
    "bruyere": {**FEUILLAGE, "fleur": ("corps", "petale")},
    "corbeaux": {"plume": ("corps", "crin"), "corne": ("accent", "corne"), "os": ("corps", "os")},
    "oie": OISEAU,
    "poule": OISEAU,
    "meule-de-foin": {**PAILLE, **CHENE},
    "tas-de-fumier": {**TERRE, **PAILLE},
    "linge-tendu": {**CHENE, "corde": ("accent", "corde"), "toile": ("vet1", "toile-ecrue"),
                    "drap": ("vet2", "drap-terne"), "osier": ("corps", "osier")},
    "filet": {**CHENE, "corde": ("accent", "corde"), "osier": ("corps", "osier")},
    "tas-de-charbon": {"charbon": ("corps", "ombre")},
    "gibier-pendu": {"bois": ("bois", "bois-mort"), "peau": ("corps", "peau-morte"), "poil": ("corps", "crin"),
                     "plume": ("corps", "plume"), "corde": ("accent", "corde")},
    "affut-de-chasse": {"bois": ("bois", "bois-mort"), **FEUILLAGE, "ecorce": ("bois", "ecorce")},
    "carre-de-ble": {**TERRE, **PAILLE},
    "rang-de-choux": {**TERRE, **FEUILLAGE},
}

BUDGET_TRIANGLES = {"epouvantail": 1200, "haie-vive": 1500, "tronc-couche": 400, "tas-de-bois": 3800, "bruyere": 900,
                    "oie": 500, "poule": 500, "corbeaux": 1500, "meule-de-foin": 500, "tas-de-fumier": 600, "linge-tendu": 900, "filet": 1100,
                    "tas-de-charbon": 1100, "gibier-pendu": 1500, "affut-de-chasse": 3000,
                    "carre-de-ble": 1800, "rang-de-choux": 1200}

ANGLE_LISSE = {"bois": 40, "ecorce": 40, "drap": 60, "toile": 60, "pierre": 12, "terre": 60, "feuillage": 5,
               "fleur": 5, "plume": 60, "corne": 40, "os": 60, "paille": 35, "corde": 50, "osier": 40,
               "charbon": 5, "peau": 60, "poil": 60}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud : le feuillage, la fleur et la
pierre restent à facettes, une étoffe, une plume et une motte de terre sont rondes."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

# Motte (`modele.motte`) : `cotes` ; `bosse`, la part du rayon que garde chaque côté (tirée) ; `profil` (part de la
# hauteur, part des demi-axes) ; `sommet`, la hauteur de sa pointe (part de la hauteur).
FEUILLU = {"cotes": 9, "bosse": (0.78, 1.0), "profil": ((0.0, 0.88), (0.25, 1.0), (0.62, 0.97), (0.84, 0.80), (0.95, 0.48)),
           "sommet": 1.0}
TERREAU = {"cotes": 11, "bosse": (0.80, 1.0), "profil": ((0.0, 0.96), (0.35, 0.90), (0.70, 0.66), (0.92, 0.34)),
           "sommet": 1.0}

# Grume (`modele.grume`) : `cotes` ; `bosse` de son écorce ; `profil` de son écorce (part de la longueur, part du
# rayon) ; `coupe` : rayon du disque de bois de chaque bout (fraction du sien), son épaisseur (part de la longueur).
BUCHE = {"cotes": 6, "bosse": (0.84, 1.0), "profil": ((0.0, 1.0), (1.0, 1.0)), "coupe": (0.74, 0.02)}

# Épouvantail : rangs du pieu, de la traverse, de l'habit, de la tête, du bord et de la calotte du chapeau, de la
# pierre dans la recette.
EPOUVANTAIL = {
    "pieu": 0, "traverse": 1, "habit": 2, "tete": 3, "bord": 4, "calotte": 5, "pierre": 6,
    "fut": (6, ((0.0, 1.0), (0.5, 0.9), (1.0, 0.8))),
    "barre": ((0.0, 0.7, 0.7, 0.3), (0.5, 1.0, 1.0, 0.3), (1.0, 0.7, 0.7, 0.3)),
    # Manteau (`geometrie.froncee`) : ses anneaux de l'ourlet au col (part de la hauteur de l'habit, parts de sa
    # demi-largeur et de sa demi-profondeur, creux de ses plis).
    "manteau": {"plis": 7, "pas": 3,
                "stations": ((0.0, 0.80, 0.95, 0.45), (0.10, 0.84, 1.0, 0.40), (0.55, 0.70, 0.80, 0.25),
                             (0.86, 0.94, 0.70, 0.10), (0.95, 0.90, 0.60, 0.05), (1.0, 0.45, 0.50, 0.0))},
    # Manche : son départ et son bout le long de la traverse (parts de sa demi-longueur), son rayon (fraction de la
    # demi-profondeur de l'habit), son profil, ses côtés.
    "manches": ((0.28, 0.84), 0.72, ((0.0, 1.0), (0.45, 0.80), (0.85, 0.50), (1.0, 0.36)), 7),
    "sac": {"cotes": 9, "bosse": (0.88, 1.0),
            "profil": ((0.0, 0.42), (0.10, 0.40), (0.24, 0.80), (0.50, 1.0), (0.80, 0.90), (0.95, 0.55)), "sommet": 1.0},
    # Chapeau : profils de son bord et de sa calotte (`geometrie.tourne`), ce dont elle descend dans le bord (part de
    # sa hauteur), ses côtés.
    "chapeau": (((0.0, 0.92), (0.5, 1.0), (1.0, 0.94)), ((0.0, 0.92), (0.75, 1.0), (1.0, 0.80)), 0.3, 10),
    "calage": {"cotes": 8, "bosse": (0.80, 1.0), "profil": ((0.0, 0.95), (0.5, 0.90), (0.85, 0.60)), "sommet": 1.0},
}

# Haie vive : rangs du talus, de la masse et des touffes dans la recette.
HAIE = {
    "talus": 0, "masse": 1, "touffes": (2, 3, 4),
    "butte": ((0.0, 1.0, 1.0, 0.25), (0.55, 0.96, 0.90, 0.30), (1.0, 0.90, 0.62, 0.30)),
    # Masse (`geometrie.bossue`, couchée le long de la haie) : côtés et bosse de sa section ovale ; `troncons` le long
    # d'elle ; `garde`, la part de sa section que garde chaque anneau (tirée), `bouts`, celle de ses deux bouts.
    # `enfonce` : ce dont elle descend dans le talus (part de sa hauteur à lui) et une touffe dans la masse (part de sa
    # hauteur à elle).
    "charmille": {"cotes": 10, "bosse": (0.80, 1.0), "troncons": 9, "garde": (0.84, 1.0), "bouts": 0.66},
    "enfonce": (1.0, 0.45),
}

# Tronc couché : rangs du fût et du chicot dans la recette.
TRONC = {
    "fut": 0, "chicot": 1,
    "grume": {"cotes": 12, "bosse": (0.90, 1.0), "coupe": (0.74, 0.012),
              "profil": ((0.0, 0.90), (0.03, 0.98), (0.35, 1.0), (0.70, 0.95), (0.97, 0.92), (1.0, 0.85))},
    # Chicot : son profil (`geometrie.tourne`), ce dont il descend dans le fût (part de sa hauteur), ses côtés.
    "branche": (((0.0, 1.0), (0.7, 0.8), (1.0, 0.55)), 1.2, 6),
}

# Tas de bois : rangs de la pile, des piquets et de la bûche tombée dans la recette. `rangs` de bûches ; `par_rang` :
# bûches d'un rang pair, une de moins au rang impair ; `rayon` d'une bûche (en demi-pas, tiré) ; `retrait` de chacun
# de ses bouts (part de la profondeur de la pile, tiré).
BUCHER = {"pile": 0, "piquets": (1, 2), "buche": 3, "rangs": 6, "par_rang": 9, "rayon": (0.82, 1.0),
          "retrait": (0.0, 0.07)}

# Bruyère : rangs des coussins et du disque de fleurs dans la recette.
BRUYERE = {
    "coussins": (0, 1, 2), "fleurs": 3,
    "coussin": {"cotes": 10, "bosse": (0.75, 1.0), "profil": ((0.0, 0.92), (0.30, 1.0), (0.65, 0.85), (0.90, 0.50)),
                "sommet": 1.0},
    # Épis d'un coussin : leur nombre ; `portee`, part du rayon où ils se tiennent ; `pied` et `tete`, leurs hauteurs
    # (parts de celle du coussin, la tête tirée) ; `grosseur`, leur demi-côté (fraction du rayon, tirée). `bouquet` :
    # nombre et portée des épis du disque de fleurs, leur pied sous lui (en hauteurs de lui).
    "epis": {"nombre": 14, "portee": 0.70, "pied": 0.45, "tete": (1.0, 1.35), "grosseur": (0.045, 0.07)},
    "bouquet": (12, 0.90, 3.0),
}

# Oiseaux (`modele.oiseau`), par décor. `corps` : le rang de chacun dans la recette, le cylindre ou la boîte où se comptent ses positions `(x, y, z)` : `x`
# en demi-longueurs depuis son centre, `y` et `z` en apothèmes (en demi-hauteurs d'une boîte) ; un rayon, de même.
# `tronc`, `cou`, `tete`,
# `aile` (celle du côté +y, l'autre en miroir) : les sections d'une pièce fuselée (position, rayon en travers, rayon
# dans le plan vertical du fil) et sa pointe ; `bec` : de même, de corne ; `pattes` : la hanche (celle du côté +y),
# leur rayon, la longueur (vers la tête) et la demi-largeur du pied, la hauteur du cou-de-pied ; `sol` : la hauteur où
# ils se posent ; `oeil`, s'il en est un : sa place (celle du côté +y), son rayon.
OISEAUX = {
    "oie": ({
        "corps": 0, "sol": -1, "cotes": 8,
        "tronc": ((((-0.95, 0, 0.35), 0.25, 0.30), ((-0.60, 0, 0.05), 0.75, 0.80), ((0.0, 0, 0.0), 0.85, 0.85),
                   ((0.55, 0, 0.15), 0.60, 0.55), ((0.90, 0, 0.45), 0.25, 0.20)), (1.0, 0, 0.60)),
        "cou": ((((-0.72, 0, 0.55), 0.34, 0.38), ((-0.90, 0, 1.60), 0.24, 0.24), ((-0.86, 0, 2.70), 0.20, 0.20),
                 ((-0.90, 0, 3.55), 0.20, 0.20)), None),
        "tete": ((((-0.74, 0, 3.62), 0.16, 0.18), ((-0.90, 0, 3.68), 0.30, 0.30), ((-1.05, 0, 3.62), 0.22, 0.20)),
                 None),
        "bec": ((((-1.03, 0, 3.60), 0.15, 0.12),), (-1.20, 0, 3.50)),
        "aile": ((((-0.45, 0.80, 0.25), 0.12, 0.45), ((0.20, 0.82, 0.30), 0.10, 0.40)), (0.85, 0.40, 0.50)),
        "pattes": ((0.0, 0.35, -0.60), 0.08, -0.40, 0.22, 0.12),
    },),
    "poule": ({
        "corps": 0, "sol": -1, "cotes": 8,
        "tronc": ((((-0.90, 0, 0.30), 0.30, 0.35), ((-0.50, 0, 0.0), 0.80, 0.85), ((0.10, 0, 0.0), 0.90, 0.90),
                   ((0.60, 0, 0.30), 0.60, 0.60), ((0.85, 0, 0.70), 0.30, 0.25)), (0.95, 0, 1.0)),
        "cou": ((((-0.65, 0, 0.50), 0.40, 0.40), ((-0.74, 0, 1.50), 0.30, 0.30), ((-0.72, 0, 2.30), 0.28, 0.28)),
                None),
        "tete": ((((-0.58, 0, 2.45), 0.20, 0.20), ((-0.76, 0, 2.55), 0.34, 0.34), ((-0.93, 0, 2.50), 0.22, 0.20)),
                 None),
        "bec": ((((-0.91, 0, 2.47), 0.13, 0.11),), (-1.12, 0, 2.38)),
        "aile": ((((-0.40, 0.82, 0.20), 0.12, 0.50), ((0.20, 0.86, 0.25), 0.10, 0.45)), (0.75, 0.45, 0.50)),
        "pattes": ((0.0, 0.35, -0.70), 0.09, -0.45, 0.25, 0.14),
    },),
    "corbeaux": (
        {"corps": 4, "sol": -2.5, "cotes": 8,
         "tronc": ((((-1.0, 0, -0.55), 0.62, 0.10), ((-0.62, 0, -0.10), 0.60, 0.45), ((-0.10, 0, 0.10), 0.98, 0.95),
                    ((0.45, 0, 0.45), 0.85, 0.85)), (0.95, 0, 0.95)),
         "cou": ((((0.35, 0, 0.55), 0.72, 0.72), ((0.75, 0, 1.15), 0.60, 0.58), ((1.0, 0, 1.55), 0.58, 0.55)), None),
         "tete": ((((0.80, 0, 1.45), 0.50, 0.45), ((1.08, 0, 1.65), 0.66, 0.66), ((1.36, 0, 1.58), 0.40, 0.42)), None),
         "bec": ((((1.34, 0, 1.56), 0.30, 0.30), ((1.62, 0, 1.52), 0.22, 0.22)), (1.92, 0, 1.20)),
         "aile": ((((0.42, 0.78, 0.50), 0.14, 0.50), ((-0.20, 0.92, 0.25), 0.14, 0.55)), (-1.05, 0.45, -0.35)),
         "pattes": ((0.05, 0.40, -0.60), 0.13, 0.75, 0.50, 0.20), "oeil": ((1.18, 0.52, 1.78), 0.14)},
        {"corps": 0, "sol": -2.5, "cotes": 8,
         "tronc": ((((-1.05, 0, 0.95), 0.62, 0.10), ((-0.66, 0, 0.62), 0.60, 0.45), ((-0.10, 0, 0.25), 0.98, 0.95),
                    ((0.45, 0, -0.20), 0.85, 0.85)), (0.95, 0, -0.75)),
         "cou": ((((0.35, 0, -0.10), 0.72, 0.72), ((0.75, 0, -0.65), 0.58, 0.58), ((1.0, 0, -1.10), 0.55, 0.55)), None),
         "tete": ((((0.82, 0, -0.85), 0.50, 0.50), ((1.05, 0, -1.25), 0.64, 0.64), ((1.22, 0, -1.70), 0.38, 0.40)), None),
         "bec": ((((1.20, 0, -1.66), 0.29, 0.29), ((1.32, 0, -2.00), 0.20, 0.20)), (1.40, 0, -2.45)),
         "aile": ((((0.42, 0.78, 0.05), 0.14, 0.50), ((-0.20, 0.92, 0.40), 0.14, 0.55)), (-1.10, 0.45, 0.85)),
         "pattes": ((-0.02, 0.40, -0.50), 0.13, 0.75, 0.50, 0.20), "oeil": ((1.10, 0.50, -1.28), 0.14)},
        {"corps": 8, "sol": -2.5, "cotes": 8,
         "tronc": ((((-1.0, 0, -0.75), 0.62, 0.10), ((-0.62, 0, -0.25), 0.60, 0.45), ((-0.10, 0, 0.10), 0.98, 0.95),
                    ((0.40, 0, 0.55), 0.85, 0.85)), (0.80, 0, 1.15)),
         "cou": ((((0.30, 0, 0.65), 0.72, 0.72), ((0.60, 0, 1.25), 0.58, 0.58), ((0.75, 0, 1.60), 0.55, 0.52)), None),
         "tete": ((((0.62, 0, 1.40), 0.50, 0.45), ((0.92, 0, 1.68), 0.62, 0.62), ((1.18, 0, 1.78), 0.38, 0.40)), None),
         "bec": ((((1.16, 0, 1.80), 0.28, 0.26),), (1.62, 0, 2.30)),
         "bec_du_bas": ((((1.12, 0, 1.66), 0.24, 0.16),), (1.52, 0, 1.62)),
         "aile": ((((0.38, 0.80, 0.60), 0.16, 0.55), ((-0.20, 1.10, 0.35), 0.16, 0.65)), (-1.10, 1.00, -0.55)),
         "pattes": ((0.05, 0.40, -0.60), 0.13, 0.75, 0.50, 0.20), "oeil": ((1.02, 0.50, 1.84), 0.14)},
    ),
}

# Meule de foin : rangs de ses assises et de la perche dans la recette. `foin` : ses anneaux, du sol à la tête (rang
# d'une assise et part de sa hauteur ; part de l'apothème de cette assise ; ce dont l'anneau retombe en frange, part
# de la hauteur de l'assise) ; `dentelure` : part de cette retombée que prend chaque sommet (tirée) ; `pointe`.
# `fut` : profil de la perche (`geometrie.tourne`), ce dont elle descend dans la meule (en longueurs d'elle), ses côtés.
MEULE = {
    "assises": (0, 1, 2, 3), "perche": 4,
    "foin": {"cotes": 14, "bosse": (0.88, 1.0), "dentelure": (0.2, 1.0), "pointe": (3, 1.0),
             "profil": (((0, 0.0), 0.92, 0.0), ((0, 0.50), 1.0, 0.0), ((0, 1.0), 0.98, 0.20), ((1, 0.04), 1.10, 0.0),
                        ((1, 1.0), 0.98, 0.30), ((2, 0.05), 1.30, 0.0), ((2, 1.0), 0.97, 0.30), ((3, 0.10), 1.60, 0.0),
                        ((3, 0.85), 0.90, 0.0))},
    "fut": (((0.0, 1.0), (1.0, 0.7)), 2.0, 6),
}

# Tas de fumier : rangs de ses deux mottes et de la litière dans la recette. `enfonce` : ce dont la motte du dessus et
# la litière descendent dans ce qui les porte (en hauteurs d'elles). `brins` : leur nombre ; `portee`, part du rayon
# de la litière où se tient leur milieu ; `long`, leur demi-longueur (fraction de ce rayon, tirée) ; `rayon` (fraction
# de ce rayon) ; `leve`, ce dont un bout se lève (fraction de leur demi-longueur, tiré) ; `cotes`.
FUMIER = {
    "mottes": (0, 1), "litiere": 2, "enfonce": (0.8, 3.0),
    "paillis": {"cotes": 9, "bosse": (0.75, 1.0), "profil": ((0.0, 1.0), (0.6, 0.85), (0.9, 0.5)), "sommet": 1.0},
    "brins": {"nombre": 16, "portee": 0.75, "long": (0.35, 0.80), "rayon": 0.03, "leve": (-0.15, 0.25), "cotes": 4},
}

# Étendoir (`modele.etendoir`) du linge tendu et du filet : `fut`, côtés et profil d'un poteau (`geometrie.tourne`) ;
# `fleche` de la corde (fraction de sa longueur), ses tronçons, ses côtés ; `osier` : côtés et profil du panier, du
# dehors puis du dedans (`geometrie.tourne`) ; `brassee` : ce qui le remplit, son pied (part de la hauteur du panier),
# sa hauteur (part d'elle), son rayon (part du sien), sa forme (`modele.motte`).
ETENDOIR = {
    "fut": (7, ((0.0, 1.0), (1.0, 0.8))), "fleche": (0.012, 8, 5),
    "osier": (10, ((0.0, 0.74), (1.0, 0.98), (1.0, 0.86), (0.12, 0.66))),
    "brassee": (0.40, 0.58, 0.80, {"cotes": 8, "bosse": (0.80, 1.0), "profil": ((0.0, 0.85), (0.5, 0.80), (0.85, 0.45)),
                                   "sommet": 1.0}),
}

# Linge tendu : rangs des poteaux, de la corde, des linges (et leur matériau) et du panier dans la recette ; matériau
# de la brassée du panier.
LINGE = {
    "poteaux": (0, 1), "corde": 2, "linges": ((3, "toile"), (4, "toile"), (5, "drap")), "panier": 6, "brassee": "toile",
    # Linge (`geometrie.onde`) : ses rangs du haut en bas (part de sa hauteur, creux de son onde en épaisseurs de sa
    # boîte) ; `plis`, `pas` ; `epaisseur` (part de celle de sa boîte).
    "etoffe": {"rangs": ((1.0, 0.0), (0.92, 0.15), (0.50, 0.50), (0.0, 0.90)), "plis": 3, "pas": 4, "epaisseur": 0.35},
}

# Filet de pêche : rangs des poteaux, de la corde, de la nappe et du panier dans la recette ; matériau de la brassée du
# panier. `fourche` : son pied sous la tête du poteau (part de sa hauteur), l'écart de ses pointes (en apothèmes du
# poteau), leur rayon (de même), leurs côtés. `mailles` : leur pas et le rayon d'un brin, puis d'une ralingue
# (fractions de la largeur de la nappe), leurs côtés.
FILET = {
    "poteaux": (0, 1), "corde": 2, "nappe": 3, "panier": 4, "brassee": "corde",
    "fourche": (0.07, 0.75, 0.35, 5), "mailles": (0.11, 0.0035, 0.006, 4),
}

# Tas de charbon : rangs de ses mottes dans la recette ; `enfonces` : ce dont chacune descend dans celle qui la porte (en
# hauteurs d'elle). `blocs` : leur nombre par motte ; `assise`, le rayon où ils se tiennent (part de celui de la
# motte) ; `leve`, ce dont ils se tournent vers le haut ; `bloc`, demi-côté et hauteur (`geometrie.clou`) ;
# `grosseur` (fraction de l'apothème, tirée), divisée par `reduit` à chaque motte.
CHARBON = {
    "mottes": (0, 1, 2), "enfonces": (0.0, 0.8, 1.0),
    "blocs": {"nombres": (60, 34, 16), "assise": 0.86, "leve": 0.4, "bloc": (1.0, 1.0), "grosseur": (0.05, 0.13),
              "reduit": 0.8},
}

# Gibier pendu : rangs des perches, de la traverse, des cordes et des bêtes (leur nœud, leurs données) dans la recette.
# `fut` : profil d'une perche (`geometrie.tourne`), ce dont une corde entre dans ses voisines (parts de sa longueur),
# côtés du bois.
GIBIER = {
    "perches": (0, 1), "traverse": 2, "cordes": (7, 8, 9), "cotes_corde": 5,
    "betes": ((3, "peau", "CHEVREUIL"), (5, "poil", "LIEVRE"), (6, "plume", "FAISAN")),
    "fut": (((0.0, 1.0), (0.6, 0.92), (1.0, 0.75)), (0.6, 0.4), 7),
}

# Bête pendue (`geometrie.bete`) : ses `pieces`, des sections (position en demi-côtés de sa boîte ; rayons en travers
# puis dans l'épaisseur, en demi-largeurs d'elle) et leur pointe ; `paires` : celles que porte chaque côté.
CHEVREUIL = {
    "cotes": 8, "paires": ("oreille", "cuisse", "epaule"),
    "pieces": {
        "tronc": ((((0, 0, 0.72), 0.20, 0.24), ((0, 0, 0.60), 0.46, 0.50), ((0, 0, 0.36), 0.58, 0.64),
                   ((0.03, 0, 0.0), 0.54, 0.66), ((0.08, 0, -0.38), 0.60, 0.82), ((0.06, 0, -0.68), 0.42, 0.52)), None),
        "cou": ((((0.05, 0, -0.62), 0.46, 0.50), ((0.10, 0, -0.98), 0.33, 0.38), ((0.15, 0, -1.22), 0.30, 0.34)), None),
        "tete": ((((0.18, 0, -1.16), 0.26, 0.28), ((0.10, 0, -1.34), 0.32, 0.38), ((-0.05, 0, -1.58), 0.17, 0.20)),
                 (-0.10, 0, -1.68)),
        "oreille": ((((0.22, 0.24, -1.24), 0.05, 0.12),), (0.55, 0.62, -1.36)),
        "cuisse": ((((0.02, 0.34, 0.40), 0.32, 0.44), ((0.16, 0.38, 0.74), 0.15, 0.20), ((0.0, 0.14, 1.10), 0.08, 0.09)),
                   None),
        "epaule": ((((0.10, 0.44, -0.44), 0.22, 0.32), ((0.62, 0.42, -0.72), 0.11, 0.14), ((0.60, 0.36, -1.10), 0.07, 0.08)),
                   None),
    },
}
LIEVRE = {
    "cotes": 7, "paires": ("oreille", "cuisse", "epaule"),
    "pieces": {
        "tronc": ((((0, 0, 0.42), 0.45, 0.45), ((0, 0, 0.10), 0.85, 0.85), ((0, 0, -0.30), 0.72, 0.78),
                   ((0, 0, -0.52), 0.45, 0.48)), None),
        "tete": ((((0.05, 0, -0.46), 0.36, 0.38), ((0, 0, -0.66), 0.46, 0.54), ((-0.05, 0, -0.86), 0.22, 0.26)),
                 (-0.08, 0, -0.95)),
        "oreille": ((((0.35, 0.20, -0.58), 0.10, 0.16), ((0.55, 0.32, -0.84), 0.12, 0.18)), (0.65, 0.40, -1.12)),
        "cuisse": ((((0, 0.42, 0.28), 0.34, 0.42), ((0.12, 0.34, 0.64), 0.16, 0.18), ((0, 0.14, 1.06), 0.10, 0.10)), None),
        "epaule": ((((0.05, 0.42, -0.24), 0.20, 0.24), ((0.55, 0.36, -0.50), 0.10, 0.12)), (0.60, 0.34, -0.66)),
    },
}
FAISAN = {
    "cotes": 7, "paires": ("aile", "patte"),
    "pieces": {
        "tronc": ((((0, 0, 0.46), 0.34, 0.34), ((0, 0, 0.08), 0.80, 0.86), ((0, 0, -0.34), 0.70, 0.78),
                   ((0, 0, -0.60), 0.34, 0.36)), None),
        "cou": ((((0, 0, -0.52), 0.32, 0.34), ((0.05, 0, -0.84), 0.22, 0.22)), None),
        "tete": ((((0.05, 0, -0.80), 0.24, 0.26), ((0, 0, -0.96), 0.28, 0.34)), (-0.25, 0, -1.20)),
        "queue": ((((0.30, 0, 0.36), 0.26, 0.12), ((0.62, 0, 0.10), 0.22, 0.08)), (1.20, 0, -0.70)),
        "aile": ((((0, 0.72, 0.22), 0.12, 0.52), ((0, 1.05, -0.20), 0.08, 0.44)), (0.10, 1.35, -0.78)),
        "patte": ((((0, 0.22, 0.40), 0.10, 0.10), ((0, 0.12, 1.08), 0.07, 0.07)), None),
    },
}

# Affût de chasse : rangs des poteaux, des claies (et leur nombre de rameaux), de la lisse et du siège dans la recette.
# Un rameau : `rameau`, la hauteur de sa tête (part de celle de la claie, tirée) ; `penche`, ce dont elle s'écarte (en
# pas) ; ses `feuilles`, `nombre` d'elles, d'un côté puis de l'autre, de `pied` à la tête ; leur `longueur` et leur
# demi-largeur (en hauteurs de la claie), leur montée (part de leur portée, tirée), ce dont elles sortent de la claie
# (tiré), leur part la plus large et leur `pli` (fraction de leur demi-largeur). `perches` : rayons d'un rameau et d'une
# gaule (fractions de l'épaisseur de la claie), leurs côtés ; `gaules` : leurs hauteurs (parts de celle de la claie) ;
# `parement` : leur écart à l'axe de la claie (en demi-épaisseurs).
AFFUT = {
    "poteaux": (0, 1), "claies": ((2, 10), (3, 4), (4, 4)), "lisse": 5, "siege": 6,
    "rameau": (0.92, 1.04), "penche": 0.7,
    "feuilles": {"nombre": 11, "pied": 0.04, "longueur": (0.24, 0.32), "largeur": 0.075, "monte": (0.5, 1.1),
                 "sort": (-0.35, 0.35), "ventre": 0.42, "pli": 0.35},
    "perches": (0.06, 0.07, 5), "gaules": (0.30, 0.68), "parement": 0.90,
}
# Le blé : rangs, touffes d'un rang et tiges d'une touffe ; `hauteur` et `penche` d'une tige, tirées, en parts de la boîte ; demi-côté (m) de la
# tige et de son épi, et la part de la hauteur où l'épi commence.
BLE = {"terre": 0, "epis": 1, "rangs": 8, "touffes": 9, "tiges": 3, "ecart": 0.05, "hauteur": (0.72, 0.98), "penche": 0.09,
       "tige": 0.006, "epi": 0.017, "naissance": 0.74, "butte": ((0.0, 1.0, 1.0, 0.0), (1.0, 0.98, 0.98, 0.0)),
       "masse": ((0.0, 0.94, 0.94, 0.0), (0.5, 0.9, 0.9, 0.0))}
# Le chou : la butte ; la pomme, sa part du rayon de la recette ; la couronne, ses feuilles, leur largeur, leur retombée et leur galbe (part de la hauteur).
CHOU = {"butte": 0, "pieds": (1, 2, 3, 4, 5), "profil": ((0.0, 1.0, 1.0, 0.0), (1.0, 0.96, 0.55, 0.0)), "pomme": 0.62, "feuilles": 7,
        "large": 0.42, "retombee": (0.35, 0.7), "galbe": 0.14,
        "tete": {"cotes": 9, "bosse": (0.9, 1.0), "profil": ((0.0, 0.55), (0.3, 1.0), (0.65, 0.92), (0.9, 0.5)), "sommet": 1.0}}
