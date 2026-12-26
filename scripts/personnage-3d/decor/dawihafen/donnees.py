"""Données de la taverne naine de Dawihafen (#7260) : un GLB par décor `table-de-pierre`, `banc-de-pierre`,
`chaise-de-pierre`, `comptoir-de-pierre`, `fut-en-perce` et `foyer-central` de `src/data/props.json`, bâti dans
l'enveloppe convexe des primitives de sa recette (`gabarit.py`), dans son repère (x à l'est, le front de la recette vers
-y, z vers le haut). Aucune illustration de ces meubles au corpus : proportions d'adaptation, chacune en fraction de la
primitive qui la porte (son rang dans la recette). Des losanges à deux gradins, en relief, gravent la pierre.

- `table-de-pierre` : deux socles sur leur plinthe, une ceinture, un plateau d'une pièce.
- `banc-de-pierre` : deux pieds gravés, une assise.
- `chaise-de-pierre` : un bloc gravé sur trois faces, une assise, un dossier au losange et son faîte.
- `comptoir-de-pierre` : une plinthe, un massif de pierres taillées, trois panneaux gravés, un plateau.
- `fut-en-perce` : un fût couché sur son chantier, douves, fonds et cercles, sa chantepleure de laiton, le seau dessous.
- `foyer-central` : une margelle ronde de blocs gravés sur son anneau ; un lit de braises, ses charbons et deux bûches ;
  quatre montants de fer ; une hotte de cuivre à huit pans, ses couvre-joints, son bandeau de fer ; le conduit.

Écart à la recette, tenu dans son enveloppe : les quatre gradins de la hotte de `foyer-central` sont un seul rampant."""

REFERENCES = ("aucune illustration au corpus",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
PIERRE = {"pierre": ("corps", "pierre-atre")}
MATERIAUX = {
    "table-de-pierre": PIERRE, "banc-de-pierre": PIERRE, "chaise-de-pierre": PIERRE, "comptoir-de-pierre": PIERRE,
    "fut-en-perce": {"bois": ("bois", "bois-chene"), "fer": ("metal", "fer-noirci"), "laiton": ("metal2", "laiton-dore")},
    "foyer-central": {**PIERRE, "braises": ("accent", "braises"), "bois": ("bois", "bois-chene"),
                      "fer": ("metal", "fer-noirci"), "cuivre": ("metal2", "cuivre")},
}

BUDGET_TRIANGLES = {"table-de-pierre": 1500, "banc-de-pierre": 1000, "chaise-de-pierre": 1000, "comptoir-de-pierre": 5000,
                    "fut-en-perce": 5000, "foyer-central": 9000}

ANGLE_LISSE = {"pierre": 30, "bois": 24, "fer": 35, "laiton": 40, "cuivre": 25, "emet": 40}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.014
"""Le chanfrein (m) d'une arête de pierre."""
TAILLE = {"joint": 0.03, "arete": 0.07, "parement": (0.0, 0.05)}
"""La taille des moellons du comptoir, en fractions de leur demi-hauteur (`geometrie.moellon`)."""

LOSANGE = {"gradins": ((1.0, 1.0), (0.6, 2.0)), "relief": 0.016, "arete": 0.006, "ancrage": 0.01}
"""Le losange gravé : par gradin, la part de ses demi-diagonales et celle de son `relief` (m) ; chanfrein, ancrage (m)."""

# Rangs de la recette et gravures. Une face : le losange, en parts de sa largeur et de sa hauteur.
TABLE = {"plateau": 0, "ceinture": 1, "socles": (2, 3), "plinthes": (4, 5), "face": (0.72, 0.78)}
BANC = {"assise": 0, "pieds": (1, 2), "face": (0.66, 0.7)}
CHAISE = {"bloc": 0, "assise": 1, "dossier": 2, "faite": 3, "face": (0.5, 0.62), "dos": (0.56, 0.62)}
COMPTOIR = {"plinthe": 0, "corps": 1, "panneaux": (2, 3, 4), "plateau": 5,
            "massif": {"assises": 3, "pierres": (2, 5), "queue": 0.4, "ecart": 0.12, "retrait": 0.05},
            "cadre": 0.13, "champ": 0.55, "face": (0.8, 0.8)}

# Fût : rangs de la recette ; `profil` de son bois, d'un bout à l'autre (part de sa demi-longueur, part du rayon du
# ventre) ; `jable`, retrait de ses fonds (m) et leur rayon (part) ; `cercles` : leur place (part de la demi-longueur),
# leur largeur et leur épaisseur (m) ; `chantepleure` : rayons (part) le long de son axe, clé ; `seau` : profil tourné.
FUT = {
    "chantiers": (0, 1), "bouts": 2, "ventre": 3, "chantepleure": 6, "seau": 7, "douves": 18,
    "profil": ((0.0, 1.0), (0.3, 0.985), (0.6, 0.95), (0.85, 0.895), (1.0, 0.85)), "jable": (0.03, 0.93),
    "cercles": ((0.30, 0.05, 0.006), (0.66, 0.04, 0.006), (0.92, 0.05, 0.006)),
    "robinet": ((0.0, 1.0), (0.12, 1.0), (0.18, 0.6), (0.62, 0.6), (0.68, 0.9), (0.94, 0.9), (1.0, 0.7)), "cle": (0.012, 0.075, 0.05),
    "bec": 0.07, "cale": 0.05,
    "baquet": ((0.0, 0.0), (0.0, 0.84), (1.0, 1.0), (1.0, 0.88), (0.12, 0.74), (0.12, 0.0)), "feuillard": ((0.22, 0.88), (0.74, 0.98)),
}

# Foyer : rangs de la recette ; `blocs` d'un rang de l'anneau et de la margelle, leur queue (part du rayon), leur joint
# (rad) ; `lit` : profil des braises, `geometrie.charbons` ; `montant` : embases (part de sa hauteur, facteur) ; `hotte` :
# pans, épaisseur (m), sections (part de la hauteur, rayon : part de la gorge au conduit) ; `couvre_joint` (m).
FOYER = {
    "anneau": 0, "margelle": 1, "braises": 2, "buches": (3, 4), "montants": (5, 6, 7, 8), "bandeau": 9, "hotte": (10, 11, 12, 13), "conduit": 14,
    "blocs": 16, "assises": 2, "queue": 0.24, "joint": 0.012, "gravure": (0.6, 0.62),
    "lit": {"profil": ((0.0, 1.0), (0.55, 0.96), (0.85, 0.74), (1.0, 0.4)), "charbons": 46, "grosseur": (0.05, 0.1), "enfonce": 0.4,
            "charbon": (0.75, 1.1)},
    "buche": ((0.0, 0.86), (0.04, 1.0), (0.5, 0.95), (0.96, 1.0), (1.0, 0.86)),
    "embase": 0.06, "corps": 0.62,
    "pans": 8, "epaisseur": 0.012, "rampant": ((0.0, 0.0), (0.12, 0.05), (0.45, 0.42), (0.78, 0.82), (1.0, 1.0)),
    "couvre_joint": (0.02, 0.008), "clous": 5, "clou": (0.9, 0.8), "collier": (0.05, 0.012),
}
