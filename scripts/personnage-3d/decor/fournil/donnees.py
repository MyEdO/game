"""Données de la boulangerie (#7142, #7260) : un GLB par décor `four-a-pain`, `comptoir-de-boutique`,
`etageres-de-pains` et `sacs-de-grain` de `src/data/props.json`, bâti dans l'enveloppe convexe des primitives de sa
recette (`gabarit.py`), dans son repère (x à l'est, le front de la recette vers -y, z vers le haut). Aucune illustration
au corpus : proportions d'adaptation, chacune en fraction de la primitive qui la porte (son rang dans la recette).

- `four-a-pain` : un socle de pierres taillées et sa sole débordante ; le massif de briques en assises harpées, percé
  sur le front d'une gueule en plein cintre dont les claveaux prennent tout le bandeau ; sa voûte enduite de terre ; le
  conduit de briques ; dans la gueule, le noir du four, un lit de braises et ses charbons ; la tablette de fer du seuil.
- `comptoir-de-boutique` : une plinthe, un corps de planches debout et trois panneaux encadrés, un plateau de deux
  planches ; dessus, une corbeille d'osier à deux pains longs et une tourte dans son plat.
- `etageres-de-pains` : deux joues, un fond de planches, quatre tablettes à rive ; de bas en haut, des boules, des
  tourtes et des pains longs.
- `sacs-de-grain` : deux sacs couchés côte à côte et un troisième posé sur eux, le col lié d'une corde.

Écarts aux recettes, tenus dans leur enveloppe. `four-a-pain` : les deux gradins de la voûte sont un seul rampant
enduit, le conduit descend jusque dans la voûte. `comptoir-de-boutique` : la corbeille a des rives.

Matières ajoutées à celles des recettes : `terre-battue` pour l'enduit de la voûte, `cire-a-cacheter`, d'un rouge
sombre, pour les fruits cuits des tourtes."""

REFERENCES = ("aucune illustration au corpus",)

# Emplacement de palette et matière (domaine `prop` de `src/data/materials.json`) de chaque matériau (`habillage.py`).
BOIS = {"bois": ("bois", "bois-chene")}
FOURNEE = {"croute": ("accent", "croute"), "terre-cuite": ("corps", "terre-cuite"), "fruits": ("accent", "cire-a-cacheter")}
MATERIAUX = {
    "four-a-pain": {"pierre": ("corps", "pierre-atre"), "brique": ("corps", "brique"), "enduit": ("corps", "terre-battue"),
                    "fer": ("metal", "fer-noirci"), "ombre": ("accent", "ombre"), "braises": ("accent", "braises")},
    "comptoir-de-boutique": {**BOIS, "osier": ("bois", "osier"), **FOURNEE},
    "etageres-de-pains": {**BOIS, **FOURNEE},
    "sacs-de-grain": {"toile": ("vet1", "toile-de-jute"), "corde": ("accent", "corde")},
}

BUDGET_TRIANGLES = {"four-a-pain": 10000, "comptoir-de-boutique": 4000, "etageres-de-pains": 12000, "sacs-de-grain": 4500}

ANGLE_LISSE = {"pierre": 40, "brique": 40, "enduit": 60, "fer": 40, "ombre": 30, "emet": 40, "bois": 40, "osier": 40,
               "croute": 60, "terre-cuite": 50, "fruits": 50, "toile": 70, "corde": 60}
"""Angle (degrés) sous lequel deux faces voisines se lissent (`maille.objet`), par nœud."""

RETRAIT = 0.0005
"""Distance (m) sous une face de l'enveloppe à laquelle revient un sommet qui la dépasse (`Gabarit.rentrer`)."""

ARETE = 0.08
"""Chanfrein d'une arête adoucie de bois ou de fer, en fraction de l'épaisseur de la pièce."""

# Pierre et brique taillées, en fractions de la demi-hauteur d'un moellon (`geometrie.moellon`) ou de la
# demi-épaisseur d'un claveau (`geometrie.claveau`).
TAILLE = {"joint": 0.05, "arete": 0.10, "parement": (0.0, 0.08)}
TAILLE_DE_BRIQUE = {"joint": 0.08, "arete": 0.09, "parement": (0.0, 0.10)}

# Four, en rangs de la recette : `socle`, `sole`, `corps`, `bandeau` (le linteau de la gueule, dont le devant est celui
# du massif), `noir`, `braises`, `seuil`, `gradin` (le plus haut de la voûte), `conduit`.
# `pied`, `massif`, `fut` (`geometrie.appareil`) : assises, pierres par face normale à x puis à y, queue, écart, retrait.
# `dalle` : profil de la sole. `gueule` : hauteur de la naissance de l'arc (part de celle du noir) ; ses claveaux, d'un
# coin du bandeau à l'autre, puis de chaque coin à la naissance ; leur demi-profondeur (part de l'épaisseur du bandeau).
# `voute` : ses sections, (part de la hauteur jusqu'au haut du gradin, part du chemin du massif au conduit, chanfrein en
# mètres). `lit` : profil des braises, puis `geometrie.charbons`. `ancrage` : part de sa hauteur dont le conduit descend
# dans la voûte.
FOUR = {
    "socle": 0, "sole": 1, "corps": 2, "bandeau": 5, "noir": 6, "braises": 7, "seuil": 8, "gradin": 10, "conduit": 11,
    "pied": {"assises": 3, "pierres": (3, 3), "queue": 0.25, "ecart": 0.25, "retrait": 0.05},
    "dalle": ((0.0, 0.97, 0.97, 0.02), (0.3, 1.0, 1.0, 0.02), (0.8, 1.0, 1.0, 0.02), (1.0, 0.985, 0.985, 0.02)),
    "massif": {"assises": 8, "pierres": (3, 4), "queue": 0.62, "ecart": 0.12, "retrait": 0.05},
    "gueule": {"naissance": 0.42, "tete": 5, "cote": 2, "profondeur": 0.42},
    "voute": ((0.0, 0.0, 0.05), (0.30, 0.16, 0.09), (0.62, 0.46, 0.10), (1.0, 1.0, 0.06)),
    "fut": {"assises": 7, "pierres": (2, 2), "queue": 0.3, "ecart": 0.12, "retrait": 0.05},
    "lit": {"profil": ((0.0, 1.0, 1.0, 0.1), (0.7, 0.97, 0.9, 0.3), (1.0, 0.85, 0.6, 0.3)), "semis": 0.8, "charbons": 9,
            "grosseur": (0.08, 0.15), "enfonce": 0.4, "charbon": (0.75, 1.1)},
    "ancrage": 0.12,
}

# Comptoir, en rangs de la recette. `corps` : planches de chaque face du corps, écart de leur partage. `panneau` :
# largeur du cadre (part du petit demi-côté du panneau), relief du champ (part de sa saillie), biseau de sa plate-bande.
# `plateau` : planches, écart, jour (`geometrie.bordage`). `corbeille` : hauteur de ses rives (part du rayon d'un pain),
# leur épaisseur (m), leurs brins.
COMPTOIR = {
    "plinthe": 0, "corps": 1, "panneaux": (2, 3, 4), "plateau": 5, "corbeille": 6, "pains": (7, 8), "plat": 9, "tourte": 10,
    "planches": 7, "ecart": 0.12,
    "panneau": {"cadre": 0.22, "champ": 0.6, "biseau": 0.18},
    "dessus": {"planches": 3, "ecart": 0.15, "jour": 0.002, "bout": (0.0, 0.0)},
    "rive": {"haut": 0.85, "epais": 0.016, "brins": 3},
}

# Étagères, en rangs de la recette : `rive`, sa hauteur (part de l'épaisseur d'une tablette) et son épaisseur (part de
# la profondeur).
ETAGERES = {
    "joues": (0, 1), "fond": 2, "tablettes": (3, 4, 5, 6), "boules": tuple(range(7, 14)), "plats": (14, 16, 18, 20),
    "tourtes": (15, 17, 19, 21), "pains": tuple(range(22, 29)),
    "fond_planches": 8, "ecart": 0.12, "rive": (1.5, 0.06),
}

# Pain long : `profil` de ses anneaux, (part de la longueur, part du rayon) ; `cotes` ; `assise`, part du rayon où son
# dessous est aplati ; `grignes`, entailles en biais sur le dessus : rangs des anneaux entaillés, creux (part du rayon).
# `variation` : part de sa longueur et de son rayon tirée d'un pain à l'autre.
PAIN = {
    "profil": ((0.0, 0.25), (0.03, 0.55), (0.10, 0.82), (0.20, 0.95), (0.26, 0.99), (0.31, 1.0), (0.44, 1.0), (0.49, 1.0),
               (0.54, 1.0), (0.67, 1.0), (0.72, 0.99), (0.77, 0.96), (0.90, 0.82), (0.97, 0.55), (1.0, 0.25)),
    "cotes": 12, "assise": 0.72, "grignes": ((4, 7, 10), 0.16), "variation": 0.06,
}
# Boule : `profil` de ses anneaux du pied au sommet, (part de la hauteur, part du rayon) ; `cotes`, multiple de quatre ;
# `croix`, creux de son entaille en croix (part de la hauteur), et le rang du premier anneau qu'elle touche.
BOULE = {
    "profil": ((0.0, 0.62), (0.08, 0.84), (0.28, 0.99), (0.45, 1.0), (0.65, 0.88), (0.82, 0.66), (0.93, 0.42), (1.0, 0.16)),
    "cotes": 16, "croix": (0.10, 4), "variation": 0.05,
}
# Tourte : `plat`, profil tourné du plat (part de sa hauteur, part de son rayon) ; `bord`, tore de pâte : rayon et
# grosseur (parts du rayon de la tourte), crans ; `fruits`, hauteur et rayon ; `croisillon` : bandes par sens, largeur et
# épaisseur (parts du rayon de la tourte) ; `cotes`.
TOURTE = {
    "plat": ((0.0, 0.0), (0.0, 0.72), (0.2, 0.76), (0.85, 0.97), (1.0, 1.0), (1.0, 0.93), (0.4, 0.80), (0.35, 0.0)),
    "bord": (0.98, 0.10, 20), "fruits": (0.45, 0.95), "croisillon": (3, 0.15, 0.07), "cotes": 20,
}

# Sacs : rangs du corps, du lien et du col de chacun. `profil` de ses anneaux, du fond au col, (part de la longueur, part
# du rayon, aplatissement de son dessus) ; `cotes` ; `plis`, leur nombre et leur creux au col, qui s'éteint au ventre ;
# `bosse`, écart tiré ; `assise`, part du rayon où son dessous est aplati ; `lien` : tours de corde, grosseur (part du
# rayon du lien) ; `col` : profil évasé, creux de ses plis.
SACS = {
    "sacs": ((0, 1, 2), (3, 4, 5), (6, 7, 8)),
    "profil": ((0.0, 0.55, 0.9), (0.03, 0.80, 0.9), (0.10, 0.95, 0.92), (0.25, 1.0, 0.94), (0.45, 1.0, 0.95),
               (0.65, 0.99, 0.95), (0.80, 0.90, 0.95), (0.90, 0.70, 0.98), (0.96, 0.48, 1.0), (1.0, 0.33, 1.0)),
    "cotes": 24, "plis": (8, 0.16), "bosse": 0.03, "assise": 0.86,
    "lien": (2, 0.14, 20, 6), "col": (((0.0, 0.52), (0.35, 0.72), (0.8, 0.96), (1.0, 0.90)), 0.22),
}
