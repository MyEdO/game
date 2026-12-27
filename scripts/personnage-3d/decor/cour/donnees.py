"""Données des cours de derrière d'Ubersreik (#7260) : un GLB par décor `latrines`, `appentis-a-chevaux`,
`soue-a-cochons` et `portail-de-cour` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa recette
(`gabarit.py`), dans son repère (x à l'est, le front de la recette vers -y, z vers le haut).

- `latrines` : une cabane de planches mal jointes sous un toit en pente ; sa porte à écharpe, son croissant percé, deux
  pentures, un loquet, une marche.
- `appentis-a-chevaux` : une litière, un fond et trois cloisons de planches entre six poteaux, une sablière, un versant
  d'ardoises ; deux mangeoires et leur foin.
- `soue-a-cochons` : une hutte basse sous un toit de planches, son entrée noire et ses jambages ; une auge taillée dans un
  tronc ; une litière.
- `portail-de-cour` : deux poteaux, un linteau et ses deux liens, deux vantaux à écharpe, quatre pentures, une barre et sa
  serrure, un petit toit d'ardoises."""

REFERENCES = ("proportions d'adaptation, aucune illustration relevée",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
BOIS = {"bois": ("bois", "bois-mort")}
FER = {"fer": ("metal", "fer-noirci")}
OMBRE = {"ombre": ("accent", "ombre")}
PAILLE = {"paille": ("vegetal", "paille")}
ARDOISE = {"ardoise": ("corps", "prop-ardoise")}
MATERIAUX = {
    "latrines": {**BOIS, **FER, **OMBRE},
    "appentis-a-chevaux": {**BOIS, **PAILLE, **ARDOISE},
    "soue-a-cochons": {**BOIS, **PAILLE, **OMBRE},
    "portail-de-cour": {**BOIS, **FER, **ARDOISE},
}

BUDGET_TRIANGLES = {"latrines": 3200, "appentis-a-chevaux": 8000, "soue-a-cochons": 4000, "portail-de-cour": 4200}

ANGLE_LISSE = {"bois": 30, "fer": 40, "ombre": 30, "paille": 50, "ardoise": 30}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.12
"""Le chanfrein d'une planche (part de son épaisseur)."""

EPAIS = 0.03
"""L'épaisseur (m) d'une planche de paroi, de porte ou de toit."""

BIAIS = 0.006
"""Ce dont le pied d'une planche de paroi s'écarte de son aplomb (m, tiré)."""

# Paroi (`modele.paroi`) : `large` d'une planche (m), l'`ecart` de leur partage, leur demi-`jour` (m), ce dont une tête s'arrête `sous` le
# toit (m, tiré).
PAROI = {"large": 0.17, "ecart": 0.16, "jour": 0.004, "sous": (0.035, 0.07)}

# Toit de planches (`modele.couverture`) : planches posées dans le sens de la pente (`geometrie.bordage`), `large` de l'une
# (m) ; `voliges`, leurs places sur la pente.
COUVERTURE = {"large": 0.19, "bordage": {"ecart": 0.14, "jour": 0.003, "bout": (0.0, 0.03)}, "voliges": (0.12, 0.88), "volige": 0.035}

# Versant d'ardoises (`geometrie.ardoises`) posé sur ses chevrons.
VERSANT = {"rangs": 7, "recouvrement": 0.28, "nombre": (15, 14), "ecart": 0.16, "jour": 0.004, "epaisseur": 0.006, "jeu": 0.0006,
           "bascule": 0.55}
VERSANT_ETROIT = {**VERSANT, "rangs": 3, "epaisseur": 0.0045}

LATRINES = {"cabine": 0, "toit": 1, "porte": 2, "pentures": (3, 4), "loquet": 5, "marche": 6, "lune": 7, "planches": 4, "traverse": 0.055,
            "croissant": (0.075, 0.6, 9)}
APPENTIS = {"litiere": 0, "toit": 1, "fond": 2, "cloisons": (3, 4, 5), "poteaux": (6, 7, 8, 9, 10, 11), "sabliere": 12,
            "mangeoires": (13, 14), "foin": (15, 16), "chevrons": 6, "chevron": 0.04,
            "brins": {"nombre": 70, "longueur": (0.06, 0.16), "largeur": 0.012, "epaisseur": 0.2, "pose": (0.8, 0.95)},
            "touffe": {"nombre": 46, "longueur": (0.7, 1.4), "largeur": 0.09, "epaisseur": 0.1, "pose": (0.3, 0.95)}}
SOUE = {"hutte": 0, "toit": 1, "entree": 2, "cadre": 3, "auge": 4, "litiere": 5, "bord": 0.05,
        "brins": {"nombre": 60, "longueur": (0.08, 0.2), "largeur": 0.018, "epaisseur": 0.25, "pose": (0.7, 0.95)}}
PORTAIL = {"poteaux": (0, 1), "linteau": 2, "vantaux": (3, 4), "pentures": (5, 6, 7, 8), "barre": 9, "serrure": 10, "versants": (11, 12),
           "planches": 7, "traverse": 0.08, "lien": 0.42}

# Une litière (`geometrie.profilee`) : (part de la hauteur, parts des demi-côtés, chanfrein en m).
LITIERE = ((0.0, 1.0, 1.0, 0.02), (0.55, 0.985, 0.985, 0.02))
